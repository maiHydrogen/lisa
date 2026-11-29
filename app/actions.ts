"use server";

import { revalidatePath } from "next/cache";
import { stampNow } from "@/lib/clock";
import { loadDataset } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase";
import type { Dataset } from "@/lib/types";
import { updateBrand } from "@/lib/writes/brands";
import { saveCampaign } from "@/lib/writes/campaigns";
import { createDeal, updateDeal, updatePayment } from "@/lib/writes/deals";
import type { Input } from "@/lib/writes/input";
import { applyToDb, type Op } from "@/lib/writes/ops";
import { overrideBet, updateSettings, updateThresholds } from "@/lib/writes/strategy";
import { addTask, editTask, moveTask } from "@/lib/writes/tasks";

export type ActionResult = { ok: true; stamp: string } | { ok: false; error: string };

// Errors are returned, not thrown: production builds hide thrown messages from the browser.
async function write(build: (data: Dataset, stamp: string) => Op[]): Promise<ActionResult> {
  try {
    const db = createAdminClient();
    // Always read fresh, so the stamp and the previous version are current.
    const data = await loadDataset(db);
    const stamp = stampNow(data);
    await applyToDb(db, build(data, stamp));
    revalidatePath("/", "layout");
    return { ok: true, stamp };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "The change was not saved" };
  }
}

export async function saveCampaignAction(id: string | null, input: Input) {
  return write((data, stamp) => saveCampaign(data, stamp, id, input));
}
export async function createDealAction(input: Input) {
  return write((data, stamp) => createDeal(data, stamp, input));
}
export async function updateDealAction(id: string, input: Input) {
  return write((data, stamp) => updateDeal(data, stamp, id, input));
}
export async function updatePaymentAction(id: string, input: Input) {
  return write((data, stamp) => updatePayment(data, stamp, id, input));
}
export async function updateBrandAction(id: string, input: Input) {
  return write((data) => updateBrand(data, id, input));
}
export async function addTaskAction(input: Input) {
  return write((data, stamp) => addTask(data, stamp, input));
}
export async function editTaskAction(id: string, input: Input) {
  return write((data) => editTask(data, id, input));
}
export async function moveTaskAction(id: string, input: Input) {
  return write((data) => moveTask(data, id, input));
}
export async function overrideBetAction(id: string, input: Input) {
  return write((data, stamp) => overrideBet(data, stamp, id, input));
}
export async function updateThresholdsAction(id: string, input: Input) {
  return write((data) => updateThresholds(data, id, input));
}
export async function updateSettingsAction(input: Input) {
  return write((data) => updateSettings(data, input));
}
