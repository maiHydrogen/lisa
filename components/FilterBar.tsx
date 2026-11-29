"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { filterOptions } from "@/lib/view";
import { Select } from "./Select";

const SELECTS = [
  ["campaign", "Campaign", "All campaigns"],
  ["owner", "Owner", "All owners"],
  ["industry", "Industry", "All industries"],
] as const;

const FIELD = "rounded-xl border border-line bg-white px-3 py-2 text-sm text-navy shadow-sm focus:border-accent focus:ring-2 focus:ring-indigo-100 focus:outline-none";

type Props = {
  options: ReturnType<typeof filterOptions>; defaultAsOf: string; minDate: string; baseline: string;
};

export function FilterBar({ options, defaultAsOf, minDate, baseline }: Props) {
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
    <div className="flex flex-wrap items-end gap-3 px-4 py-4 md:px-8">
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
          <Select wrapperClass="min-w-44" value={params.get(key) ?? ""} onChange={(e) => update(key, e.target.value)}>
            <option value="">{all}</option>
            {options[key].map((o) => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </Select>
        </label>
      ))}
      {params.size > 0 && (
        <button onClick={() => router.push(pathname)} className="py-2 text-sm font-bold text-accent">
          Reset
        </button>
      )}
      <p className="ml-auto py-2 text-sm text-muted">
        2025 baseline: <span className="font-bold text-navy">{baseline}</span>
      </p>
    </div>
  );
}
