// What the copilot can and cannot know.
export const SOURCE_FIELDS = {
  brands: "id, name, industry, owner",
  sponsor_contacts: "name, job title, brand",
  sponsor_campaigns: "name, channel, objective, audience, owner, planned dates",
  sponsor_interactions: "attempt, channel, event type, outcome, summary, time, brand, contact, campaign, owner",
  brand_qualification: "dated full versions: status, reason, campaign",
  partner_opportunities: "brand, contact, source campaign, support type (cash or in_kind)",
  opportunity_history: "dated full versions: stage, proposed value, confirmed value, owner",
  targets: "dated qualified-brand and confirmed-partnership counts",
  sponsor_activations: "link from a confirmed partnership to an attendee campaign",
};

export const ENRICHMENT_FIELDS = {
  brands: "past_sponsor, launch_in_window, event_fit (0-3), sector (private or psu), fit_score (computed)",
};

export const SIMULATED_FIELDS = {
  payments: "payment_status, amount_received_inr, due_date, first_payment_at, package_tier, agreed_50_advance",
  campaigns: "budget_inr, spent_inr, status",
  psu_visits: "office, visited_at, proposal_requested, advance_agreed",
  brand_starting_values: "the starting brand enrichment values are simulated until the team edits them",
};

export const KNOWN_GAPS = [
  "Bank receipts: confirmed_value_inr is a reported value. Received amounts in the app are simulated.",
  "Headliner status: not recorded.",
  "Competing fests and date clashes: not recorded.",
  "Sponsor history beyond 2025: the source covers one season only.",
];

export const DEFINITIONS = [
  "Brand stages count distinct brands. Repeat outreach is not a new brand.",
  "Histories use the latest version per entity on or before as_of, end of day India time.",
  "Funnel stages are separate populations. Step rates are the ratio to the previous stage, not cohort conversion.",
  "Campaign attribution is observational and brands can appear in several campaigns.",
  "A positive reply is not qualification, and qualification is not a confirmed partnership.",
  "The 2025 targets are counts. The rupee base and stretch targets are next season's plan.",
];
