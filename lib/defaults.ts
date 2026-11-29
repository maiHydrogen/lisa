// Starting strategy constants. The live values are rows in `settings` and `bets`.
import type { Bet, Condition, Rule, Settings } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  base_target_inr: 2_670_000,
  stretch_target_inr: 6_080_000,
  stage_weights: {
    prospecting: 0.1, contacted: 0.2, proposal_sent: 0.4, negotiating: 0.6,
    partner_confirmed: 1, lost: 0, withdrawn: 0,
  },
  stale_rule: { needs_task_days: 14, escalate_days: 21 },
  projection_base: {
    warm_brands: 60, warm_close_rate: 0.45, cold_brands: 100, cold_close_rate: 0.05,
    avg_deal_inr: 98_000, cash_share: 0.89, collected_pre_fest_rate: 0.85,
    micro_count: 10, micro_value_inr: 30_000,
    psu_deals: 0, psu_value_inr: 150_000, psu_advance_rate: 0.25,
  },
  projection_stretch: {
    warm_brands: 90, warm_close_rate: 0.5, cold_brands: 100, cold_close_rate: 0.08,
    avg_deal_inr: 110_000, cash_share: 0.92, collected_pre_fest_rate: 0.92,
    micro_count: 25, micro_value_inr: 40_000,
    psu_deals: 4, psu_value_inr: 150_000, psu_advance_rate: 0.25,
  },
};

const when = (metric: string, op: Condition["op"], value: number): Condition => ({ metric, op, value });
const rule = (text: string, ...any: Condition[][]): Rule => ({ text, any });

type BetDefinition = Omit<Bet, "status" | "status_note" | "status_set_at">;

const DEFINITIONS: BetDefinition[] = [
  {
    id: "warm_intro", name: "Warm-intro engine", rank: 1, kpi: "warm_intros_per_week",
    scale_rule: rule("6 or more intros a week and at least 50% qualify",
      [when("warm_intros_per_week", ">=", 6), when("intro_qualify_rate", ">=", 0.5)]),
    change_rule: rule(
      "Under 3 a week by week 3: add a stage shoutout perk, convener outreach, double the alumni list",
      [when("warm_intros_per_week", "<", 3), when("weeks_elapsed", ">=", 3)]),
    stop_rule: rule("Never stop. Audit sources if under 25% of 20 intros sign"),
  },
  {
    id: "cash_first", name: "Cash-first collection", rank: 2, kpi: "advance_agree_rate",
    scale_rule: rule("60% or more pay within 7 days: make the 50% advance mandatory",
      [when("paid_within_7d_rate", ">=", 0.6)]),
    change_rule: rule("Median over 14 days to first payment: send the kit at proposal stage",
      [when("median_days_to_first_payment", ">", 14)]),
    stop_rule: rule("Micro page under 5 sales by week 4. Escalate anything unpaid for 14 days",
      [when("weeks_elapsed", ">=", 4), when("micro_package_sales", "<", 5)]),
  },
  {
    id: "packaging", name: "Packaging and pricing", rank: 3, kpi: "first15_signed_rate",
    scale_rule: rule("50% or more of the first 15 proposals sign: raise the Title tier 10%",
      [when("first15_proposals", ">=", 15), when("first15_signed_rate", ">=", 0.5)]),
    change_rule: rule(
      "Under 35% sign, or 3 price rejections (tracked by hand): cut 10% or unbundle add-ons",
      [when("first15_proposals", ">=", 15), when("first15_signed_rate", "<", 0.35)]),
    stop_rule: rule("Exclusivity blocks 2 deals with no premium (tracked by hand)"),
  },
  {
    id: "fit_targeting", name: "Fit-scored targeting", rank: 4, kpi: "cold_negotiating_per_25",
    scale_rule: rule("2 or more reach negotiation per 25 cold brands",
      [when("cold_negotiating_per_25", ">=", 2)]),
    change_rule: rule("Replies but no proposals: find a warm intro to the same brand",
      [when("cold_replied", ">", 0), when("cold_with_proposal", "==", 0)]),
    stop_rule: rule("Under 2 in negotiation after 50 cold brands: move hours to the warm-intro engine",
      [when("cold_brands", ">=", 50), when("cold_negotiating", "<", 2)]),
  },
  {
    id: "psu_csr", name: "PSU in-person CSR track", rank: 5, kpi: "psu_proposal_rate",
    scale_rule: rule("2 or more of the first 5 visits ask for a proposal and agree a 25% advance",
      [when("psu_converted_first5", ">=", 2)]),
    change_rule: rule("Interest but slow: pitch Rs 50K CSR line items",
      [when("psu_proposal_requests", ">=", 1), when("psu_visits", ">=", 5),
        when("psu_converted_first5", "<", 2)]),
    stop_rule: rule("None of the first 5 visits convert",
      [when("psu_visits", ">=", 5), when("psu_converted_first5", "==", 0)]),
  },
];

export const DEFAULT_BETS: Bet[] = DEFINITIONS.map((bet) => ({
  ...bet, status: null, status_note: null, status_set_at: null,
}));
