// Tools the copilot may call. All read-only: draft_task returns a draft and saves nothing.
import {
  activations, betMetrics, campaignTable, cashSummary, dealRows, festContext, funnel, getSetting,
  nextSeasonPlan, ownerLoad, projection, stageConversion, staleDeals, taskBoard, targetsVsActuals,
  teamMembers, weightedPipeline, type Filters,
} from "../metrics";
import type { Dataset } from "../types";
import { STAGES } from "../writes/deals";
import { TASK_STATUSES, taskFields } from "../writes/tasks";
import {
  campaignEntries, choice, industryNames, limit, optionalString, readView, requiredString, resolve,
  type Args,
} from "./args";
import { evaluate } from "./calculate";
import {
  DEFINITIONS, ENRICHMENT_FIELDS, KNOWN_GAPS, SIMULATED_FIELDS, SOURCE_FIELDS,
} from "./dictionary";

export type Loader = () => Promise<Dataset>;

export type Basis = {
  as_of: string | null;
  filters: Filters;
  row_count: number;
  uses_enrichment: boolean;
  uses_simulated: boolean;
};

type View = { asOf: string; filters: Filters };

function basis(view: View | null, rowCount: number, used: { enrichment?: boolean; simulated?: boolean } = {}): Basis {
  return {
    as_of: view?.asOf ?? null,
    filters: view?.filters ?? {},
    row_count: rowCount,
    // Simulated fields are all enrichment too.
    uses_enrichment: Boolean(used.enrichment || used.simulated),
    uses_simulated: Boolean(used.simulated),
  };
}

const RATIO_NOTE = "Ratios compare each stage with the previous one. They are not cohort conversion.";
const ATTRIBUTION_NOTE = "Attribution is observational. Brands can appear in several campaigns.";

function funnelTool(data: Dataset, args: Args) {
  const view = readView(data, args);
  const counts = funnel(data, view.asOf, view.filters);
  const cash = cashSummary(data, view.asOf, view.filters);
  const stages = stageConversion(data, view.asOf, view.filters)
    .map((s) => ({ stage: s.stage, count: s.count, ratio_to_previous_stage: s.ratioToPrevious }));
  return {
    stages,
    brands_in_list: counts.brands,
    brands_positive_reply: counts.positive,
    brands_with_meeting: counts.meetings,
    confirmed_value_inr: counts.confirmedValue,
    average_confirmed_value_inr: counts.avgConfirmedValue,
    confirmed_cash: { deals: cash.cashDeals, value_inr: cash.cash },
    confirmed_in_kind: { deals: cash.inKindDeals, value_inr: cash.inKind },
    note: `${RATIO_NOTE} Confirmed value is reported, not bank receipts.`,
    basis: basis(view, stages.length),
  };
}

function campaignResult(view: View, rows: ReturnType<typeof campaignTable>) {
  return {
    campaigns: rows,
    note: `${ATTRIBUTION_NOTE} Money is in rupees. status, budget, spent and cost fields are simulated and spend has no dates.`,
    basis: basis(view, rows.length, { simulated: true }),
  };
}

function campaignPerformanceTool(data: Dataset, args: Args) {
  const view = readView(data, args);
  return campaignResult(view, campaignTable(data, view.asOf, view.filters));
}

function compareCampaignsTool(data: Dataset, args: Args) {
  const view = readView(data, { ...args, campaign: undefined });
  const wanted = args.campaigns;
  if (!Array.isArray(wanted) || wanted.length < 2) throw new Error("campaigns needs at least two IDs or names");
  const ids = new Set(wanted.map((w) => resolve(String(w), campaignEntries(data), "campaign")));
  if (ids.size < 2) throw new Error("campaigns needs two different campaigns");
  return campaignResult(view, campaignTable(data, view.asOf, view.filters).filter((r) => ids.has(r.id)));
}

const SORTS = ["proposed_value", "confirmed_value", "days_since_update", "brand"] as const;

function compactDeal(d: ReturnType<typeof dealRows>[number]) {
  return {
    id: d.id,
    brand: d.brand,
    stage: d.stage,
    owner: d.owner,
    proposed_value_inr: d.proposed,
    confirmed_value_inr: d.confirmed,
    days_since_update: d.daysSinceUpdate,
  };
}

