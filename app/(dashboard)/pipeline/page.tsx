import { addTaskAction, createDealAction } from "@/app/actions";
import { DealTable } from "@/components/DealTable";
import { defaultDueDate, newDealFields, taskFormFields } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/FormDialog";
import { StagePill } from "@/components/StagePill";
import { Card, Note, PageTitle, Pill, Table } from "@/components/ui";
import { money, shortDate, stageLabel } from "@/lib/format";
import { cashSummary, dealsByStage, getSetting, staleDeals } from "@/lib/metrics";
import { loadPage, type PageProps } from "@/lib/page";

export default async function Pipeline(props: PageProps) {
  const { data, asOf, filters, asOfLabel } = await loadPage(props);
  const stages = dealsByStage(data, asOf, filters);
  const stale = staleDeals(data, asOf, filters);
  const cash = cashSummary(data, asOf, filters);
  const rule = getSetting(data, "stale_rule");

  return (
    <>
      <PageTitle title="Pipeline" subtitle={asOfLabel} />
      <FormDialog
        primary label="New opportunity" title="New opportunity" fields={newDealFields(data)}
        initial={{ stage: "prospecting", support_type: "cash" }}
        action={createDealAction}
      />

      <Card title="Deals by stage">
        <Table
          head={["Stage", "Deals", "Proposed ₹", "Confirmed ₹"]}
          rows={stages.map((s) => [stageLabel(s.stage), s.count, money(s.proposed), money(s.confirmed)])}
        />
        <Note>Each deal sits in its latest stage on the snapshot date.</Note>
      </Card>

      <Card title={`Stale deals (${stale.length})`}>
        <Table
          head={["Brand", "Stage", "Owner", "Next step", "Proposed ₹", "Last update", "Days since", "Task"]}
          textColumns={[0, 1, 2, 3]}
          rows={stale.map((d) => [
            d.brand, <StagePill key={`${d.id}-stage`} stage={d.stage} />, d.owner,
            d.action === "close_or_escalate"
              ? <Pill key={d.id} tone="red">Close or escalate ({d.daysSinceUpdate}d)</Pill>
              : <Pill key={d.id} tone="amber">Needs a task ({d.daysSinceUpdate}d)</Pill>,
            money(d.proposed), shortDate(d.lastUpdate), d.daysSinceUpdate,
            <FormDialog
              key={d.id} label="Create task" title={`Task for ${d.brand}`} fields={taskFormFields(data)}
              initial={{
                title: `Follow up with ${d.brand}`, owner: d.owner,
                due_date: defaultDueDate(data), link: `deal:${d.id}`,
              }}
              action={addTaskAction}
            />,
          ])}
        />
        <Note>
          Open deals with no update for {rule.needs_task_days} days need a task. At {rule.escalate_days} days,
          close or escalate them.
        </Note>
      </Card>

      <DealTable data={data} asOf={asOf} filters={filters} />

      <Card title={`Unpaid confirmed deals (${cash.unpaid.length})`} tag="Simulated payments" tagTone="amber">
        <Table
          head={["Brand", "Owner", "Due date", "Confirmed ₹", "Received ₹", "Outstanding ₹", "Days overdue"]}
          textColumns={[0, 1, 2]}
          rows={cash.unpaid.map((d) => [
            d.brand, d.owner, d.dueDate ? shortDate(d.dueDate) : "n/a", money(d.confirmed),
            money(d.received), money(d.outstanding),
            d.daysOverdue
              ? <Pill key={`${d.id}-due`} tone="red">Unpaid {d.daysOverdue}d</Pill>
              : <Pill key={`${d.id}-due`}>Not yet due</Pill>,
          ])}
        />
        <Note>
          Cash deals only; in-kind deals have nothing to collect. Confirmed values come from the source data.
          Due dates and amounts received are simulated.
        </Note>
      </Card>
    </>
  );
}
