"use server";

import { revalidatePath } from "next/cache";
import { stampNow } from "@/lib/clock";
import fixture from "@/data/seed-fixture.json";
import { latestTimestamp } from "@/lib/clock";
import { toIstTimestamp } from "@/lib/dates";
import { loadDataset } from "@/lib/data";
import { parseWorkbook } from "@/lib/import";
import { mergeEnrichment, replaceSource, resetToFixture, tasksLosingLinks } from "@/lib/replace";
import { createAdminClient } from "@/lib/supabase";
import { createTask, type TaskDraft } from "@/lib/tasks";
import type { Dataset, Fixture } from "@/lib/types";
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

/** The copilot's Confirm button. The model itself can't reach this. */
export async function confirmDraftAction(draft: TaskDraft): Promise<ActionResult> {
  try {
    const { stamp } = await createTask(draft);
    revalidatePath("/", "layout");
    return { ok: true, stamp };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "The task was not saved" };
  }
}

export type ImportResult =
  | { ok: true; rows: Record<string, number>; duplicatesRemoved: Record<string, number>; newIds: number; tasksUnlinked: number }
  | { ok: false; error: string };

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const failure = (error: unknown, fallback: string) =>
  ({ ok: false as const, error: error instanceof Error ? error.message : fallback });

/** Restores every table, tasks included, to the committed demo data. */
export async function resetDemoAction(): Promise<ActionResult> {
  try {
    const data = fixture as unknown as Fixture;
    await resetToFixture(createAdminClient(), data);
    revalidatePath("/", "layout");
    return { ok: true, stamp: toIstTimestamp(latestTimestamp(data)) };
  } catch (error) {
    return failure(error, "The reset failed");
  }
}

/** Replaces the source tables from an uploaded workbook. Tasks, settings and bets stay. */
export async function importDatasetAction(form: FormData): Promise<ImportResult> {
  try {
    const file = form.get("file");
    if (!(file instanceof File) || !file.size) return { ok: false, error: "Choose an .xlsx file first" };
    if (!file.name.toLowerCase().endsWith(".xlsx")) return { ok: false, error: "The file must be an .xlsx workbook" };
    if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: "The file is larger than 5 MB" };

    const { data: source, duplicatesRemoved } = parseWorkbook(new Uint8Array(await file.arrayBuffer()));
    const db = createAdminClient();
    const current = await loadDataset(db).catch(() => null);
    const empty = { ...(fixture as unknown as Fixture), tasks: [] };
    const base = current ?? empty;
    const merged = mergeEnrichment(source, base);
    const known = new Set([...base.brands.map((b) => b.brand_id), ...base.partner_opportunities.map((o) => o.opportunity_id),
      ...base.sponsor_campaigns.map((c) => c.sponsor_campaign_id)]);
    const ids = [...merged.brands.map((b) => b.brand_id), ...merged.partner_opportunities.map((o) => o.opportunity_id),
      ...merged.sponsor_campaigns.map((c) => c.sponsor_campaign_id)];

    await replaceSource(db, { ...base, ...merged });
    revalidatePath("/", "layout");
    return {
      ok: true,
      rows: Object.fromEntries(Object.entries(source).map(([table, rows]) => [table, rows.length])),
      duplicatesRemoved,
      newIds: ids.filter((id) => !known.has(id)).length,
      tasksUnlinked: current ? tasksLosingLinks(current, source) : 0,
    };
  } catch (error) {
    return failure(error, "The import failed");
  }
}
