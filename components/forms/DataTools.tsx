"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { importDatasetAction, resetDemoAction, type ImportResult } from "@/app/actions";
import { DARK, OUTLINE } from "@/components/buttons";
import { Table } from "@/components/ui";
import { stageLabel } from "@/lib/format";


export function DataTools() {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const [result, setResult] = useState<Extract<ImportResult, { ok: true }> | null>(null);

  // New data has its own clock, so a pinned snapshot date may no longer make sense.
  const showLatest = () => router.replace(pathname);

  function reset() {
    if (!confirm("Reset every table, including tasks, settings and bets, to the original demo data?")) return;
    setResult(null);
    startTransition(async () => {
      const outcome = await resetDemoAction();
      setMessage(outcome.ok ? { error: false, text: "Demo data restored." } : { error: true, text: outcome.error });
      if (outcome.ok) showLatest();
    });
  }

  function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setResult(null);
    setMessage(null);
    startTransition(async () => {
      const outcome = await importDatasetAction(form);
      if (!outcome.ok) return setMessage({ error: true, text: outcome.error });
      setResult(outcome);
      setMessage({ error: false, text: "Dataset imported." });
      showLatest();
    });
  }

  return (
    <div className="space-y-4">
      <form onSubmit={upload} className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-xs text-muted">
          Workbook with the same sheets and columns as Sponsor_Dataset.xlsx
          <input name="file" type="file" accept=".xlsx" required className="text-sm text-navy file:mr-3 file:rounded-lg file:border file:border-line file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-navy hover:file:bg-gray-50" />
        </label>
        <button disabled={pending} className={DARK}>
          {pending ? "Working" : "Import dataset"}
        </button>
        <button type="button" onClick={reset} disabled={pending} className={OUTLINE}>
          Reset demo data
        </button>
      </form>
      {message && (
        <p role={message.error ? "alert" : "status"} className={`text-sm ${message.error ? "font-semibold" : "text-muted"}`}>
          {message.text}
        </p>
      )}
      {result && (
        <div className="space-y-2">
          <Table
            head={["Table", "Rows imported", "Duplicates removed"]}
            rows={Object.entries(result.rows).map(([table, count]) => [
              stageLabel(table), count, result.duplicatesRemoved[table] ?? 0,
            ])}
          />
          <p className="text-sm text-muted">
            {result.newIds} new brand, campaign or deal IDs got seeded enrichment values (simulated).
            {result.tasksUnlinked > 0 && ` ${result.tasksUnlinked} tasks lost their link because the deal or campaign is no longer in the data.`}
          </p>
        </div>
      )}
    </div>
  );
}
