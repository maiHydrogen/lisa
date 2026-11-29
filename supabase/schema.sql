-- Run once in the Supabase SQL editor, then `npm run db:seed`.
-- Source tables keep the workbook's column names and IDs.
-- Columns marked "enrichment" are not in the source data. Payment, budget and visit values are simulated.

create table if not exists event (
  event_name text primary key,
  history_start date not null,
  history_end date not null,
  event_starts_at timestamptz not null,
  event_ends_at timestamptz not null,
  timezone text not null,
  currency text not null,
  fictional boolean not null
);

create table if not exists targets (
  effective_at timestamptz primary key,
  qualified_brands_goal integer not null,
  confirmed_partnerships_goal integer not null,
  target_version text not null
);

create table if not exists brands (
  brand_id text primary key,
  brand_name text not null,
  industry text not null,
  owner_name text not null,
  owner_id text not null,
  created_at timestamptz not null,
  -- enrichment
  past_sponsor boolean not null default false,
  launch_in_window boolean not null default false,
  event_fit smallint not null default 0 check (event_fit between 0 and 3),
  sector text not null default 'private' check (sector in ('private', 'psu')),
  fit_score integer not null default 0
);

create table if not exists sponsor_contacts (
  contact_id text primary key,
  contact_name text not null,
  job_title text not null,
  brand_name text not null,
  brand_id text not null references brands,
  created_at timestamptz not null
);

create table if not exists sponsor_campaigns (
  sponsor_campaign_id text primary key,
  campaign_name text not null,
  channel text not null,
  objective text not null,
  audience text not null,
  owner_name text not null,
  owner_id text not null,
  planned_start_at timestamptz not null,
  planned_end_at timestamptz not null,
  created_at timestamptz not null,
  -- enrichment (simulated)
  budget_inr integer not null default 0,
  spent_inr integer not null default 0,
  status text not null default 'active' check (status in ('active', 'paused', 'stopped'))
);

create table if not exists sponsor_interactions (
  interaction_id text primary key,
  attempt_id text not null,
  origin_interaction_id text,
  brand_name text not null,
  contact_name text not null,
  campaign_name text not null,
  channel text not null,
  event_type text not null,
  outcome text not null,
  summary text not null,
  occurred_at timestamptz not null,
  brand_id text not null references brands,
  contact_id text not null references sponsor_contacts,
  sponsor_campaign_id text not null references sponsor_campaigns,
  owner_id text not null
);

create table if not exists brand_qualification (
  history_id text primary key,
  brand_name text not null,
  qualification_status text not null
    check (qualification_status in ('unreviewed', 'engaged', 'qualified', 'unqualified', 'dormant')),
  reason text not null,
  source_campaign_name text not null,
  effective_at timestamptz not null,
  brand_id text not null references brands,
  sponsor_campaign_id text not null references sponsor_campaigns
);

create table if not exists partner_opportunities (
  opportunity_id text primary key,
  opportunity_name text not null,
  brand_name text not null,
  primary_contact_name text not null,
  originating_campaign_name text not null,
  support_type text not null check (support_type in ('cash', 'in_kind')),
  created_at timestamptz not null,
  brand_id text not null references brands,
  primary_contact_id text not null references sponsor_contacts,
  sponsor_campaign_id text not null references sponsor_campaigns,
  -- enrichment (simulated)
  payment_status text not null default 'none'
    check (payment_status in ('none', 'invoiced', 'part_paid', 'paid')),
  amount_received_inr integer not null default 0,
  due_date date,
  first_payment_at timestamptz,
  package_tier text check (package_tier in ('title', 'associate', 'category', 'micro')),
  agreed_50_advance boolean not null default false
);

-- Append-only: an edit inserts a new full-state row. Never update in place.
create table if not exists opportunity_history (
  history_id text primary key,
  opportunity_name text not null,
  brand_name text not null,
  stage text not null check (stage in
    ('prospecting', 'contacted', 'proposal_sent', 'negotiating', 'partner_confirmed', 'lost', 'withdrawn')),
  proposed_value_inr integer,
  confirmed_value_inr integer,
  owner_name text not null,
  owner_id text not null,
  effective_at timestamptz not null,
  opportunity_id text not null references partner_opportunities,
  brand_id text not null references brands
);

create table if not exists sponsor_activations (
  activation_id text primary key,
  brand_name text not null,
  opportunity_name text not null,
  attendee_campaign_name text not null,
  activation_note text not null,
  linked_at timestamptz not null,
  brand_id text not null references brands,
  opportunity_id text not null references partner_opportunities,
  attendee_campaign_id text not null
);

create table if not exists tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  owner text not null,
  due_date date not null,
  status text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  opportunity_id text references partner_opportunities,
  campaign_id text references sponsor_campaigns,
  source text not null default 'manual' check (source in ('manual', 'copilot')),
  created_at timestamptz not null
);

