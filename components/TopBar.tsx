"use client";

import { usePathname } from "next/navigation";
import { CopilotButton } from "./CopilotButton";

const TITLES: Record<string, [string, string]> = {
  "/": ["Overview", "Funnel, targets, cash received and pipeline coverage"],
  "/campaigns": ["Campaigns", "Results, spend and cost per outcome for each campaign"],
  "/pipeline": ["Pipeline", "Deals by stage, stale-deal rules and unpaid confirmed deals"],
  "/brands": ["Brands", "Enrichment fields and fit scores"],
  "/tasks": ["Tasks", "Owners, due dates and the copilot drafts you confirmed"],
  "/bets": ["Bets", "Five bets against their scale, change and stop thresholds"],
  "/settings": ["Settings", "Strategy constants, bet thresholds and data"],
};

export function TopBar({ base, stretch }: { base: string; stretch: string }) {
  const [title, subtitle] = TITLES[usePathname()] ?? ["Lisa", ""];
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-white px-4 py-4 md:h-[84px] md:flex-nowrap md:py-0 md:px-8">
      <div>
        <h1 className="text-lg font-semibold">{title}</h1>
        <p className="text-sm text-muted">{subtitle}</p>
      </div>
      <div className="flex items-center gap-3">
        <div className="hidden rounded-xl border border-line bg-gray-100 p-1 text-sm sm:flex" aria-label="2027 cash targets">
          <span className="px-3 py-1 text-muted">Base {base}</span>
          <span className="rounded-lg bg-white px-3 py-1 font-bold shadow-sm">Stretch {stretch}</span>
        </div>
        <CopilotButton />
      </div>
    </header>
  );
}
