// All day boundaries are India time, which has no daylight saving.
const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export function istDate(timestamp: string | number): string {
  return new Date(new Date(timestamp).getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function toIstTimestamp(ms: number): string {
  return new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 19) + "+05:30";
}

export function endOfDay(date: string): number {
  return Date.parse(`${date}T23:59:59.999+05:30`);
}

export function isOnOrBefore(timestamp: string, date: string): boolean {
  return Date.parse(timestamp) <= endOfDay(date);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
}
