import { describe, expect, it } from "vitest";
import { defaultAsOf, isBeforeStamp, stampNow } from "@/lib/clock";
import {
  betMetrics, campaignTable, cashSummary, funnel, openPipeline, staleDeals, taskBoard, weightedPipeline,
} from "@/lib/metrics";
import type { Dataset } from "@/lib/types";
import { updateBrand } from "@/lib/writes/brands";
import { saveCampaign } from "@/lib/writes/campaigns";
import { createDeal, currentDeal, updateDeal, updatePayment } from "@/lib/writes/deals";
import { applyInMemory, type Op } from "@/lib/writes/ops";
import { overrideBet, updateSettings } from "@/lib/writes/strategy";
import { addTask, moveTask } from "@/lib/writes/tasks";
import { END, loadFixture } from "./fixture";

function run(data: Dataset, build: (stamp: string) => Op[]) {
  const stamp = stampNow(data);
  applyInMemory(data, build(stamp));
  return stamp;
}

const versionInput = (data: Dataset, id: string, changes: Record<string, string> = {}) => {
  const deal = currentDeal(data, id);
  return {
    stage: deal.stage, owner_id: deal.latest.owner_id,
    proposed_value_inr: String(deal.proposed), confirmed_value_inr: String(deal.confirmed), ...changes,
  };
};

describe("confirming an open deal", () => {
  it("raises the confirmed count and value", () => {
    const data = loadFixture();
    const open = openPipeline(data, END).deals[0];
    const versions = data.opportunity_history.length;
    const stamp = run(data, (s) => updateDeal(data, s, open.id,
      versionInput(data, open.id, { stage: "partner_confirmed", confirmed_value_inr: "75000" })));

    expect(funnel(data, END)).toMatchObject({ confirmed: 25, confirmedValue: 2_315_000 });
    expect(openPipeline(data, END).count).toBe(25);
    expect(data.opportunity_history).toHaveLength(versions + 1);
    expect(defaultAsOf(data)).toBe(END);
    expect(isBeforeStamp("2025-03-15", stamp)).toBe(true);
    expect(isBeforeStamp(END, stamp)).toBe(false);
    expect(funnel(data, "2025-03-15").confirmed).toBe(17);
  });
});

describe("deal writes", () => {
  it("rejects bad changes", () => {
    const data = loadFixture();
    const id = openPipeline(data, END).deals[0].id;
    const attempt = (changes: Record<string, string>) => () =>
      updateDeal(data, stampNow(data), id, versionInput(data, id, changes));
    expect(attempt({})).toThrow("Nothing has changed");
    expect(attempt({ stage: "partner_confirmed", confirmed_value_inr: "0" })).toThrow("Confirmed value");
    expect(attempt({ stage: "won" })).toThrow("Stage");
    expect(attempt({ owner_id: "T99" })).toThrow("Owner");
  });

  it("creates the opportunity and its first version together", () => {
    const data = loadFixture();
    const contact = data.sponsor_contacts[0];
    const stamp = run(data, (s) => createDeal(data, s, {
      brand_id: contact.brand_id, contact_id: contact.contact_id, sponsor_campaign_id: "SC02",
      opportunity_name: "New partnership", support_type: "cash", stage: "prospecting",
      owner_id: "T01", proposed_value_inr: "40000",
    }));
    expect(data.partner_opportunities.at(-1)).toMatchObject({ opportunity_id: "O059", created_at: stamp });
    expect(data.opportunity_history.at(-1)).toMatchObject({ opportunity_id: "O059", effective_at: stamp });
    expect(openPipeline(data, END)).toMatchObject({ count: 27, value: 1_480_000 });
  });

  it("counts a recorded payment", () => {
    const data = loadFixture();
    const unpaid = cashSummary(data, END).unpaid.find((d) => d.received === 0)!;
    const before = cashSummary(data, END).collected;
    const input = {
      payment_status: "paid", amount_received_inr: String(unpaid.confirmed), first_payment_on: END,
    };
    run(data, (s) => updatePayment(data, s, unpaid.id, input));
    expect(cashSummary(data, END).collected).toBe(before + unpaid.confirmed);
    expect(() => updatePayment(data, stampNow(data), unpaid.id, { ...input, first_payment_on: "" }))
      .toThrow("first payment date");
  });
});

describe("other writes", () => {
  it("recomputes the fit score", () => {
    const data = loadFixture();
    applyInMemory(data, updateBrand(data, "A001",
      { past_sponsor: "on", launch_in_window: "on", event_fit: "3", sector: "private" }));
    expect(data.brands.find((b) => b.brand_id === "A001")?.fit_score).toBe(100);
  });

  it("adds a campaign that earlier snapshots don't see", () => {
    const data = loadFixture();
    run(data, (s) => saveCampaign(data, s, null, {
      campaign_name: "Alumni drive", channel: "introduction", owner_id: "T01", status: "active",
      planned_start: "2025-04-21", planned_end: "2025-05-30", budget_inr: "20000",
    }));
    expect(campaignTable(data, END).map((c) => c.id)).toContain("SC07");
    expect(campaignTable(data, "2025-03-15")).toHaveLength(6);
  });

  it("creates a task for a stale deal and moves it", () => {
    const data = loadFixture();
    const deal = staleDeals(data, END)[0];
    run(data, (s) => addTask(data, s, {
      title: "Call", owner: deal.owner, due_date: "2025-04-18", link: `deal:${deal.id}`,
    }));
    expect(taskBoard(data, END)[0]).toMatchObject({ overdue: true, linkLabel: deal.brand });
    applyInMemory(data, moveTask(data, data.tasks[0].id, { status: "done" }));
    expect(taskBoard(data, END)[0].overdue).toBe(false);
  });

  it("overrides a bet with a note, only from that day on", () => {
    const data = loadFixture();
    expect(() => overrideBet(data, stampNow(data), "warm_intro", { status: "scale", note: " " }))
      .toThrow("Note");
    run(data, (s) => overrideBet(data, s, "warm_intro", { status: "scale", note: "New alumni list" }));
    expect(betMetrics(data, END)[0]).toMatchObject({ status: "scale", autoStatus: "change" });
    expect(betMetrics(data, "2025-03-15")[0].override).toBeNull();
    applyInMemory(data, overrideBet(data, stampNow(data), "warm_intro", { status: "auto" }));
    expect(betMetrics(data, END)[0].status).toBe("change");
  });

  it("applies edited stage weights", () => {
    const data = loadFixture();
    const input: Record<string, string> = {
      base_target_inr: "2670000", stretch_target_inr: "6080000", needs_task_days: "14", escalate_days: "21",
    };
    for (const stage of ["prospecting", "contacted", "proposal_sent", "negotiating", "partner_confirmed"]) {
      input[`weight.${stage}`] = "1";
    }
    for (const row of data.settings.filter((s) => s.key.startsWith("projection_"))) {
      for (const [name, value] of Object.entries(row.value as object)) {
        input[`${row.key}.${name}`] = String(value);
      }
    }
    applyInMemory(data, updateSettings(data, input));
    expect(weightedPipeline(data, END).weighted).toBe(1_440_000);
    expect(() => updateSettings(data, { ...input, escalate_days: "10" })).toThrow("Escalation");
  });
});
