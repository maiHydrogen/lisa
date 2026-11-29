"use client";

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="text-xl font-semibold">Couldn&apos;t load the data</h1>
      <p className="mt-2 text-muted">
        Check the Supabase variables, that supabase/schema.sql has been run and that the database is seeded.
      </p>
      <p className="mt-2 text-sm text-muted">{error.message}</p>
      <button onClick={reset} className="mt-4 rounded bg-accent px-4 py-2 text-sm text-white">
        Try again
      </button>
    </main>
  );
}