function listOpportunitiesTool(data: Dataset, args: Args) {
  const view = readView(data, args);
  const stage = choice(args, "stage", ["any", "open", ...STAGES], "any");
  const sortBy = choice(args, "sort_by", SORTS, "proposed_value");
  const direction = choice(args, "direction", ["asc", "desc"], sortBy === "brand" ? "asc" : "desc");
  const value = {
    proposed_value: (d: ReturnType<typeof dealRows>[number]) => d.proposed,
    confirmed_value: (d: ReturnType<typeof dealRows>[number]) => d.confirmed,
    days_since_update: (d: ReturnType<typeof dealRows>[number]) => d.daysSinceUpdate,
    brand: () => 0,
  }[sortBy];
  const sign = direction === "asc" ? 1 : -1;
  const matching = dealRows(data, view.asOf, view.filters)
    .filter((d) => stage === "any" || (stage === "open" ? d.open : d.stage === stage))
    .sort((a, b) => sign * (sortBy === "brand" ? a.brand.localeCompare(b.brand) : value(a) - value(b)) ||
      a.id.localeCompare(b.id));
  const rows = matching.slice(0, limit(args)).map(compactDeal);
  return {
    opportunities: rows,
    // Totals cover every matching deal, not only the rows listed.
    total_matching: matching.length,
    total_proposed_value_inr: matching.reduce((total, d) => total + d.proposed, 0),
    total_confirmed_value_inr: matching.reduce((total, d) => total + d.confirmed, 0),
    basis: basis(view, rows.length),
  };
}

function staleDealsTool(data: Dataset, args: Args) {
  const view = readView(data, args);
  const stale = staleDeals(data, view.asOf, view.filters);
  const rows = stale.slice(0, limit(args)).map((d) => ({
    id: d.id, brand: d.brand, stage: d.stage, owner: d.owner, proposed_value_inr: d.proposed,
    days_since_update: d.daysSinceUpdate, action: d.action,
  }));
  return {
    deals: rows,
    // Totals cover every stale deal, not only the rows listed.
    total_matching: stale.length,
    total_proposed_value_inr: stale.reduce((total, d) => total + d.proposed, 0),
    close_or_escalate_count: stale.filter((d) => d.action === "close_or_escalate").length,
    rule: getSetting(data, "stale_rule"),
    basis: basis(view, rows.length),
  };
}

function ownerLoadTool(data: Dataset, args: Args) {
  const view = readView(data, args);
  const owners = ownerLoad(data, view.asOf, view.filters)
    .map((o) => ({
      owner: o.owner,
      opportunities: o.opportunities,
      open_deals: o.open,
      open_proposed_value_inr: o.openValue,
      confirmed_deals: o.confirmed,
      open_tasks: o.openTasks,
      overdue_tasks: o.overdueTasks,
    }))
    .sort((a, b) => b.open_proposed_value_inr - a.open_proposed_value_inr);
  return {
    owners,
    note: "Deals count under their latest owner. Task status is the current one.",
    basis: basis(view, owners.length),
  };
}

function targetsTool(data: Dataset, args: Args) {
  const view = readView(data, args);
  const result = targetsVsActuals(data, view.asOf, view.filters);
  return {
    current_season_targets: result,
    next_season_cash_plan: nextSeasonPlan(data),
    pace: projection(data, view.asOf, view.filters).runRate,
    fest: festContext(data, view.asOf),
    note: "Current targets are counts and apply to the whole team, so filters change actuals only. The cash plan is next season's, not a 2025 target, and ignores as_of and filters. Pace uses reported confirmed cash.",
    basis: basis(view, result ? 2 : 0),
  };
}

function coverageTool(data: Dataset, args: Args) {
  const view = readView(data, args);
  const pipeline = weightedPipeline(data, view.asOf, view.filters);
  const cash = cashSummary(data, view.asOf, view.filters);
  return {
    weighted_pipeline_inr: pipeline.weighted,
    by_stage: pipeline.byStage,
    stage_weights: getSetting(data, "stage_weights"),
    next_season_base_target_inr: getSetting(data, "base_target_inr"),
    still_to_collect_inr: pipeline.stillToCollect,
    coverage_ratio: pipeline.coverage,
    confirmed_cash_inr: cash.cash,
    collected_cash_inr_simulated: cash.collected,
    outstanding_cash_inr_simulated: cash.outstanding,
    unpaid_deals_simulated: cash.unpaid.slice(0, limit(args)),
    unpaid_deals_total: cash.unpaid.length,
    note: "Coverage is weighted open pipeline over the next-season base target minus simulated collections. Stage weights are judgment calls.",
    basis: basis(view, pipeline.byStage.length, { simulated: true }),
  };
}

