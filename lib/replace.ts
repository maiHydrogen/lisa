// Swapping in a new dataset: imported workbooks and the demo reset.
import type { SupabaseClient } from "@supabase/supabase-js";
import { enrich } from "./enrich";
import { fitScore } from "./metrics";
import type { Dataset, Fixture, SourceData } from "./types";

const SOURCE_TABLES = [
  "event", "targets", "brands", "sponsor_contacts", "sponsor_campaigns", "sponsor_interactions",
  "brand_qualification", "partner_opportunities", "opportunity_history", "sponsor_activations",
] as const;

/** Enrichment for the new rows: IDs already in the app keep theirs, new IDs get seeded values. */
type Enriched = "brands" | "sponsor_campaigns" | "partner_opportunities";

export function mergeEnrichment(source: SourceData, current: Dataset): Omit<SourceData, Enriched> & Pick<Dataset, Enriched> {
  const seeded = enrich(source);
  const keep = <T, K extends keyof T>(rows: T[], existing: T[], key: K, fields: (keyof T)[]) => {
    const old = new Map(existing.map((row) => [row[key], row]));
    return rows.map((row) => {
      const before = old.get(row[key]);
      return before ? { ...row, ...Object.fromEntries(fields.map((f) => [f, before[f]])) } : row;
    });
  };
  const brands = keep(seeded.brands, current.brands, "brand_id",
    ["past_sponsor", "launch_in_window", "event_fit", "sector"])
    .map((b) => ({ ...b, fit_score: fitScore(b) }));
  return {
    ...source,
    brands,
    sponsor_campaigns: keep(seeded.sponsor_campaigns, current.sponsor_campaigns, "sponsor_campaign_id",
      ["budget_inr", "spent_inr", "status"]),
    partner_opportunities: keep(seeded.partner_opportunities, current.partner_opportunities, "opportunity_id",
      ["payment_status", "amount_received_inr", "due_date", "first_payment_at", "package_tier", "agreed_50_advance"]),
  };
}

const pick = (data: Dataset, tables: readonly (keyof Dataset)[]) =>
  Object.fromEntries(tables.map((t) => [t, data[t]]));

async function callReplace(db: SupabaseClient, source: object, appData: object | null) {
  const { error } = await db.rpc("replace_source_data", { source, app_data: appData });
  if (error) {
    const missing = /replace_source_data/.test(error.message) && /function|schema cache/i.test(error.message);
    throw new Error(missing
      ? "The database is missing replace_source_data. Run the latest supabase/schema.sql in the Supabase SQL editor."
      : `The database refused the data: ${error.message}`);
  }
}

/** Replaces the source tables only. Tasks, settings, bets and PSU visits stay. */
export async function replaceSource(db: SupabaseClient, data: Dataset) {
  await callReplace(db, pick(data, SOURCE_TABLES), null);
}

/** Puts every table back to the committed fixture. */
export async function resetToFixture(db: SupabaseClient, fixture: Fixture) {
  await callReplace(db, pick(fixture, SOURCE_TABLES), pick(fixture, ["tasks", "settings", "bets", "psu_visits"]));
}

/** Tasks whose linked deal or campaign is not in the new data. */
export function tasksLosingLinks(current: Dataset, next: SourceData) {
  const deals = new Set(next.partner_opportunities.map((o) => o.opportunity_id));
  const campaigns = new Set(next.sponsor_campaigns.map((c) => c.sponsor_campaign_id));
  return current.tasks.filter((t) =>
    (t.opportunity_id && !deals.has(t.opportunity_id)) || (t.campaign_id && !campaigns.has(t.campaign_id))).length;
}
