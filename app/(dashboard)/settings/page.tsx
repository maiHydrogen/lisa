import { updateSettingsAction, updateThresholdsAction } from "@/app/actions";
import { ActionForm, type Field } from "@/components/forms/ActionForm";
import { DataTools } from "@/components/forms/DataTools";
import { Card, Note, PageTitle } from "@/components/ui";
import { measureLabel } from "@/lib/bet-labels";
import { getDataset } from "@/lib/data";
import { money, stageLabel } from "@/lib/format";
import { getSetting, projectCash } from "@/lib/metrics";
import type { Bet, Dataset } from "@/lib/types";
import type { Input } from "@/lib/writes/input";
import { RATE_DRIVERS, RULE_KEYS, WEIGHTED_STAGES } from "@/lib/writes/strategy";

const num = (name: string, label: string, section?: string): Field =>
  ({ name, label, type: "number", section });

function strategyForm(data: Dataset) {
  const weights = getSetting(data, "stage_weights");
  const stale = getSetting(data, "stale_rule");
  const fields: Field[] = [
    num("base_target_inr", "Base target in rupees", "2027 cash targets"),
    num("stretch_target_inr", "Stretch target in rupees"),
    num("needs_task_days", "Days without an update before a task is needed", "Stale rule"),
    num("escalate_days", "Days before close or escalate"),
  ];
  const initial: Input = {
    base_target_inr: String(getSetting(data, "base_target_inr")),
    stretch_target_inr: String(getSetting(data, "stretch_target_inr")),
    needs_task_days: String(stale.needs_task_days),
    escalate_days: String(stale.escalate_days),
  };
  WEIGHTED_STAGES.forEach((stage, i) => {
    fields.push(num(`weight.${stage}`, stageLabel(stage), i === 0 ? "Stage weights, 0 to 1" : undefined));
    initial[`weight.${stage}`] = String(weights[stage]);
  });
  for (const key of ["projection_base", "projection_stretch"] as const) {
    Object.entries(getSetting(data, key)).forEach(([driver, value], i) => {
      const rate = RATE_DRIVERS.some((d) => d === driver);
      const title = key === "projection_base" ? "Base plan drivers" : "Stretch plan drivers";
      fields.push(num(
        `${key}.${driver}`,
        `${stageLabel(driver)}${rate ? ", 0 to 1" : ""}`,
        i === 0 ? title : undefined,
      ));
      initial[`${key}.${driver}`] = String(value);
    });
  }
  return { fields, initial };
}

function thresholdForm(bet: Bet) {
  const fields: Field[] = [];
  const initial: Input = {};
  for (const key of RULE_KEYS) {
    const name = stageLabel(key);
    fields.push({ name: `${key}.text`, label: "Description", section: name });
    initial[`${key}.text`] = bet[key].text;
    bet[key].any.forEach((group, g) => group.forEach((condition, c) => {
      fields.push(num(`${key}.${g}.${c}`, `${measureLabel(condition.metric)} ${condition.op}`));
      initial[`${key}.${g}.${c}`] = String(condition.value);
    }));
  }
  return { fields, initial };
}

export default async function SettingsPage() {
  const data = await getDataset();
  const strategy = strategyForm(data);
  const plan = (key: "projection_base" | "projection_stretch") =>
    money(projectCash(getSetting(data, key)).cashCollected);

  return (
    <>
      <PageTitle title="Settings" subtitle="These apply to every snapshot date." />
      <Card title="Data">
        <DataTools />
        <Note>
          Importing replaces the ten source tables in one step: if anything is wrong, nothing changes. Tasks,
          settings and bets are kept. Reset restores everything, tasks included, to the original demo data.
        </Note>
      </Card>
      <Card title="Strategy constants">
        <ActionForm {...strategy} action={updateSettingsAction} />
        <Note>
          The saved drivers add up to {plan("projection_base")} for base and {plan("projection_stretch")} for
          stretch. The targets are set separately. Lost and withdrawn deals always weigh 0.
        </Note>
      </Card>
      <Card title="Bet thresholds">
        <p className="mb-3 text-sm text-muted">
          Rates are entered from 0 to 1. Update the description when you change a number, since both are shown.
        </p>
        {!data.bets.length && <p className="text-sm text-muted">No bets. Reset the demo data to restore them.</p>}
        {[...data.bets].sort((a, b) => a.rank - b.rank).map((bet) => (
          <details key={bet.id} className="border-t border-line py-2">
            <summary className="cursor-pointer text-sm font-semibold">{bet.name}</summary>
            <div className="mt-3">
              <ActionForm {...thresholdForm(bet)} action={updateThresholdsAction.bind(null, bet.id)} />
            </div>
          </details>
        ))}
      </Card>
    </>
  );
}
