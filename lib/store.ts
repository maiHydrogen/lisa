// Bulk delete and insert, used by seed and reset.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Dataset } from "./types";

/** Parents before children, so inserts satisfy foreign keys. Delete in reverse. */
export const TABLES: { name: keyof Dataset; key: string }[] = [
  { name: "event", key: "event_name" },
  { name: "targets", key: "effective_at" },
  { name: "brands", key: "brand_id" },
  { name: "sponsor_campaigns", key: "sponsor_campaign_id" },
  { name: "sponsor_contacts", key: "contact_id" },
  { name: "sponsor_interactions", key: "interaction_id" },
  { name: "brand_qualification", key: "history_id" },
  { name: "partner_opportunities", key: "opportunity_id" },
  { name: "opportunity_history", key: "history_id" },
  { name: "sponsor_activations", key: "activation_id" },
  { name: "settings", key: "key" },
  { name: "bets", key: "id" },
  { name: "psu_visits", key: "id" },
  { name: "tasks", key: "id" },
];

const CHUNK = 500;

export async function deleteAll(db: SupabaseClient) {
  for (const { name, key } of [...TABLES].reverse()) {
    // PostgREST refuses a delete without a filter; every row has a non-null key.
    const { error } = await db.from(name).delete().not(key, "is", null);
    if (error) throw new Error(`Delete from ${name} failed: ${error.message}`);
  }
}

export async function insertAll(db: SupabaseClient, data: Dataset) {
  for (const { name } of TABLES) {
    const rows: object[] = data[name];
    for (let start = 0; start < rows.length; start += CHUNK) {
      const { error } = await db.from(name).insert(rows.slice(start, start + CHUNK));
      if (error) throw new Error(`Insert into ${name} failed: ${error.message}`);
    }
    console.log(`${name}: ${rows.length}`);
  }
}
