import { createAdminClient } from "@/lib/supabase";

// Pinged daily by the Vercel cron so the free Supabase project doesn't pause.
export const dynamic = "force-dynamic";

export async function GET() {
  const { error } = await createAdminClient().from("event").select("event_name").limit(1);
  if (error) return Response.json({ ok: false }, { status: 503 });
  return Response.json({ ok: true });
}
