// Reads tool arguments written by the model. Bad values are errors that list the choices,
// so the model can correct itself instead of getting a silently unfiltered answer.
import { defaultAsOf } from "../clock";
import { teamMembers, type Filters } from "../metrics";
import type { Dataset } from "../types";
import { date } from "../writes/input";

export type Args = Record<string, unknown>;

export function optionalString(args: Args, key: string) {
  const value = args[key];
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value !== "string") throw new Error(`${key} must be text`);
  return value.trim();
}

export function requiredString(args: Args, key: string) {
  const value = optionalString(args, key);
  if (!value) throw new Error(`${key} is required`);
  return value;
}

export function choice<T extends string>(args: Args, key: string, allowed: readonly T[], fallback: T): T {
  const value = (optionalString(args, key) ?? fallback) as T;
  if (!allowed.includes(value)) throw new Error(`${key} must be one of: ${allowed.join(", ")}`);
  return value;
}

export function limit(args: Args, fallback = 15, max = 50) {
  if (args.limit === undefined || args.limit === null) return fallback;
  const value = Number(args.limit);
  if (!Number.isInteger(value) || value < 1) throw new Error("limit must be a whole number of 1 or more");
  return Math.min(value, max);
}

/** Matches an ID or a name, ignoring case. */
export function resolve(value: string, entries: [id: string, name: string][], label: string) {
  const wanted = value.toLowerCase();
  const exact = entries.find(([id, name]) => id.toLowerCase() === wanted || name.toLowerCase() === wanted);
  // "Riya" or "linkedin" is enough when only one entry has that word.
  const partial = entries.filter(([, name]) => name.toLowerCase().split(/\s+/).includes(wanted));
  const hit = exact ?? (partial.length === 1 ? partial[0] : undefined);
  if (!hit) {
    throw new Error(`Unknown ${label} "${value}". Choose from: ${entries.map(([id, name]) =>
      (id === name ? id : `${id} (${name})`)).join(", ")}`);
  }
  return hit[0];
}

export const campaignEntries = (data: Dataset): [string, string][] =>
  data.sponsor_campaigns.map((c) => [c.sponsor_campaign_id, c.campaign_name]);

export const industryNames = (data: Dataset) => [...new Set(data.brands.map((b) => b.industry))].sort();

export function readView(data: Dataset, args: Args) {
  const requested = optionalString(args, "as_of");
  const asOf = requested ? date({ as_of: requested }, "as_of", "as_of") : defaultAsOf(data);
  const filters: Filters = {};
  const campaign = optionalString(args, "campaign");
  const owner = optionalString(args, "owner");
  const industry = optionalString(args, "industry");
  if (campaign) filters.campaign = resolve(campaign, campaignEntries(data), "campaign");
  if (owner) filters.owner = resolve(owner, [...teamMembers(data)], "owner");
  if (industry) {
    filters.industry = resolve(industry, industryNames(data).map((n) => [n, n]), "industry");
  }
  return { asOf, filters };
}
