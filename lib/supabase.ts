// Server-only admin client. Never import this from a client component.
import { createClient } from "@supabase/supabase-js";

export function createAdminClient() {
  if (typeof window !== "undefined") throw new Error("The admin client is server-only");
  const url = process.env.SUPABASE_URL;
  // Supabase's newer "secret key" replaces the service role key; either works.
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (or SUPABASE_SECRET_KEY)");
  }
  return createClient(url, key, { auth: { persistSession: false } });
}
