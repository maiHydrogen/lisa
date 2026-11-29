import { describe, expect, it } from "vitest";
import { validateSource } from "@/lib/import";
import { mergeEnrichment, tasksLosingLinks } from "@/lib/replace";
import type { SourceData } from "@/lib/types";
import { loadFixture } from "./fixture";

const source = (): SourceData => {
  const { meta: _m, tasks: _t, settings: _s, bets: _b, psu_visits: _p, ...rest } = loadFixture();
  return rest;
};

describe("importing changed data", () => {
  it("keeps enrichment for known IDs and seeds new ones", () => {
    const current = loadFixture();
    current.brands[0].event_fit = 3;
    current.brands[0].past_sponsor = true;
    const next = source();
    next.brands.push({ ...next.brands[1], brand_id: "A999", brand_name: "New Brand" });
    const merged = mergeEnrichment(next, current);
    expect(merged.brands.find((b) => b.brand_id === current.brands[0].brand_id))
      .toMatchObject({ event_fit: 3, past_sponsor: true, fit_score: 70 + (current.brands[0].launch_in_window ? 30 : 0) });
    const added = merged.brands.find((b) => b.brand_id === "A999")!;
    expect(added.fit_score).toBeGreaterThanOrEqual(0);
    expect(merged.partner_opportunities).toHaveLength(58);
  });

  it("names a broken reference or value", () => {
    const orphan = source();
    orphan.sponsor_interactions[0].brand_id = "NOPE";
    expect(() => validateSource(orphan)).toThrow('brand_id NOPE is not in sheet "Brands"');
    const stage = source();
    stage.opportunity_history[0].stage = "won" as never;
    expect(() => validateSource(stage)).toThrow("stage");
    expect(() => validateSource({ ...source(), event: [] })).toThrow('"Event" has no rows');
    expect(() => validateSource(source())).not.toThrow();
  });

  it("counts tasks whose link disappears", () => {
    const current = loadFixture();
    current.tasks.push({ id: "t", title: "x", owner: "Riya Kapoor", due_date: "2025-04-25", status: "todo",
      opportunity_id: "O058", campaign_id: null, source: "manual", created_at: "2025-04-20T10:00:00+05:30" });
    const next = source();
    next.partner_opportunities = next.partner_opportunities.filter((o) => o.opportunity_id !== "O058");
    expect(tasksLosingLinks(current, next)).toBe(1);
  });
});
