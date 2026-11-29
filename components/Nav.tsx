"use client";

import {
  Building2, CircleCheck, GitPullRequestArrow, LayoutGrid, Megaphone, SlidersHorizontal, Target,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const PAGES = [
  { href: "/", label: "Overview", icon: LayoutGrid },
  { href: "/campaigns", label: "Campaigns", icon: Megaphone },
  { href: "/pipeline", label: "Pipeline", icon: GitPullRequestArrow, badge: "stale" },
  { href: "/brands", label: "Brands", icon: Building2 },
  { href: "/tasks", label: "Tasks", icon: CircleCheck, badge: "tasks" },
  { href: "/bets", label: "Bets", icon: Target },
  { href: "/settings", label: "Settings", icon: SlidersHorizontal },
] as const;

export function Nav({ counts }: { counts: { stale: number; tasks: number } }) {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col">
      {PAGES.map((page) => {
        const Icon = page.icon;
        const badge = "badge" in page ? page.badge : null;
        const count = badge ? counts[badge] : null;
        return (
          <Link
            key={page.href}
            // The snapshot date and filters follow you between pages.
            href={query ? `${page.href}?${query}` : page.href}
            aria-current={pathname === page.href ? "page" : undefined}
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-navy hover:bg-gray-100 aria-[current=page]:bg-gray-100 aria-[current=page]:font-bold"
          >
            <Icon size={17} className="shrink-0 text-muted" aria-hidden />
            <span className="flex-1 whitespace-nowrap">{page.label}</span>
            {count !== null && (
              <span className={`rounded-md border px-1.5 text-xs ${count && badge === "stale"
                ? "border-amber-200 bg-amber-50 text-amber-700" : "border-line bg-white text-muted"}`}>
                {count}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
