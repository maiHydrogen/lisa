// Field lists for the edit forms, built on the server from current data.
import { defaultAsOf } from "@/lib/clock";
import { addDays, istDate } from "@/lib/dates";
import { stageLabel } from "@/lib/format";
import { teamMembers, type Deal } from "@/lib/metrics";
import type { Brand, Campaign, Dataset, Task } from "@/lib/types";
import { CAMPAIGN_STATUSES, CHANNELS } from "@/lib/writes/campaigns";
import { PACKAGE_TIERS, PAYMENT_STATUSES, STAGES } from "@/lib/writes/deals";
import { TASK_STATUSES } from "@/lib/writes/tasks";
import type { Input } from "@/lib/writes/input";
import type { Field, Option } from "./ActionForm";

const choices = (values: readonly string[]): Option[] =>
  values.map((value) => ({ value, label: stageLabel(value) }));

const ownerOptions = (data: Dataset): Option[] =>
  [...teamMembers(data)].map(([value, label]) => ({ value, label }))
    .sort((a, b) => a.label.localeCompare(b.label));

const campaignOptions = (data: Dataset): Option[] =>
  data.sponsor_campaigns.map((c) => ({ value: c.sponsor_campaign_id, label: c.campaign_name }));

export const campaignFields = (data: Dataset): Field[] => [
  { name: "campaign_name", label: "Name" },
  { name: "channel", label: "Channel", type: "select", options: choices(CHANNELS) },
  { name: "owner_id", label: "Owner", type: "select", options: ownerOptions(data) },
  { name: "status", label: "Status", type: "select", options: choices(CAMPAIGN_STATUSES) },
  { name: "planned_start", label: "Planned start", type: "date" },
  { name: "planned_end", label: "Planned end", type: "date" },
  { name: "budget_inr", label: "Budget in rupees (simulated)", type: "number" },
];

export const campaignValues = (c: Campaign): Input => ({
  campaign_name: c.campaign_name,
  channel: c.channel,
  owner_id: c.owner_id,
  status: c.status,
  planned_start: istDate(c.planned_start_at),
  planned_end: istDate(c.planned_end_at),
  budget_inr: String(c.budget_inr),
});

export const versionFields = (data: Dataset): Field[] => [
  { name: "stage", label: "Stage", type: "select", options: choices(STAGES) },
  { name: "owner_id", label: "Owner", type: "select", options: ownerOptions(data) },
  { name: "proposed_value_inr", label: "Proposed value in rupees", type: "number" },
  {
    name: "confirmed_value_inr", label: "Confirmed value in rupees (confirmed stage only)",
    type: "number", optional: true,
  },
];

export const versionValues = (deal: Deal): Input => ({
  stage: deal.stage,
  owner_id: deal.latest.owner_id,
  proposed_value_inr: String(deal.proposed),
  confirmed_value_inr: deal.confirmed ? String(deal.confirmed) : "",
});

export function newDealFields(data: Dataset): Field[] {
  const brands = [...data.brands].sort((a, b) => a.brand_name.localeCompare(b.brand_name));
  return [
    {
      name: "brand_id", label: "Brand", type: "select",
      options: brands.map((b) => ({ value: b.brand_id, label: b.brand_name })),
    },
    {
      name: "contact_id", label: "Primary contact", type: "select", filterBy: "brand_id",
      options: data.sponsor_contacts.map((c) => ({
        value: c.contact_id, label: `${c.contact_name}, ${c.job_title}`, group: c.brand_id,
      })),
    },
    { name: "opportunity_name", label: "Deal name" },
    { name: "sponsor_campaign_id", label: "Source campaign", type: "select", options: campaignOptions(data) },
    { name: "support_type", label: "Support type", type: "select", options: choices(["cash", "in_kind"]) },
    ...versionFields(data),
  ];
}

export const paymentFields: Field[] = [
  { name: "payment_status", label: "Payment status", type: "select", options: choices(PAYMENT_STATUSES) },
  { name: "amount_received_inr", label: "Amount received in rupees", type: "number" },
  { name: "due_date", label: "Due date", type: "date", optional: true },
  { name: "first_payment_on", label: "First payment date", type: "date", optional: true },
  { name: "package_tier", label: "Package tier", type: "select", options: choices(PACKAGE_TIERS), optional: true },
  { name: "agreed_50_advance", label: "Agreed to a 50% advance", type: "checkbox" },
];

export const paymentValues = (deal: Deal): Input => ({
  payment_status: deal.payment_status,
  amount_received_inr: String(deal.amount_received_inr),
  due_date: deal.due_date ?? "",
  first_payment_on: deal.first_payment_at ? istDate(deal.first_payment_at) : "",
  package_tier: deal.package_tier ?? "",
  agreed_50_advance: deal.agreed_50_advance ? "on" : "",
});

export const brandFields: Field[] = [
  { name: "sector", label: "Sector", type: "select", options: choices(["private", "psu"]) },
  { name: "event_fit", label: "Event fit, 0 to 3", type: "number" },
  { name: "past_sponsor", label: "Past sponsor", type: "checkbox" },
  { name: "launch_in_window", label: "Launch in the fest window", type: "checkbox" },
];

export const brandValues = (b: Brand): Input => ({
  sector: b.sector,
  event_fit: String(b.event_fit),
  past_sponsor: b.past_sponsor ? "on" : "",
  launch_in_window: b.launch_in_window ? "on" : "",
});

export function taskFormFields(data: Dataset, withStatus = false): Field[] {
  return [
    { name: "title", label: "Title" },
    {
      name: "owner", label: "Owner", type: "select",
      options: ownerOptions(data).map((o) => ({ value: o.label, label: o.label })),
    },
    { name: "due_date", label: "Due date", type: "date" },
    {
      name: "link", label: "Linked deal or campaign", type: "select", optional: true,
      options: [
        ...data.partner_opportunities.map((o) => ({
          value: `deal:${o.opportunity_id}`, label: `Deal: ${o.brand_name} (${o.opportunity_id})`,
        })),
        ...campaignOptions(data).map((c) => ({ value: `campaign:${c.value}`, label: `Campaign: ${c.label}` })),
      ],
    },
    ...(withStatus
      ? [{ name: "status", label: "Status", type: "select" as const, options: choices(TASK_STATUSES) }]
      : []),
  ];
}

export const taskValues = (t: Task): Input => ({
  title: t.title,
  owner: t.owner,
  due_date: t.due_date,
  status: t.status,
  link: t.opportunity_id ? `deal:${t.opportunity_id}` : t.campaign_id ? `campaign:${t.campaign_id}` : "",
});

/** A new task is due three days after the latest data, not after today's real date. */
export const defaultDueDate = (data: Dataset) => addDays(defaultAsOf(data), 3);
