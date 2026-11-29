// Enrichment values. None of this is in the source data; everything here is simulated.
import { latestTimestamp } from "../lib/clock";
import { addDays, istDate, toIstTimestamp } from "../lib/dates";
import { DEFAULT_BETS, DEFAULT_SETTINGS } from "../lib/defaults";
import { fitScore } from "../lib/metrics";
import type {
  Dataset, Opportunity, OpportunityVersion, PackageTier, PsuVisit, SettingRow,
  SourceData, SourceOpportunity,
} from "../lib/types";

const SEED = 2025;
const DAY_MS = 86_400_000;

// mulberry32: small, seedable and the same on every machine.
function createRandom(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Random = () => number;

const between = (random: Random, low: number, high: number) =>
  low + Math.floor(random() * (high - low + 1));

const byId = <T>(rows: T[], id: (row: T) => string) =>
  [...rows].sort((a, b) => id(a).localeCompare(id(b)));

function tierFor(value: number): PackageTier {
  if (value >= 150_000) return "title";
  if (value >= 100_000) return "associate";
  if (value >= 50_000) return "category";
  return "micro";
}

function enrichOpportunity(
  opportunity: SourceOpportunity,
  versions: OpportunityVersion[],
  clockEnd: number,
  random: Random,
): Opportunity {
  const ordered = [...versions].sort((a, b) => Date.parse(a.effective_at) - Date.parse(b.effective_at));
  const latest = ordered.at(-1);
  const proposed = latest?.proposed_value_inr ?? ordered.findLast((v) => v.proposed_value_inr)?.proposed_value_inr;
  const result: Opportunity = {
    ...opportunity,
    payment_status: "none",
    amount_received_inr: 0,
    due_date: null,
    first_payment_at: null,
    package_tier: proposed ? tierFor(proposed) : null,
    agreed_50_advance: false,
  };
  if (latest?.stage !== "partner_confirmed" || opportunity.support_type !== "cash") return result;

  const value = latest.confirmed_value_inr ?? 0;
  const confirmedAt = Date.parse(ordered.find((v) => v.stage === "partner_confirmed")!.effective_at);
  const agreed = random() < 0.5;
  const paidAt = confirmedAt + between(random, 2, 20) * DAY_MS;
  const roll = random();
  const invoiced: Opportunity = {
    ...result,
    agreed_50_advance: agreed,
    payment_status: "invoiced",
    due_date: addDays(istDate(confirmedAt), 14),
  };
  // A payment can't be dated after the last record in the data.
  if (paidAt > clockEnd || roll > 0.85) return invoiced;

  const full = roll < 0.6;
  return {
    ...invoiced,
    payment_status: full ? "paid" : "part_paid",
    amount_received_inr: full ? value : value / 2,
    first_payment_at: toIstTimestamp(paidAt),
  };
}

const CAMPAIGN_BUDGETS: Record<string, number> = {
  email: 5_000, linkedin: 8_000, introduction: 15_000, web_inbound: 3_000,
};

const PSU_VISITS: PsuVisit[] = [
  ["PSU01", "PSU office A (simulated)", "2025-02-18", true, false],
  ["PSU02", "PSU office B (simulated)", "2025-02-27", false, false],
  ["PSU03", "PSU office C (simulated)", "2025-03-11", true, true],
  ["PSU04", "PSU office D (simulated)", "2025-03-24", false, false],
].map(([id, office, date, requested, agreed]) => ({
  id: id as string,
  office: office as string,
  visited_at: `${date}T11:00:00+05:30`,
  proposal_requested: requested as boolean,
  advance_agreed: agreed as boolean,
}));

export function enrich(source: SourceData): Dataset {
  const random = createRandom(SEED);
  const clockEnd = latestTimestamp(source);

  const brands = byId(source.brands, (b) => b.brand_id).map((brand) => {
    const traits = {
      past_sponsor: random() < 0.15,
      launch_in_window: random() < 0.2,
      event_fit: between(random, 0, 3),
      sector: random() < 0.05 ? ("psu" as const) : ("private" as const),
    };
    return { ...brand, ...traits, fit_score: fitScore(traits) };
  });

  const sponsor_campaigns = byId(source.sponsor_campaigns, (c) => c.sponsor_campaign_id).map((campaign) => {
    const budget = CAMPAIGN_BUDGETS[campaign.channel] ?? 5_000;
    return {
      ...campaign,
      budget_inr: budget,
      spent_inr: Math.round((budget * between(random, 60, 100)) / 100),
      status: "active" as const,
    };
  });

  const partner_opportunities = byId(source.partner_opportunities, (o) => o.opportunity_id).map((o) =>
    enrichOpportunity(
      o,
      source.opportunity_history.filter((v) => v.opportunity_id === o.opportunity_id),
      clockEnd,
      random,
    ),
  );

  return {
    ...source,
    brands,
    sponsor_campaigns,
    partner_opportunities,
    tasks: [],
    settings: Object.entries(DEFAULT_SETTINGS).map(([key, value]) => ({ key, value }) as SettingRow),
    bets: DEFAULT_BETS,
    psu_visits: PSU_VISITS,
  };
}
