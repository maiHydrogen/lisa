import type { Content } from "@google/genai";
import { describe, expect, it } from "vitest";
import { toolNumbers, unsupportedNumbers } from "@/lib/copilot/grounding";
import { QUESTIONS } from "@/scripts/eval-questions";

const history: Content[] = [{
  role: "user",
  parts: [{ functionResponse: { name: "x", response: { output: { value: 2_240_000, rate: 0.6116, deals: 24, note: "ratio 1,440,000" } } } }],
}];

describe("grounding check", () => {
  const known = toolNumbers(history);

  it("accepts tool numbers in any common format", () => {
    expect(unsupportedNumbers("24 deals worth ₹22.4L (₹22,40,000), 61% replied, 61.2% exactly, ₹14.4 lakh open", known)).toEqual([]);
  });

  it("ignores dates, years, IDs, small indices and numbers from the question", () => {
    expect(unsupportedNumbers("1. On 2025-04-20 (12 April, Apr 25) in 2025, deal O028 in SC02 for 300 brands", known, "top 300"))
      .toEqual([]);
  });

  it("flags numbers no tool returned", () => {
    expect(unsupportedNumbers("We have 31 deals worth ₹25L and 72% close", known)).toEqual(["31", "₹25L".slice(1), "72%"]);
  });

  it("has the required question mix", () => {
    const count = (kind: string) => QUESTIONS.filter((q) => q.kind === kind).length;
    expect(QUESTIONS).toHaveLength(20);
    expect([count("lookup"), count("calculation"), count("comparison"), count("follow-up"), count("task draft"), count("unanswerable")])
      .toEqual([6, 4, 3, 2, 2, 3]);
  });
});
