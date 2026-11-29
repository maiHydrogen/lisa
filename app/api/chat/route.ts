import type { Content } from "@google/genai";
import { friendlyError, runAgent } from "@/lib/copilot/agent";
import { loadDataset } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase";
import type { Dataset } from "@/lib/types";
import { parseView } from "@/lib/view";

// A multi-step tool loop on Gemma takes about 15 seconds a step; don't let Vercel cut it off.
export const maxDuration = 120;
export const dynamic = "force-dynamic";

const MAX_HISTORY = 200;
const MAX_BYTES = 500_000;

function readHistory(value: unknown): Content[] | null {
  if (!Array.isArray(value) || !value.length || value.length > MAX_HISTORY) return null;
  const valid = value.every((c) =>
    c && typeof c === "object" && (c.role === "user" || c.role === "model") && Array.isArray(c.parts));
  return valid && value.at(-1).role === "user" ? value : null;
}

export async function POST(request: Request) {
  const raw = await request.text();
  if (raw.length > MAX_BYTES) {
    return Response.json({ error: "This conversation is too long. Start a new chat." }, { status: 413 });
  }
  let body: { history?: unknown; view?: Record<string, string> };
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "The request was not valid JSON." }, { status: 400 });
  }
  const history = readHistory(body.history);
  if (!history) return Response.json({ error: "The conversation was not valid. Start a new chat." }, { status: 400 });

  // One database read per request, shared by every tool call.
  let data: Promise<Dataset> | undefined;
  const load = () => (data ??= loadDataset(createAdminClient()));
  try {
    const view = parseView(body.view ?? {}, await load());
    return Response.json(await runAgent(history, { load, ...view }));
  } catch (error) {
    console.error(error);
    const { message, status } = friendlyError(error);
    return Response.json({ error: message }, { status });
  }
}
