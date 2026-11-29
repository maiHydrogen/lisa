// Server-only loader. Reads every table into the shape the metric functions take.
import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import { TABLES } from "./store";
import { createAdminClient } from "./supabase";
import type { Dataset } from "./types";

// PostgREST returns at most 1000 rows per select.
const PAGE = 1000;

async function loadTable(db: SupabaseClient, table: string, key: string) {
  const rows: unknown[] = [];
  for (let from = 0; ; from += PAGE) {
    // A fixed order keeps pages from overlapping or skipping rows.
    const { data, error } = await db.from(table).select("*").order(key).range(from, from + PAGE - 1);
    if (error) throw new Error(`Loading ${table} failed: ${error.message}`);
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

export async function loadDataset(db: SupabaseClient): Promise<Dataset> {
  const entries = await Promise.all(
    TABLES.map(async ({ name, key }) => [name, await loadTable(db, name, key)] as const),
  );
  const data = Object.fromEntries(entries) as unknown as Dataset;
  if (!data.event.length) throw new Error("The database is empty. Run: npm run db:seed");
  return data;
}

/** One load per request, shared by the layout and the page. */
export const getDataset = cache(() => loadDataset(createAdminClient()));
