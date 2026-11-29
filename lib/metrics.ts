// All metric logic. The UI and the copilot tools both call these; don't recompute elsewhere.
import { addDays, daysBetween, endOfDay, istDate, isOnOrBefore } from "./dates";
import { defaultAsOf } from "./clock";
import { DEFAULT_SETTINGS } from "./defaults";
import type {
  Bet, BetStatus, Brand, Condition, Dataset, Opportunity, OpportunityVersion,
  ProjectionDrivers, Rule, Settings, Stage,
} from "./types";

export type Filters = { campaign?: string; owner?: string; industry?: string };

const WARM_CHANNELS = ["introduction", "web_inbound"];
const CLOSED_STAGES: Stage[] = ["partner_confirmed", "lost", "withdrawn"];
const PROPOSAL_OR_LATER: Stage[] = ["proposal_sent", "negotiating", "partner_confirmed"];
const NEGOTIATION_OR_LATER: Stage[] = ["negotiating", "partner_confirmed"];

// ---- helpers ----

const sum = <T>(rows: T[], value: (row: T) => number) => rows.reduce((t, r) => t + value(r), 0);
const ratio = (part: number, whole: number) => (whole > 0 ? part / whole : null);
const brandIds = (rows: { brand_id: string }[]) => new Set(rows.map((r) => r.brand_id));

function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function getSetting<K extends keyof Settings>(data: Dataset, key: K): Settings[K] {
  const row = data.settings.find((s) => s.key === key);
  return (row?.value as Settings[K] | undefined) ?? DEFAULT_SETTINGS[key];
}

/** Enrichment score out of 100: past spend 40, launch in window 30, event fit up to 30. */
export function fitScore(brand: Pick<Brand, "past_sponsor" | "launch_in_window" | "event_fit">) {
  return (brand.past_sponsor ? 40 : 0) + (brand.launch_in_window ? 30 : 0) + brand.event_fit * 10;
}

/** Everyone who owns a brand or has owned a deal, as owner_id to name. */
export function teamMembers(data: Dataset) {
  return new Map([...data.brands, ...data.opportunity_history].map((r) => [r.owner_id, r.owner_name]));
}

// ---- snapshot ----

/** Oldest first. Ties on time fall back to history_id so the result is stable. */
function byEffective<T extends { effective_at: string; history_id: string }>(a: T, b: T) {
  return Date.parse(a.effective_at) - Date.parse(b.effective_at) || a.history_id.localeCompare(b.history_id);
}

export type Deal = Opportunity & {
  versions: OpportunityVersion[];
  latest: OpportunityVersion;
  stage: Stage;
  proposed: number;
  confirmed: number;
};

function dealsAt(data: Dataset, asOf: string): Deal[] {
  const versions = new Map<string, OpportunityVersion[]>();
  for (const row of data.opportunity_history.filter((r) => isOnOrBefore(r.effective_at, asOf)).sort(byEffective)) {
    versions.set(row.opportunity_id, [...(versions.get(row.opportunity_id) ?? []), row]);
  }
  return data.partner_opportunities.flatMap((opportunity) => {
    const history = versions.get(opportunity.opportunity_id);
    if (!history) return [];
    const latest = history[history.length - 1];
    return [{
      ...opportunity,
      versions: history,
      latest,
      stage: latest.stage,
      proposed: latest.proposed_value_inr ?? 0,
      confirmed: latest.stage === "partner_confirmed" ? (latest.confirmed_value_inr ?? 0) : 0,
    }];
  });
}

function latestQualifications(data: Dataset, asOf: string) {
  const eligible = data.brand_qualification.filter((r) => isOnOrBefore(r.effective_at, asOf)).sort(byEffective);
  return [...new Map(eligible.map((r) => [r.brand_id, r])).values()];
}

/**
 * Everything known at the end of `asOf` in India time, narrowed by the filters.
 * Owner means: the interaction's owner, the brand's owner for qualification, and the
 * latest version's owner for opportunities.
 */
