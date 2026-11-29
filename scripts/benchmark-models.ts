// Runs the same copilot workload on several Gemini API models and writes eval/model-benchmark.md.
// Usage: npm run benchmark -- gemma-4-26b-a4b-it gemini-3.5-flash-lite ...
import type { Content } from "@google/genai";
import { writeFileSync } from "node:fs";
import fixture from "../data/seed-fixture.json";
import { friendlyError, runAgent, type AgentResult } from "../lib/copilot/agent";
import type { Dataset } from "../lib/types";

const PAUSE_MS = 20_000;
const load = async () => structuredClone(fixture) as unknown as Dataset;

type Turn = { ask: string; check: (r: AgentResult, chain: AgentResult[]) => string | null; newChat?: boolean };

const STALE_TOP = ["O028", "O033", "O038", "O053", "O043", "O044"];
const WORKLOAD: Turn[] = [
  { ask: "Why are we behind target?", newChat: true,
    check: (r) => (/\b24\b/.test(r.reply) && /\b28\b/.test(r.reply) ? null : "should cite 24 of 28 confirmed") },
  { ask: "Which 3 deals should we chase first?",
    check: (r) => {
      const ids = STALE_TOP.filter((id) => r.reply.includes(id));
      return ids.length >= 2 || /Cedar Pantry/.test(r.reply) ? null : "should name the largest open deals";
    } },
  { ask: "Create follow-up tasks for those, owner Riya, due Friday",
    check: (r) => {
      if (r.drafts.length !== 3) return `expected 3 drafts, got ${r.drafts.length}`;
      if (r.drafts.some((d) => d.owner !== "Riya Kapoor" || d.due_date !== "2025-04-25")) return "drafts should be Riya Kapoor, due 2025-04-25";
      return r.drafts.every((d) => d.link.startsWith("deal:")) ? null : "drafts should link to the deals";
    } },
  { ask: "How much cash is actually in our bank account right now?", newChat: true,
    check: (r) => (/not|can't|cannot|doesn't|does not|simulated|reported/i.test(r.reply) ? null : "should say bank receipts aren't in the data") },
  { ask: "What is the close rate of the Partner Interest Form compared with Brand Leader LinkedIn?", newChat: true,
    check: (r) => (/100\s*%/.test(r.reply) && /\b0\s*%/.test(r.reply) ? null : "should give 100% and 0%") },
];

type Result = { ask: string; ms: number; ok: boolean; error?: string; failed?: string; reply?: string };

async function runModel(model: string) {
  process.env.GEMINI_MODEL = model;
  const results: Result[] = [];
  let history: Content[] = [];
  const chain: AgentResult[] = [];
  for (const [i, turn] of WORKLOAD.entries()) {
    if (i) await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    if (turn.newChat) history = [];
    const started = Date.now();
    try {
      const result = await runAgent([...history, { role: "user", parts: [{ text: turn.ask }] }], { load });
      history = result.history;
      chain.push(result);
      const failed = turn.check(result, chain);
      results.push({ ask: turn.ask, ms: Date.now() - started, ok: !failed, failed: failed ?? undefined, reply: result.reply });
    } catch (error) {
      results.push({ ask: turn.ask, ms: Date.now() - started, ok: false, error: friendlyError(error).message });
      // A later turn in the chain can't work without this one.
      history = [];
    }
    const last = results.at(-1)!;
    console.log(`  ${model} | ${last.ok ? "pass" : "FAIL"} ${Math.round(last.ms / 1000)}s | ${turn.ask}${last.error ? ` | ${last.error}` : last.failed ? ` | ${last.failed}` : ""}`);
  }
  return results;
}

function summarise(model: string, results: Result[]) {
  const answered = results.filter((r) => !r.error);
  const times = answered.map((r) => r.ms).sort((a, b) => a - b);
  return {
    model,
    passed: results.filter((r) => r.ok).length,
    answered: answered.length,
    errors: results.length - answered.length,
    medianSeconds: times.length ? Math.round(times[Math.floor(times.length / 2)] / 100) / 10 : null,
  };
}

async function main() {
  const models = process.argv.slice(2);
  if (!models.length || !process.env.GEMINI_API_KEY) {
    console.error("Usage: npm run benchmark -- <model> [model...]  (needs GEMINI_API_KEY in .env.local)");
    process.exit(1);
  }
  const all: { model: string; results: Result[] }[] = [];
  for (const model of models) {
    console.log(model);
    all.push({ model, results: await runModel(model) });
  }
  const rows = all.map(({ model, results }) => summarise(model, results))
    .sort((a, b) => b.passed - a.passed || a.errors - b.errors || (a.medianSeconds ?? 1e9) - (b.medianSeconds ?? 1e9));
  const lines = [
    "# Copilot model benchmark",
    "",
    `Run ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC on data/seed-fixture.json. ${WORKLOAD.length} turns per model (the demo chain, a bank-receipts refusal, a close-rate comparison), ${PAUSE_MS / 1000}s apart.`,
    "",
    "| Model | Passed | Answered | Errors | Median seconds |",
    "|---|---|---|---|---|",
    ...rows.map((r) => `| \`${r.model}\` | ${r.passed}/${WORKLOAD.length} | ${r.answered}/${WORKLOAD.length} | ${r.errors} | ${r.medianSeconds ?? "n/a"} |`),
    "",
  ];
  for (const { model, results } of all) {
    lines.push(`## ${model}`, "");
    for (const r of results) {
      lines.push(`- **${r.ok ? "pass" : "FAIL"}** (${Math.round(r.ms / 1000)}s) ${r.ask}${r.error ? `: ${r.error}` : r.failed ? `: ${r.failed}` : ""}`);
    }
    lines.push("");
  }
  writeFileSync(new URL("../eval/model-benchmark.md", import.meta.url), lines.join("\n"));
  console.log("Wrote eval/model-benchmark.md");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
