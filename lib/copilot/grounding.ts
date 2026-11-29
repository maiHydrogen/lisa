// Finds numbers in an answer that no tool returned. Used by the eval script.
import type { Content } from "@google/genai";

const MONTHS = "jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec";
const UNITS: Record<string, number> = { l: 1e5, lakh: 1e5, lakhs: 1e5, cr: 1e7, crore: 1e7, k: 1e3 };

/** Every number inside the functionResponse parts of a conversation. */
export function toolNumbers(history: Content[]): number[] {
  const found: number[] = [];
  const walk = (value: unknown): void => {
    if (typeof value === "number") found.push(value);
    else if (typeof value === "string") found.push(...plainNumbers(value));
    else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  for (const content of history) for (const part of content.parts ?? []) walk(part.functionResponse?.response);
  return found;
}

function plainNumbers(text: string) {
  return [...stripNoise(text).matchAll(/(?<![\w.])\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, "")));
}

/** Removes dates and IDs such as O028 or SC02, which are not quantities. */
function stripNoise(text: string) {
  return text
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, " ")
    .replace(new RegExp(`\\b\\d{1,2}(st|nd|rd|th)?\\s+(${MONTHS})[a-z]*\\b`, "gi"), " ")
    .replace(new RegExp(`\\b(${MONTHS})[a-z]*\\.?\\s+\\d{1,2}(st|nd|rd|th)?\\b`, "gi"), " ")
    .replace(/\b[A-Za-z]+[-_]?\d+\b/g, " ");
}

type Mention = { raw: string; number: number; decimals: number; scale: number; percent: boolean };

function mentions(text: string): Mention[] {
  const pattern = /(?<![\w.])(\d[\d,]*(?:\.\d+)?)(\s*(?:lakhs?|crore|cr|l|k)\b|%)?/gi;
  return [...stripNoise(text).matchAll(pattern)].map((m) => {
    const digits = m[1].replace(/,/g, "");
    const unit = (m[2] ?? "").trim().toLowerCase();
    return {
      raw: m[0].trim(),
      number: Number(digits),
      decimals: digits.split(".")[1]?.length ?? 0,
      scale: UNITS[unit] ?? 1,
      percent: unit === "%",
    };
  });
}

const roundTo = (value: number, decimals: number) => Number(value.toFixed(decimals));

function supported(m: Mention, known: number[]) {
  return known.some((t) => {
    if (m.percent) return roundTo(t * 100, m.decimals) === m.number || roundTo(t, m.decimals) === m.number;
    if (m.scale !== 1) return roundTo(t / m.scale, m.decimals) === m.number;
    return roundTo(t, m.decimals) === m.number;
  });
}

/** Numbers in `answer` not backed by `known`, skipping years, list indices 1-10 and numbers in the question. */
export function unsupportedNumbers(answer: string, known: number[], question = "") {
  const asked = new Set(plainNumbers(question));
  return mentions(answer)
    .filter((m) => {
      const bare = m.scale === 1 && !m.percent && m.decimals === 0;
      if (bare && m.number >= 1900 && m.number <= 2100) return false;
      if (bare && m.number >= 1 && m.number <= 10) return false;
      return !asked.has(m.number) && !supported(m, known);
    })
    .map((m) => m.raw);
}
