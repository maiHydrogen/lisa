// Saves a confirmed copilot draft. Only the UI's Confirm action may call this.
// It is not a copilot tool and must never be declared to the model.
import type { SupabaseClient } from "@supabase/supabase-js";
import { stampNow } from "./clock";
import { loadDataset } from "./data";
import { createAdminClient } from "./supabase";
import type { Input } from "./writes/input";
import { applyToDb, insert } from "./writes/ops";
import { newTask } from "./writes/tasks";

export type TaskDraft = { title: string; owner: string; due_date: string; link?: string };

export async function createTask(draft: TaskDraft, db: SupabaseClient = createAdminClient()) {
  const data = await loadDataset(db);
  const stamp = stampNow(data);
  // The draft comes back from the browser, so it is checked again.
  const task = newTask(data, stamp, draft as Input, "copilot");
  await applyToDb(db, [insert("tasks", "id", task)]);
  return { task, stamp };
}
