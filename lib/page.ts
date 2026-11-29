import { getDataset } from "./data";
import { shortDate } from "./format";
import { parseView, type SearchParams } from "./view";

export type PageProps = { searchParams: Promise<SearchParams> };

export async function loadPage({ searchParams }: PageProps) {
  const data = await getDataset();
  const view = parseView(await searchParams, data);
  return {
    data,
    ...view,
    asOfLabel: `As of end of day, ${shortDate(view.asOf)} (India time)`,
    filtered: Object.keys(view.filters).length > 0,
  };
}
