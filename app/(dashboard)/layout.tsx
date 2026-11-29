import { Suspense } from "react";
import { FilterBar } from "@/components/FilterBar";
import { Nav } from "@/components/Nav";
import { defaultAsOf } from "@/lib/clock";
import { getDataset } from "@/lib/data";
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
        <main className="space-y-6 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
