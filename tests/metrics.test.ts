import { describe, expect, it } from "vitest";
import { defaultAsOf, stampNow } from "@/lib/clock";
import {
  activations, betMetrics, betStatus, cashSummary, funnel, openPipeline, ownerLoad,
  projection, stageConversion, staleDeals, weightedPipeline,
} from "@/lib/metrics";
import { enrich } from "@/scripts/enrich";
import { END, loadFixture } from "./fixture";

const data = loadFixture();

describe("simulation clock", () => {
  it("defaults to the last record", () => {
    expect(defaultAsOf(data)).toBe(END);
  });

  it("stays on the same day across repeated edits and appends history", () => {
    const edited = loadFixture();
    const open = openPipeline(edited, END).deals[0];
    for (const stage of ["negotiating", "partner_confirmed"] as const) {
      const previous = edited.opportunity_history.findLast((v) => v.opportunity_id === open.id)!;
      edited.opportunity_history.push({
        ...previous, history_id: `UI-${stage}`, stage,
        confirmed_value_inr: stage === "partner_confirmed" ? 50_000 : 0,
        effective_at: stampNow(edited),
      });
    }
    expect(defaultAsOf(edited)).toBe(END);
    expect(funnel(edited, END)).toMatchObject({ confirmed: 25, confirmedValue: 2_290_000 });
    expect(openPipeline(edited, END).count).toBe(25);
    expect(funnel(edited, "2025-03-15").confirmed).toBe(17);
  });
});

describe("filters", () => {
  it("narrows by campaign, owner and industry", () => {
    expect(funnel(data, END, { campaign: "SC03" })).toMatchObject({ reached: 37, qualified: 10 });
    const owners = ["T01", "T03", "T05"].map((owner) => funnel(data, END, { owner }).opportunities);
    expect(owners.reduce((a, b) => a + b)).toBe(58);
    const industries = [...new Set(data.brands.map((b) => b.industry))];
    const byIndustry = industries.map((industry) => funnel(data, END, { industry }).reached);
    expect(byIndustry.reduce((a, b) => a + b)).toBe(180);
  });
});

describe("pipeline and cash", () => {
  it("reports ratios between stages", () => {
    expect(stageConversion(data, END).map((s) => s.count)).toEqual([180, 109, 60, 58, 46, 24]);
  });

  it("weights only open deals", () => {
    const result = weightedPipeline(data, END);
    expect(result.byStage.reduce((total, s) => total + s.value, 0)).toBe(1_440_000);
    expect(result.coverage).toBeCloseTo(result.weighted / result.stillToCollect);
  });

  it("applies the 14 and 21 day stale rules", () => {
    for (const deal of staleDeals(data, END)) {
      expect(deal.daysSinceUpdate).toBeGreaterThanOrEqual(14);
      expect(deal.action).toBe(deal.daysSinceUpdate >= 21 ? "close_or_escalate" : "needs_task");
    }
    expect(staleDeals(data, END).length).toBeGreaterThan(0);
  });

  it("splits owner load without losing deals", () => {
    const rows = ownerLoad(data, END);
    expect(rows.reduce((total, r) => total + r.opportunities, 0)).toBe(58);
    expect(rows.reduce((total, r) => total + r.open, 0)).toBe(26);
  });

  it("counts overdue tasks", () => {
    const withTask = loadFixture();
    withTask.tasks.push({
      id: "t1", title: "Call", owner: "Riya Kapoor", due_date: "2025-04-18", status: "todo",
      opportunity_id: null, campaign_id: null, source: "manual", created_at: stampNow(withTask),
    });
    expect(ownerLoad(withTask, END).find((r) => r.owner === "Riya Kapoor"))
      .toMatchObject({ openTasks: 1, overdueTasks: 1 });
  });

  it("keeps simulated collections within confirmed cash", () => {
    const cash = cashSummary(data, END);
    expect(cash.collected).toBeLessThanOrEqual(cash.cash);
    expect(cash.collected + cash.outstanding).toBe(cash.cash);
  });

  it("reproduces the base and stretch plan", () => {
    const result = projection(data, END);
    expect(result.base.cashCollected).toBe(2_672_384);
    expect(result.stretch.cashCollected).toBe(6_084_512);
    expect(result.runRate.projectedByFest).toBe(2_000_000);
  });

  it("lists activations as of the snapshot", () => {
    expect(activations(data, END)).toHaveLength(3);
    expect(activations(data, "2025-01-31")).toHaveLength(0);
  });
});

describe("bets", () => {
  it("returns every bet in rank order with its KPI", () => {
    const bets = betMetrics(data, END);
    expect(bets.map((b) => b.id))
      .toEqual(["warm_intro", "cash_first", "packaging", "fit_targeting", "psu_csr"]);
    expect(bets[0].value).toBeCloseTo(2.41, 2);
    expect(bets[0].autoStatus).toBe("change");
  });

  it("reads thresholds from the bet rows", () => {
    const tuned = loadFixture();
    tuned.bets[0].scale_rule.any = [[{ metric: "warm_intros_per_week", op: ">=", value: 2 }]];
    tuned.bets[0].change_rule.any = [];
    expect(betMetrics(tuned, END)[0].autoStatus).toBe("scale");
  });

  it("puts stop before change before scale, and holds without data", () => {
    const always = { text: "", any: [[{ metric: "x", op: ">=" as const, value: 0 }]] };
    const bet = { ...data.bets[0], scale_rule: always, change_rule: always, stop_rule: always };
    expect(betStatus(bet, { x: 1 })).toBe("stop");
    expect(betStatus({ ...bet, stop_rule: { text: "", any: [] } }, { x: 1 })).toBe("change");
    expect(betStatus(bet, { x: null })).toBe("hold");
  });
});

describe("enrichment", () => {
  it("is deterministic and matches the committed fixture", () => {
    const { meta: _meta, ...committed } = loadFixture();
    expect(enrich(structuredClone(committed))).toEqual(committed);
  });
});
