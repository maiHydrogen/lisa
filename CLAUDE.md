# Project: Sponsorship Growth Center (RISA APM assignment, Challenge B)

Command center for a college-fest sponsorship team: funnel analytics, campaign/deal/task management, and an AI copilot grounded in live data.

## Stack (do not change)
Next.js 14+ App Router, TypeScript, Tailwind, Recharts, Supabase Postgres (supabase-js), Google Gemini via @google/genai with function calling, Vitest. Deploy on Vercel. No auth.

## Working rules
- Be terse. Don't explain code unless asked. Don't print whole files back to me.
- Keep files small and focused. No new dependencies without saying why in one line.
- All metric logic lives in `lib/metrics.ts` as pure functions, used by BOTH the UI and the copilot tools. Never duplicate metric logic.
- Code should read like a careful human wrote it: plain names, short functions, comments only where the reason isn't obvious. No emoji, no em-dashes in UI text.
- After each phase: run `npm test` and `npm run build`, fix failures, then stop.
- Tests run in memory on data/seed-fixture.json and never read or write the live DB. Metric functions and copilot tools take their data as an argument (or a loader) so tests can pass the fixture.
- Scripts that run outside Next.js (seed, reset, eval) load env with `tsx --env-file=.env.local` in their npm script, not dotenv inside the file (ESM imports would create the Supabase client before dotenv runs).

## Data rules (from the dataset's Read me, must hold everywhere)
- Source: data/Sponsor_Dataset.xlsx, sheets: Event, Targets, Brands, Sponsor contacts, Sponsor campaigns, Sponsor interactions, Brand qualification, Partner opportunities, Opportunity history, Sponsor activations.
- Deduplicate rows by stable ID (interaction_id, history_id) on import.
- Histories (Brand qualification, Opportunity history) are full-state versions: for a snapshot date D, use the latest version per entity with effective_at <= end of D in Asia/Kolkata. Nothing after D may leak in.
- Brands, contacts, attempts, qualified brands, confirmed partnerships are separate populations. Repeat outreach is not a new brand. Count distinct brand_id for brand-level funnel stages.
- Campaign attribution is observational. Positive reply != qualified != confirmed.
- confirmed_value_inr is reported value, not bank receipt.
- Targets: use the latest target_version with effective_at <= D. Targets are counts: qualified_brands_goal = brands whose latest qualification is qualified; confirmed_partnerships_goal = opportunities whose latest stage is partner_confirmed.
- Metric definitions at snapshot D: brands reached = distinct brand_id with an interaction <= D; replied = distinct brands with event_type replied (any outcome); positive = replied with outcome positive; qualified = latest qualification_status qualified; opportunities = opportunities with a history version <= D; confirmed = latest stage partner_confirmed. Campaign attribution: brands and replies by the interaction's sponsor_campaign_id, qualified by the qualification row's sponsor_campaign_id, opportunities and confirmed by the opportunity's sponsor_campaign_id. Brand counts overlap across campaigns (they sum to 192 for 180 distinct brands).
- Funnel stages are separate populations, not a nested cohort (15 of the 57 brands with opportunities are not currently qualified). Label step rates as "ratio to previous stage", never as cohort conversion, in the UI and in copilot answers.
- Timestamps: xlsx datetimes have no zone but are India time. Store every timestamp as timestamptz with +05:30 attached on import; compute day cutoffs in Asia/Kolkata.
- The fest ran 12-13 April 2025; records end 20 April, so the default snapshot is after the fest. Pass the fest dates and days to/after the fest into the copilot context.
- Simulation clock: the default asOf is max(effective_at/occurred_at in the DB) (2025-04-20 after seeding), never the real date, so staleness and weekly rates stay realistic. UI writes stamp effective_at = latest DB timestamp + 1 second (one helper, lib/clock.ts stampNow(), used by every write and by tests), so repeated edits stay on 2025-04-20 instead of rolling the clock forward. Server actions return the stamp; if the URL's asOf is earlier than it, the client drops the asOf param so the page falls back to the simulation clock and shows the change. Append-only versioning still holds.
- Supabase: one server-only admin client using SUPABASE_SERVICE_ROLE_KEY; never query from the browser. RLS stays disabled in schema.sql (no-auth demo). The data loader pages through every table with .range() in 1000-row chunks (PostgREST caps a select at 1000 rows and interactions already has 950).

## Known 2025 answers (tests must assert these at snapshot 2025-04-20)
brands 180; brands replied 109 (positive 74); meetings held 60 (same 60 brands as qualified); qualified (latest status) 60; opportunities 58; confirmed 24; confirmed value 2,240,000 (cash 2,000,000 from 20 deals, in-kind 240,000 from 4); avg confirmed 93,333; open opportunities (not confirmed/lost/withdrawn) 26 worth 1,440,000 proposed; duplicates removed: interactions 3, opp history 2, qualification 1.
Per campaign confirmed: SC02 8 (785,000), SC04 7 (670,000), SC05 9 (785,000), SC01/SC03/SC06 0.
Per campaign brands / replied / qualified: SC01 91/34/7, SC02 8/8/8, SC03 37/30/10, SC04 17/17/13, SC05 19/19/15, SC06 20/10/7.
Warm (SC02, SC04, SC05) 44 brands; reached only by cold campaigns 136; 5 brands touched by both, all 5 confirmed via warm. Warm-originated opportunities 25 (24 confirmed); cold-originated 33 (0 confirmed). All 26 open opportunities are cold-originated (SC01 9, SC03 9, SC06 8).
Snapshot 2025-03-01 (no-leak test): brands reached 113, replied 69, qualified 40, opportunities 36, confirmed 10 worth 915,000, open 23 worth 1,390,000, target version "Sponsor launch plan" (40/20).
Snapshot 2025-03-15: brands reached 152, replied 94, qualified 55, opportunities 51, confirmed 17 worth 1,505,000, open 30 worth 1,890,000, target version "Sponsor revised plan" (55/28).

## Enrichment (not in source data; label as "enrichment" in UI and copilot)
brands: past_sponsor bool, launch_in_window bool, event_fit 0-3, sector ('private'|'psu'), fit_score computed.
opportunities: payment_status ('none'|'invoiced'|'part_paid'|'paid'), amount_received_inr, due_date, first_payment_at, package_tier ('title'|'associate'|'category'|'micro'), agreed_50_advance bool. Label these as simulated.
sponsor_campaigns: budget_inr, spent_inr, status ('active'|'paused'|'stopped'). The source has no spend data; label as simulated. Campaign metrics add cost per qualified brand and per confirmed deal.
psu_visits table: id, office, visited_at, proposal_requested bool, advance_agreed bool (simulated).
Warm intros = interactions with event_type introduction_received, outcome introduced (source data, verified: 30 rows, 27 brands, about 2.4 a week in 2025).
All simulated values are seeded deterministically in scripts/seed.ts.

## Strategy constants (editable in a settings table)
Base target ₹26.7L, stretch ₹60.8L cash collected pre-fest.
Stage weights: prospecting .1, contacted .2, proposal_sent .4, negotiating .6, partner_confirmed 1.
Stale rule: no update 14 days -> needs task; 21 days -> close or escalate.
Bet thresholds (scale/change/stop) per bet, stored as rows so the UI and copilot read the same values.