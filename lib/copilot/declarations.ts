// Gemini function declarations. There is deliberately nothing here that writes.
import { Type, type FunctionDeclaration, type Schema, type Tool } from "@google/genai";
import { STAGES } from "../writes/deals";
import { TASK_STATUSES } from "../writes/tasks";
import type { ToolName } from "./tools";

const string = (description: string, values?: readonly string[]): Schema => ({
  type: Type.STRING, description, ...(values ? { enum: [...values] } : {}),
});

const VIEW: Record<string, Schema> = {
  as_of: string("Snapshot date YYYY-MM-DD. Leave out for the latest data."),
  campaign: string("Campaign ID such as SC02, or its exact name."),
  owner: string("Team member name or ID."),
  industry: string("Brand industry."),
};

const LIMIT: Schema = { type: Type.INTEGER, description: "Rows to return. Default 15, at most 50." };

function declare(
  name: ToolName, description: string, properties?: Record<string, Schema>, required?: string[],
): FunctionDeclaration {
  if (!properties) return { name, description };
  return { name, description, parameters: { type: Type.OBJECT, properties, required } };
}

export const functionDeclarations: FunctionDeclaration[] = [
  declare("get_funnel",
    "Funnel counts from brands reached to partner confirmed, the ratio to the previous stage, and confirmed value split into cash and in-kind. Use as_of for a past date.",
    VIEW),
  declare("get_campaign_performance",
    "One row per campaign: brands, replies, qualified, opportunities, confirmed, value, rates, and simulated budget and cost.",
    VIEW),
  declare("compare_campaigns",
    "The same figures for two or more named campaigns, side by side.",
    {
      campaigns: {
        type: Type.ARRAY, items: { type: Type.STRING }, description: "Two or more campaign IDs or names.",
      },
      as_of: VIEW.as_of, owner: VIEW.owner, industry: VIEW.industry,
    },
    ["campaigns"]),
  declare("list_opportunities",
    "Individual deals with stage, owner, values and days since update, plus totals over every matching deal. Use the totals rather than adding up rows: the list may be cut short.",
    {
      ...VIEW,
      stage: string("open means not confirmed, lost or withdrawn.", ["any", "open", ...STAGES]),
      sort_by: string("Default proposed_value.",
        ["proposed_value", "confirmed_value", "days_since_update", "brand"]),
      direction: string("Default desc, or asc for brand.", ["asc", "desc"]),
      limit: LIMIT,
    }),
  declare("get_stale_deals",
    "Open deals with no recent update and whether each needs a task or should be closed or escalated. Largest first.",
    { ...VIEW, limit: LIMIT }),
  declare("get_owner_load",
    "Per team member: deals owned, open deals and their proposed value, confirmed deals, open and overdue tasks. Sorted by open value, largest first.",
    VIEW),
  declare("get_targets_vs_actuals",
    "This season's count targets against actuals, next season's cash plan, current pace and fest dates.",
    VIEW),
  declare("get_pipeline_coverage",
    "Weighted open pipeline, coverage ratio, and simulated cash collected and unpaid deals.",
    { ...VIEW, limit: LIMIT }),
  declare("get_bets_status",
    "The five strategy bets with KPI values, thresholds, automatic status and any team override.",
    VIEW),
  declare("get_activations",
    "Sponsor activations linked to attendee campaigns. These links show association, not impact.",
    VIEW),
  declare("list_tasks",
    "Tasks with owner, due date, status and whether each is overdue.",
    {
      ...VIEW,
      status: string("Task status.", ["any", ...TASK_STATUSES]),
      overdue_only: { type: Type.BOOLEAN, description: "Only overdue tasks." },
      limit: LIMIT,
    }),
  declare("get_data_dictionary",
    "Available fields, which are enrichment or simulated, known gaps, definitions, fest dates, and valid campaigns, owners and industries. Call this when unsure whether the data can answer."),
  declare("calculate",
    "Arithmetic on numbers returned by other tools. Use it instead of doing sums yourself.",
    { expression: string("Numbers with + - * /, brackets, min, max, abs, round, floor, ceil. No commas inside numbers.") },
    ["expression"]),
  declare("draft_task",
    "Prepare a task for the user to review. It saves nothing: only the user's Confirm button creates a task. Never say a task was created.",
    {
      title: string("Short task title."),
      owner: string("Team member name or ID."),
      due_date: string("Due date YYYY-MM-DD, relative to the data's latest date, not today."),
      link: string("Optional: deal:<opportunity id> or campaign:<campaign id>."),
    },
    ["title", "owner", "due_date"]),
];

export const copilotTool: Tool = { functionDeclarations };
