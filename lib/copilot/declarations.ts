// Gemini function declarations. There is deliberately nothing here that writes.
import { Type, type FunctionDeclaration, type Schema, type Tool } from "@google/genai";
import { STAGES } from "../writes/deals";
import { TASK_STATUSES } from "../writes/tasks";
import type { ToolName } from "./tools";

const string = (description: string, values?: readonly string[]): Schema => ({
  type: Type.STRING, description, ...(values ? { enum: [...values] } : {}),
});

// Described once in the system prompt rather than on every tool, to keep each request small.
const VIEW: Record<string, Schema> = {
  as_of: { type: Type.STRING }, campaign: { type: Type.STRING },
  owner: { type: Type.STRING }, industry: { type: Type.STRING },
};

const LIMIT: Schema = { type: Type.INTEGER, description: "Default 15, max 50." };

function declare(
  name: ToolName, description: string, properties?: Record<string, Schema>, required?: string[],
): FunctionDeclaration {
  if (!properties) return { name, description };
  return { name, description, parameters: { type: Type.OBJECT, properties, required } };
}

export const functionDeclarations: FunctionDeclaration[] = [
  declare("get_funnel",
    "Funnel counts, ratio to previous stage, confirmed value split into cash and in-kind.",
    VIEW),
  declare("get_campaign_performance",
    "Per campaign: brands, replies, qualified, opportunities, confirmed, value, rates, simulated budget and cost.",
    VIEW),
  declare("compare_campaigns",
    "Campaign figures for two or more campaigns side by side.",
    {
      campaigns: { type: Type.ARRAY, items: { type: Type.STRING } },
      as_of: VIEW.as_of, owner: VIEW.owner, industry: VIEW.industry,
    },
    ["campaigns"]),
  declare("list_opportunities",
    "Deals with stage, owner, values, days since update, plus totals over all matches. Use the totals, not row sums.",
    {
      ...VIEW,
      stage: string("open = not confirmed, lost or withdrawn.", ["any", "open", ...STAGES]),
      sort_by: string("", ["proposed_value", "confirmed_value", "days_since_update", "brand"]),
      direction: string("", ["asc", "desc"]),
      limit: LIMIT,
    }),
  declare("get_stale_deals",
    "Open deals with no recent update: needs a task, or close or escalate. Largest first.",
    { ...VIEW, limit: LIMIT }),
  declare("get_owner_load",
    "Per owner: deals, open deals and value, confirmed deals, open and overdue tasks.",
    VIEW),
  declare("get_targets_vs_actuals",
    "Count targets vs actuals, next season's cash plan and gaps, pace, fest dates.",
    VIEW),
  declare("get_pipeline_coverage",
    "Weighted pipeline, coverage ratio, simulated cash collected and unpaid deals.",
    { ...VIEW, limit: LIMIT }),
  declare("get_bets_status",
    "The five bets: KPI values, thresholds, status and any team override.",
    VIEW),
  declare("get_activations",
    "Sponsor activations linked to attendee campaigns (association, not impact).",
    VIEW),
  declare("list_tasks",
    "Tasks with owner, due date, status, overdue flag.",
    {
      ...VIEW,
      status: string("", ["any", ...TASK_STATUSES]),
      overdue_only: { type: Type.BOOLEAN },
      limit: LIMIT,
    }),
  declare("get_data_dictionary",
    "Fields, enrichment and simulated fields, known gaps, definitions, valid campaigns, owners, industries. Call when unsure the data can answer."),
  declare("calculate",
    "Arithmetic on numbers from other tools.",
    { expression: string("Numbers, + - * /, brackets, min, max, abs, round, floor, ceil. No commas in numbers.") },
    ["expression"]),
  declare("draft_task",
    "Draft a task for the user to confirm. Saves nothing.",
    {
      title: { type: Type.STRING },
      owner: { type: Type.STRING },
      due_date: string("YYYY-MM-DD"),
      link: string("deal:<id> or campaign:<id>"),
    },
    ["title", "owner", "due_date"]),
];

export const copilotTool: Tool = { functionDeclarations };
