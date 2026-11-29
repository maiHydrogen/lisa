import { Inbox } from "lucide-react";

export type Tone = "green" | "amber" | "red" | "indigo" | "gray";

const TONES: Record<Tone, string> = {
  green: "border-emerald-200 bg-emerald-50 text-emerald-700",
  amber: "border-amber-200 bg-amber-50 text-amber-700",
  red: "border-rose-200 bg-rose-50 text-rose-700",
  indigo: "border-indigo-200 bg-indigo-50 text-indigo-700",
  gray: "border-line bg-gray-50 text-muted",
};

export function Pill({ tone = "gray", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-bold ${TONES[tone]}`}>
      {children}
    </span>
  );
}

export function Card({ title, tag, tagTone = "gray", children }: {
  title?: string; tag?: string; tagTone?: Tone; children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
      {title && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <h2 className="text-sm font-semibold">{title}</h2>
          {tag && <Pill tone={tagTone}>{tag}</Pill>}
        </div>
      )}
      {children}
    </section>
  );
}

/** Kept for inline labels such as "Simulated enrichment" inside notes. */
export function Tag({ children }: { children: React.ReactNode }) {
  return <Pill>{children}</Pill>;
}

export function Stat({ label, value, detail, tag, tagTone = "amber" }: {
  label: string; value: string; detail: string; tag?: string; tagTone?: Tone;
}) {
  return (
    <section className="flex flex-col rounded-2xl border border-line bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-sm text-muted">{label}</p>
        {tag && <span className="shrink-0"><Pill tone={tagTone}>{tag}</Pill></span>}
      </div>
      <p className="mt-4 font-display text-2xl font-semibold">{value}</p>
      <p className="mt-2 text-xs text-muted">{detail}</p>
    </section>
  );
}

export const Note = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-3 text-xs leading-relaxed text-muted">{children}</p>
);

/** The page name is in the top bar; this line says which date and view the page shows. */
export function PageTitle({ subtitle }: { title?: string; subtitle: string }) {
  return <p className="text-sm text-muted">{subtitle}</p>;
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
          <tr className="border-b border-line text-[11px] tracking-wider text-muted uppercase">
            {head.map((h, i) => (
              <th key={h} className={`px-3 py-3 font-bold whitespace-nowrap ${align(i)}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} className={`border-b border-line last:border-0 hover:bg-gray-50/70 ${rowClass?.(r) ?? ""}`}>
              {row.map((cell, i) => (
                <td key={i} className={`px-3 py-3 ${align(i)}`}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-line bg-white px-6 py-10 text-center shadow-sm">
      <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-tint text-accent">
        <Inbox size={20} aria-hidden />
      </span>
      <p className="max-w-md text-sm text-muted">{children}</p>
    </div>
  );
}

/** The numbers behind a chart, for anyone who can't or won't hover. */
export function ChartData({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer text-xs font-bold text-accent">Show data</summary>
      <div className="mt-2 max-h-64 overflow-y-auto">
        <Table head={head} rows={rows} />
      </div>
    </details>
  );
}
