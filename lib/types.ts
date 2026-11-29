export type Stage =
  | "prospecting" | "contacted" | "proposal_sent" | "negotiating"
  | "partner_confirmed" | "lost" | "withdrawn";

export type BetStatus = "scale" | "hold" | "change" | "stop";

// Timestamps are ISO strings with an offset. Dates are YYYY-MM-DD.
export type EventInfo = {
  event_name: string; history_start: string; history_end: string;
  event_starts_at: string; event_ends_at: string;
  timezone: string; currency: string; fictional: boolean;
};

export type Target = {
  effective_at: string; qualified_brands_goal: number;
  confirmed_partnerships_goal: number; target_version: string;
};

export type SourceBrand = {
  brand_id: string; brand_name: string; industry: string;
  owner_name: string; owner_id: string; created_at: string;
};

export type Contact = {
  contact_id: string; contact_name: string; job_title: string;
  brand_name: string; brand_id: string; created_at: string;
};

export type SourceCampaign = {
  sponsor_campaign_id: string; campaign_name: string; channel: string;
  objective: string; audience: string; owner_name: string; owner_id: string;
  planned_start_at: string; planned_end_at: string; created_at: string;
};

export type Interaction = {
  interaction_id: string; attempt_id: string; origin_interaction_id: string | null;
  brand_name: string; contact_name: string; campaign_name: string; channel: string;
  event_type: string; outcome: string; summary: string; occurred_at: string;
  brand_id: string; contact_id: string; sponsor_campaign_id: string; owner_id: string;
};

export type Qualification = {
  history_id: string; brand_name: string; qualification_status: string; reason: string;
  source_campaign_name: string; effective_at: string; brand_id: string; sponsor_campaign_id: string;
};

export type SourceOpportunity = {
  opportunity_id: string; opportunity_name: string; brand_name: string;
  primary_contact_name: string; originating_campaign_name: string;
  support_type: "cash" | "in_kind"; created_at: string;
  brand_id: string; primary_contact_id: string; sponsor_campaign_id: string;
};

export type OpportunityVersion = {
  history_id: string; opportunity_name: string; brand_name: string; stage: Stage;
  proposed_value_inr: number | null; confirmed_value_inr: number | null;
  owner_name: string; owner_id: string; effective_at: string;
  opportunity_id: string; brand_id: string;
};

export type Activation = {
  activation_id: string; brand_name: string; opportunity_name: string;
  attendee_campaign_name: string; activation_note: string; linked_at: string;
  brand_id: string; opportunity_id: string; attendee_campaign_id: string;
};

export type SourceData = {
  event: EventInfo[];
  targets: Target[];
  brands: SourceBrand[];
  sponsor_contacts: Contact[];
  sponsor_campaigns: SourceCampaign[];
  sponsor_interactions: Interaction[];
  brand_qualification: Qualification[];
  partner_opportunities: SourceOpportunity[];
  opportunity_history: OpportunityVersion[];
  sponsor_activations: Activation[];
};

// Everything below is enrichment or app data, not 2025 history.
export type Brand = SourceBrand & {
  past_sponsor: boolean; launch_in_window: boolean; event_fit: number;
  sector: "private" | "psu"; fit_score: number;
};

export type Campaign = SourceCampaign & {
  budget_inr: number; spent_inr: number; status: "active" | "paused" | "stopped";
};

export type PaymentStatus = "none" | "invoiced" | "part_paid" | "paid";
export type PackageTier = "title" | "associate" | "category" | "micro";

export type Opportunity = SourceOpportunity & {
  payment_status: PaymentStatus; amount_received_inr: number;
  due_date: string | null; first_payment_at: string | null;
  package_tier: PackageTier | null; agreed_50_advance: boolean;
};

export type Task = {
  id: string; title: string; owner: string; due_date: string;
  status: "todo" | "doing" | "done"; opportunity_id: string | null;
  campaign_id: string | null; source: "manual" | "copilot"; created_at: string;
};

export type Condition = { metric: string; op: ">=" | ">" | "<=" | "<" | "=="; value: number };
export type Rule = { text: string; any: Condition[][] };

export type Bet = {
  id: string; name: string; rank: number; kpi: string;
  scale_rule: Rule; change_rule: Rule; stop_rule: Rule;
  // The team's override of the automatic status.
  status: BetStatus | null; status_note: string | null; status_set_at: string | null;
};

export type PsuVisit = {
  id: string; office: string; visited_at: string;
  proposal_requested: boolean; advance_agreed: boolean;
};

export type ProjectionDrivers = {
  warm_brands: number; warm_close_rate: number; cold_brands: number; cold_close_rate: number;
  avg_deal_inr: number; cash_share: number; collected_pre_fest_rate: number;
  micro_count: number; micro_value_inr: number;
  psu_deals: number; psu_value_inr: number; psu_advance_rate: number;
};

export type Settings = {
  base_target_inr: number;
  stretch_target_inr: number;
  stage_weights: Record<Stage, number>;
  stale_rule: { needs_task_days: number; escalate_days: number };
  projection_base: ProjectionDrivers;
  projection_stretch: ProjectionDrivers;
};

export type SettingRow = { key: keyof Settings; value: Settings[keyof Settings] };

export type Dataset = Omit<SourceData, "brands" | "sponsor_campaigns" | "partner_opportunities"> & {
  brands: Brand[];
  sponsor_campaigns: Campaign[];
  partner_opportunities: Opportunity[];
  tasks: Task[];
  settings: SettingRow[];
  bets: Bet[];
  psu_visits: PsuVisit[];
};

export type DuplicatesRemoved = {
  sponsor_interactions: number; brand_qualification: number; opportunity_history: number;
};

export type Fixture = Dataset & { meta: { duplicatesRemoved: DuplicatesRemoved } };
