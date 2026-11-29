# Lisa : Sponsorship Growth Center - CampusFest Bengaluru
 
RISA Labs Growth APM assignment, IIT Guwahati campus hiring 2026-27
**Challenge B: Sponsorship Growth**.
 
| Deliverable | Link |
|---|---|
| 3-slide strategy (PDF) | `[add link]` |
| Live product (dashboard, campaign and task manager, AI copilot) | `[add Vercel URL]` |
| Source code | `[add GitHub URL]` |
| Demo video (optional) | `[add link]` |
 
---
 
## 1. The short version
 
- **Goal:** maximise sponsorship **cash collected before the fest**.
- **Target:** ₹26.7L base (+34% on 2025) and ₹60.8L stretch (3.0x). Net of perks, discounts and fees, the stretch is about ₹58L.
- **Main finding from the data:** all 24 confirmed partnerships in 2025 came from trust channels (alumni intros, creator referrals, inbound form). The 136 brands reached only by cold email, LinkedIn or revival confirmed none, and the 5 cold-touched brands that later got a warm introduction all signed.
- **Strategy:** scale warm intros (alumni perks, student passes), collect cash early, price better, target smarter, and run a small, bounded PSU test.
- **Product:** a command center that tracks the funnel from the raw data, lets the team edit campaigns, deals and tasks, and has an AI copilot that answers only from live data, creates tasks only after confirmation, and says when the data can't answer.
## 2. City choice: Bengaluru
 
- India's densest base of startups, D2C brands and tech HQs, so marketing and hiring budgets sit close enough to pitch in person. **[A]**
- A large student and young-professional audience, which is what fest sponsors pay to reach.
- Trade-off: more competing fests and events in the city, which makes the clash check (section 5, enrichment) important.
## 3. Data sources
 
Every number is tagged in the slides: **[S]** sourced from the dataset, **[A]** assumption.
 
