import { defaultAsOf } from "../clock";
import { istDate } from "../dates";
import { snapshot, teamMembers } from "../metrics";
import type { Dataset, Opportunity, OpportunityVersion, Stage } from "../types";
import { keepTime, nextId } from "./campaigns";
import { checkbox, date, fail, find, number, oneOf, text, type Input } from "./input";
import { insert, update, type Op } from "./ops";

export const STAGES: readonly Stage[] = [
  "prospecting", "contacted", "proposal_sent", "negotiating", "partner_confirmed", "lost", "withdrawn",
];
export const PAYMENT_STATUSES = ["none", "invoiced", "part_paid", "paid"] as const;
export const PACKAGE_TIERS = ["title", "associate", "category", "micro"] as const;

/** The deal as it stands now, whatever date the page is showing. */
export function currentDeal(data: Dataset, id: string) {
  return find(snapshot(data, defaultAsOf(data)).deals, (d) => d.opportunity_id === id, "Deal");
}

/** The fields a new history version can change. */
function versionFields(data: Dataset, input: Input) {
  const stage = oneOf(input, "stage", "Stage", STAGES);
  const ownerId = String(input.owner_id ?? "");
  const owner = teamMembers(data).get(ownerId) ?? fail("Owner was not found");
  const proposed = number(input, "proposed_value_inr", "Proposed value");
  const confirmed = stage === "partner_confirmed"
    ? number(input, "confirmed_value_inr", "Confirmed value", { min: 1 })
    : 0;
  return {
    stage, owner_id: ownerId, owner_name: owner,
    proposed_value_inr: proposed, confirmed_value_inr: confirmed,
  };
}

// The stamp keeps IDs in time order; the suffix keeps two saves in one second apart.
const historyId = (stamp: string) =>
  `OH-${stamp.slice(0, 19).replace(/\D/g, "")}-${crypto.randomUUID().slice(0, 8)}`;

/** Appends a full new version. Earlier versions are never touched. */
export function updateDeal(data: Dataset, stamp: string, id: string, input: Input): Op[] {
  const { latest } = currentDeal(data, id);
  const changes = versionFields(data, input);
  const unchanged = (Object.keys(changes) as (keyof typeof changes)[])
    .every((key) => (latest[key] ?? 0) === changes[key]);
  if (unchanged) fail("Nothing has changed");

  const version: OpportunityVersion = {
    ...latest, ...changes, history_id: historyId(stamp), effective_at: stamp,
  };
  return [insert("opportunity_history", "history_id", version)];
}

export function createDeal(data: Dataset, stamp: string, input: Input): Op[] {
  const brand = find(data.brands, (b) => b.brand_id === input.brand_id, "Brand");
  const contact = find(
    data.sponsor_contacts,
    (c) => c.contact_id === input.contact_id && c.brand_id === brand.brand_id,
    "A contact at that brand",
  );
  const campaign = find(
    data.sponsor_campaigns, (c) => c.sponsor_campaign_id === input.sponsor_campaign_id, "Campaign");
  const changes = versionFields(data, input);
  const id = nextId(data.partner_opportunities.map((o) => o.opportunity_id), "O", 3);
  const name = text(input, "opportunity_name", "Name");

  const opportunity: Opportunity = {
    opportunity_id: id,
    opportunity_name: name,
    brand_name: brand.brand_name,
    brand_id: brand.brand_id,
    primary_contact_name: contact.contact_name,
    primary_contact_id: contact.contact_id,
    originating_campaign_name: campaign.campaign_name,
    sponsor_campaign_id: campaign.sponsor_campaign_id,
    support_type: oneOf(input, "support_type", "Support type", ["cash", "in_kind"] as const),
    created_at: stamp,
    payment_status: "none",
    amount_received_inr: 0,
    due_date: null,
    first_payment_at: null,
    package_tier: null,
    agreed_50_advance: false,
  };
  const version: OpportunityVersion = {
    ...changes,
    history_id: historyId(stamp),
    opportunity_id: id,
    opportunity_name: name,
    brand_id: brand.brand_id,
    brand_name: brand.brand_name,
    effective_at: stamp,
  };
  return [
    insert("partner_opportunities", "opportunity_id", opportunity),
    insert("opportunity_history", "history_id", version),
  ];
}

/** Payment fields are simulated enrichment, so they are edited in place. */
export function updatePayment(data: Dataset, stamp: string, id: string, input: Input): Op[] {
  const deal = currentDeal(data, id);
  const status = oneOf(input, "payment_status", "Payment status", PAYMENT_STATUSES);
  const received = number(input, "amount_received_inr", "Amount received");
  const paidOn = input.first_payment_on ? date(input, "first_payment_on", "First payment date") : null;

  if (received > 0 && !paidOn) fail("Add the first payment date, or the amount won't be counted");
  if (paidOn && paidOn > istDate(stamp)) fail(`First payment can't be after ${istDate(stamp)}, the latest data`);
  if (received > 0 && (status === "none" || status === "invoiced")) {
    fail("Money received needs the status part paid or paid");
  }
  if (received === 0 && (status === "part_paid" || status === "paid")) {
    fail("Enter the amount received for a paid or part paid deal");
  }
  if (received > 0 && deal.stage !== "partner_confirmed") fail("Only confirmed deals can receive money");
  if (received > deal.confirmed && deal.stage === "partner_confirmed") {
    fail("Amount received is more than the confirmed value");
  }

  return [update("partner_opportunities", "opportunity_id", id, {
    payment_status: status,
    amount_received_inr: received,
    due_date: input.due_date ? date(input, "due_date", "Due date") : null,
    first_payment_at: paidOn ? keepTime(deal.first_payment_at, paidOn, "12:00:00") : null,
    package_tier: input.package_tier
      ? oneOf(input, "package_tier", "Package tier", PACKAGE_TIERS)
      : null,
    agreed_50_advance: checkbox(input, "agreed_50_advance"),
  })];
}
