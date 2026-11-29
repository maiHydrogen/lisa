// A write is a short list of operations, so the same logic runs on the database or in memory.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Dataset } from "../types";

type Row = Record<string, unknown>;

export type Op =
  | { type: "insert"; table: keyof Dataset; key: string; row: Row }
  | { type: "update"; table: keyof Dataset; key: string; id: string; values: Row };

export const insert = (table: keyof Dataset, key: string, row: object): Op =>
  ({ type: "insert", table, key, row: row as Row });

export const update = (table: keyof Dataset, key: string, id: string, values: object): Op =>
  ({ type: "update", table, key, id, values: values as Row });

export async function applyToDb(db: SupabaseClient, ops: Op[]) {
  const inserted: Extract<Op, { type: "insert" }>[] = [];
  for (const op of ops) {
    const query = op.type === "insert"
      ? db.from(op.table).insert(op.row).select()
      : db.from(op.table).update(op.values).eq(op.key, op.id).select();
    const { data, error } = await query;
    if (error || !data?.length) {
      // There is no transaction here, so take back rows this write already added.
      for (const done of inserted.reverse()) {
        await db.from(done.table).delete().eq(done.key, done.row[done.key] as string);
      }
      throw new Error(`Saving to ${op.table} failed: ${error?.message ?? "no row changed"}`);
    }
    if (op.type === "insert") inserted.push(op);
  }
}

export function applyInMemory(data: Dataset, ops: Op[]) {
  for (const op of ops) {
    const rows = data[op.table] as unknown as Row[];
    if (op.type === "insert") rows.push({ ...op.row });
    else Object.assign(rows.find((r) => r[op.key] === op.id)!, op.values);
  }
}