function betsTool(data: Dataset, args: Args) {
  const view = readView(data, args);
  // Rule texts carry the thresholds; the condition objects would only repeat them.
  const bets = betMetrics(data, view.asOf, view.filters).map((b) => ({
    id: b.id, name: b.name, kpi: b.kpi, value: b.value, measures: b.measures,
    status: b.status, autoStatus: b.autoStatus, override: b.override, simulated: b.simulated,
    rules: { scale: b.rules.scale.text, change: b.rules.change.text, stop: b.rules.stop.text },
  }));
  return {
    bets,
    note: "status is the team's override if there is one, otherwise autoStatus. Bets marked simulated rest on simulated data.",
    basis: basis(view, bets.length, { simulated: bets.some((b) => b.simulated) }),
  };
}

function activationsTool(data: Dataset, args: Args) {
  const view = readView(data, args);
  const rows = activations(data, view.asOf, view.filters).map((a) => ({
    brand: a.brand_name, opportunity_id: a.opportunity_id, stage: a.stage,
    attendee_campaign: a.attendee_campaign_name, note: a.activation_note,
  }));
  return { activations: rows, basis: basis(view, rows.length) };
}

function listTasksTool(data: Dataset, args: Args) {
  const view = readView(data, args);
  const status = choice(args, "status", ["any", ...TASK_STATUSES], "any");
  const overdueOnly = args.overdue_only === true;
  const matching = taskBoard(data, view.asOf, view.filters)
    .filter((t) => (status === "any" || t.status === status) && (!overdueOnly || t.overdue));
  const rows = matching.slice(0, limit(args)).map((t) => ({
    id: t.id, title: t.title, owner: t.owner, due_date: t.due_date, status: t.status,
    overdue: t.overdue, linked_to: t.linkLabel, source: t.source,
  }));
  return {
    tasks: rows,
    total_matching: matching.length,
    note: "Task status is the current one. Tasks keep no history.",
    basis: basis(view, rows.length),
  };
}

function dictionaryTool(data: Dataset) {
  const view = readView(data, {});
  return {
    source_fields: SOURCE_FIELDS,
    enrichment_fields: ENRICHMENT_FIELDS,
    simulated_fields: SIMULATED_FIELDS,
    known_gaps: KNOWN_GAPS,
    definitions: DEFINITIONS,
    fest: festContext(data, view.asOf),
    campaigns: campaignEntries(data).map(([id, name]) => ({ id, name })),
    owners: [...teamMembers(data)].map(([id, name]) => ({ id, name })),
    industries: industryNames(data),
    basis: basis(view, 0),
  };
}

function calculateTool(_data: Dataset, args: Args) {
  const expression = requiredString(args, "expression");
  return { expression, result: evaluate(expression), basis: basis(null, 1) };
}

function draftTaskTool(data: Dataset, args: Args) {
  const link = optionalString(args, "link");
  const ownerId = resolve(requiredString(args, "owner"), [...teamMembers(data)], "owner");
  const input = {
    title: requiredString(args, "title"),
    owner: teamMembers(data).get(ownerId)!,
    due_date: requiredString(args, "due_date"),
    link,
  };
  // Same checks as saving, so a draft the user sees can be confirmed.
  const { title, owner, due_date } = taskFields(data, input);
  return {
    draft: { title, owner, due_date, link: link ?? "" },
    saved: false,
    note: "Nothing has been saved. The user must press Confirm to create this task.",
    basis: basis(readView(data, {}), 1),
  };
}

const TOOLS = {
  get_funnel: funnelTool,
  get_campaign_performance: campaignPerformanceTool,
  compare_campaigns: compareCampaignsTool,
  list_opportunities: listOpportunitiesTool,
  get_stale_deals: staleDealsTool,
  get_owner_load: ownerLoadTool,
  get_targets_vs_actuals: targetsTool,
  get_pipeline_coverage: coverageTool,
  get_bets_status: betsTool,
  get_activations: activationsTool,
  list_tasks: listTasksTool,
  get_data_dictionary: dictionaryTool,
  calculate: calculateTool,
  draft_task: draftTaskTool,
};

export type ToolName = keyof typeof TOOLS;
export type Tools = {
  [Name in ToolName]: (args?: Args) => Promise<ReturnType<(typeof TOOLS)[Name]>>;
};

export const TOOL_NAMES = Object.keys(TOOLS) as ToolName[];

export function createTools(load: Loader): Tools {
  return Object.fromEntries(
    Object.entries(TOOLS).map(([name, tool]) => [name, async (args: Args = {}) => tool(await load(), args)]),
  ) as Tools;
}

/** The result is shaped for a Gemini functionResponse: `output` on success, `error` on failure. */
export async function runTool(
  tools: Tools, name: string, args: Args = {},
): Promise<{ output: Record<string, unknown> } | { error: string }> {
  if (!Object.hasOwn(tools, name)) return { error: `There is no tool called ${name}` };
  try {
    return { output: await tools[name as ToolName](args) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "The tool failed" };
  }
}
