import { describe, expect, it } from "vitest";
import { isOnOrBefore } from "@/lib/dates";
import * as metrics from "@/lib/metrics";
import { loadFixture } from "./fixture";

const SNAPSHOT_METRICS = [
  metrics.funnel, metrics.stageConversion, metrics.campaignTable, metrics.channelSplit,
  metrics.targetsVsActuals, metrics.openPipeline, metrics.weightedPipeline, metrics.staleDeals,
  metrics.ownerLoad, metrics.cashSummary, metrics.confirmedTimeline, metrics.taskBoard, metrics.dealsByStage, metrics.projection, metrics.activations,
  metrics.betMetrics,
];

describe.each(["2025-03-01", "2025-03-15"])("no later records leak into %s", (asOf) => {
  const full = loadFixture();
  const cut = loadFixture();
  const keep = <T>(rows: T[], at: (row: T) => string) => rows.filter((r) => isOnOrBefore(at(r), asOf));
  cut.targets = keep(cut.targets, (r) => r.effective_at);
  cut.sponsor_interactions = keep(cut.sponsor_interactions, (r) => r.occurred_at);
  cut.brand_qualification = keep(cut.brand_qualification, (r) => r.effective_at);
  cut.opportunity_history = keep(cut.opportunity_history, (r) => r.effective_at);
  cut.sponsor_activations = keep(cut.sponsor_activations, (r) => r.linked_at);
  cut.psu_visits = keep(cut.psu_visits, (r) => r.visited_at);

  it.each(SNAPSHOT_METRICS.map((fn) => [fn.name, fn] as const))("%s", (_name, metric) => {
    expect(metric(full, asOf)).toEqual(metric(cut, asOf));
  });
});

describe("day cutoff", () => {
  it("ends at midnight India time", () => {
    expect(isOnOrBefore("2025-03-01T23:59:59+05:30", "2025-03-01")).toBe(true);
    expect(isOnOrBefore("2025-03-02T00:00:00+05:30", "2025-03-01")).toBe(false);
    // The database returns UTC offsets. 18:30 UTC is already the next day in India.
    expect(isOnOrBefore("2025-03-01T18:30:00+00:00", "2025-03-01")).toBe(false);
  });

  it("rejects a malformed date", () => {
    expect(() => metrics.funnel(loadFixture(), "yesterday")).toThrow("YYYY-MM-DD");
  });
});