export function snapshot(data: Dataset, asOf: string, filters: Filters = {}) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(asOf) || Number.isNaN(endOfDay(asOf))) {
    throw new Error(`asOf must be YYYY-MM-DD, got "${asOf}"`);
  }
  const { campaign, owner, industry } = filters;
  const brandById = new Map(data.brands.map((b) => [b.brand_id, b]));
  const inIndustry = (brandId: string) => !industry || brandById.get(brandId)?.industry === industry;
  const inCampaign = (id: string) => !campaign || id === campaign;

  const interactions = data.sponsor_interactions.filter((r) =>
    isOnOrBefore(r.occurred_at, asOf) && inCampaign(r.sponsor_campaign_id) &&
    inIndustry(r.brand_id) && (!owner || r.owner_id === owner));
  const qualifications = latestQualifications(data, asOf).filter((r) =>
    inCampaign(r.sponsor_campaign_id) && inIndustry(r.brand_id) &&
    (!owner || brandById.get(r.brand_id)?.owner_id === owner));
  const deals = dealsAt(data, asOf).filter((d) =>
    inCampaign(d.sponsor_campaign_id) && inIndustry(d.brand_id) &&
    (!owner || d.latest.owner_id === owner));
  const reached = brandIds(interactions);
  const brands = data.brands.filter((b) =>
    isOnOrBefore(b.created_at, asOf) && inIndustry(b.brand_id) &&
    (!owner || b.owner_id === owner) && (!campaign || reached.has(b.brand_id)));

  return { brands, interactions, qualifications, deals };
}

const isOpen = (deal: Deal) => !CLOSED_STAGES.includes(deal.stage);
const isConfirmed = (deal: Deal) => deal.stage === "partner_confirmed";
const everReached = (deal: Deal, stages: Stage[]) => deal.versions.some((v) => stages.includes(v.stage));
const firstAt = (deal: Deal, stages: Stage[]) =>
  deal.versions.find((v) => stages.includes(v.stage))?.effective_at;

// ---- funnel ----

export function funnel(data: Dataset, asOf: string, filters: Filters = {}) {
  const { brands, interactions, qualifications, deals } = snapshot(data, asOf, filters);
  const replies = interactions.filter((r) => r.event_type === "replied");
  const confirmed = deals.filter(isConfirmed);
  const confirmedValue = sum(confirmed, (d) => d.confirmed);

  return {
    brands: brands.length,
    reached: brandIds(interactions).size,
    replied: brandIds(replies).size,
    positive: brandIds(replies.filter((r) => r.outcome === "positive")).size,
    meetings: brandIds(interactions.filter((r) => r.event_type === "meeting_held")).size,
    qualified: qualifications.filter((q) => q.qualification_status === "qualified").length,
    opportunities: deals.length,
    proposals: deals.filter((d) => everReached(d, PROPOSAL_OR_LATER)).length,
    confirmed: confirmed.length,
    confirmedValue,
    avgConfirmedValue: confirmed.length ? Math.round(confirmedValue / confirmed.length) : null,
  };
}

/** The stages are separate populations, so these are ratios, not cohort conversion. */
export function stageConversion(data: Dataset, asOf: string, filters: Filters = {}) {
  const counts = funnel(data, asOf, filters);
  const stages = [
    ["Brands reached", counts.reached],
    ["Brands replied", counts.replied],
    ["Brands qualified", counts.qualified],
    ["Opportunities", counts.opportunities],
    ["Reached proposal", counts.proposals],
    ["Partner confirmed", counts.confirmed],
  ] as const;
  return stages.map(([stage, count], i) => ({
    stage,
    count,
    ratioToPrevious: i === 0 ? null : ratio(count, stages[i - 1][1]),
  }));
}

export function campaignTable(data: Dataset, asOf: string, filters: Filters = {}) {
  return data.sponsor_campaigns
    .filter((c) => isOnOrBefore(c.created_at, asOf))
    .filter((c) => !filters.campaign || c.sponsor_campaign_id === filters.campaign)
    .map((c) => {
      const counts = funnel(data, asOf, { ...filters, campaign: c.sponsor_campaign_id });
      return {
        id: c.sponsor_campaign_id,
        name: c.campaign_name,
        channel: c.channel,
        brands: counts.reached,
        replied: counts.replied,
        positive: counts.positive,
        qualified: counts.qualified,
        opportunities: counts.opportunities,
        confirmed: counts.confirmed,
        confirmedValue: counts.confirmedValue,
        replyRate: ratio(counts.replied, counts.reached),
        // Confirmed out of this campaign's opportunities.
        closeRate: ratio(counts.confirmed, counts.opportunities),
        // Simulated enrichment. Spend has no dates, so it doesn't change with asOf.
        status: c.status,
        budget: c.budget_inr,
        spent: c.spent_inr,
        costPerQualified: ratio(c.spent_inr, counts.qualified),
        costPerConfirmed: ratio(c.spent_inr, counts.confirmed),
      };
    });
}

