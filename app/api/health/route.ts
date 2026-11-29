import { createAdminClient } from "@/lib/supabase";

// Pinged daily by the Vercel cron so the free Supabase project doesn't pause.
// Also a quick way to see why the app can't load: it names the failing part, never a secret.
export const dynamic = "force-dynamic";

export async function GET() {
  const env = {
    SUPABASE_URL: Boolean(process.env.SUPABASE_URL),
    supabase_key: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SECRET_KEY),
    GEMINI_API_KEY: Boolean(process.env.GEMINI_API_KEY),
    GEMINI_MODEL: Boolean(process.env.GEMINI_MODEL),
  };
  if (!env.SUPABASE_URL || !env.supabase_key) {
    return Response.json({ ok: false, problem: "Supabase variables are missing in this deployment", env }, { status: 503 });
  }
  try {
    const { data, error } = await createAdminClient().from("event").select("event_name").limit(1);
    if (error) return Response.json({ ok: false, problem: `Database: ${error.message}`, env }, { status: 503 });
    if (!data.length) return Response.json({ ok: false, problem: "Database is empty: seed it or use Restore demo data", env }, { status: 503 });
    return Response.json({ ok: true, env });
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown error";
    return Response.json({ ok: false, problem: `Could not reach Supabase: ${message}`, env }, { status: 503 });
  }
}
