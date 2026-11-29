import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { loadDataset } from "@/lib/data";
import { money } from "@/lib/format";
import {
  campaignHighlights, campaignTable, cashSummary, confirmedTimeline, dealsByStage, nextSeasonPlan,
} from "@/lib/metrics";
import { parseView } from "@/lib/view";
import { END, loadFixture } from "./fixture";

const data = loadFixture();

describe("page metrics", () => {
  it("adds reply and close rates and picks best and worst campaigns", () => {
    const rows = campaignTable(data, END);
    expect(rows[0].replyRate).toBeCloseTo(34 / 91);
    expect(rows[4].closeRate).toBe(1);
    expect(campaignHighlights(rows)).toEqual({ best: "SC05", worst: "SC01" });
    expect(campaignHighlights(rows.slice(0, 1))).toEqual({ best: null, worst: null });
  });

  it("builds the confirmed timeline with the dated target", () => {
    const points = confirmedTimeline(data, END);
    expect(points.at(-1)).toMatchObject({ confirmed: 24, confirmedValue: 2_240_000, goal: 28 });
    expect(points.find((p) => p.date >= "2025-02-01")?.goal).toBe(20);
    expect(confirmedTimeline(data, "2025-03-01").at(-1))
      .toMatchObject({ date: "2025-03-01", confirmed: 10, confirmedValue: 915_000, goal: 20 });
  });

  it("counts every deal in one stage", () => {
    const stages = dealsByStage(data, END);
    expect(stages.reduce((total, s) => total + s.count, 0)).toBe(58);
    expect(stages.find((s) => s.stage === "partner_confirmed"))
      .toMatchObject({ count: 24, confirmed: 2_240_000 });
  });

  it("lists unpaid cash deals that add up to the outstanding amount", () => {
    const cash = cashSummary(data, END);
    expect(cash.unpaid.reduce((total, d) => total + d.outstanding, 0)).toBe(cash.outstanding);
  });

  it("measures next season's plan from 2025 cash", () => {
    expect(nextSeasonPlan(data)).toMatchObject({
      baseline: 2_000_000, base: { gap: 670_000 }, stretch: { gap: 4_080_000 },
    });
  });
});

describe("URL view", () => {
  it("defaults to the simulation clock", () => {
    expect(parseView({}, data)).toEqual({ asOf: END, filters: {} });
  });

  it("keeps known values and drops the rest", () => {
    expect(parseView({ asOf: "2025-03-15", campaign: "SC02", owner: "nobody" }, data))
      .toEqual({ asOf: "2025-03-15", filters: { campaign: "SC02" } });
    expect(parseView({ asOf: "2025-02-30", industry: ["a", "b"] }, data))
      .toEqual({ asOf: END, filters: {} });
  });
});

describe("data loader", () => {
  it("pages past the 1000 row limit", async () => {
    const many = Array.from({ length: 2300 }, (_, i) => ({ i }));
    const db = {
      from: (table: string) => {
        const rows = table === "sponsor_interactions" ? many : table === "event" ? data.event : [];
        return {
          select: () => ({
            order: () => ({
              range: async (from: number, to: number) => ({
                data: rows.slice(from, Math.min(to + 1, from + 1000)), error: null,
              }),
            }),
          }),
        };
      },
    } as unknown as SupabaseClient;
    expect((await loadDataset(db)).sponsor_interactions).toEqual(many);
  });
});

describe("money", () => {
  it("uses lakhs for large amounts", () => {
    expect([money(2_240_000), money(785_000), money(2_000_000), money(93_333), money(null)])
      .toEqual(["₹22.4L", "₹7.85L", "₹20.0L", "₹93,333", "n/a"]);
  });
});
