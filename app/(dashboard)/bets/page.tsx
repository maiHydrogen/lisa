import { overrideBetAction } from "@/app/actions";
import type { Field } from "@/components/forms/ActionForm";
import { FormDialog } from "@/components/forms/FormDialog";
import { Card, Empty, Note, PageTitle, Table } from "@/components/ui";
import { measureLabel, measureValue } from "@/lib/bet-labels";
import { stageLabel } from "@/lib/format";
import { betMetrics } from "@/lib/metrics";
import { loadPage, type PageProps } from "@/lib/page";
import type { Rule } from "@/lib/types";

const OVERRIDE_FIELDS: Field[] = [
  {
    name: "status", label: "Status", type: "select",
    options: ["auto", "scale", "hold", "change", "stop"]
      .map((v) => ({ value: v, label: v === "auto" ? "Use the automatic status" : stageLabel(v) })),
  },
  { name: "note", label: "Note (required for an override)", type: "textarea", optional: true },
];

function conditions(rule: Rule) {
  if (!rule.any.length) return "Judged by hand";
  return rule.any
    .map((group) => group
      .map((c) => `${measureLabel(c.metric)} ${c.op} ${measureValue(c.metric, c.value)}`).join(" and "))
    .join(", or ");
}

export default async function Bets(props: PageProps) {
  const { data, asOf, filters, asOfLabel } = await loadPage(props);

  return (
    <>
      <PageTitle title="Bets" subtitle={asOfLabel} />
      <p className="text-sm text-muted">
        When several rules match, stop wins over change, and change over scale. If none match, the bet holds.
        PSU visits ignore the filters.
      </p>
      {!data.bets.length && <Empty>No bets are set up. Reset the demo data on the Settings page to restore them.</Empty>}
      {betMetrics(data, asOf, filters).map((bet) => (
        <Card key={bet.id} title={`${bet.rank}. ${bet.name}`} tag={bet.simulated ? "Uses simulated data" : undefined}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm text-muted">{measureLabel(bet.kpi)}</p>
              <p className="text-2xl font-semibold">{measureValue(bet.kpi, bet.value)}</p>
            </div>
            <div className="text-right">
              <p>
                <span className="rounded bg-accent px-2 py-1 text-sm font-semibold text-white">
                  {stageLabel(bet.status)}
                </span>
              </p>
              <p className="mt-2 text-xs text-muted">
                Automatic: {bet.autoStatus}{bet.override ? ", overridden by the team" : ""}
              </p>
              <div className="mt-2">
                <FormDialog
                  label="Override status" title={`Status for ${bet.name}`} fields={OVERRIDE_FIELDS}
                  initial={{ status: bet.override?.status ?? "auto", note: bet.override?.note ?? "" }}
                  action={overrideBetAction.bind(null, bet.id)}
                />
              </div>
            </div>
          </div>
          {bet.override && <p className="mt-2 rounded bg-tint p-2 text-sm">Note: {bet.override.note}</p>}
          <div className="mt-3">
            <Table
              head={["Rule", "Threshold", "Checked as"]}
              textColumns={[0, 1, 2]}
              rows={(["scale", "change", "stop"] as const).map((key) => [
                stageLabel(key), bet.rules[key].text, conditions(bet.rules[key]),
              ])}
            />
          </div>
          <Note>
            {Object.entries(bet.measures)
              .map(([key, value]) => `${measureLabel(key)}: ${measureValue(key, value)}`).join(". ")}
          </Note>
        </Card>
      ))}
    </>
  );
}