create table if not exists settings (
  key text primary key,
  value jsonb not null
);

-- Each rule is {"text": ..., "any": [[{metric, op, value}, ...], ...]}.
-- A rule matches when every condition in any one group holds.
-- status is the team's own decision; the automatic status is computed in lib/metrics.ts.
create table if not exists bets (
  id text primary key,
  name text not null,
  rank integer not null,
  kpi text not null,
  scale_rule jsonb not null,
  change_rule jsonb not null,
  stop_rule jsonb not null,
  status text check (status in ('scale', 'hold', 'change', 'stop')),
  status_note text,
  status_set_at timestamptz
);
-- For databases created before overrides had notes.
alter table bets add column if not exists status_note text;
alter table bets add column if not exists status_set_at timestamptz;

-- enrichment (simulated)
create table if not exists psu_visits (
  id text primary key,
  office text not null,
  visited_at timestamptz not null,
  proposal_requested boolean not null default false,
  advance_agreed boolean not null default false
);

-- No-auth demo: only the server's admin client talks to the database.
alter table event disable row level security;
alter table targets disable row level security;
alter table brands disable row level security;
alter table sponsor_contacts disable row level security;
alter table sponsor_campaigns disable row level security;
alter table sponsor_interactions disable row level security;
alter table brand_qualification disable row level security;
alter table partner_opportunities disable row level security;
alter table opportunity_history disable row level security;
alter table sponsor_activations disable row level security;
alter table tasks disable row level security;
alter table settings disable row level security;
alter table bets disable row level security;
alter table psu_visits disable row level security;

-- Replaces the ten source tables in one transaction, so a failed import changes nothing.
-- Tasks are kept; links to deals or campaigns that no longer exist are cleared.
-- When app_data is given (demo reset), tasks, settings, bets and psu_visits are replaced too.
create or replace function replace_source_data(source jsonb, app_data jsonb default null)
returns void language plpgsql as $$
begin
  create temp table task_links on commit drop as select id, opportunity_id, campaign_id from tasks;
  update tasks set opportunity_id = null, campaign_id = null;

  if app_data is not null then
    delete from tasks; delete from psu_visits; delete from bets; delete from settings;
  end if;
  delete from sponsor_activations; delete from opportunity_history; delete from partner_opportunities;
  delete from brand_qualification; delete from sponsor_interactions; delete from sponsor_contacts;
  delete from sponsor_campaigns; delete from brands; delete from targets; delete from event;

  insert into event select * from jsonb_populate_recordset(null::event, source->'event');
  insert into targets select * from jsonb_populate_recordset(null::targets, source->'targets');
  insert into brands select * from jsonb_populate_recordset(null::brands, source->'brands');
  insert into sponsor_campaigns select * from jsonb_populate_recordset(null::sponsor_campaigns, source->'sponsor_campaigns');
  insert into sponsor_contacts select * from jsonb_populate_recordset(null::sponsor_contacts, source->'sponsor_contacts');
  insert into sponsor_interactions select * from jsonb_populate_recordset(null::sponsor_interactions, source->'sponsor_interactions');
  insert into brand_qualification select * from jsonb_populate_recordset(null::brand_qualification, source->'brand_qualification');
  insert into partner_opportunities select * from jsonb_populate_recordset(null::partner_opportunities, source->'partner_opportunities');
  insert into opportunity_history select * from jsonb_populate_recordset(null::opportunity_history, source->'opportunity_history');
  insert into sponsor_activations select * from jsonb_populate_recordset(null::sponsor_activations, source->'sponsor_activations');

  if app_data is not null then
    insert into settings select * from jsonb_populate_recordset(null::settings, app_data->'settings');
    insert into bets select * from jsonb_populate_recordset(null::bets, app_data->'bets');
    insert into psu_visits select * from jsonb_populate_recordset(null::psu_visits, app_data->'psu_visits');
    insert into tasks select * from jsonb_populate_recordset(null::tasks, app_data->'tasks');
  else
    update tasks t set opportunity_id = l.opportunity_id from task_links l
      where t.id = l.id and l.opportunity_id in (select opportunity_id from partner_opportunities);
    update tasks t set campaign_id = l.campaign_id from task_links l
      where t.id = l.id and l.campaign_id in (select sponsor_campaign_id from sponsor_campaigns);
  end if;
end;
$$;

-- Newer Supabase projects don't give API roles access to tables made in the SQL editor.
-- Only the server's service role gets access; the anon and authenticated roles get none.
grant usage on schema public to service_role;
grant select, insert, update, delete on all tables in schema public to service_role;
grant execute on function replace_source_data(jsonb, jsonb) to service_role;
revoke execute on function replace_source_data(jsonb, jsonb) from public, anon, authenticated;
