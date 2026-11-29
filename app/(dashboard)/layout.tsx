import { Suspense } from "react";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { FestCountdown } from "@/components/FestCountdown";
import { FilterBar } from "@/components/FilterBar";
import { Nav } from "@/components/Nav";
import { TopBar } from "@/components/TopBar";
import { defaultAsOf } from "@/lib/clock";
import { getDataset } from "@/lib/data";
import { money } from "@/lib/format";
import {
  channelSplit, festContext, getSetting, nextSeasonPlan, staleDeals, taskBoard, teamMembers,
} from "@/lib/metrics";
import { filterOptions } from "@/lib/view";

// Data can change at any time, so nothing here is built ahead of the request.
export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const data = await getDataset();
  const latest = defaultAsOf(data);
  const split = channelSplit(data, latest);
  const counts = {
    stale: staleDeals(data, latest).length,
    tasks: taskBoard(data, latest).filter((t) => t.status !== "done").length,
  };
  const baseline = `${money(nextSeasonPlan(data).baseline)} cash (${split.warm.confirmed} warm deals, ${split.cold.confirmed} cold)`;

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="flex flex-col border-b border-line bg-white md:sticky md:top-0 md:h-screen md:w-64 md:shrink-0 md:border-r md:border-b-0">
        {/* Same height as the top bar, so the two bottom borders line up. */}
        <div className="flex h-[84px] shrink-0 items-center gap-3 border-b border-line px-5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-accent2 font-display text-sm font-bold text-white">L</span>
          <div>
            <p className="flex items-center gap-2 font-display text-sm font-semibold">
              Lisa <span className="rounded-full border border-line px-1.5 py-0.5 font-sans text-[10px] text-muted">RISA</span>
            </p>
            <p className="text-xs text-muted">Sponsorship Growth OS</p>
          </div>
        </div>
        <div className="flex-1 space-y-6 overflow-y-auto p-3">
          <div>
            <p className="mb-2 hidden px-3 text-[11px] font-bold tracking-wider text-muted md:block">WORKSPACE</p>
            <Suspense>
              <Nav counts={counts} />
            </Suspense>
          </div>
          <div className="hidden md:block">
            <p className="mb-2 px-3 text-[11px] font-bold tracking-wider text-muted">CASH TIMELINE</p>
            <FestCountdown fest={festContext(data, latest)} seasonStart={data.event[0].history_start} />
          </div>
        </div>
        <div className="hidden border-t border-line p-4 md:block">
          <p className="flex justify-between px-1 text-xs text-muted">
            <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />Bengaluru</span>
            <span>2026-27</span>
          </p>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <TopBar
          base={money(getSetting(data, "base_target_inr"))}
          stretch={money(getSetting(data, "stretch_target_inr"))}
        />
        <Suspense>
          <FilterBar
            options={filterOptions(data)}
            defaultAsOf={latest}
            minDate={data.event[0].history_start}
            baseline={baseline}
          />
        </Suspense>
        <main className="space-y-6 px-4 pb-16 md:px-8">{children}</main>
      </div>
      {/* In the layout, so the conversation survives moving between pages. */}
      <Suspense>
        <ChatPanel owners={[...new Set(teamMembers(data).values())].sort()} />
      </Suspense>
    </div>
  );
}
