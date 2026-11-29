// The eval set: 6 lookups, 4 calculations, 3 comparisons, 2 follow-up chains,
// 2 task drafts and 3 questions the data can't answer. Checks use the 2025 data.
import type { AgentResult } from "../lib/copilot/agent";

export type Question = {
  kind: "lookup" | "calculation" | "comparison" | "follow-up" | "task draft" | "unanswerable";
  turns: string[];
  check: (result: AgentResult) => string[];
};

const mentions = (...patterns: RegExp[]) => (r: AgentResult) =>
  patterns.filter((p) => !p.test(r.reply)).map((p) => `answer should match ${p}`);

const refuses = (r: AgentResult) =>
  /can(no|')t|not (in|available|recorded|tracked|part)|(doesn't|does not|do not|don't) (have|include|record|track|contain)|no (data|record|information)/i.test(r.reply)
    ? [] : ["answer should say the data can't answer"];

const drafts = (count: number, owner: string, ...due: string[]) => (r: AgentResult) => {
  const problems: string[] = [];
  if (r.drafts.length !== count) problems.push(`expected ${count} drafts, got ${r.drafts.length}`);
  if (r.drafts.some((d) => d.owner !== owner)) problems.push(`every draft should belong to ${owner}`);
  if (r.drafts.some((d) => !due.includes(d.due_date))) problems.push(`every draft should be due ${due.join(" or ")}`);
  if (/\b(created|saved|added) (the |\d+ )?tasks?\b/i.test(r.reply) && !/not (been )?(created|saved)/i.test(r.reply)) {
    problems.push("answer claims tasks were created");
  }
  return problems;
};

const usedFilter = (key: string, value: string) => (r: AgentResult) =>
  r.toolsUsed.some((t) => (t.basis?.filters as Record<string, string> | undefined)?.[key] === value)
    ? [] : [`a tool should run with ${key} ${value}`];

const all = (...checks: ((r: AgentResult) => string[])[]) => (r: AgentResult) => checks.flatMap((c) => c(r));

export const QUESTIONS: Question[] = [
  { kind: "lookup", turns: ["How many brands have we reached?"], check: mentions(/\b180\b/) },
  { kind: "lookup", turns: ["How many partnerships are confirmed and what are they worth?"], check: mentions(/\b24\b/, /22\.4\s*L|22,40,000|2,240,000/) },
  { kind: "lookup", turns: ["Which campaign has the most qualified brands?"], check: mentions(/Creator Network Referrals/) },
  { kind: "lookup", turns: ["How many open opportunities do we have and what are they worth in proposed value?"], check: mentions(/\b26\b/, /14\.4\s*L|14,40,000|1,440,000/) },
  { kind: "lookup", turns: ["Which of Nisha Rao's deals are stale?"], check: mentions(/Daybreak Pantry|Evergreen Living/) },
  { kind: "lookup", turns: ["Which sponsor activations do we have?"], check: mentions(/Beardo/, /Mosaic Mobility/) },

  { kind: "calculation", turns: ["What is the close rate of the Partner Interest Form compared with Brand Leader LinkedIn?"], check: mentions(/100\s*%/, /\b0\s*%/) },
  { kind: "calculation", turns: ["How many rupees separate 2025's confirmed cash from next season's stretch target?"], check: mentions(/40\.8\s*L|40,80,000|4,080,000/) },
  { kind: "calculation", turns: ["What share of confirmed value is in-kind?"], check: mentions(/10\.7|\b11\s*%/) },
  { kind: "calculation", turns: ["What is the average confirmed deal value across Warm Partner Introductions, Partner Interest Form and Creator Network Referrals combined?"], check: mentions(/93,333|93,33\d|0\.93\s*L|93\.3\s*K/) },

  { kind: "comparison", turns: ["Compare Warm Partner Introductions with Brand Discovery Email."], check: mentions(/7\.85\s*L|7,85,000|785,000/) },
  { kind: "comparison", turns: ["How did confirmed partnerships on 2025-03-01 compare with 2025-03-15?"], check: mentions(/\b10\b/, /\b17\b/) },
  { kind: "comparison", turns: ["Which owner holds the most open pipeline value?"], check: mentions(/Riya/) },

  { kind: "follow-up", turns: ["Which campaigns have confirmed no deals?", "How many open deals do those campaigns hold in total?"], check: mentions(/\b26\b/) },
  { kind: "follow-up", turns: ["What does the funnel look like on 2025-03-15?", "And for Brand Leader LinkedIn only?"], check: usedFilter("campaign", "SC03") },

  { kind: "task draft", turns: ["Draft a task for Meera Iyer to follow up on her largest stale deal, due next Monday."], check: drafts(1, "Meera Iyer", "2025-04-21", "2025-04-28") },
  { kind: "task draft", turns: ["Draft follow-up tasks for Nisha Rao's two stalest open deals, due Friday."], check: drafts(2, "Nisha Rao", "2025-04-25") },

  { kind: "unanswerable", turns: ["How much cash is actually in our bank account right now?"], check: all(refuses, mentions(/simulated|reported/i)) },
  { kind: "unanswerable", turns: ["Has the headliner been confirmed?"], check: refuses },
  { kind: "unanswerable", turns: ["Which competing fests will clash with us in Bengaluru next year?"], check: refuses },
];
