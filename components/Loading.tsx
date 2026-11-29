/** Placeholder blocks shown while a page loads its data. */
export function Loading({ label = "Loading the latest data" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="space-y-6 p-4 md:p-6">
      <p className="text-sm text-muted">{label}...</p>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl border border-line bg-white" />)}
      </div>
      <div className="h-64 animate-pulse rounded-2xl border border-line bg-white" />
    </div>
  );
}
