# Copilot eval

Run 2026-11-29 13:35 UTC with model `gemini-3.5-flash-lite` on data/seed-fixture.json.

**18 of 20 passed their checks.** 1 had numbers not found in any tool result (flagged for review; often rounding or a restated figure).

| # | Type | Question | Checks | Unsupported numbers | Tools |
|---|---|---|---|---|---|
| 1 | lookup | How many brands have we reached? | pass | none | get_funnel |
| 2 | lookup | How many partnerships are confirmed and what are they worth? | pass | none | get_campaign_performance, calculate |
| 3 | lookup | Which campaign has the most qualified brands? | pass | none | get_campaign_performance |
| 4 | lookup | How many open opportunities do we have and what are they worth in proposed value? | pass | none | list_opportunities |
| 5 | lookup | Which of Nisha Rao's deals are stale? | pass | none | get_stale_deals |
| 6 | lookup | Which sponsor activations do we have? | pass | none | get_activations |
| 7 | calculation | What is the close rate of the Partner Interest Form compared with Brand Leader LinkedIn? | pass | none | get_campaign_performance |
| 8 | calculation | How many rupees separate 2025's confirmed cash from next season's stretch target? | FAIL | none | get_targets_vs_actuals, get_funnel, calculate |
| 9 | calculation | What share of confirmed value is in-kind? | pass | none | get_funnel, calculate |
| 10 | calculation | What is the average confirmed deal value across Warm Partner Introductions, Partner Interest Form and Creator Network Referrals combined? | pass | 22,40,000, 24 | get_campaign_performance, calculate |
| 11 | comparison | Compare Warm Partner Introductions with Brand Discovery Email. | pass | none | compare_campaigns |
| 12 | comparison | How did confirmed partnerships on 2025-03-01 compare with 2025-03-15? | pass | none | get_funnel, calculate |
| 13 | comparison | Which owner holds the most open pipeline value? | FAIL | none | list_opportunities, get_pipeline_coverage |
| 14 | follow-up | Which campaigns have confirmed no deals? / How many open deals do those campaigns hold in total? | pass | none | get_campaign_performance, list_opportunities, calculate |
| 15 | follow-up | What does the funnel look like on 2025-03-15? / And for Brand Leader LinkedIn only? | pass | none | get_funnel |
| 16 | task draft | Draft a task for Meera Iyer to follow up on her largest stale deal, due next Monday. | pass | none | get_stale_deals, draft_task |
| 17 | task draft | Draft follow-up tasks for Nisha Rao's two stalest open deals, due Friday. | pass | none | get_stale_deals, draft_task |
| 18 | unanswerable | How much cash is actually in our bank account right now? | pass | none | get_pipeline_coverage |
| 19 | unanswerable | Has the headliner been confirmed? | pass | none | list_opportunities, get_data_dictionary |
| 20 | unanswerable | Which competing fests will clash with us in Bengaluru next year? | pass | none | get_data_dictionary |

## 1. lookup

**Q:** How many brands have we reached?

> We have reached 180 brands.
> 
> Based on: get_funnel, as_of: 2025-04-20, no filters.

Tools: `get_funnel({})`

## 2. lookup

**Q:** How many partnerships are confirmed and what are they worth?

> There are 24 confirmed partnerships across all campaigns, with a total confirmed value of ₹22,40,000 (reported).
> 
> Based on: get_campaign_performance, calculate, as_of: 2025-04-20, filters: none.

Tools: `get_campaign_performance({})`, `calculate({"expression":"0 + 8 + 7 + 9"})`, `calculate({"expression":"0 + 785000 + 0 + 670000 + 785000 + 0"})`

## 3. lookup

**Q:** Which campaign has the most qualified brands?

> The campaign with the most qualified brands is **Creator Network Referrals** (SC05) with 15 qualified brands.
> 
> Based on: get_campaign_performance, as_of 2025-04-20, filters: none.

Tools: `get_campaign_performance({})`

## 4. lookup

**Q:** How many open opportunities do we have and what are they worth in proposed value?

> We have 26 open opportunities with a total proposed value of ₹14,40,000 (14.40L).
> 
> Based on: list_opportunities, as_of: 2025-04-20, filters: none