type CampaignRow = ReturnType<typeof campaignTable>[number];

/** Ranks by confirmed value, then deals, then the share of brands that qualified. */
export function campaignHighlights(rows: CampaignRow[]) {
  const compare = (a: CampaignRow, b: CampaignRow) =>
    b.confirmedValue - a.confirmedValue || b.confirmed - a.confirmed ||
    (ratio(b.qualified, b.brands) ?? 0) - (ratio(a.qualified, a.brands) ?? 0);
  const ranked = rows.filter((r) => r.brands > 0).sort(compare);
  const first = ranked[0];
  const last = ranked[ranked.length - 1];
  // Nothing to single out if there is one campaign or they are all level.
  if (!first || compare(first, last) === 0) return { best: null, worst: null };
  return { best: first.id, worst: last.id };
}

/** Warm means introduction or web inbound channels. Brand sets can overlap. */
export function channelSplit(data: Dataset, asOf: string, filters: Filters = {}) {
  const { interactions, deals } = snapshot(data, asOf, filters);
  const warmCampaigns = new Set(
    data.sponsor_campaigns.filter((c) => WARM_CHANNELS.includes(c.channel)).map((c) => c.sponsor_campaign_id),
  );
  const isWarm = (r: { sponsor_campaign_id: string }) => warmCampaigns.has(r.sponsor_campaign_id);
  const warm = brandIds(interactions.filter(isWarm));
  const cold = brandIds(interactions.filter((r) => !isWarm(r)));
  const both = [...warm].filter((id) => cold.has(id));
  const confirmedViaWarm = brandIds(deals.filter((d) => isWarm(d) && isConfirmed(d)));
  const originated = (list: Deal[]) => ({
    opportunities: list.length,
    confirmed: list.filter(isConfirmed).length,
    open: list.filter(isOpen).length,
  });

  return {
    warmBrands: warm.size,
    coldOnlyBrands: [...cold].filter((id) => !warm.has(id)).length,
    bothBrands: both.length,
    bothConfirmedViaWarm: both.filter((id) => confirmedViaWarm.has(id)).length,
    warm: originated(deals.filter(isWarm)),
    cold: originated(deals.filter((d) => !isWarm(d))),
  };
}

export function targetsVsActuals(data: Dataset, asOf: string, filters: Filters = {}) {
  const target = data.targets
    .filter((t) => isOnOrBefore(t.effective_at, asOf))
    .sort((a, b) => Date.parse(a.effective_at) - Date.parse(b.effective_at))
    .at(-1);
  if (!target) return null;

  const counts = funnel(data, asOf, filters);
  const compare = (goal: number, actual: number) => ({ goal, actual, gap: actual - goal });
  return {
    version: target.target_version,
    qualified: compare(target.qualified_brands_goal, counts.qualified),
    confirmed: compare(target.confirmed_partnerships_goal, counts.confirmed),
  };
}

/** Confirmed totals on every day they could have changed, with that day's target. */
export function confirmedTimeline(data: Dataset, asOf: string, filters: Filters = {}) {
  const changes = [
    ...data.opportunity_history.map((r) => istDate(r.effective_at)),
    ...data.targets.map((t) => istDate(t.effective_at)),
  ];
  const dates = [...new Set([data.event[0].history_start, ...changes, asOf])]
    .filter((date) => date <= asOf)
    .sort();
  return dates.map((date) => {
    const confirmed = snapshot(data, date, filters).deals.filter(isConfirmed);
    return {
      date,
      confirmed: confirmed.length,
      confirmedValue: sum(confirmed, (d) => d.confirmed),
      goal: targetsVsActuals(data, date, filters)?.confirmed.goal ?? null,
    };
  });
}

// ---- pipeline ----

function describeDeal(deal: Deal, asOf: string) {
  const lastUpdate = istDate(deal.latest.effective_at);
  return {
    id: deal.opportunity_id,
    name: deal.opportunity_name,
    brand: deal.brand_name,
    campaign: deal.sponsor_campaign_id,
    owner: deal.latest.owner_name,
    stage: deal.stage,
    proposed: deal.proposed,
    lastUpdate,
    daysSinceUpdate: daysBetween(lastUpdate, asOf),
  };
}

