"use client";

import { useState } from "react";
import { ActionForm, type FormProps } from "./ActionForm";

type Props = FormProps & { label: string; title: string; primary?: boolean };

export function FormDialog({ label, title, primary, ...form }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={primary
          ? "rounded bg-accent px-3 py-2 text-sm text-white"
          : "whitespace-nowrap rounded border border-line px-2 py-1 text-xs text-accent hover:bg-tint"}
      >
        {label}
      </button>
      {/* Mounted only while open, so each opening starts from the saved values. */}
      {open && (
        <dialog
          ref={(node) => { if (node && !node.open) node.showModal(); }}
          onClose={() => setOpen(false)}
          aria-label={title}
          className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-md border border-line border-t-2 border-t-accent p-4 text-left font-normal text-navy backdrop:bg-navy/40"
        >
          <div className="mb-3 flex items-start justify-between gap-4">
            <h2 className="font-semibold">{title}</h2>
            <button type="button" onClick={() => setOpen(false)} className="text-sm text-muted underline">
              Close
            </button>
          </div>
          <ActionForm {...form} onSaved={() => setOpen(false)} />
        </dialog>
      )}
    </>
  );
}
