"use client";

import type { Content } from "@google/genai";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import type { DraftTask, ToolUse } from "@/lib/copilot/agent";
import { useAfterWrite } from "../forms/useAfterWrite";
import { DraftCard, useConfirm, type DraftState } from "./DraftCard";
import { Reply } from "./Reply";

type Message =
  | { role: "user"; text: string }
  | { role: "error"; text: string }
  | { role: "assistant"; text: string; toolsUsed: ToolUse[]; drafts: DraftState[] };

const SUGGESTIONS = [
  "Why are we behind target?",
  "Which campaign should we stop?",
  "Which deals are stale?",
  "How much cash is in the bank?",
];

function describeTool(tool: ToolUse) {
  const args = Object.entries(tool.args).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join(", ");
  const extra = tool.error
    ? `failed: ${tool.error}`
    : [tool.basis?.as_of && `as of ${tool.basis.as_of}`, tool.basis?.uses_simulated && "uses simulated data"]
      .filter(Boolean).join(", ");
  return `${tool.name}(${args})${extra ? `, ${extra}` : ""}`;
}

export function ChatPanel({ owners }: { owners: string[] }) {
  const [open, setOpen] = useState(false);
  const [history, setHistory] = useState<Content[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const params = useSearchParams();
  const afterWrite = useAfterWrite();
  const confirm = useConfirm(afterWrite);

  async function ask(text: string) {
    if (!text.trim() || busy) return;
    const next = [...history, { role: "user", parts: [{ text }] }];
    setMessages((m) => [...m, { role: "user", text }]);
    setInput("");
    setBusy(true);
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ history: next, view: Object.fromEntries(params) }),
      });
      const body = await response.json().catch(() => ({ error: "The copilot didn't respond. Try again." }));
      if (!response.ok) throw new Error(body.error);
      // Keep the history exactly as the server returned it; Gemini needs it unchanged.
      setHistory(body.history);
      setMessages((m) => [...m, {
        role: "assistant", text: body.reply, toolsUsed: body.toolsUsed,
        drafts: body.drafts.map((draft: DraftTask) => ({ draft, status: "idle" })),
      }]);
    } catch (error) {
      setMessages((m) => [...m, { role: "error", text: (error as Error).message || "Something went wrong." }]);
    } finally {
      setBusy(false);
    }
  }

  const updateDraft = (message: number, draft: number) => (patch: Partial<DraftState>) =>
    setMessages((all) => all.map((m, i) => (i !== message || m.role !== "assistant" ? m : {
      ...m, drafts: m.drafts.map((d, j) => (j === draft ? { ...d, ...patch } : d)),
    })));

  // Each draft gets a stable key from its position, so Confirm all can't save one twice.
  const confirmOne = (message: number, draft: number, state: DraftState) =>
    confirm(message * 100 + draft, state, updateDraft(message, draft));

  return (
    <>
      <button onClick={() => setOpen(true)}
        className="fixed right-4 bottom-4 z-40 rounded-full bg-accent px-4 py-3 text-sm font-semibold text-white shadow-lg">
        Ask the copilot
      </button>
      {open && (
        <aside aria-label="Copilot"
          className="fixed inset-y-0 right-0 z-50 flex w-full max-w-md flex-col border-l border-line bg-white shadow-2xl">
          <header className="flex items-center justify-between border-b border-line p-4">
            <div>
              <h2 className="font-semibold">Copilot</h2>
              <p className="text-xs text-muted">Answers from live data. Tasks need your confirmation.</p>
            </div>
            <div className="flex gap-3 text-sm">
              {messages.length > 0 && (
                <button onClick={() => { setHistory([]); setMessages([]); }} className="text-muted underline">New chat</button>
              )}
              <button onClick={() => setOpen(false)} className="text-accent underline">Close</button>
            </div>
          </header>

          <div className="flex-1 space-y-4 overflow-y-auto p-4 text-sm">
            {!messages.length && (
              <div className="space-y-2">
                <p className="text-muted">Try one of these:</p>
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => ask(s)}
                    className="block w-full rounded border border-line px-3 py-2 text-left hover:bg-tint">{s}</button>
                ))}
              </div>
            )}
            {messages.map((m, i) => {
              if (m.role === "user") return <p key={i} className="ml-8 rounded bg-tint p-3">{m.text}</p>;
              if (m.role === "error") return <p key={i} role="alert" className="rounded border border-navy p-3">{m.text}</p>;
              const pending = m.drafts.filter((d) => d.status === "idle");
              return (
                <div key={i} className="space-y-3">
                  <Reply text={m.text} />
                  {m.toolsUsed.length > 0 && (
                    <details className="text-xs text-muted">
                      <summary className="cursor-pointer">Tools used ({m.toolsUsed.length})</summary>
                      <ul className="mt-1 space-y-1 break-words">
                        {m.toolsUsed.map((t, j) => <li key={j}>{describeTool(t)}</li>)}
                      </ul>
                    </details>
                  )}
                  {m.drafts.map((d, j) => (
                    <DraftCard key={j} state={d} owners={owners}
                      onConfirm={() => confirmOne(i, j, d)} onChange={updateDraft(i, j)} />
                  ))}
                  {m.drafts.length > 1 && (
                    <button disabled={!pending.length}
                      onClick={async () => {
                        for (const [j, d] of m.drafts.entries()) if (d.status === "idle") await confirmOne(i, j, d);
                      }}
                      className="rounded bg-navy px-3 py-1.5 text-xs text-white disabled:opacity-50">
                      Confirm all
                    </button>
                  )}
                </div>
              );
            })}
            {busy && <p className="text-muted">Checking the data...</p>}
          </div>

          <form onSubmit={(e) => { e.preventDefault(); ask(input); }} className="flex gap-2 border-t border-line p-3">
            <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about sponsors, deals or bets"
              aria-label="Message" className="flex-1 rounded border border-line px-3 py-2 text-sm" />
            <button disabled={busy || !input.trim()} className="rounded bg-accent px-4 py-2 text-sm text-white disabled:opacity-60">
              Send
            </button>
          </form>
        </aside>
      )}
    </>
  );
}