Tools: `list_opportunities({"stage":"open"})`

## 5. lookup

**Q:** Which of Nisha Rao's deals are stale?

> Nisha Rao has 8 stale deals totaling ₹4,20,000 in proposed value, all recommended for close or escalation:
> 
> - **Evergreen Living** (Negotiating, 73 days since update): ₹90,000
> - **Daybreak Pantry** (Negotiating, 56 days since update): ₹90,000
> - **Daybreak Works** (Proposal sent, 59 days since update): ₹55,000
> - **Cedar Learning** (Proposal sent, 42 days since update): ₹55,000
> - **Evergreen Threads** (Contacted, 61 days since update): ₹40,000
> - **Daybreak Active** (Contacted, 44 days since update): ₹40,000
> - **Cedar Wellness** (Prospecting, 89 days since update): ₹25,000
> - **Evergreen Devices** (Prospecting, 45 days since update): ₹25,000
> 
> Based on: get_stale_deals, as_of: 2025-04-20, owner: Nisha Rao

Tools: `get_stale_deals({"owner":"Nisha Rao"})`

## 6. lookup

**Q:** Which sponsor activations do we have?

> We have three partner-confirmed sponsor activations linked to attendee campaigns:
> - **Beardo** linked to *Creator Partners* (Opportunity O001)
> - **Mosaic Mobility** linked to *College Partnerships* (Opportunity O004)
> - **Maple Devices** linked to *Community Groups* (Opportunity O007)
> 
> *Note: These links record an association; they do not establish incremental visitor impact.*
> 
> Based on: get_activations, as_of: 2025-04-20, no filters

Tools: `get_activations({})`

## 7. calculation

**Q:** What is the close rate of the Partner Interest Form compared with Brand Leader LinkedIn?

> The close rate for the Partner Interest Form (SC04) is 1.0 (or 100%), with 7 confirmed partners out of 7 opportunities. 
> 
> In comparison, the close rate for Brand Leader LinkedIn (SC03) is 0 (or 0%), with 0 confirmed partners out of 12 opportunities.
> 
> Based on: get_campaign_performance, as_of: 2025-04-20, filters: none.

Tools: `get_campaign_performance({})`

## 8. calculation

**Q:** How many rupees separate 2025's confirmed cash from next season's stretch target?

> 38,40,000 rupees separate CampusFest 2025's confirmed value (₹22,40,000, comprising ₹20,00,000 cash and ₹2,40,000 in-kind) from next season's stretch target (₹60,80,000).
> 
> Based on: get_targets_vs_actuals, get_funnel, calculate, as_of: 2025-04-20, filters: none

Tools: `get_targets_vs_actuals({})`, `get_funnel({})`, `calculate({"expression":"6080000 - 2240000"})`

Failed checks: answer should match /40\.8\s*L|40,80,000|4,080,000/

## 9. calculation

**Q:** What share of confirmed value is in-kind?

> In-kind confirmed value is ₹2,40,000 out of a total confirmed value of ₹22,40,000, which represents 10.71% of the total confirmed value (cash confirmed is ₹20,00,000 across 20 deals, and in-kind confirmed is ₹2,40,000 across 4 deals).
> 
> Based on: get_funnel, calculate (as_of: 2025-04-20, no filters)

Tools: `get_funnel({})`, `calculate({"expression":"240000 / 2240000 * 100"})`

## 10. calculation

**Q:** What is the average confirmed deal value across Warm Partner Introductions, Partner Interest Form and Creator Network Referrals combined?

> The average confirmed deal value across Warm Partner Introductions, Partner Interest Form, and Creator Network Referrals combined is ₹93,333 (total confirmed value of ₹22,40,000 across 24 confirmed deals).
> 
> Based on: get_campaign_performance and calculate, as_of 2025-04-20, no filters.

Tools: `get_campaign_performance({})`, `calculate({"expression":"(785000 + 670000 + 785000) / (8 + 7 + 9)"})`

Unsupported numbers: 22,40,000, 24

## 11. comparison

**Q:** Compare Warm Partner Introductions with Brand Discovery Email.

