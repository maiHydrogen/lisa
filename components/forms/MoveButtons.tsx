"use client";

import { useState, useTransition } from "react";
import { moveTaskAction } from "@/app/actions";
import { useAfterWrite } from "./useAfterWrite";

export function MoveButtons({ id, targets }: { id: string; targets: { status: string; label: string }[] }) {
  const [error, setError] = useState("");
  const [pending, startTransition] = useTransition();
  const afterWrite = useAfterWrite();

  const move = (status: string) => startTransition(async () => {
    const result = await moveTaskAction(id, { status });
    if (!result.ok) return setError(result.error);
    afterWrite(result.stamp);
  });

  return (
    <>
      {targets.map((t) => (
        <button
          key={t.status} disabled={pending} onClick={() => move(t.status)}
          className="rounded border border-line px-2 py-1 text-xs hover:bg-tint disabled:opacity-60"
        >
          Move to {t.label}
        </button>
      ))}
      {error && <p role="alert" className="w-full text-xs font-semibold">{error}</p>}
    </>
  );
}
