import { fitScore } from "../metrics";
import type { Dataset } from "../types";
import { checkbox, find, number, oneOf, type Input } from "./input";
import { update, type Op } from "./ops";

export function updateBrand(data: Dataset, id: string, input: Input): Op[] {
  find(data.brands, (b) => b.brand_id === id, "Brand");
  const traits = {
    past_sponsor: checkbox(input, "past_sponsor"),
    launch_in_window: checkbox(input, "launch_in_window"),
    event_fit: number(input, "event_fit", "Event fit", { max: 3 }),
  };
  return [update("brands", "brand_id", id, {
    ...traits,
    sector: oneOf(input, "sector", "Sector", ["private", "psu"] as const),
    fit_score: fitScore(traits),
  })];
}
