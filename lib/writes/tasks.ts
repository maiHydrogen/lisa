import { teamMembers } from "../metrics";
import type { Dataset, Task } from "../types";
import { date, fail, find, oneOf, text, type Input } from "./input";
import { insert, update, type Op } from "./ops";

export const TASK_STATUSES = ["todo", "doing", "done"] as const;

/** A task links to one deal or one campaign, or to neither. Form value: "deal:O001". */
export function parseLink(data: Dataset, link: string | undefined) {
  const none = { opportunity_id: null, campaign_id: null };
  if (!link) return none;
  const [kind, id] = link.split(":");
  if (kind === "deal") {
    find(data.partner_opportunities, (o) => o.opportunity_id === id, "Linked deal");
    return { ...none, opportunity_id: id };
  }
  if (kind === "campaign") {
    find(data.sponsor_campaigns, (c) => c.sponsor_campaign_id === id, "Linked campaign");
    return { ...none, campaign_id: id };
  }
  return fail("Link must be a deal or a campaign");
}

export function taskFields(data: Dataset, input: Input) {
  const owner = text(input, "owner", "Owner");
  if (![...teamMembers(data).values()].includes(owner)) fail("Owner was not found");
  return {
    title: text(input, "title", "Title"),
    owner,
    due_date: date(input, "due_date", "Due date"),
    ...parseLink(data, input.link),
  };
}

export function newTask(data: Dataset, stamp: string, input: Input, source: Task["source"]): Task {
  return {
    id: crypto.randomUUID(),
    ...taskFields(data, input),
    status: "todo",
    source,
    created_at: stamp,
  };
}

export const addTask = (data: Dataset, stamp: string, input: Input): Op[] =>
  [insert("tasks", "id", newTask(data, stamp, input, "manual"))];

export function editTask(data: Dataset, id: string, input: Input): Op[] {
  find(data.tasks, (t) => t.id === id, "Task");
  return [update("tasks", "id", id, {
    ...taskFields(data, input),
    status: oneOf(input, "status", "Status", TASK_STATUSES),
  })];
}

export function moveTask(data: Dataset, id: string, input: Input): Op[] {
  find(data.tasks, (t) => t.id === id, "Task");
  return [update("tasks", "id", id, { status: oneOf(input, "status", "Status", TASK_STATUSES) })];
}
