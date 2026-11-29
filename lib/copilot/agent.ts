// The copilot loop. Framework-agnostic: the HTTP route only wraps it.
import {
  ApiError, FunctionCallingConfigMode, GoogleGenAI, type Content, type FunctionCall,
  type GenerateContentParameters, type Part,
} from "@google/genai";
import { defaultAsOf } from "../clock";
import { festContext, type Filters } from "../metrics";
import { readView, type Args } from "./args";
import { copilotTool } from "./declarations";
import { systemPrompt } from "./prompt";
import { createTools, runTool, type Basis, type Loader } from "./tools";

export type DraftTask = { title: string; owner: string; due_date: string; link: string };

export type ToolUse = { name: string; args: Args; basis?: Basis; error?: string };

type Response = { candidates?: { content?: Content }[] };

export type AgentContext = {
  load: Loader;
  asOf?: string;
  filters?: Filters;
  /** Swappable for tests. Defaults to Gemini with GEMINI_API_KEY and GEMINI_MODEL. */
  generate?: (params: GenerateContentParameters) => Promise<Response>;
};

export type AgentResult = {
  reply: string;
  toolsUsed: ToolUse[];
  drafts: DraftTask[];
  /** The full conversation to send back next turn, model turns exactly as returned. */
  history: Content[];
};

export const MAX_STEPS = 6;
// The route is cut off at 120 seconds; leave room for loading data and replying.
export const TURN_BUDGET_MS = 100_000;

export class CopilotError extends Error {}

function geminiGenerate(): NonNullable<AgentContext["generate"]> {
  const apiKey = process.env.GEMINI_API_KEY;
  const model = process.env.GEMINI_MODEL;
  if (!apiKey || !model) throw new CopilotError("The copilot isn't set up: add GEMINI_API_KEY and GEMINI_MODEL.");
  const ai = new GoogleGenAI({ apiKey });
  return (params) => withRetry(() => ai.models.generateContent({ ...params, model }));
}

const RETRY_DELAYS_MS = [2000, 5000, 10_000];
// A per-minute limit that clears this soon is worth waiting out; a daily one isn't.
const MAX_RATE_WAIT_MS = 60_000;

/** The wait Gemini asks for in a 429 message ("retry in 23.4s"), if any. */
export function retryAfterMs(error: ApiError) {
  const seconds = error.message.match(/retry in ([\d.]+)s/i)?.[1] ?? error.message.match(/"retryDelay":\s*"(\d+)s"/)?.[1];
  return seconds ? Math.ceil(Number(seconds) * 1000) : null;
}

/** Retries brief server errors, and one short per-minute rate limit. Aborted requests are out of time. */
export async function withRetry<T>(request: () => Promise<T>, delays = RETRY_DELAYS_MS): Promise<T> {
  let waitedForRate = false;
  for (let attempt = 0; ; attempt++) {
    try {
      return await request();
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      if (error.status === 429) {
        const wait = retryAfterMs(error);
        if (waitedForRate || wait === null || wait > MAX_RATE_WAIT_MS) throw error;
        waitedForRate = true;
        await new Promise((resolve) => setTimeout(resolve, wait));
        continue;
      }
      if (error.status < 500 || attempt >= delays.length) throw error;
      await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
    }
  }
}

const functionCalls = (content: Content): FunctionCall[] =>
  (content.parts ?? []).flatMap((part) => (part.functionCall ? [part.functionCall] : []));

const replyText = (content: Content) =>
  (content.parts ?? []).filter((part) => part.text && !part.thought).map((part) => part.text).join("").trim();

export async function runAgent(history: Content[], context: AgentContext): Promise<AgentResult> {
  const data = await context.load();
  // Tools default to the page's date and filters; the model can still pass its own.
  const view = readView(data, { as_of: context.asOf ?? defaultAsOf(data), ...context.filters });
  const defaults: Args = { as_of: view.asOf, ...view.filters };
  const tools = createTools(context.load);
  const generate = context.generate ?? geminiGenerate();
  const instruction = systemPrompt({ ...view, fest: festContext(data, view.asOf) });

  const contents = [...history];
  const deadline = Date.now() + TURN_BUDGET_MS;
  const toolsUsed: ToolUse[] = [];
  const drafts: DraftTask[] = [];

  for (let step = 1; step <= MAX_STEPS; step++) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new CopilotError("That took too long to answer. Try a narrower question.");
    const response = await generate({
      model: "",
      contents,
      config: {
        systemInstruction: instruction,
        abortSignal: AbortSignal.timeout(remaining),
        tools: [copilotTool],
        // The last step must answer in words, so the turn always ends with a reply.
        ...(step === MAX_STEPS
          ? { toolConfig: { functionCallingConfig: { mode: FunctionCallingConfigMode.NONE } } }
          : {}),
      },
    });
    const content = response.candidates?.[0]?.content;
    if (!content?.parts?.length) {
      throw new CopilotError("The model returned no answer. Try rephrasing the question.");
    }
    const calls = functionCalls(content);
    if (calls.length && step === MAX_STEPS) {
      // The model ignored "no more tools". A call without a response would break the next turn,
      // so it stays out of the history.
      const reply = replyText(content) ||
        "I ran out of steps before finishing. Try a narrower question, such as one campaign or one owner.";
      return { reply, toolsUsed, drafts, history: contents };
    }
    contents.push(content);

    if (!calls.length) {
      return { reply: replyText(content) || "I don't have an answer for that.", toolsUsed, drafts, history: contents };
    }

    const parts: Part[] = [];
    for (const call of calls) {
      const name = call.name ?? "";
      const args = { ...defaults, ...call.args };
      const result = await runTool(tools, name, args);
      if ("output" in result) {
        toolsUsed.push({ name, args: call.args ?? {}, basis: result.output.basis as Basis });
        if (name === "draft_task") drafts.push(result.output.draft as DraftTask);
      } else {
        toolsUsed.push({ name, args: call.args ?? {}, error: result.error });
      }
      parts.push({ functionResponse: { id: call.id, name, response: result } });
    }
    contents.push({ role: "user", parts });
  }
  throw new CopilotError("The copilot took too many steps. Try a narrower question.");
}

/** Turns any failure into a message fit for the chat panel. */
export function friendlyError(error: unknown): { message: string; status: number } {
  if (error instanceof CopilotError) return { message: error.message, status: 500 };
  if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
    return { message: "Gemini took too long to answer. Try again, or ask a narrower question.", status: 504 };
  }
  if (error instanceof ApiError) {
    if (error.status === 429) {
      return { message: "The copilot has hit the Gemini rate limit. Wait a minute and ask again. The dashboard still works.", status: 429 };
    }
    if (error.status >= 500) return { message: "Gemini is having trouble right now. Try again shortly.", status: 502 };
    return { message: "Gemini rejected the request. Start a new chat and try again.", status: 502 };
  }
  return { message: "Something went wrong answering that. Try again.", status: 500 };
}
