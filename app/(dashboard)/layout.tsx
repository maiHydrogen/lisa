import { Suspense } from "react";
import { ChatPanel } from "@/components/chat/ChatPanel";
import { FilterBar } from "@/components/FilterBar";
import { Nav } from "@/components/Nav";
import { defaultAsOf } from "@/lib/clock";
import { getDataset } from "@/lib/data";
import { teamMembers } from "@/lib/metrics";
import { filterOptions } from "@/lib/view";

// Data can change at any time, so nothing here is built ahead of the request.
export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const data = await getDataset();
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <aside className="border-b border-line p-4 md:w-52 md:shrink-0 md:border-r md:border-b-0">
        <p className="mb-4 font-semibold">Sponsorship Growth Center</p>
        <Suspense>
          <Nav />
        </Suspense>
      </aside>
      <div className="min-w-0 flex-1">
        <Suspense>
          <FilterBar
            options={filterOptions(data)}
            defaultAsOf={defaultAsOf(data)}
            minDate={data.event[0].history_start}
          />
        </Suspense>
        <main className="space-y-6 p-4 pb-20 md:p-6 md:pb-20">{children}</main>
      </div>
      {/* In the layout, so the conversation survives moving between pages. */}
      <Suspense>
        <ChatPanel owners={[...new Set(teamMembers(data).values())].sort()} />
      </Suspense>
    </div>
  );
}