/** Every deal on `asOf`, in any stage. */
export function dealRows(data: Dataset, asOf: string, filters: Filters = {}) {
  return snapshot(data, asOf, filters).deals.map((d) => ({
    ...describeDeal(d, asOf), confirmed: d.confirmed, open: isOpen(d),
  }));
}

export function openPipeline(data: Dataset, asOf: string, filters: Filters = {}) {
  const deals = snapshot(data, asOf, filters).deals.filter(isOpen).map((d) => describeDeal(d, asOf));
  return { count: deals.length, value: sum(deals, (d) => d.proposed), deals };
}

const STAGE_ORDER: Stage[] = [
  "prospecting", "contacted", "proposal_sent", "negotiating", "partner_confirmed", "lost", "withdrawn",
];

export function dealsByStage(data: Dataset, asOf: string, filters: Filters = {}) {
  const { deals } = snapshot(data, asOf, filters);
  return STAGE_ORDER.map((stage) => {
    const inStage = deals.filter((d) => d.stage === stage);
    return {
      stage,
      count: inStage.length,
      proposed: sum(inStage, (d) => d.proposed),
      confirmed: sum(inStage, (d) => d.confirmed),
    };
  });
}

export function staleDeals(data: Dataset, asOf: string, filters: Filters = {}) {
  const rule = getSetting(data, "stale_rule");
  return openPipeline(data, asOf, filters)
    .deals.filter((d) => d.daysSinceUpdate >= rule.needs_task_days)
    .map((d) => ({
      ...d,
      action: d.daysSinceUpdate >= rule.escalate_days ? ("close_or_escalate" as const) : ("needs_task" as const),
    }))
    .sort((a, b) => b.proposed - a.proposed || a.id.localeCompare(b.id));
}

// ---- cash ----

/** Collection fields are simulated. Only payments dated on or before asOf count. */
function receivedBy(deal: Deal, asOf: string) {
  const paid = deal.first_payment_at && isOnOrBefore(deal.first_payment_at, asOf);
  return paid ? deal.amount_received_inr : 0;
}

export function cashSummary(data: Dataset, asOf: string, filters: Filters = {}) {
  const confirmed = snapshot(data, asOf, filters).deals.filter(isConfirmed);
  const cashDeals = confirmed.filter((d) => d.support_type === "cash");
  const inKindDeals = confirmed.filter((d) => d.support_type === "in_kind");
  const cash = sum(cashDeals, (d) => d.confirmed);
  const collected = sum(cashDeals, (d) => receivedBy(d, asOf));
  const unpaid = cashDeals
    .filter((d) => receivedBy(d, asOf) < d.confirmed)
    .map((d) => ({
      id: d.opportunity_id,
      brand: d.brand_name,
      owner: d.latest.owner_name,
      confirmed: d.confirmed,
      received: receivedBy(d, asOf),
      outstanding: d.confirmed - receivedBy(d, asOf),
      dueDate: d.due_date,
      daysOverdue: d.due_date && d.due_date < asOf ? daysBetween(d.due_date, asOf) : 0,
    }))
    .sort((a, b) => b.daysOverdue - a.daysOverdue || b.outstanding - a.outstanding);

  return {
    // Reported values from the source data. Not bank receipts.
    confirmedValue: cash + sum(inKindDeals, (d) => d.confirmed),
    cash,
    cashDeals: cashDeals.length,
    inKind: sum(inKindDeals, (d) => d.confirmed),
    inKindDeals: inKindDeals.length,
    // Simulated.
    collected,
    outstanding: cash - collected,
    unpaid,
  };
}

export function weightedPipeline(data: Dataset, asOf: string, filters: Filters = {}) {
  const weights = getSetting(data, "stage_weights");
  const { deals } = openPipeline(data, asOf, filters);
  const byStage = (Object.keys(weights) as Stage[])
    .filter((stage) => !CLOSED_STAGES.includes(stage))
    .map((stage) => {
      const inStage = deals.filter((d) => d.stage === stage);
      const value = sum(inStage, (d) => d.proposed);
      return { stage, count: inStage.length, value, weighted: Math.round(value * weights[stage]) };
    });
  const weighted = sum(byStage, (s) => s.weighted);
  // Collected cash is simulated, so coverage is too.
  const stillToCollect = Math.max(
    0, getSetting(data, "base_target_inr") - cashSummary(data, asOf, filters).collected,
  );
  return { weighted, byStage, stillToCollect, coverage: ratio(weighted, stillToCollect) };
}

