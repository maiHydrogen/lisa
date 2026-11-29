// The simulation clock follows the data, never the real date.
import { istDate, toIstTimestamp } from "./dates";
import type { Dataset } from "./types";

type Clocked = Pick<
  Dataset,
  "targets" | "brand_qualification" | "opportunity_history" | "sponsor_interactions"
>;

export function latestTimestamp(data: Clocked): number {
  const stamps = [
    ...data.targets.map((r) => r.effective_at),
    ...data.brand_qualification.map((r) => r.effective_at),
    ...data.opportunity_history.map((r) => r.effective_at),
    ...data.sponsor_interactions.map((r) => r.occurred_at),
  ];
  return stamps.reduce((max, stamp) => Math.max(max, Date.parse(stamp)), 0);
}

export function defaultAsOf(data: Clocked): string {
  return istDate(latestTimestamp(data));
}

/** True when a view pinned to `asOf` would hide something written at `stamp`. */
export const isBeforeStamp = (asOf: string, stamp: string) => asOf < istDate(stamp);

/** The effective_at for any new write: one second after the latest record. */
export function stampNow(data: Clocked): string {
  return toIstTimestamp(latestTimestamp(data) + 1000);
}
