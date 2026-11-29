"use client";

import { useRef, useState } from "react";
import { confirmDraftAction } from "@/app/actions";
import type { DraftTask } from "@/lib/copilot/agent";

export type DraftState = { draft: DraftTask; status: "idle" | "saving" | "saved" | "discarded"; error?: string };

const INPUT = "w-full rounded border border-line px-2 py-1 text-sm";

/** Saves a draft once. The ref blocks a second click before React re-renders. */
export function useConfirm(onSaved: (stamp: string) => void) {
  const inFlight = useRef(new Set<number>());
  return async (index: number, state: DraftState, update: (next: Partial<DraftState>) => void) => {
    if (state.status !== "idle" || inFlight.current.has(index)) return;
    inFlight.current.add(index);
    update({ status: "saving", error: undefined });
    const result = await confirmDraftAction(state.draft);
    inFlight.current.delete(index);
    if (result.ok) {
      update({ status: "saved" });
      onSaved(result.stamp);
    } else {
      update({ status: "idle", error: result.error });
    }
  };
}

type Props = {
  state: DraftState;
  owners: string[];
  onConfirm: () => void;
  onChange: (next: Partial<DraftState>) => void;
};

export function DraftCard({ state, owners, onConfirm, onChange }: Props) {
  const [editing, setEditing] = useState(false);
  const { draft, status } = state;
  if (status === "discarded") return null;
  const locked = status !== "idle";
  const set = (key: keyof DraftTask, value: string) => onChange({ draft: { ...draft, [key]: value } });

  return (
    <div className="rounded border border-line border-t-2 border-t-accent bg-white p-3 text-sm">
      <p className="mb-2 text-xs text-muted">{status === "saved" ? "Task saved to the board" : "Draft task, not saved yet"}</p>
      {editing && !locked ? (
        <div className="space-y-2">
          <label className="block text-xs text-muted">Title
            <input className={INPUT} value={draft.title} onChange={(e) => set("title", e.target.value)} />
          </label>
          <label className="block text-xs text-muted">Owner
            <select className={INPUT} value={draft.owner} onChange={(e) => set("owner", e.target.value)}>
              {owners.map((o) => <option key={o}>{o}</option>)}
            </select>
          </label>
          <label className="block text-xs text-muted">Due date
            <input type="date" className={INPUT} value={draft.due_date} onChange={(e) => set("due_date", e.target.value)} />
          </label>
        </div>
      ) : (
        <>
          <p className="font-semibold">{draft.title}</p>
          <p className="text-xs text-muted">
            {draft.owner}, due {draft.due_date}{draft.link && `, linked to ${draft.link.replace(":", " ")}`}
          </p>
        </>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {status === "saved" ? (
          <span className="rounded bg-accent px-2 py-0.5 text-xs text-white">Saved</span>
        ) : (
          <>
            <button onClick={onConfirm} disabled={locked}
              className="rounded bg-accent px-2 py-1 text-xs text-white disabled:opacity-60">
              {status === "saving" ? "Saving" : "Confirm"}
            </button>
            <button onClick={() => setEditing(!editing)} disabled={locked}
              className="rounded border border-line px-2 py-1 text-xs disabled:opacity-60">
              {editing ? "Done editing" : "Edit"}
            </button>
            <button onClick={() => onChange({ status: "discarded" })} disabled={locked}
              className="px-2 py-1 text-xs text-muted underline disabled:opacity-60">
              Discard
            </button>
          </>
        )}
      </div>
      {state.error && <p role="alert" className="mt-2 text-xs font-semibold">{state.error}</p>}
    </div>
  );
}
