// Runs the copilot over a fixed question set and writes eval/results.md.
// Live database by default; --fixture uses data/seed-fixture.json instead.
import type { Content } from "@google/genai";
import { writeFileSync } from "node:fs";
import fixture from "../data/seed-fixture.json";
import { friendlyError, runAgent, type AgentResult } from "../lib/copilot/agent";
import { toolNumbers, unsupportedNumbers } from "../lib/copilot/grounding";
import { festContext } from "../lib/metrics";
import type { Dataset } from "../lib/types";
import { QUESTIONS, type Question } from "./eval-questions";

const useFixture = process.argv.includes("--fixture");
const PAUSE_MS = 3000;
const BACKOFF_MS = [5000, 10000, 20000, 40000, 80000];
// After this many questions in a row fail on Gemini itself, the quota or model is unavailable.
const MAX_SERVICE_FAILURES = 2;
const SERVICE_ERROR = /rate limit|having trouble|took too long|rejected the request/;

function requireEnv() {
  const needed = ["GEMINI_API_KEY", "GEMINI_MODEL"];
  if (!useFixture) needed.push("SUPABASE_URL");
  const missing = needed.filter((name) => !process.env[name]);
  if (!useFixture && !process.env.SUPABASE_SERVICE_ROLE_KEY && !process.env.SUPABASE_SECRET_KEY) {
    missing.push("SUPABASE_SERVICE_ROLE_KEY");
  }
  if (missing.length) {
    console.error(`Missing ${missing.join(", ")} in .env.local. Use --fixture to run without Supabase.`);
    process.exit(1);
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function makeLoader(): Promise<() => Promise<Dataset>> {
  if (useFixture) return async () => structuredClone(fixture) as unknown as Dataset;
  // Imported here so --fixture runs never touch the database code.
  const [{ loadDataset }, { createAdminClient }] = await Promise.all([
    import("../lib/data"), import("../lib/supabase"),
  ]);
  const data = await loadDataset(createAdminClient());
  return async () => structuredClone(data);
}

async function askWithBackoff(history: Content[], load: () => Promise<Dataset>): Promise<AgentResult> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await runAgent(history, { load });
    } catch (error) {
      const { status, message } = friendlyError(error);
      if (status !== 429 || attempt >= BACKOFF_MS.length) throw new Error(message);
      console.log(`  rate limited, waiting ${BACKOFF_MS[attempt] / 1000}s`);
      await sleep(BACKOFF_MS[attempt]);
    }
  }
}

type Outcome = {
  question: Question;
  turns: { ask: string; result?: AgentResult; error?: string; unsupported: string[] }[];
  failures: string[];
};

async function run(question: Question, load: () => Promise<Dataset>, known: number[]): Promise<Outcome> {
  const outcome: Outcome = { question, turns: [], failures: [] };
  let history: Content[] = [];
  for (const ask of question.turns) {
    if (outcome.turns.length) await sleep(PAUSE_MS);
    try {
      const result = await askWithBackoff([...history, { role: "user", parts: [{ text: ask }] }], load);
      history = result.history;
      const numbers = [...known, ...toolNumbers(history)];
      outcome.turns.push({ ask, result, unsupported: unsupportedNumbers(result.reply, numbers, question.turns.join(" ")) });
    } catch (error) {
      outcome.turns.push({ ask, error: (error as Error).message, unsupported: [] });
      outcome.failures.push(`Error: ${(error as Error).message}`);
      return outcome;
    }
  }
  const last = outcome.turns.at(-1)!.result!;
  outcome.failures.push(...question.check(last));
  return outcome;
}

const cell = (text: string) => text.replace(/\|/g, "\\|").replace(/\n/g, " ");

function report(outcomes: Outcome[], model: string, stoppedEarly: boolean) {
  const passed = outcomes.filter((o) => !o.failures.length).length;
  const flagged = outcomes.filter((o) => o.turns.some((t) => t.unsupported.length)).length;
  const lines = [
    "# Copilot eval",
    "",
    `Run ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC with model \`${model}\` on ${useFixture ? "data/seed-fixture.json" : "the live database"}.`,
    "",
    ...(stoppedEarly
      ? [`**Stopped early after ${outcomes.length} of ${QUESTIONS.length} questions: Gemini kept failing (overload, timeout or spent quota). Rerun later or with another GEMINI_MODEL.**`, ""]
      : []),
    `**${passed} of ${outcomes.length} passed their checks.** ${flagged} had numbers not found in any tool result (flagged for review; often rounding or a restated figure).`,
    "",
    "| # | Type | Question | Checks | Unsupported numbers | Tools |",
    "|---|---|---|---|---|---|",
    ...outcomes.map((o, i) => {
      const tools = o.turns.flatMap((t) => t.result?.toolsUsed.map((u) => u.name) ?? []);
      return `| ${i + 1} | ${o.question.kind} | ${cell(o.question.turns.join(" / "))} | ${o.failures.length ? "FAIL" : "pass"} | ${cell(o.turns.flatMap((t) => t.unsupported).join(", ") || "none")} | ${[...new Set(tools)].join(", ")} |`;
    }),
    "",
  ];
  outcomes.forEach((o, i) => {
    lines.push(`## ${i + 1}. ${o.question.kind}`, "");
    for (const turn of o.turns) {
      lines.push(`**Q:** ${turn.ask}`, "");
      if (turn.error) lines.push(`**Error:** ${turn.error}`, "");
      if (turn.result) {
        lines.push(...turn.result.reply.split("\n").map((l) => `> ${l}`), "");
        lines.push(`Tools: ${turn.result.toolsUsed.map((t) => `\`${t.name}(${JSON.stringify(t.args)})\``).join(", ") || "none"}`, "");
        if (turn.result.drafts.length) lines.push(`Drafts: ${turn.result.drafts.map((d) => `${d.title} (${d.owner}, ${d.due_date})`).join("; ")}`, "");
      }
      if (turn.unsupported.length) lines.push(`Unsupported numbers: ${turn.unsupported.join(", ")}`, "");
    }
    if (o.failures.length) lines.push(`Failed checks: ${o.failures.join("; ")}`, "");
  });
  return lines.join("\n");
}

async function main() {
  requireEnv();
  const load = await makeLoader();
  const data = await load();
  // The prompt's fest facts are also fair numbers to quote.
  const fest = festContext(data, "2025-04-20");
  const known = [fest.daysAfterFest, fest.daysToFest];
  const outcomes: Outcome[] = [];
  let serviceFailures = 0;
  for (const [i, question] of QUESTIONS.entries()) {
    if (i) await sleep(PAUSE_MS);
    console.log(`${i + 1}/${QUESTIONS.length} ${question.turns[0]}`);
    const outcome = await run(question, load, known);
    console.log(`  ${outcome.failures.length ? `FAIL: ${outcome.failures.join("; ")}` : "pass"}`);
    outcomes.push(outcome);
    serviceFailures = outcome.failures.some((f) => SERVICE_ERROR.test(f)) ? serviceFailures + 1 : 0;
    if (serviceFailures >= MAX_SERVICE_FAILURES) {
      console.log(`Gemini failed ${serviceFailures} questions in a row; stopping. Try later or set GEMINI_MODEL to another model.`);
      break;
    }
  }
  const stoppedEarly = outcomes.length < QUESTIONS.length;
  writeFileSync(new URL("../eval/results.md", import.meta.url), report(outcomes, process.env.GEMINI_MODEL!, stoppedEarly) + "\n");
  console.log("Wrote eval/results.md");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