/**
 * Tasks that existed on `asOf`. Status is the current one, since tasks keep no history.
 * Campaign and industry follow the linked deal or campaign.
 */
export function taskBoard(data: Dataset, asOf: string, filters: Filters = {}) {
  const deals = new Map(data.partner_opportunities.map((o) => [o.opportunity_id, o]));
  const campaigns = new Map(data.sponsor_campaigns.map((c) => [c.sponsor_campaign_id, c.campaign_name]));
  const industries = new Map(data.brands.map((b) => [b.brand_id, b.industry]));
  const ownerName = filters.owner && teamMembers(data).get(filters.owner);

  return data.tasks
    .filter((task) => {
      const deal = task.opportunity_id ? deals.get(task.opportunity_id) : undefined;
      const campaign = task.campaign_id ?? deal?.sponsor_campaign_id;
      return isOnOrBefore(task.created_at, asOf) &&
        (!filters.owner || task.owner === ownerName) &&
        (!filters.campaign || campaign === filters.campaign) &&
        (!filters.industry || (!!deal && industries.get(deal.brand_id) === filters.industry));
    })
    .map((task) => ({
      ...task,
      linkLabel: task.opportunity_id
        ? (deals.get(task.opportunity_id)?.brand_name ?? task.opportunity_id)
        : task.campaign_id ? (campaigns.get(task.campaign_id) ?? task.campaign_id) : null,
      overdue: task.status !== "done" && task.due_date < asOf,
    }))
    .sort((a, b) => a.due_date.localeCompare(b.due_date) || a.title.localeCompare(b.title));
}

export function ownerLoad(data: Dataset, asOf: string, filters: Filters = {}) {
  const { deals } = snapshot(data, asOf, filters);
  const tasks = taskBoard(data, asOf, filters);
  const owners = new Set([...deals.map((d) => d.latest.owner_name), ...tasks.map((t) => t.owner)]);

  return [...owners].sort().map((owner) => {
    const own = deals.filter((d) => d.latest.owner_name === owner);
    const open = own.filter(isOpen);
    const openTasks = tasks.filter((t) => t.owner === owner && t.status !== "done");
    return {
      owner,
      opportunities: own.length,
      open: open.length,
      openValue: sum(open, (d) => d.proposed),
      confirmed: own.filter(isConfirmed).length,
      openTasks: openTasks.length,
      overdueTasks: openTasks.filter((t) => t.overdue).length,
    };
  });
}

// ---- projection ----

export function projectCash(d: ProjectionDrivers) {
  const warmDeals = d.warm_brands * d.warm_close_rate;
  const coldDeals = d.cold_brands * d.cold_close_rate;
  const deals = warmDeals + coldDeals;
  const privateCash = deals * d.avg_deal_inr * d.cash_share * d.collected_pre_fest_rate;
  const micro = d.micro_count * d.micro_value_inr;
  const psu = d.psu_deals * d.psu_value_inr * d.psu_advance_rate;
  return {
    warmDeals, coldDeals, deals, micro, psu,
    privateCash: Math.round(privateCash),
    cashCollected: Math.round(privateCash + micro + psu),
  };
}

const festDate = (data: Dataset) => istDate(data.event[0].event_starts_at);

export function projection(data: Dataset, asOf: string, filters: Filters = {}) {
  const start = data.event[0].history_start;
  const fest = festDate(data);
  const cutoff = asOf < fest ? asOf : fest;
  const totalDays = daysBetween(start, fest);
  const elapsedDays = Math.max(0, daysBetween(start, cutoff));
  const cashToDate = cashSummary(data, cutoff, filters).cash;

  return {
    base: { target: getSetting(data, "base_target_inr"), ...projectCash(getSetting(data, "projection_base")) },
    stretch: {
      target: getSetting(data, "stretch_target_inr"),
      ...projectCash(getSetting(data, "projection_stretch")),
    },
    // Straight-line pace of reported confirmed cash. Not money in the bank.
    runRate: {
      cashToDate, elapsedDays, totalDays,
      projectedByFest: elapsedDays ? Math.round((cashToDate / elapsedDays) * totalDays) : null,
    },
  };
}

