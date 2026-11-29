import { describe, expect, it } from "vitest";
import {
  campaignTable, cashSummary, channelSplit, funnel, openPipeline, targetsVsActuals,
} from "@/lib/metrics";
import { END, loadFixture } from "./fixture";

const data = loadFixture();

describe("known 2025 answers", () => {
  it("matches the funnel", () => {
    expect(funnel(data, END)).toMatchObject({
      brands: 180, reached: 180, replied: 109, positive: 74, meetings: 60, qualified: 60,
      opportunities: 58, confirmed: 24, confirmedValue: 2_240_000, avgConfirmedValue: 93_333,
    });
  });

  it("has meetings with exactly the qualified brands", () => {
    const met = new Set(
      data.sponsor_interactions.filter((r) => r.event_type === "meeting_held").map((r) => r.brand_id));
    const latest = new Map(
      [...data.brand_qualification]
        .sort((a, b) => Date.parse(a.effective_at) - Date.parse(b.effective_at))
        .map((r) => [r.brand_id, r.qualification_status]));
    const qualified = [...latest].filter(([, status]) => status === "qualified").map(([id]) => id);
    expect([...met].sort()).toEqual(qualified.sort());
  });

  it("splits confirmed value into cash and in-kind", () => {
    expect(cashSummary(data, END)).toMatchObject({
      confirmedValue: 2_240_000, cash: 2_000_000, cashDeals: 20, inKind: 240_000, inKindDeals: 4,
    });
  });

  it("matches the open pipeline", () => {
    expect(openPipeline(data, END)).toMatchObject({ count: 26, value: 1_440_000 });
  });

  it("removed the duplicate rows", () => {
    expect(data.meta.duplicatesRemoved).toEqual({
      sponsor_interactions: 3, opportunity_history: 2, brand_qualification: 1,
    });
    expect(data.sponsor_interactions).toHaveLength(950);
    expect(data.opportunity_history).toHaveLength(228);
    expect(data.brand_qualification).toHaveLength(433);
  });

  it("matches each campaign", () => {
    const rows = campaignTable(data, END);
    expect(rows.map((r) => [r.id, r.brands, r.replied, r.qualified, r.confirmed, r.confirmedValue]))
      .toEqual([
        ["SC01", 91, 34, 7, 0, 0],
        ["SC02", 8, 8, 8, 8, 785_000],
        ["SC03", 37, 30, 10, 0, 0],
        ["SC04", 17, 17, 13, 7, 670_000],
        ["SC05", 19, 19, 15, 9, 785_000],
        ["SC06", 20, 10, 7, 0, 0],
      ]);
    expect(rows.reduce((total, r) => total + r.brands, 0)).toBe(192);
  });

  it("matches the warm and cold split", () => {
    expect(channelSplit(data, END)).toEqual({
      warmBrands: 44, coldOnlyBrands: 136, bothBrands: 5, bothConfirmedViaWarm: 5,
      warm: { opportunities: 25, confirmed: 24, open: 0 },
      cold: { opportunities: 33, confirmed: 0, open: 26 },
    });
  });

  it("has only cold open opportunities", () => {
    const open = openPipeline(data, END).deals;
    const count = (id: string) => open.filter((d) => d.campaign === id).length;
    expect([count("SC01"), count("SC03"), count("SC06")]).toEqual([9, 9, 8]);
  });

  it("has 30 warm intros across 27 brands", () => {
    const intros = data.sponsor_interactions.filter(
      (r) => r.event_type === "introduction_received" && r.outcome === "introduced");
    expect(intros).toHaveLength(30);
    expect(new Set(intros.map((r) => r.brand_id)).size).toBe(27);
  });
});

describe.each([
  {
    asOf: "2025-03-01", reached: 113, replied: 69, qualified: 40, opportunities: 36,
    confirmed: 10, value: 915_000, open: 23, openValue: 1_390_000,
    version: "Sponsor launch plan", goals: [40, 20],
  },
  {
    asOf: "2025-03-15", reached: 152, replied: 94, qualified: 55, opportunities: 51,
    confirmed: 17, value: 1_505_000, open: 30, openValue: 1_890_000,
    version: "Sponsor revised plan", goals: [55, 28],
  },
])("snapshot $asOf", (expected) => {
  it("shows only what was known by then", () => {
    expect(funnel(data, expected.asOf)).toMatchObject({
      reached: expected.reached, replied: expected.replied, qualified: expected.qualified,
      opportunities: expected.opportunities, confirmed: expected.confirmed,
      confirmedValue: expected.value,
    });
    expect(openPipeline(data, expected.asOf))
      .toMatchObject({ count: expected.open, value: expected.openValue });
    expect(targetsVsActuals(data, expected.asOf)).toMatchObject({
      version: expected.version,
      qualified: { goal: expected.goals[0] },
      confirmed: { goal: expected.goals[1] },
    });
  });
});
