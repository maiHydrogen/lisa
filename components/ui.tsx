export function Card({ title, tag, children }: {
  title?: string; tag?: string; children: React.ReactNode;
}) {
  return (
    <section className="rounded-md border border-line border-t-2 border-t-accent bg-white p-4">
      {title && (
        <h2 className="mb-3 flex flex-wrap items-center gap-2 font-semibold">
          {title}
          {tag && <Tag>{tag}</Tag>}
        </h2>
      )}
      {children}
    </section>
  );
}

export function Tag({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded border border-line px-1.5 py-0.5 text-xs font-normal text-muted">{children}</span>
  );
}

export function Stat({ label, value, detail, tag }: {
  label: string; value: string; detail: string; tag?: string;
}) {
  return (
    <Card>
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-muted">{detail}</p>
      {tag && <p className="mt-2"><Tag>{tag}</Tag></p>}
    </Card>
  );
}

export const Note = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-3 text-xs text-muted">{children}</p>
);

export function PageTitle({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <header>
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-sm text-muted">{subtitle}</p>
    </header>
  );
}

/** Columns after the first are numbers unless listed in `textColumns`. */
export function Table({ head, rows, textColumns = [0], rowClass }: {
  head: string[];
  rows: React.ReactNode[][];
  textColumns?: number[];
  rowClass?: (index: number) => string;
}) {
  if (!rows.length) {
    return <p className="text-sm text-muted">Nothing to show for this date and these filters.</p>;
  }
  const align = (i: number) => (textColumns.includes(i) ? "text-left" : "text-right tabular-nums");
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-xs text-muted">
            {head.map((h, i) => (
              <th key={h} className={`px-2 py-2 font-medium ${align(i)}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} className={`border-b border-line last:border-0 ${rowClass?.(r) ?? ""}`}>
              {row.map((cell, i) => (
                <td key={i} className={`px-2 py-2 ${align(i)}`}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded border border-dashed border-line p-6 text-center text-sm text-muted">{children}</p>;
}

/** The numbers behind a chart, for anyone who can't or won't hover. */
export function ChartData({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-xs text-accent">Show data</summary>
      <div className="mt-2 max-h-64 overflow-y-auto">
        <Table head={head} rows={rows} />
      </div>
    </details>
  );
}
