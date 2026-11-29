"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { filterOptions } from "@/lib/view";

const SELECTS = [
  ["campaign", "Campaign", "All campaigns"],
  ["owner", "Owner", "All owners"],
  ["industry", "Industry", "All industries"],
] as const;

const FIELD = "rounded border border-line bg-white px-2 py-1.5 text-sm text-navy";

type Props = { options: ReturnType<typeof filterOptions>; defaultAsOf: string; minDate: string };

export function FilterBar({ options, defaultAsOf, minDate }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function update(key: string, value: string) {
    const next = new URLSearchParams(params);
    // The default date stays out of the URL so the page keeps following the data.
    if (!value || (key === "asOf" && value === defaultAsOf)) next.delete(key);
    else next.set(key, value);
    router.push(next.size ? `${pathname}?${next}` : pathname);
  }

  const asOf = params.get("asOf") ?? defaultAsOf;

  return (
    <div className="flex flex-wrap items-end gap-3 border-b border-line px-4 py-3 md:px-6">
      <label className="flex flex-col gap-1 text-xs text-muted">
        Snapshot date
        <input
          key={asOf}
          type="date"
          className={FIELD}
          defaultValue={asOf}
          min={minDate}
          max={defaultAsOf}
          onChange={(e) => {
            const { value } = e.target;
            // Half-typed years arrive here too, so wait for a date in range.
            if (value >= minDate && value <= defaultAsOf) update("asOf", value);
          }}
        />
      </label>
      {SELECTS.map(([key, label, all]) => (
        <label key={key} className="flex flex-col gap-1 text-xs text-muted">
          {label}
          <select className={FIELD} value={params.get(key) ?? ""} onChange={(e) => update(key, e.target.value)}>
            <option value="">{all}</option>
            {options[key].map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </label>
      ))}
      {params.size > 0 && (
        <button onClick={() => router.push(pathname)} className="py-1.5 text-sm text-accent underline">
          Reset
        </button>
      )}
    </div>
  );
}
