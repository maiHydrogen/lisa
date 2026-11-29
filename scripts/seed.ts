// Reads the workbook, writes data/seed-fixture.json and loads it into an empty database.
// --fixture-only skips the database.
import { readFileSync, writeFileSync } from "node:fs";
import { parseWorkbook } from "../lib/import";
import { insertAll } from "../lib/store";
import { createAdminClient } from "../lib/supabase";
import type { Fixture } from "../lib/types";
import { enrich } from "../lib/enrich";

const WORKBOOK = new URL("../data/Sponsor_Dataset.xlsx", import.meta.url);
const FIXTURE = new URL("../data/seed-fixture.json", import.meta.url);

async function main() {
  const { data, duplicatesRemoved } = parseWorkbook(readFileSync(WORKBOOK));
  const dataset = enrich(data);
  const { sponsor_interactions, brand_qualification, opportunity_history } = duplicatesRemoved;
  const fixture: Fixture = {
    meta: { duplicatesRemoved: { sponsor_interactions, brand_qualification, opportunity_history } },
    ...dataset,
  };
  writeFileSync(FIXTURE, JSON.stringify(fixture, null, 1) + "\n");
  console.log("Wrote data/seed-fixture.json. Duplicates removed:", duplicatesRemoved);

  if (process.argv.includes("--fixture-only")) return;
  await insertAll(createAdminClient(), dataset);
}

main().catch((error) => {
  console.error(error.message);
  console.error("If the database already has rows, run: npm run db:reset");
  process.exit(1);
});
