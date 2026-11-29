import { istDate } from "../dates";
import { teamMembers } from "../metrics";
import type { Campaign, Dataset } from "../types";
import { date, fail, find, number, oneOf, text, type Input } from "./input";
import { insert, update, type Op } from "./ops";

export const CHANNELS = ["email", "linkedin", "introduction", "web_inbound"] as const;
export const CAMPAIGN_STATUSES = ["active", "paused", "stopped"] as const;

export function nextId(ids: string[], prefix: string, width: number) {
  const numbers = ids.map((id) => Number(id.slice(prefix.length))).filter(Number.isInteger);
  return prefix + String(Math.max(0, ...numbers) + 1).padStart(width, "0");
}

/** Keeps the original clock time when the date hasn't changed. */
export function keepTime(existing: string | null | undefined, day: string, time: string) {
  return existing && istDate(existing) === day ? existing : `${day}T${time}+05:30`;
}

/** Creates a campaign when `id` is null. */
export function saveCampaign(data: Dataset, stamp: string, id: string | null, input: Input): Op[] {
  const existing = id
    ? find(data.sponsor_campaigns, (c) => c.sponsor_campaign_id === id, "Campaign")
    : null;
  const ownerId = String(input.owner_id ?? "");
  const owner = teamMembers(data).get(ownerId) ?? fail("Owner was not found");
  const start = date(input, "planned_start", "Planned start");
  const end = date(input, "planned_end", "Planned end");
  if (end < start) fail("Planned end is before planned start");

  const values = {
    campaign_name: text(input, "campaign_name", "Name"),
    channel: oneOf(input, "channel", "Channel", CHANNELS),
    owner_id: ownerId,
    owner_name: owner,
    planned_start_at: keepTime(existing?.planned_start_at, start, "09:00:00"),
    planned_end_at: keepTime(existing?.planned_end_at, end, "18:00:00"),
    budget_inr: number(input, "budget_inr", "Budget"),
    status: oneOf(input, "status", "Status", CAMPAIGN_STATUSES),
  };
  if (existing) return [update("sponsor_campaigns", "sponsor_campaign_id", existing.sponsor_campaign_id, values)];

  const row: Campaign = {
    ...values,
    sponsor_campaign_id: nextId(data.sponsor_campaigns.map((c) => c.sponsor_campaign_id), "SC", 2),
    objective: "",
    audience: "",
    spent_inr: 0,
    created_at: stamp,
  };
  return [insert("sponsor_campaigns", "sponsor_campaign_id", row)];
}