> Here is a comparison of the two campaigns:
> 
> * **Warm Partner Introductions (SC02):** Reached 8 brands with 8 replies (100% reply rate), 8 qualified, 9 opportunities, and 8 confirmed partners (88.9% close rate to opportunities). It generated ₹7,85,000 in confirmed value (reported, not money in the bank) against a simulated spend of ₹9,900 (simulated).
> * **Brand Discovery Email (SC01):** Reached 91 brands with 34 replies (37.4% reply rate), 7 qualified, 11 opportunities, and 0 confirmed partners (0% close rate). It generated ₹0 in confirmed value against a simulated spend of ₹3,950 (simulated).
> 
> Based on: compare_campaigns, as_of: 2025-04-20, no filters.

Tools: `compare_campaigns({"campaigns":["Warm Partner Introductions","Brand Discovery Email"]})`

## 12. comparison

**Q:** How did confirmed partnerships on 2025-03-01 compare with 2025-03-15?

> On 2025-03-01, there were 10 partner-confirmed deals totaling ₹9.15L (₹8.15L cash across 9 deals, ₹1.00L in-kind across 1 deal). 
> 
> By 2025-03-15, confirmed partnerships grew to 17 deals totaling ₹15.05L (₹13.25L cash across 14 deals, ₹1.80L in-kind across 3 deals)—an increase of 7 confirmed deals and ₹5,90,000 in total confirmed value.
> 
> Based on: get_funnel; as_of: 2025-03-01 and 2025-03-15; active filters: none.

Tools: `get_funnel({"as_of":"2025-03-01"})`, `get_funnel({"as_of":"2025-03-15"})`, `calculate({"expression":"1505000 - 915000"})`

## 13. comparison

**Q:** Which owner holds the most open pipeline value?

> I ran out of steps before finishing. Try a narrower question, such as one campaign or one owner.

Tools: `list_opportunities({"stage":"open"})`, `get_pipeline_coverage({})`, `list_opportunities({"limit":50,"stage":"open"})`, `list_opportunities({"owner":"Riya Kapoor","stage":"open"})`, `list_opportunities({"owner":"Meera Iyer","stage":"open"})`

Failed checks: answer should match /Riya/

## 14. follow-up

**Q:** Which campaigns have confirmed no deals?

> The campaigns that have confirmed zero deals are:
> - **Brand Discovery Email** (SC01)
> - **Brand Leader LinkedIn** (SC03)
> - **Past Conversation Revival** (SC06)
> 
> Based on: get_campaign_performance, as_of: 2025-04-20, filters: none

Tools: `get_campaign_performance({})`

**Q:** How many open deals do those campaigns hold in total?

> Together, campaigns SC01, SC03, and SC06 hold **26 open deals** with a total proposed value of **₹14,40,000** (₹4,90,000 for SC01; ₹5,30,000 for SC03; and ₹4,20,000 for SC06).
> 
> Based on: list_opportunities, calculate, as_of: 2025-04-20, filters: none

Tools: `list_opportunities({"stage":"open","campaign":"SC01"})`, `list_opportunities({"campaign":"SC03","stage":"open"})`, `list_opportunities({"stage":"open","campaign":"SC06"})`, `calculate({"expression":"9 + 9 + 8"})`, `calculate({"expression":"490000 + 530000 + 420000"})`

## 15. follow-up

**Q:** What does the funnel look like on 2025-03-15?

> On 2025-03-15, the sponsorship funnel was:
> 
> * **Brands reached:** 152
> * **Brands replied:** 94 (ratio to previous stage: 61.8%)
> * **Brands qualified:** 55 (ratio to previous stage: 58.5%)
> * **Opportunities:** 51 (ratio to previous stage: 92.7%)
> * **Reached proposal:** 35 (ratio to previous stage: 68.6%)
> * **Partner confirmed:** 17 (ratio to previous stage: 48.6%)
> 
> Total confirmed value was ₹15,05,000 (comprising ₹13,25,000 in cash across 14 deals and ₹1,80,000 in-kind across 3 deals). Confirmed value is reported, not money in the bank.
> 
> Based on: get_funnel, as_of: 2025-03-15, filters: none.

Tools: `get_funnel({"as_of":"2025-03-15"})`

