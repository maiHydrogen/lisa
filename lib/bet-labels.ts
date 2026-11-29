// How each bet measure is named and shown. The numbers come from betMetrics.
import { percent } from "./format";

type Kind = "count" | "rate" | "decimal";

const MEASURES: Record<string, [string, Kind]> = {
  warm_intros_per_week: ["Warm intros per week", "decimal"],
  intro_qualify_rate: ["Intro brands now qualified", "rate"],
  weeks_elapsed: ["Weeks elapsed", "decimal"],
  advance_agree_rate: ["Confirmed cash deals agreeing to a 50% advance", "rate"],
  paid_within_7d_rate: ["Paid within 7 days", "rate"],
  median_days_to_first_payment: ["Median days to first payment", "decimal"],
  micro_package_sales: ["Micro package sales", "count"],
  first15_proposals: ["Proposals in the first 15", "count"],
  first15_signed_rate: ["First 15 proposals signed", "rate"],
  cold_negotiating_per_25: ["Reached negotiation per 25 cold brands", "decimal"],
  cold_brands: ["Cold-only brands", "count"],
  cold_replied: ["Cold brands that replied", "count"],
  cold_with_proposal: ["Cold brands with a proposal", "count"],
  cold_negotiating: ["Cold brands that reached negotiation", "count"],
  psu_proposal_rate: ["PSU proposal requests per visit", "decimal"],
  psu_visits: ["PSU visits", "count"],
  psu_proposal_requests: ["PSU proposal requests", "count"],
  psu_converted_first5: ["Of the first 5 visits, asked and agreed an advance", "count"],
};

export const measureLabel = (key: string) => MEASURES[key]?.[0] ?? key;

export function measureValue(key: string, value: number | null) {
  if (value === null) return "No data yet";
  const kind = MEASURES[key]?.[1] ?? "decimal";
  if (kind === "rate") return percent(value);
  return kind === "count" ? String(value) : String(Math.round(value * 10) / 10);
}
