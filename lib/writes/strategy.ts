// Bet overrides, bet thresholds and the strategy constants.
import { DEFAULT_SETTINGS } from "../defaults";
import type { Bet, Dataset, ProjectionDrivers, Rule, Settings, Stage } from "../types";
import { fail, find, number, oneOf, text, type Input } from "./input";
import { update, type Op } from "./ops";

export const WEIGHTED_STAGES: Stage[] = [
  "prospecting", "contacted", "proposal_sent", "negotiating", "partner_confirmed",
];
export const RATE_DRIVERS: (keyof ProjectionDrivers)[] = [
  "warm_close_rate", "cold_close_rate", "cash_share", "collected_pre_fest_rate", "psu_advance_rate",
];
export const RULE_KEYS = ["scale_rule", "change_rule", "stop_rule"] as const;

export function overrideBet(data: Dataset, stamp: string, id: string, input: Input): Op[] {
  find(data.bets, (b) => b.id === id, "Bet");
  const choice = oneOf(input, "status", "Status", ["auto", "scale", "hold", "change", "stop"] as const);
  const values = choice === "auto"
    ? { status: null, status_note: null, status_set_at: null }
    : { status: choice, status_note: text(input, "note", "Note", 500), status_set_at: stamp };
  return [update("bets", "id", id, values)];
}

/** Field names look like scale_rule.text and scale_rule.0.1 (group, condition). */
export function updateThresholds(data: Dataset, id: string, input: Input): Op[] {
  const bet: Bet = find(data.bets, (b) => b.id === id, "Bet");
  const values = Object.fromEntries(RULE_KEYS.map((key) => {
    const rule: Rule = {
      text: text(input, `${key}.text`, "Rule description", 300),
      any: bet[key].any.map((group, g) => group.map((condition, c) => ({
        ...condition,
        value: number(input, `${key}.${g}.${c}`, condition.metric, { whole: false }),
      }))),
    };
    return [key, rule];
  }));
  return [update("bets", "id", id, values)];
}

function drivers(input: Input, prefix: "projection_base" | "projection_stretch"): ProjectionDrivers {
  const names = Object.keys(DEFAULT_SETTINGS[prefix]) as (keyof ProjectionDrivers)[];
  return Object.fromEntries(names.map((name) => [
    name,
    number(input, `${prefix}.${name}`, name.replace(/_/g, " "),
      { max: RATE_DRIVERS.includes(name) ? 1 : 1e9, whole: false }),
  ])) as ProjectionDrivers;
}

export function updateSettings(data: Dataset, input: Input): Op[] {
  const needsTask = number(input, "needs_task_days", "Days before a task is needed", { min: 1, max: 365 });
  const escalate = number(input, "escalate_days", "Days before escalation", { min: 1, max: 365 });
  if (escalate <= needsTask) fail("Escalation days must be more than task days");

  const weights = { ...DEFAULT_SETTINGS.stage_weights };
  for (const stage of WEIGHTED_STAGES) {
    weights[stage] = number(input, `weight.${stage}`, `Weight for ${stage}`, { max: 1, whole: false });
  }
  const next: Settings = {
    base_target_inr: number(input, "base_target_inr", "Base target", { min: 1 }),
    stretch_target_inr: number(input, "stretch_target_inr", "Stretch target", { min: 1 }),
    stage_weights: weights,
    stale_rule: { needs_task_days: needsTask, escalate_days: escalate },
    projection_base: drivers(input, "projection_base"),
    projection_stretch: drivers(input, "projection_stretch"),
  };
  if (next.stretch_target_inr < next.base_target_inr) fail("Stretch target is below the base target");

  return Object.entries(next).map(([key, value]) => {
    find(data.settings, (s) => s.key === key, `Setting ${key}`);
    return update("settings", "key", key, { value });
  });
}
