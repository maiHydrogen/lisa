import { ApiError, type Content, type GenerateContentParameters } from "@google/genai";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAX_STEPS, friendlyError, retryAfterMs, runAgent, withRetry } from "@/lib/copilot/agent";
import { END, loadFixture } from "./fixture";

const call = (name: string, args: Record<string, unknown>, id = name): Content => ({
  role: "model",
  parts: [{ functionCall: { id, name, args }, thoughtSignature: `sig-${id}` }],
});
const text = (value: string): Content => ({ role: "model", parts: [{ text: value }] });

/** Plays back scripted model turns and records each request. */
function scripted(turns: Content[]) {
  const requests: GenerateContentParameters[] = [];
  const generate = async (params: GenerateContentParameters) => {
    requests.push(structuredClone(params));
    return { candidates: [{ content: turns.shift() ?? text("done") }] };
  };
  return { requests, generate };
}

const load = async () => loadFixture();
const ask = (q: string): Content[] => [{ role: "user", parts: [{ text: q }] }];

describe("runAgent", () => {
  it("runs tools, collects drafts and keeps model turns untouched", async () => {
    const draftCall: Content = {
      role: "model",
      parts: [
        { functionCall: { id: "a", name: "draft_task", args: { title: "Call A", owner: "Riya", due_date: "2025-04-25", link: "deal:O035" } }, thoughtSignature: "sig-a" },
        { functionCall: { id: "b", name: "draft_task", args: { title: "Call B", owner: "Riya", due_date: "2025-04-25" } } },
      ],
    };
    const { requests, generate } = scripted([call("get_funnel", {}), draftCall, text("Drafted two tasks.")]);
    const result = await runAgent(ask("follow up"), { load, generate });

    expect(result.reply).toBe("Drafted two tasks.");
    expect(result.drafts).toEqual([
      { title: "Call A", owner: "Riya Kapoor", due_date: "2025-04-25", link: "deal:O035" },
      { title: "Call B", owner: "Riya Kapoor", due_date: "2025-04-25", link: "" },
    ]);
    expect(result.toolsUsed.map((t) => t.name)).toEqual(["get_funnel", "draft_task", "draft_task"]);
    expect(result.history[1]).toEqual(call("get_funnel", {}));
    expect(result.history[3]).toEqual(draftCall);
    expect(result.history[2].parts?.[0].functionResponse).toMatchObject({ id: "get_funnel", name: "get_funnel" });
    expect(requests).toHaveLength(3);
  });

  it("puts the reference date, weekday and filters in the system prompt", async () => {
    const { requests, generate } = scripted([text("ok")]);
    await runAgent(ask("hi"), { load, generate, asOf: "2025-03-14", filters: { campaign: "SC03" } });
    const prompt = String(requests[0].config?.systemInstruction);
    expect(prompt).toContain("Reference date: 2025-03-14 (Friday)");
    expect(prompt).toContain("Active filters: campaign SC03");
    expect(prompt).toContain("29 days before the fest");
  });

  it("defaults tool calls to the page's date and filters", async () => {
    const { generate } = scripted([call("get_funnel", {}), text("ok")]);
    const result = await runAgent(ask("funnel"), { load, generate, asOf: "2025-03-01" });
    expect(result.toolsUsed[0].basis?.as_of).toBe("2025-03-01");
    const unfiltered = await runAgent(ask("funnel"), { load, generate: scripted([call("get_funnel", {}), text("ok")]).generate });
    expect(unfiltered.toolsUsed[0].basis?.as_of).toBe(END);
  });

  it("returns tool errors to the model instead of failing", async () => {
    const { requests, generate } = scripted([call("get_funnel", { campaign: "TikTok" }), text("No such campaign.")]);
    const result = await runAgent(ask("tiktok"), { load, generate });
    expect(result.toolsUsed[0].error).toContain("Unknown campaign");
    expect(requests[1].contents).toHaveLength(3);
  });

  it("ends cleanly if the model keeps calling tools on the last step", async () => {
    const turns = Array.from({ length: MAX_STEPS }, (_, i) => call("get_funnel", {}, `c${i}`));
    const { generate } = scripted(turns);
    const result = await runAgent(ask("loop"), { load, generate });
    expect(result.reply).toContain("ran out of steps");
    const last = result.history.at(-1)!;
    expect(last.role).toBe("user");
    expect(last.parts?.[0].functionResponse).toBeDefined();
  });

  it("forces a written answer on the last step", async () => {
    const turns = Array.from({ length: MAX_STEPS - 1 }, (_, i) => call("get_funnel", {}, `c${i}`));
    const { requests, generate } = scripted([...turns, text("Final answer.")]);
    const result = await runAgent(ask("loop"), { load, generate });
    expect(result.reply).toBe("Final answer.");
    expect(requests).toHaveLength(MAX_STEPS);
    expect(requests.at(-1)?.config?.toolConfig?.functionCallingConfig?.mode).toBe("NONE");
    expect(requests[0].config?.toolConfig).toBeUndefined();
  });
});

describe("errors and boundaries", () => {
  it("gives a friendly rate limit message", () => {
    expect(friendlyError(new ApiError({ message: "quota", status: 429 }))).toMatchObject({ status: 429 });
    expect(friendlyError(new ApiError({ message: "quota", status: 429 })).message).toContain("rate limit");
    expect(friendlyError(new Error("boom")).message).not.toContain("boom");
    expect(friendlyError(new DOMException("late", "TimeoutError"))).toMatchObject({ status: 504 });
  });

  it("retries brief server errors but not rate limits", async () => {
    let calls = 0;
    const flaky = async () => {
      calls++;
      if (calls < 3) throw new ApiError({ message: "busy", status: 503 });
      return "ok";
    };
    expect(await withRetry(flaky, [0, 0])).toBe("ok");
    calls = 0;
    const limited = async () => {
      calls++;
      throw new ApiError({ message: "quota", status: 429 });
    };
    await expect(withRetry(limited, [0, 0])).rejects.toThrow();
    expect(calls).toBe(1);
    calls = 0;
    const shortLimit = async () => {
      calls++;
      if (calls === 1) throw new ApiError({ message: "Quota exceeded. Please retry in 0.01s.", status: 429 });
      return "ok";
    };
    expect(await withRetry(shortLimit, [0, 0])).toBe("ok");
    expect(retryAfterMs(new ApiError({ message: "retry in 45.2s", status: 429 }))).toBe(45_200);
  });

  it("keeps the agent free of framework imports", () => {
    expect(readFileSync("lib/copilot/agent.ts", "utf8")).not.toMatch(/from ["']next/);
    expect(readFileSync("app/api/chat/route.ts", "utf8")).toContain("export const maxDuration = 120");
  });
});
