// Checks on form input. Server actions are public endpoints, so nothing is trusted.
export type Input = Record<string, string | undefined>;

export class InputError extends Error {}

export function fail(message: string): never {
  throw new InputError(message);
}

export function text(input: Input, key: string, label: string, max = 200) {
  const value = String(input[key] ?? "").trim();
  if (!value) fail(`${label} is required`);
  if (value.length > max) fail(`${label} must be ${max} characters or fewer`);
  return value;
}

export function oneOf<T extends string>(input: Input, key: string, label: string, allowed: readonly T[]) {
  const value = String(input[key] ?? "") as T;
  if (!allowed.includes(value)) fail(`${label} is not one of the allowed choices`);
  return value;
}

export function number(input: Input, key: string, label: string, { min = 0, max = 1e9, whole = true } = {}) {
  const raw = String(input[key] ?? "").trim();
  const value = Number(raw);
  if (!raw || !Number.isFinite(value)) fail(`${label} must be a number`);
  if (whole && !Number.isInteger(value)) fail(`${label} must be a whole number`);
  if (value < min || value > max) fail(`${label} must be between ${min} and ${max}`);
  return value;
}

export function date(input: Input, key: string, label: string) {
  const value = String(input[key] ?? "");
  const time = Date.parse(`${value}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(time) ||
    !new Date(time).toISOString().startsWith(value)) {
    fail(`${label} must be a valid date`);
  }
  return value;
}

export const checkbox = (input: Input, key: string) => input[key] === "on" || input[key] === "true";

export function find<T>(rows: T[], matches: (row: T) => boolean, label: string): T {
  return rows.find(matches) ?? fail(`${label} was not found`);
}