| Source | What it gave | Type |
|---|---|---|
| `Sponsor_Dataset.xlsx` (provided) | CampusFest 2025 brands, contacts, 6 campaigns, interactions, qualification history, opportunity history, targets, activations | [S] synthetic but treated as the baseline |
| Interview with a finance head of Alcheringa (IIT Guwahati's cultural fest) | 8 practitioner insights on how sponsors decide (section 5) | Primary research, qualitative |
| Public rival-fest sponsor lists and recent funding news | Prospect list for fit-scored targeting | To be gathered in execution |
| Inflation | +5% price uplift on 2025 deal values | [A] roughly in line with recent Indian CPI |
 
### Data handling rules followed (from the dataset's Read me)
 
- Removed exact duplicate rows by stable ID: 3 interaction rows, 2 opportunity-history rows, 1 qualification row.
- For histories, used the **latest version per entity** with `effective_at` on or before the selected snapshot date (end of day, Asia/Kolkata). Later outcomes never leak into earlier snapshots.
- Counted brands, contacts, attempts, qualified brands and confirmed partnerships as **separate populations**. Repeated outreach to a brand is not a new brand.
- Campaign attribution is **observational**. A positive reply does not mean qualified, and qualified does not mean confirmed.
- `confirmed_value_inr` is a **reported** amount, not proof of bank receipt. Collection is therefore modelled as an assumption and tracked as a simulated field in the product.
## 4. 2025 baseline (deduplicated) [S]
 
| Stage | Count | Step rate |
|---|---|---|
| Brands targeted | 180 | – |
| Brands that replied | 109 | 61% |
| Meetings held = brands qualified | 60 | 55% |
| Opportunities opened | 58 | 97% |
| Reached proposal or later | 46 | 79% |
| Partner confirmed | 24 | 52% of proposals |
| Confirmed value | ₹22.4L (₹20.0L cash, ₹2.4L in-kind) | avg ₹93K |
 
Step rates are ratios to the previous stage, not cohort conversion: the dataset treats these as separate populations, and 15 of the 57 brands with opportunities are not currently qualified.
 
- Targets: launch plan 40 qualified / 20 confirmed; revised plan (15 Mar) 55 qualified / 28 confirmed.
- Result: qualification beat plan (60 vs 55); confirmation missed (24 vs 28). **The leak is qualified to signed.**
- Deals took about 10 days from opportunity to confirmation (median 10, range 5 to 13).
- 26 opportunities ended open (₹14.4L proposed); their median last stage update was 28 Feb, six weeks before the fest.
### By campaign [S]
 
| Campaign | Brands | Replied | Qualified | Confirmed | ₹ confirmed |
|---|---|---|---|---|---|
| Warm Partner Introductions | 8 | 8 | 8 | 8 | 7.85L |
| Partner Interest Form | 17 | 17 | 13 | 7 | 6.70L |
| Creator Network Referrals | 19 | 19 | 15 | 9 | 7.85L |
| Brand Discovery Email | 91 | 34 | 7 | 0 | 0 |
| Brand Leader LinkedIn | 37 | 30 | 10 | 0 | 0 |
| Past Conversation Revival | 20 | 10 | 7 | 0 | 0 |
 
Caveat: the warm-intro channel has only 8 brands, so its 100% close rate is a small sample. That is why the model applies a haircut (55% observed warm close rate becomes 45% base, 50% stretch). At the opportunity level the split is starker: warm-originated opportunities closed 24 of 25, cold-originated 0 of 33, and all 26 open deals are cold.
 
Brand counts overlap across campaigns (they sum to 192 for 180 distinct brands). Distinct split: 44 warm brands, 136 reached only by cold campaigns.
 
## 5. Primary research: finance head interview
 
| Insight | How it is used |
|---|---|
| 1. Check a company's sponsorship history and recent event spend | `past_sponsor` flag; renewals are the first warm list |
| 2. Brands with new product launches need audience engagement | `launch_in_window` flag in the fit score |
| 3. Event-specific brands (stunt show, then mobility or energy drinks) | `event_fit` score |
| 4. Negotiate deliverables against past deals, adjusted for inflation | Price card = 2025 deal values +5% |
| 5. Benchmark budgets against recent nearby fests | Benchmark table (to collect) |
| 6. A confirmed headliner raises sponsor confidence; unconfirmed is a gamble | Headliner reveal used as the sales trigger; tracked as an event-level variable |
| 7. Competing fests in the same city or dates reduce sponsorship | Clash check before pitching |
| 8. Private firms care about footfall (warm or cold contact); PSUs fund through CSR/SDG budgets and close in person in 1-2 sittings | Two pipelines with different playbooks; PSU is bet 5 |
 
None of these fields exist in the dataset. They are added as **enrichment fields** in the product and labelled as such, so the copilot can say "this is enrichment data, not 2025 history."
 
## 6. Who we target, and why they pay (Slide 1) [A]
 
| Segment | Motivation | Selection criteria |
|---|---|---|
| Consumer, D2C, food and beverage | Footfall, sampling, launch buzz | Launch in the fest window, event fit |
| Tech, fintech, edtech | Talent pipeline, brand with students | Past fest spend, active hiring |
| Local and early-stage brands | Nearby leads | Micro tier only (₹25-75K) |
| PSUs | CSR and SDG budgets | Office near campus, CSR-eligible theme |
 
## 7. Target model (Slide 1)
 
$$\text{Cash collected} = \text{Brands} \times \text{Close rate} \times \text{Avg deal} \times \text{Cash share} \times \text{Collected pre-fest} + \text{Micro} + \text{PSU}$$
 
| Driver | 2025 [S] | Base | Stretch | Basis |
|---|---|---|---|---|
| Warm brands x close rate | 44 x 55% | 60 x 45% | 90 x 50% | [A] alumni perks + student passes grow intros; close rate haircut for small sample |
| Fit-scored cold x close rate | 136 x 0% | 100 x 5% | 100 x 8% | [A] top 100 by fit score, **excluding** warm-intro brands (no double counting; in 2025, 5 of 180 brands were touched by both, and all 5 signed through the warm channel) |
| Private deals | 24 | 27 + 5 = 32 | 45 + 8 = 53 | calc |
| Avg deal | ₹93K | ₹98K | ₹110K | [A] +5% inflation; stretch adds tier and add-on uplift |
| Cash share of value | 89% | 89% | 92% | [S] 2025; stretch assumes fewer in-kind deals |
| Collected before fest | unknown | 85% | 92% | [A] milestone billing and upfront discount |
| **Private cash collected** | – | **₹23.7L** | **₹49.3L** | calc |
| Self-serve micro packages | 0 | 10 x ₹30K = ₹3.0L | 25 x ₹40K = ₹10.0L | [A] paid upfront by UPI |
| PSU CSR deals (25% advance pre-fest) | 0 | 0 | 4 x ₹1.5L x 25% = ₹1.5L | [A] stretch only |
| **Cash collected before fest** | ₹20.0L reported | **₹26.7L** | **₹60.8L** | |
 
### Calculations
 
**Base**
- Deals: 60 x 0.45 = 27 warm; 100 x 0.05 = 5 cold; total 32.
- Value: 32 x ₹98K = ₹31.36L.
- Cash: ₹31.36L x 0.89 = ₹27.91L.
- Collected: ₹27.91L x 0.85 = **₹23.72L**.
- Plus micro ₹3.0L = **₹26.7L** (+34% on ₹20.0L).
**Stretch**
- Deals: 90 x 0.50 = 45 warm; 100 x 0.08 = 8 cold; total 53.
- Value: 53 x ₹110K = ₹58.30L.
- Cash: ₹58.30L x 0.92 = ₹53.636L.
- Collected: ₹53.636L x 0.92 = ₹49.345L, shown as **₹49.3L**.
- Plus micro ₹10.0L, plus PSU ₹1.5L = ₹60.845L, shown as **₹60.8L** (3.0x).
Intermediate figures are carried unrounded; only the displayed totals are rounded to one decimal.
 
**Gross vs net (stretch):** direct costs are alumni perks ₹1.0L, early-pay discounts ₹1.5L, payment fees about ₹20K (UPI and NEFT/RTGS are zero-fee; only optional card or payment-link charges), design and travel ₹35K, about ₹3.1L in all. Net pre-fest cash is about **₹58L**.
 
### Collection timeline (fest week = T)
 
| Window | What happens |
|---|---|
| T-12 to T-8 weeks | Price card and procurement kit ready; warm intros and renewals pitched first; micro page live for local and early-stage brands (week 2) |
| T-8 to T-4 weeks | Most signatures; 50% advance invoiced on signing; headliner reveal used as the trigger |
| T-4 to T-2 weeks | Balance invoices due 2 weeks before the fest; if coverage is below 3x, expand micro inventory and discounts |
| T-2 weeks to T | Escalate unpaid invoices; no new deals counted unless paid upfront |
 
### Capacity check
 
- 2025: 3 owners handled 58 opportunities (about 19 each).
- Opportunities needed at a ~45% opportunity-to-confirmed rate: base 32 / 0.45 ≈ 71, stretch 53 / 0.45 ≈ 118. 2025's blended rate was 41% (warm 96%, cold 0%), so 45% assumes a warmer mix; at 41% the stretch needs about 129 opportunities, or 7 owners.
- So base needs 4 owners; stretch needs 6 owners plus alumni and student sourcing.
### The assumption that matters most
 
The stretch needs warm intros to roughly double (44 to 90). If intros stay near 2025 levels, the outcome falls back towards the base case. Bets 1 and 2 exist to make this happen, and Slide 3 sets the thresholds that tell us early.
 
## 8. Five bets and prioritisation (Slide 2)
 
### Framework: weighted ICE-T
 
Each idea scored 1-10 on four criteria:
 
| Criterion | Weight | Why |
|---|---|---|
| Impact (₹ uplift) | 40% | The goal is cash |
| Confidence (evidence) | 25% | 2025 data beats opinion |
| Ease (cost, people) | 15% | Small student team |
| Time-to-cash | 20% | Only pre-fest cash counts |
 
| # | Bet | I | C | E | T | Score |
|---|---|---|---|---|---|---|
| 1 | Warm-intro engine | 9 | 8 | 6 | 7 | **7.9** |
| 2 | Cash-first collection | 7 | 8 | 8 | 9 | **7.8** |
| 3 | Packaging and pricing | 6 | 6 | 8 | 5 | **6.1** |
| 4 | Fit-scored targeting | 5 | 4 | 6 | 5 | **4.9** |
| 5 | PSU in-person CSR track | 2 | 3 | 4 | 3 | **2.8** |
 
Score = 0.40 I + 0.25 C + 0.15 E + 0.20 T. Example for bet 1: 3.6 + 2.0 + 0.9 + 1.4 = 7.9.
 
### Bet details
 
| # | Bet | Standalone uplift (how calculated) | Budget · team · time |
|---|---|---|---|
| 1 | **Warm-intro engine.** Alumni who source a signed sponsor get perks, not cash: VIP hospitality, logo visibility for their company, and credit for their alumni chapter. Current students who bring a confirmed sponsor get free passes (one or more events, or the main event). A first-touch registration rule decides who gets credit. Plus creator referrals and a better inbound form. | +21 deals x ₹93K x 89% cash ≈ **+₹17L** | ₹1.0L perks budget [A], spent only on signed deals. 2 owners. Weeks 0-10. |
| 2 | **Cash-first collection.** 8% off for payment within 7 days; 50/50 milestone billing with the balance due 2 weeks before the fest; procurement kit (GST invoice, vendor forms, bank letter) ready on day 0; ₹25-75K self-serve packages paid by UPI, open only to local and early-stage brands so Category sponsors cannot drop down a tier. | Micro ₹10L + collection 92% vs 85% on ₹53.6L ≈ ₹3.8L ≈ **+₹14L** | ₹1.5L in discounts, ~₹20K payment fees. 1 owner. Kit week 0, page week 2. |
| 3 | **Packaging and pricing.** Title, Associate, Category and Micro tiers; one sponsor per category; digital add-ons (livestream, reels, app); 2025 prices +5%; headliner reveal as the sales trigger. | Avg deal ₹98K to ₹110K: ₹12K x 53 x 92% ≈ **+₹6L** | ₹15K design. 1 owner. Price card by week 2. |
| 4 | **Fit-scored targeting.** Score brands on past fest spend, launches in the window, event fit and rival-fest clashes; pitch the top 100 only; stale-deal rules. | +8 deals x ₹93K x 89% ≈ **+₹7L** | ₹0. 1 owner, 2 interns. Weeks 1-8, with stop-loss. |
| 5 | **PSU in-person CSR track.** Map nearby PSU offices; visit with brochure and proposal; close in 1-2 sittings against CSR/SDG budgets (finance head, point 8); only a 25% advance is counted before the fest. | 4 x ₹1.5L x 25% pre-fest ≈ **+₹1.5L** (₹6L signed) | ₹20K travel and print. 2 people. Weeks 2-8. |
 
**Overlap:** the standalone uplifts add to ₹45.5L, but the total stretch uplift is ₹40.8L (₹60.8L minus ₹20.0L). Bets interact: better pricing (3) raises the value of deals that bets 1 and 4 bring in, so the ideas are not fully additive.
 
**Dependencies:** the price card (3) comes before scaling intros (1); the procurement kit (2) comes before the first signature; the headliner date gates bet 3.
 
**Double down:** bets 1 and 2. They carry ₹31L of the ₹45.5L standalone uplift and pay out fastest.
 
**Deprioritised:** bet 4 runs only until its stop-loss; bet 5 is a bounded test, counted in the stretch case only.
 
**Rejected:**
- Mass cold blasts: 0 of 136 cold-only brands confirmed in 2025.
- Cash commissions to alumni: paying brokerage out of sponsor money creates audit, TDS and vendor-registration problems for an institute fest. Perks replace it.
- Barter-only deals: zero cash, and cash is the metric.
- Pitching on an unconfirmed headliner: sponsors treat it as a gamble (finance head, point 6).
- Crowdfunding or merch: not sponsorship cash.
- Hiring-budget packages: parked as an experiment because nothing in the data supports them yet.
## 9. Signals and thresholds (Slide 3)
 
| Bet | Early signal (weeks 2-3) | Scale if | Change if | Stop if |
|---|---|---|---|---|
| 1 Warm intros | Intros per week (2025: ~2.4) | ≥6 a week and ≥50% qualify | <3 a week by week 3: add a stage shoutout perk, outreach from the fest convener, double the alumni list | Never stop; audit sources if <25% of 20 intros sign |
| 2 Cash-first | % of verbal commits agreeing to a 50% advance (days to payment is tracked too, but it lags) | ≥60% pay within 7 days: make 50% advance mandatory | Median >14 days: send kit at proposal stage | Micro page <5 sales by week 4; unpaid 14 days: escalate |
| 3 Packaging | Proposal to signed on first 15 (n = 10 is too noisy) | ≥50%: raise Title tier 10% | <35% or 3 rejections on price: cut 10% or unbundle add-ons | Exclusivity blocks 2 deals with no premium |
| 4 Fit-scored | Qualified to proposal within 10 days | ≥2 in negotiation per 25 brands | Replies but no proposals: find a warm intro to the same brand | <2 in negotiation after 50 brands: move hours to bet 1 |
| 5 PSU | Proposal requests per visit | ≥2 of 5 visits ask and agree a 25% advance | Interest but slow: pitch ₹50K CSR line items | 0 of first 5 visits convert |
 
**Pipeline rules for every deal:**
- Coverage = weighted open pipeline ÷ cash still to collect. Below 3x with 4 weeks left: expand micro inventory.
- A deal untouched for 14 days gets a task automatically. At 21 days it is closed or escalated.
- Stage weights for weighted pipeline **[A]**: prospecting 10%, contacted 20%, proposal sent 40%, negotiating 60%, confirmed 100%. These are judgment calls, not fitted values, and can be edited in the app.
## 10. The product
 
### What it does
 
| Brief requirement | Where it lives |
|---|---|
| Measure: funnel, campaign KPIs, targets vs actuals, conversion, budgets, projections | Overview page with snapshot-date picker; campaign table with budget, spend and cost per deal (simulated); targets vs actuals from the Targets sheet; 2027 plan card vs base/stretch |
| Diagnose: winners, laggards, bottlenecks | Stage-conversion bars, channel comparison, stale-deal and unpaid-invoice lists |
| Decide: what to scale, change or stop | Bet scorecard against the Slide 3 thresholds, with a status for each (scale / hold / change / stop) |
| Manage: campaigns, tasks, owners, deadlines | Editable campaigns, opportunities (each edit writes a new history version), tasks board; every change updates the analytics |
| AI copilot | Side panel chat that calls typed tools on the live database |
| Changed data | Settings can import a modified dataset (.xlsx, same sheets) or reset to the original |
 
### How the copilot stays grounded
 
- The model **never computes numbers itself**. It calls server tools (`get_funnel`, `get_campaign_performance`, `compare_campaigns`, `list_opportunities`, `get_stale_deals`, `get_targets_vs_actuals`, `get_pipeline_coverage`, `get_bets_status`, `get_activations`, `list_tasks`, `get_data_dictionary`, `calculate`, `draft_task`). Arithmetic goes through `calculate`, and `get_data_dictionary` lists the fields and known gaps so the copilot can tell when data is missing. Writing a task is not a model tool at all: only the Confirm button can do it, and every number in its answer comes from a tool result.
- Each answer shows **which tools and filters were used** and separates data from assumption.
- **Insight to action:** `draft_task` returns a proposed task. The user clicks Confirm before anything is written. The task then appears on the board and in the analytics.
- **Honest limits:** questions about fields the data does not have (bank receipts, headliner status, competing fests, PSU flag unless enriched) get "the data can't answer this", plus what would be needed to answer it.
- Follow-up questions keep the conversation history, so "and for LinkedIn only?" works after a funnel question.
### Demo workflow
 
1. Ask: "Why are we behind on confirmed partnerships?"
2. Copilot: qualified to signed is the leak; cold channels hold 26 open deals with no update since late February; names the largest ones.
3. Ask: "Which three should we chase first?" (follow-up, ranked by value and stage).
4. Ask: "Create follow-up tasks for those, due Friday, owner Riya."
5. Copilot drafts 3 tasks; user confirms; tasks appear on the board and the overdue-task count updates.
6. Ask: "How much cash have we actually received in the bank?" Copilot says the dataset has reported values only, not receipts.
## 11. Setup
 
```bash
git clone [repo-url] && cd [repo]
npm install
cp .env.example .env.local    # fill in the keys below
npm run db:seed               # imports data/Sponsor_Dataset.xlsx into Supabase
npm run dev                   # http://localhost:3000
npm test                      # metric tests against known 2025 numbers
npm run eval                  # 20-question copilot eval, writes eval/results.md
```
 
`.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
GEMINI_API_KEY=
GEMINI_MODEL=
```
 
Deploy: push to GitHub, import into Vercel, add the same environment variables. `npm run db:reset` restores the original dataset for testing.
 
## 12. Tools used
 
| Tool | Plan | Used for |
|---|---|---|
| Claude (chat) | `[plan]` | Data analysis, strategy, slides, README |
| Claude Code | `[plan]` | Writing the app code |
| Next.js + TypeScript + Tailwind | Free, open source | Web app |
| Supabase (Postgres) | Free tier | Persistent data |
| Google Gemini API (AI Studio) | Free tier | Copilot model with function calling |
| Recharts | Open source | Charts |
| Vercel | Hobby (free) | Hosting |
| Python + pandas | Open source | Dataset checks behind the slide numbers |
 
**Reused vs written:** UI components from `[shadcn/ui if used]`; all metric logic, data import, tool definitions and prompts were written for this project. **Verified:** the metric functions are unit-tested against the 2025 numbers in section 4 (180 / 109 / 60 / 58 / 24 / ₹22.4L).
 
## 13. Testing
 
- Unit tests on every metric function, using the original dataset as fixtures.
- Snapshot tests: picking 1 March shows only data up to that day (no leakage from later outcomes).
- Changed-data tests: editing a deal to confirmed, or adding a new campaign, updates the dashboard and the copilot's answers immediately.
- Copilot test set of 20 questions: lookups, calculations, comparisons, follow-ups, task creation, and 3 questions the data cannot answer.
## 14. Known limitations
 
- The dataset is synthetic and covers one fest season, so close rates come from small samples (especially warm intros, n = 8).
- Campaign attribution is observational; the analysis cannot prove a channel caused a deal.
- Cash collection is not in the source data. Payment status in the app is a simulated enrichment field and is labelled so.
- Enrichment fields (past sponsor, launches, event fit, PSU flag) are illustrative until filled with real research.
- The Bengaluru justification and the 5% inflation figure are assumptions, not checked against current public sources.
- The alumni perk budget and PSU advance share are judgment calls; both are tracked against thresholds in the app.
- The copilot depends on an external LLM API; if the free-tier limit is hit, the dashboard still works but chat pauses.
- No authentication; it is a single-team demo.
- The source data ends on 20 April 2025, a week after the fest, so the default snapshot is post-fest. Pick 15 March (4 weeks out: 55 of 55 qualified, 17 of 28 confirmed) to see the season mid-flight.
- Campaign budgets and spend are not in the source data; they are simulated so cost metrics can be shown.
 
