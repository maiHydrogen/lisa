"use client";

import { useRef, useState } from "react";
import { confirmDraftAction } from "@/app/actions";
import type { DraftTask } from "@/lib/copilot/agent";
import { DARK, FIELD, OUTLINE } from "../buttons";
import { Select } from "../Select";
import { Pill } from "../ui";

export type DraftState = { draft: DraftTask; status: "idle" | "saving" | "saved" | "discarded"; error?: string };

const INPUT = FIELD;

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
    <div className="rounded-xl border border-line bg-white p-4 text-sm shadow-sm">
      <p className="mb-2 text-xs text-muted">{status === "saved" ? "Task saved to the board" : "Draft task, not saved yet"}</p>
      {editing && !locked ? (
        <div className="space-y-2">
          <label className="block text-xs text-muted">Title
            <input className={INPUT} value={draft.title} onChange={(e) => set("title", e.target.value)} />
          </label>
          <label className="block text-xs text-muted">Owner
            <Select wrapperClass="w-full" value={draft.owner} onChange={(e) => set("owner", e.target.value)}>
              {owners.map((o) => <option key={o}>{o}</option>)}
            </Select>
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
          <Pill tone="green">Saved</Pill>
        ) : (
          <>
            <button onClick={onConfirm} disabled={locked}
              className={`${DARK} px-3 py-1.5 text-xs`}>
              {status === "saving" ? "Saving" : "Confirm"}
            </button>
            <button onClick={() => setEditing(!editing)} disabled={locked}
              className={OUTLINE}>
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
