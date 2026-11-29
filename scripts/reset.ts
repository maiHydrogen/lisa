// Empties every table and reloads the committed fixture.
import fixture from "../data/seed-fixture.json";
import { deleteAll, insertAll } from "../lib/store";
import { createAdminClient } from "../lib/supabase";
import type { Fixture } from "../lib/types";

async function main() {
  const db = createAdminClient();
  await deleteAll(db);
  await insertAll(db, fixture as unknown as Fixture);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
