"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const PAGES = [
  ["/", "Overview"],
  ["/campaigns", "Campaigns"],
  ["/pipeline", "Pipeline"],
  ["/brands", "Brands"],
  ["/tasks", "Tasks"],
  ["/bets", "Bets"],
  ["/settings", "Settings"],
];

export function Nav() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col">
      {PAGES.map(([href, label]) => (
        <Link
          key={href}
          // The snapshot date and filters follow you between pages.
          href={query ? `${href}?${query}` : href}
          aria-current={pathname === href ? "page" : undefined}
          className="rounded px-3 py-2 text-sm hover:bg-tint aria-[current=page]:bg-tint aria-[current=page]:font-semibold aria-[current=page]:text-accent"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
