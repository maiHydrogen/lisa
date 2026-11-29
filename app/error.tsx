"use client";

import { useState, useTransition } from "react";
import { DARK, OUTLINE } from "@/components/buttons";
import { resetDemoAction } from "./actions";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  // The Settings page can't load either when the data is missing, so offer the reset here.
  const restore = () => startTransition(async () => {
    const result = await resetDemoAction();
    if (!result.ok) return setMessage(result.error);
    window.location.assign("/");
  });

  return (
    <main className="mx-auto mt-16 max-w-xl space-y-3 rounded-2xl border border-line bg-white p-8 shadow-sm">
      <h1 className="text-xl font-semibold">Couldn&apos;t load the data</h1>
      <p className="text-muted">
        Check the Supabase variables and that supabase/schema.sql has been run. If the database is empty,
        restore the demo data.
      </p>
      <p className="text-sm text-muted">
        {/* Production hides server messages; the digest finds the full error in the server logs. */}
        {error.digest ? `Error reference: ${error.digest}. Search for it in the deployment logs.` : error.message}
      </p>
      <p className="text-sm">
        <a href="/api/health" className="text-accent underline">Run the health check</a> to see which part is failing.
      </p>
      <div className="flex gap-3">
        <button onClick={reset} className={DARK}>Try again</button>
        <button onClick={restore} disabled={pending} className={OUTLINE}>
          {pending ? "Restoring" : "Restore demo data"}
        </button>
      </div>
      {message && <p role="alert" className="text-sm font-semibold">{message}</p>}
    </main>
  );
}
