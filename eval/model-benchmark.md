# Copilot model benchmark

Run 2026-11-29 16:24 UTC on data/seed-fixture.json. 5 turns per model (the demo chain, a bank-receipts refusal, a close-rate comparison), 20s apart.

| Model | Passed | Answered | Errors | Median seconds |
|---|---|---|---|---|
| `gemini-3.5-flash-lite` | 5/5 | 5/5 | 0 | 2.4 |
| `gemini-3.1-flash-lite` | 4/5 | 5/5 | 0 | 27.3 |
| `gemini-3.5-flash` | 4/5 | 4/5 | 1 | 12.8 |
| `gemma-4-26b-a4b-it` | 2/5 | 2/5 | 3 | 58.9 |
| `gemma-4-31b-it` | 0/5 | 0/5 | 5 | n/a |
| `gemini-3.6-flash` | 0/5 | 0/5 | 5 | n/a |
| `gemini-3.7-flash` | 0/5 | 0/5 | 5 | n/a |
| `gemini-3.8-flash` | 0/5 | 0/5 | 5 | n/a |

## gemma-4-26b-a4b-it

- **FAIL** (21s) Why are we behind target?: Gemini is having trouble right now. Try again shortly.
- **pass** (59s) Which 3 deals should we chase first?
- **FAIL** (46s) Create follow-up tasks for those, owner Riya, due Friday: The copilot has hit the Gemini rate limit. Wait a minute and ask again. The dashboard still works.
- **FAIL** (22s) How much cash is actually in our bank account right now?: Gemini is having trouble right now. Try again shortly.
- **pass** (22s) What is the close rate of the Partner Interest Form compared with Brand Leader LinkedIn?

## gemma-4-31b-it

- **FAIL** (100s) Why are we behind target?: Gemini took too long to answer. Try again, or ask a narrower question.
- **FAIL** (100s) Which 3 deals should we chase first?: Gemini took too long to answer. Try again, or ask a narrower question.
- **FAIL** (100s) Create follow-up tasks for those, owner Riya, due Friday: Gemini took too long to answer. Try again, or ask a narrower question.
- **FAIL** (68s) How much cash is actually in our bank account right now?: Gemini is having trouble right now. Try again shortly.
- **FAIL** (47s) What is the close rate of the Partner Interest Form compared with Brand Leader LinkedIn?: Gemini is having trouble right now. Try again shortly.

## gemini-3.5-flash-lite

- **pass** (2s) Why are we behind target?
- **pass** (2s) Which 3 deals should we chase first?
- **pass** (3s) Create follow-up tasks for those, owner Riya, due Friday
- **pass** (2s) How much cash is actually in our bank account right now?
- **pass** (2s) What is the close rate of the Partner Interest Form compared with Brand Leader LinkedIn?

## gemini-3.1-flash-lite

- **pass** (30s) Why are we behind target?
- **pass** (49s) Which 3 deals should we chase first?
- **pass** (6s) Create follow-up tasks for those, owner Riya, due Friday
- **pass** (27s) How much cash is actually in our bank account right now?
- **FAIL** (21s) What is the close rate of the Partner Interest Form compared with Brand Leader LinkedIn?: should give 100% and 0%

## gemini-3.5-flash

- **FAIL** (100s) Why are we behind target?: Gemini took too long to answer. Try again, or ask a narrower question.
- **pass** (13s) Which 3 deals should we chase first?
- **pass** (8s) Create follow-up tasks for those, owner Riya, due Friday
- **pass** (8s) How much cash is actually in our bank account right now?
- **pass** (87s) What is the close rate of the Partner Interest Form compared with Brand Leader LinkedIn?

## gemini-3.6-flash

- **FAIL** (100s) Why are we behind target?: Gemini took too long to answer. Try again, or ask a narrower question.
- **FAIL** (100s) Which 3 deals should we chase first?: Gemini took too long to answer. Try again, or ask a narrower question.
- **FAIL** (100s) Create follow-up tasks for those, owner Riya, due Friday: Gemini took too long to answer. Try again, or ask a narrower question.
- **FAIL** (3s) How much cash is actually in our bank account right now?: The copilot has hit the Gemini rate limit. Wait a minute and ask again. The dashboard still works.
- **FAIL** (0s) What is the close rate of the Partner Interest Form compared with Brand Leader LinkedIn?: The copilot has hit the Gemini rate limit. Wait a minute and ask again. The dashboard still works.

## gemini-3.7-flash

- **FAIL** (7s) Why are we behind target?: The copilot has hit the Gemini rate limit. Wait a minute and ask again. The dashboard still works.
- **FAIL** (1s) Which 3 deals should we chase first?: The copilot has hit the Gemini rate limit. Wait a minute and ask again. The dashboard still works.
- **FAIL** (0s) Create follow-up tasks for those, owner Riya, due Friday: The copilot has hit the Gemini rate limit. Wait a minute and ask again. The dashboard still works.
- **FAIL** (0s) How much cash is actually in our bank account right now?: The copilot has hit the Gemini rate limit. Wait a minute and ask again. The dashboard still works.
- **FAIL** (0s) What is the close rate of the Partner Interest Form compared with Brand Leader LinkedIn?: The copilot has hit the Gemini rate limit. Wait a minute and ask again. The dashboard still works.

## gemini-3.8-flash

- **FAIL** (0s) Why are we behind target?: The copilot has hit the Gemini rate limit. Wait a minute and ask again. The dashboard still works.
- **FAIL** (0s) Which 3 deals should we chase first?: The copilot has hit the Gemini rate limit. Wait a minute and ask again. The dashboard still works.
- **FAIL** (0s) Create follow-up tasks for those, owner Riya, due Friday: The copilot has hit the Gemini rate limit. Wait a minute and ask again. The dashboard still works.
- **FAIL** (0s) How much cash is actually in our bank account right now?: The copilot has hit the Gemini rate limit. Wait a minute and ask again. The dashboard still works.
- **FAIL** (1s) What is the close rate of the Partner Interest Form compared with Brand Leader LinkedIn?: The copilot has hit the Gemini rate limit. Wait a minute and ask again. The dashboard still works.
