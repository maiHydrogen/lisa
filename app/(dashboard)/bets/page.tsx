import { overrideBetAction } from "@/app/actions";
import type { Field } from "@/components/forms/ActionForm";
import { FormDialog } from "@/components/forms/FormDialog";
import { Empty, Note, PageTitle, Pill, type Tone } from "@/components/ui";
import { measureLabel, measureValue } from "@/lib/bet-labels";
import { stageLabel } from "@/lib/format";
import { betMetrics } from "@/lib/metrics";
import { loadPage, type PageProps } from "@/lib/page";
import type { BetStatus, Rule } from "@/lib/types";

const OVERRIDE_FIELDS: Field[] = [
  {
    name: "status", label: "Status", type: "select",
    options: ["auto", "scale", "hold", "change", "stop"]
      .map((v) => ({ value: v, label: v === "auto" ? "Use the automatic status" : stageLabel(v) })),
  },
  { name: "note", label: "Note (required for an override)", type: "textarea", optional: true },
];

const STATUS_TONE: Record<BetStatus, Tone> = { scale: "green", hold: "gray", change: "amber", stop: "red" };

const RULE_STYLE = {
  scale: ["Scale if", "border-emerald-100 bg-emerald-50/60"],
  change: ["Change if", "border-amber-100 bg-amber-50/60"],
  stop: ["Stop if", "border-rose-100 bg-rose-50/60"],
} as const;

function conditions(rule: Rule) {
  if (!rule.any.length) return "Judged by hand";
  return rule.any
    .map((group) => group
      .map((c) => `${measureLabel(c.metric)} ${c.op} ${measureValue(c.metric, c.value)}`).join(" and "))
    .join(", or ");
}

export default async function Bets(props: PageProps) {
  const { data, asOf, filters, asOfLabel } = await loadPage(props);
  const bets = betMetrics(data, asOf, filters);

  return (
    <>
      <PageTitle subtitle={`${asOfLabel}. When several rules match, stop wins over change, and change over scale. If none match, the bet holds. PSU visits ignore the filters.`} />
      {!bets.length && <Empty>No bets are set up. Reset the demo data on the Settings page to restore them.</Empty>}
      {bets.map((bet) => (
        <section key={bet.id} className="rounded-2xl border border-line bg-white p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-navy font-display text-xs text-white">{bet.rank}</span>
                <h2 className="text-sm font-semibold">{bet.name}</h2>
                <Pill tone={STATUS_TONE[bet.status]}>{stageLabel(bet.status)}</Pill>
                {bet.simulated && <Pill tone="amber">Uses simulated data</Pill>}
              </div>
              <p className="text-xs text-muted">
                Automatic: {bet.autoStatus}{bet.override ? ", overridden by the team" : ""}
              </p>
              {bet.override && <p className="rounded-lg bg-tint p-2 text-sm">Note: {bet.override.note}</p>}
            </div>
            <div className="w-full rounded-xl border border-line p-4 sm:w-72">
              <div className="flex items-start justify-between gap-3 text-sm">
                <span className="text-muted">{measureLabel(bet.kpi)}</span>
                <span className="font-display font-semibold">{measureValue(bet.kpi, bet.value)}</span>
              </div>
              <div className="mt-3">
                <FormDialog
                  label="Override status" title={`Status for ${bet.name}`} fields={OVERRIDE_FIELDS}
                  initial={{ status: bet.override?.status ?? "auto", note: bet.override?.note ?? "" }}
                  action={overrideBetAction.bind(null, bet.id)}
                />
              </div>
            </div>
          </div>
          <div className="mt-4 grid gap-3 md:grid-cols-3">
            {(["scale", "change", "stop"] as const).map((key) => (
              <div key={key} className={`rounded-xl border p-3 text-xs ${RULE_STYLE[key][1]}`}>
                <p><span className="font-bold">{RULE_STYLE[key][0]}:</span> {bet.rules[key].text}</p>
                <p className="mt-2 text-muted">Checked as: {conditions(bet.rules[key])}</p>
              </div>
            ))}
          </div>
          <Note>
            {Object.entries(bet.measures)
              .map(([key, value]) => `${measureLabel(key)}: ${measureValue(key, value)}`).join(". ")}
          </Note>
        </section>
      ))}
    </>
  );
}
