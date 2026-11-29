"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { isBeforeStamp } from "@/lib/clock";

/** If the page is pinned to a date before the write, unpin it so the change shows. */
export function useAfterWrite() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  return (stamp: string) => {
    const asOf = params.get("asOf");
    if (!asOf || !isBeforeStamp(asOf, stamp)) return router.refresh();
    const next = new URLSearchParams(params);
    next.delete("asOf");
    router.replace(next.size ? `${pathname}?${next}` : pathname);
  };
}