/** Next season's cash targets against this season's reported confirmed cash. */
export function nextSeasonPlan(data: Dataset) {
  // The whole season, so the snapshot date and filters don't move the baseline.
  const baseline = cashSummary(data, defaultAsOf(data)).cash;
  const plan = (target: number) => ({
    target,
    gap: target - baseline,
    multiple: ratio(target, baseline),
  });
  return {
    baseline,
    base: plan(getSetting(data, "base_target_inr")),
    stretch: plan(getSetting(data, "stretch_target_inr")),
  };
}

export function activations(data: Dataset, asOf: string, filters: Filters = {}) {
  const deals = new Map(snapshot(data, asOf, filters).deals.map((d) => [d.opportunity_id, d]));
  return data.sponsor_activations
    .filter((a) => isOnOrBefore(a.linked_at, asOf) && deals.has(a.opportunity_id))
    .map((a) => ({ ...a, stage: deals.get(a.opportunity_id)!.stage }));
}

/** Where `asOf` sits relative to the fest. */
export function festContext(data: Dataset, asOf: string) {
  const event = data.event[0];
  const starts = festDate(data);
  const ends = istDate(event.event_ends_at);
  return {
    festName: event.event_name,
    festStarts: starts,
    festEnds: ends,
    daysToFest: Math.max(0, daysBetween(asOf, starts)),
    daysAfterFest: Math.max(0, daysBetween(ends, asOf)),
    recordsEnd: defaultAsOf(data),
  };
}

// ---- bets ----

type Measures = Record<string, number | null>;

function warmIntroMeasures(data: Dataset, asOf: string, filters: Filters): Measures {
  const fest = festDate(data);
  // Intros are a pre-fest activity, so the weekly rate stops at the fest.
  const cutoff = asOf < fest ? asOf : fest;
  const days = Math.max(0, daysBetween(data.event[0].history_start, cutoff));
  const intros = snapshot(data, cutoff, filters).interactions.filter(
    (r) => r.event_type === "introduction_received" && r.outcome === "introduced");
  const introBrands = brandIds(intros);
  const qualified = latestQualifications(data, asOf).filter(
    (q) => introBrands.has(q.brand_id) && q.qualification_status === "qualified");
  return {
    warm_intros: intros.length,
    warm_intro_brands: introBrands.size,
    warm_intros_per_week: days ? intros.length / (days / 7) : null,
    intro_qualify_rate: ratio(qualified.length, introBrands.size),
    weeks_elapsed: days / 7,
  };
}

function cashMeasures(deals: Deal[], asOf: string): Measures {
  const confirmed = deals.filter(isConfirmed);
  const cashDeals = confirmed.filter((d) => d.support_type === "cash");
  const timing = cashDeals.map((d) => {
    const confirmedOn = istDate(firstAt(d, ["partner_confirmed"])!);
    const paidOn = d.first_payment_at && isOnOrBefore(d.first_payment_at, asOf)
      ? istDate(d.first_payment_at) : null;
    return { confirmedOn, days: paidOn ? daysBetween(confirmedOn, paidOn) : null };
  });
  // Deals confirmed under 7 days ago and still unpaid haven't had their chance yet.
  const judged = timing.filter((t) => t.days !== null || addDays(t.confirmedOn, 7) < asOf);
  const paidDays = timing.flatMap((t) => (t.days === null ? [] : [t.days]));
  return {
    advance_agree_rate: ratio(cashDeals.filter((d) => d.agreed_50_advance).length, cashDeals.length),
    paid_within_7d_rate: ratio(judged.filter((t) => t.days !== null && t.days <= 7).length, judged.length),
    median_days_to_first_payment: median(paidDays),
    micro_package_sales: confirmed.filter((d) => d.package_tier === "micro").length,
  };
}

function packagingMeasures(deals: Deal[]): Measures {
  const first15 = deals
    .flatMap((d) => {
      const at = firstAt(d, ["proposal_sent"]);
      return at ? [{ deal: d, at: Date.parse(at) }] : [];
    })
    .sort((a, b) => a.at - b.at || a.deal.opportunity_id.localeCompare(b.deal.opportunity_id))
    .slice(0, 15);
  return {
    first15_proposals: first15.length,
    first15_signed_rate: ratio(first15.filter((p) => isConfirmed(p.deal)).length, first15.length),
  };
}