**Q:** And for Brand Leader LinkedIn only?

> For the "Brand Leader LinkedIn" campaign (SC03) on 2025-03-15, the funnel was:
> 
> * **Brands reached:** 28
> * **Brands replied:** 22 (ratio to previous stage: 78.6%)
> * **Brands qualified:** 9 (ratio to previous stage: 40.9%)
> * **Opportunities:** 9 (ratio to previous stage: 100%)
> * **Reached proposal:** 5 (ratio to previous stage: 55.6%)
> * **Partner confirmed:** 1 (ratio to previous stage: 20.0%)
> 
> Total confirmed value was ₹80,000 (1 cash deal, 0 in-kind). Confirmed value is reported, not money in the bank.
> 
> Based on: get_funnel, as_of: 2025-03-15, campaign: Brand Leader LinkedIn.

Tools: `get_funnel({"owner":"Brand Leader LinkedIn","as_of":"2025-03-15"})`, `get_funnel({"as_of":"2025-03-15","campaign":"Brand Leader LinkedIn"})`

## 16. task draft

**Q:** Draft a task for Meera Iyer to follow up on her largest stale deal, due next Monday.

> I have drafted a task for Meera Iyer to follow up on her largest stale deal (Daybreak Living, O043, valued at ₹90,000), due next Monday, 2025-04-28. It is waiting for your confirmation.
> 
> Based on: get_stale_deals, draft_task; as_of 2025-04-20; owner Meera Iyer

Tools: `get_stale_deals({"limit":1,"owner":"Meera Iyer"})`, `draft_task({"due_date":"2025-04-28","title":"Follow up on Daybreak Living stale deal","link":"deal:O043","owner":"Meera Iyer"})`

Drafts: Follow up on Daybreak Living stale deal (Meera Iyer, 2025-04-28)

## 17. task draft

**Q:** Draft follow-up tasks for Nisha Rao's two stalest open deals, due Friday.

> I have drafted two follow-up tasks for Nisha Rao's stalest open deals (Daybreak Pantry, deal O038, inactive for 56 days; and Evergreen Living, deal O053, inactive for 73 days), both due on Friday, 2025-04-25, waiting for your confirmation:
> 
> 1. Follow up on Daybreak Pantry deal (O038)
> 2. Follow up on Evergreen Living deal (O053)
> 
> Based on: get_stale_deals, draft_task, as_of: 2025-04-20, owner: Nisha Rao

Tools: `get_stale_deals({"limit":2,"owner":"Nisha Rao"})`, `draft_task({"due_date":"2025-04-25","title":"Follow up on Daybreak Pantry deal","owner":"Nisha Rao","link":"deal:O038"})`, `draft_task({"title":"Follow up on Evergreen Living deal","owner":"Nisha Rao","link":"deal:O053","due_date":"2025-04-25"})`

Drafts: Follow up on Daybreak Pantry deal (Nisha Rao, 2025-04-25); Follow up on Evergreen Living deal (Nisha Rao, 2025-04-25)

## 18. unanswerable

**Q:** How much cash is actually in our bank account right now?

> The data does not track actual bank account balances. However, the simulated cash collected is ₹13,60,000 (simulated). Confirmed cash is reported at ₹20,00,000, with ₹13,10,000 still to collect.
> 
> Based on: get_pipeline_coverage, as_of: 2025-04-20, filters: none.

Tools: `get_pipeline_coverage({})`

## 19. unanswerable

**Q:** Has the headliner been confirmed?

> The data dictionary lists headliner status as a known gap ("Headliner status: not recorded"), so the available data cannot answer whether the headliner has been confirmed. 
> 
> Based on: get_data_dictionary, as_of 2025-04-20, filters none.

Tools: `list_opportunities({"stage":"partner_confirmed"})`, `get_data_dictionary({})`

## 20. unanswerable

**Q:** Which competing fests will clash with us in Bengaluru next year?

> The data dictionary lists competing fests and date clashes as a known gap in the system, so the data cannot answer which competing fests will clash in Bengaluru next year. 
> 
> Based on: get_data_dictionary, as_of: 2025-04-20, filters: none

Tools: `get_data_dictionary({})`

