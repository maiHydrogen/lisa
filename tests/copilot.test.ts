import { readFileSync, readdirSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { evaluate } from "@/lib/copilot/calculate";
import { functionDeclarations } from "@/lib/copilot/declarations";
import { TOOL_NAMES, createTools, runTool } from "@/lib/copilot/tools";
import { createTask } from "@/lib/tasks";
import { END, loadFixture } from "./fixture";

const tools = createTools(async () => loadFixture());

describe("tools against known 2025 numbers", () => {
  it("get_funnel", async () => {
    const result = await tools.get_funnel();
    expect(result.stages.map((s) => s.count)).toEqual([180, 109, 60, 58, 46, 24]);
    expect(result).toMatchObject({
      brands_positive_reply: 74, brands_with_meeting: 60,
      confirmed_value_inr: 2_240_000, average_confirmed_value_inr: 93_333,
      confirmed_cash: { deals: 20, value_inr: 2_000_000 }, confirmed_in_kind: { deals: 4, value_inr: 240_000 },
    });
    expect(result.basis).toEqual({
      as_of: END, filters: {}, row_count: 6, uses_enrichment: false, uses_simulated: false,
    });
  });

  it("get_campaign_performance", async () => {
    const result = await tools.get_campaign_performance();
    expect(result.campaigns.map((c) => [c.id, c.brands, c.qualified, c.confirmed, c.confirmedValue]))
      .toEqual([
        ["SC01", 91, 7, 0, 0], ["SC02", 8, 8, 8, 785_000], ["SC03", 37, 10, 0, 0],
        ["SC04", 17, 13, 7, 670_000], ["SC05", 19, 15, 9, 785_000], ["SC06", 20, 7, 0, 0],
      ]);
    expect(result.basis).toMatchObject({ row_count: 6, uses_enrichment: true, uses_simulated: true });
  });

  it("list_opportunities", async () => {
    const open = await tools.list_opportunities({ stage: "open" });
    expect(open).toMatchObject({ total_matching: 26, total_proposed_value_inr: 1_440_000 });
    expect(open.opportunities).toHaveLength(15);
    expect(Object.keys(open.opportunities[0])).toEqual([
      "id", "brand", "stage", "owner", "proposed_value_inr", "confirmed_value_inr", "days_since_update",
    ]);
    const all = await tools.list_opportunities({ limit: 500 });
    expect(all.total_matching).toBe(58);
    expect(all.opportunities).toHaveLength(50);
    const values = all.opportunities.map((o) => o.proposed_value_inr);
    expect(values).toEqual([...values].sort((a, b) => b - a));
    const linkedin = await tools.list_opportunities({ stage: "open", campaign: "brand leader linkedin" });
    expect(linkedin.total_matching).toBe(9);
    expect(linkedin.basis.filters).toEqual({ campaign: "SC03" });
  });

  it("get_targets_vs_actuals", async () => {
    const early = await tools.get_targets_vs_actuals({ as_of: "2025-03-01" });
    expect(early.current_season_targets).toMatchObject({
      version: "Sponsor launch plan",
      qualified: { goal: 40, actual: 40 }, confirmed: { goal: 20, actual: 10 },
    });
    expect(early.basis.as_of).toBe("2025-03-01");
    const end = await tools.get_targets_vs_actuals();
    expect(end.current_season_targets).toMatchObject({ confirmed: { goal: 28, actual: 24, gap: -4 } });
    expect(end.next_season_cash_plan.baseline).toBe(2_000_000);
    expect(end.fest).toMatchObject({ festStarts: "2025-04-12", daysAfterFest: 7, daysToFest: 0 });
  });
});

describe("other tools", () => {
  it("every tool returns a basis", async () => {
    const args: Record<string, Record<string, unknown>> = {
      compare_campaigns: { campaigns: ["SC02", "SC03"] },
      calculate: { expression: "1+1" },
      draft_task: { title: "Call", owner: "Riya Kapoor", due_date: "2025-04-25" },
    };
    for (const name of TOOL_NAMES) {
      const result = await runTool(tools, name, args[name]);
      expect(result, name).toHaveProperty("output.basis.row_count");
    }
  });

  it("get_owner_load", async () => {
    const result = await tools.get_owner_load();
    expect(result.owners[0]).toMatchObject({ owner: "Riya Kapoor", open_deals: 10, open_proposed_value_inr: 600_000 });
    expect(result.owners.reduce((total, o) => total + o.opportunities, 0)).toBe(58);
    expect(result.basis.uses_simulated).toBe(false);
  });

  it("flags simulated data and lists the known gaps", async () => {
    expect((await tools.get_pipeline_coverage()).basis.uses_simulated).toBe(true);
    expect((await tools.get_stale_deals()).total_matching).toBe(26);
    const gaps = (await tools.get_data_dictionary()).known_gaps.join(" ");
    for (const gap of ["Bank receipts", "Headliner", "Competing fests", "beyond 2025"]) {
      expect(gaps).toContain(gap);
    }
  });

  it("returns errors the model can act on", async () => {
    expect(await runTool(tools, "get_funnel", { campaign: "TikTok" }))
      .toHaveProperty("error", expect.stringContaining("SC01 (Brand Discovery Email)"));
    expect(await runTool(tools, "get_funnel", { as_of: "last week" })).toHaveProperty("error");
    for (const name of ["create_task", "createTask", "toString"]) {
      expect(await runTool(tools, name)).toHaveProperty("error", `There is no tool called ${name}`);
    }
  });
});

describe("calculate", () => {
  it("handles precedence, brackets and functions", () => {
    expect(evaluate("2 + 3 * 4")).toBe(14);
    expect(evaluate("(2240000 - 2000000) / 4")).toBe(60_000);
    expect(evaluate("-3 + max(1, 9, 4) - round(2.6)")).toBe(3);
  });

  it.each(["process.exit(1)", "constructor('x')", "toString(1)", "1; 2", "2 **", "1/0", "(1+2", ""])(
    "rejects %s", (expression) => {
      expect(() => evaluate(expression)).toThrow();
    });
});

describe("the model cannot write", () => {
  it("declares exactly the read-only tools", () => {
    expect(functionDeclarations.map((d) => d.name)).toEqual(TOOL_NAMES);
    expect(TOOL_NAMES.some((name) => /create|update|save|delete/i.test(name))).toBe(false);
  });

  it("keeps the copilot code away from the task writer and the database", () => {
    for (const file of readdirSync("lib/copilot")) {
      const source = readFileSync(`lib/copilot/${file}`, "utf8");
      expect(source, file).not.toMatch(/createTask|["']\.\.\/tasks["']|lib\/tasks|supabase|applyToDb/);
    }
  });

  it("leaves the data unchanged after a draft", async () => {
    const shared = loadFixture();
    const draft = await createTools(async () => shared).draft_task({
      title: "Chase", owner: "T01", due_date: "2025-04-25", link: "deal:O001",
    });
    expect(draft).toMatchObject({ saved: false, draft: { owner: "Riya Kapoor", link: "deal:O001" } });
    expect(shared).toEqual(loadFixture());
    expect(await runTool(tools, "draft_task", {
      title: "x", owner: "Riya Kapoor", due_date: "2025-04-25", link: "deal:O999",
    })).toHaveProperty("error");
  });
});

describe("createTask", () => {
  it("saves a confirmed draft with a simulation-clock stamp", async () => {
    const data = loadFixture();
    const saved: unknown[] = [];
    const db = {
      from: (table: string) => ({
        select: () => ({
          order: () => ({
            range: async (from: number, to: number) => ({
              data: (data[table as keyof typeof data] as unknown[]).slice(from, to + 1), error: null,
            }),
          }),
        }),
        insert: (row: unknown) => ({
          select: async () => {
            saved.push(row);
            return { data: [row], error: null };
          },
        }),
      }),
    } as unknown as SupabaseClient;

    const { task, stamp } = await createTask(
      { title: "Chase", owner: "Riya Kapoor", due_date: "2025-04-25", link: "" }, db);
    expect(saved).toEqual([task]);
    expect(task).toMatchObject({ source: "copilot", status: "todo", created_at: stamp });
    expect(stamp.startsWith(END)).toBe(true);
  });
});