function coldMeasures(data: Dataset, asOf: string, filters: Filters): Measures {
  const { interactions, deals } = snapshot(data, asOf, filters);
  const warmCampaigns = new Set(
    data.sponsor_campaigns.filter((c) => WARM_CHANNELS.includes(c.channel)).map((c) => c.sponsor_campaign_id),
  );
  const warm = brandIds(interactions.filter((r) => warmCampaigns.has(r.sponsor_campaign_id)));
  const cold = new Set([...brandIds(interactions)].filter((id) => !warm.has(id)));
  const coldDeals = deals.filter((d) => cold.has(d.brand_id));
  const negotiating = brandIds(coldDeals.filter((d) => everReached(d, NEGOTIATION_OR_LATER))).size;
  const replied = [...brandIds(interactions.filter((r) => r.event_type === "replied"))]
    .filter((id) => cold.has(id)).length;
  return {
    cold_brands: cold.size,
    cold_replied: replied,
    cold_with_proposal: brandIds(coldDeals.filter((d) => everReached(d, PROPOSAL_OR_LATER))).size,
    cold_negotiating: negotiating,
    cold_negotiating_per_25: cold.size ? (negotiating / cold.size) * 25 : null,
  };
}

// PSU visits have no campaign, owner or industry, so filters don't apply.
function psuMeasures(data: Dataset, asOf: string): Measures {
  const visits = data.psu_visits
    .filter((v) => isOnOrBefore(v.visited_at, asOf))
    .sort((a, b) => Date.parse(a.visited_at) - Date.parse(b.visited_at));
  const requests = visits.filter((v) => v.proposal_requested).length;
  return {
    psu_visits: visits.length,
    psu_proposal_requests: requests,
    psu_proposal_rate: ratio(requests, visits.length),
    psu_advances: visits.filter((v) => v.advance_agreed).length,
    psu_converted_first5: visits.slice(0, 5).filter((v) => v.proposal_requested && v.advance_agreed).length,
  };
}

const COMPARE: Record<Condition["op"], (a: number, b: number) => boolean> = {
  ">=": (a, b) => a >= b,
  ">": (a, b) => a > b,
  "<=": (a, b) => a <= b,
  "<": (a, b) => a < b,
  "==": (a, b) => a === b,
};

export function ruleMatches(rule: Rule, measures: Measures): boolean {
  return rule.any.some((group) =>
    group.length > 0 && group.every(({ metric, op, value }) => {
      const actual = measures[metric];
      return actual !== null && actual !== undefined && COMPARE[op](actual, value);
    }));
}

/** Stop beats change, change beats scale. Nothing matching means hold. */
export function betStatus(bet: Bet, measures: Measures): BetStatus {
  if (ruleMatches(bet.stop_rule, measures)) return "stop";
  if (ruleMatches(bet.change_rule, measures)) return "change";
  if (ruleMatches(bet.scale_rule, measures)) return "scale";
  return "hold";
}

const SIMULATED_BETS = new Set(["cash_first", "psu_csr"]);

export function betMetrics(data: Dataset, asOf: string, filters: Filters = {}) {
  const { deals } = snapshot(data, asOf, filters);
  const measures: Measures = {
    ...warmIntroMeasures(data, asOf, filters),
    ...cashMeasures(deals, asOf),
    ...packagingMeasures(deals),
    ...coldMeasures(data, asOf, filters),
    ...psuMeasures(data, asOf),
  };
  return [...data.bets]
    .sort((a, b) => a.rank - b.rank)
    .map((bet) => {
      const used = [bet.kpi, ...[bet.scale_rule, bet.change_rule, bet.stop_rule]
        .flatMap((r) => r.any.flat().map((c) => c.metric))];
      const auto = betStatus(bet, measures);
      // An override only shows from the day it was made.
      const override = bet.status && bet.status_set_at && isOnOrBefore(bet.status_set_at, asOf)
        ? { status: bet.status, note: bet.status_note }
        : null;
      return {
        id: bet.id,
        name: bet.name,
        rank: bet.rank,
        kpi: bet.kpi,
        value: measures[bet.kpi] ?? null,
        measures: Object.fromEntries(used.map((key) => [key, measures[key] ?? null])),
        autoStatus: auto,
        override,
        status: override?.status ?? auto,
        simulated: SIMULATED_BETS.has(bet.id),
        rules: { scale: bet.scale_rule, change: bet.change_rule, stop: bet.stop_rule },
      };
    });
}
