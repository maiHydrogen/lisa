// The snapshot date and filters live in the URL. This reads and validates them.
import { defaultAsOf } from "./clock";
import { teamMembers, type Filters } from "./metrics";
import type { Dataset } from "./types";

export type SearchParams = Record<string, string | string[] | undefined>;

export const VIEW_KEYS = ["asOf", "campaign", "owner", "industry"] as const;

type Option = { value: string; label: string };

export function filterOptions(data: Dataset) {
  const owners = teamMembers(data);
  const byLabel = (a: Option, b: Option) => a.label.localeCompare(b.label);
  return {
    campaign: data.sponsor_campaigns
      .map((c) => ({ value: c.sponsor_campaign_id, label: c.campaign_name })).sort(byLabel),
    owner: [...owners].map(([value, label]) => ({ value, label })).sort(byLabel),
    industry: [...new Set(data.brands.map((b) => b.industry))]
      .map((value) => ({ value, label: value })).sort(byLabel),
  };
}

function isDate(value: string) {
  const time = Date.parse(`${value}T00:00:00Z`);
  // Rejects dates that roll over, such as 2025-02-30.
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(time) &&
    new Date(time).toISOString().startsWith(value);
}

/** Anything missing or unrecognised falls back to the default. */
export function parseView(params: SearchParams, data: Dataset) {
  const one = (key: string) => {
    const value = params[key];
    return typeof value === "string" ? value : undefined;
  };
  const options = filterOptions(data);
  const filters: Filters = {};
  for (const key of ["campaign", "owner", "industry"] as const) {
    const value = one(key);
    if (value && options[key].some((o) => o.value === value)) filters[key] = value;
  }
  const asOf = one("asOf");
  return { asOf: asOf && isDate(asOf) ? asOf : defaultAsOf(data), filters };
}
