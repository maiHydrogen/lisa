import { FunnelChart } from "@/components/charts/FunnelChart";
import { PlanChart } from "@/components/charts/PlanChart";
import { TimeChart } from "@/components/charts/TimeChart";
import { PlanCard } from "@/components/PlanCard";
import { Card, ChartData, Empty, Note, PageTitle, Stat } from "@/components/ui";
import { money, percent, shortDate, times } from "@/lib/format";
import {
  cashSummary, confirmedTimeline, funnel, getSetting, nextSeasonPlan, openPipeline,
  projection, stageConversion, targetsVsActuals, weightedPipeline,
} from "@/lib/metrics";
import { loadPage, type PageProps } from "@/lib/page";

export default async function Overview(props: PageProps) {
  const { data, asOf, filters, asOfLabel, filtered } = await loadPage(props);
  const counts = funnel(data, asOf, filters);
  const targets = targetsVsActuals(data, asOf, filters);
  const cash = cashSummary(data, asOf, filters);
  const pipeline = weightedPipeline(data, asOf, filters);
  const open = openPipeline(data, asOf, filters);
  const timeline = confirmedTimeline(data, asOf, filters);
  const { runRate, base, stretch } = projection(data, asOf, filters);
  const stages = stageConversion(data, asOf, filters).map((s) => ({
    ...s,
    label: s.ratioToPrevious === null ? String(s.count) : `${s.count} (${percent(s.ratioToPrevious)})`,
  }));
  const projections = [
    ...(runRate.projectedByFest === null
      ? []
      : [{ name: "2025 pace", value: runRate.projectedByFest, actual: true }]),
    { name: "2027 base", value: base.target, actual: false },
    { name: "2027 stretch", value: stretch.target, actual: false },
  ];
  const goal = (value?: number) => (value === undefined ? "" : ` / ${value}`);

  return (
    <>
      <PageTitle title="Overview" subtitle={asOfLabel} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Stat
          label="Confirmed partnerships"
          value={`${counts.confirmed}${goal(targets?.confirmed.goal)}`}
          detail={`${money(counts.confirmedValue)} reported value. The 2025 targets are counts only.`}
        />
        <Stat
          label="Qualified brands"
          value={`${counts.qualified}${goal(targets?.qualified.goal)}`}
          detail={targets ? `Target: ${targets.version}` : "No target set on this date"}
        />
        <Stat
          label="Cash received"
          value={money(cash.collected)}
          detail={`of ${money(cash.cash)} confirmed cash`}
          tag="Simulated"
          tagTone="amber"
        />
        <Stat
          label="Weighted pipeline"
          value={money(pipeline.weighted)}
          detail={`${open.count} open deals, ${money(open.value)} proposed, weighted by stage`}
        />
        <Stat
          label="Coverage ratio"
          value={times(pipeline.coverage)}
          detail={`Weighted pipeline over ${money(pipeline.stillToCollect)} still to collect against the 2027 base of ${money(getSetting(data, "base_target_inr"))}`}
          tag="Simulated"
        />
      </div>
      {filtered && (
        <p className="text-sm text-muted">
          Filters apply to actuals only. Targets and plans are for the whole team.
        </p>
      )}

      <Card title="Funnel">
        {counts.reached === 0 && counts.opportunities === 0 ? (
          <Empty>No outreach or deals by this date for these filters. Try a later date or clear the filters.</Empty>
        ) : (
          <FunnelChart stages={stages} />
        )}
        <Note>
          Percentages are the ratio to the previous stage. Stages are separate populations, so this is not
          cohort conversion.
        </Note>
        <ChartData
          head={["Stage", "Count", "Ratio to previous stage"]}
          rows={stages.map((s) => [s.stage, s.count, s.ratioToPrevious === null ? "" : percent(s.ratioToPrevious)])}
        />
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Confirmed value over time">
          {timeline.some((p) => p.confirmed > 0)
            ? <TimeChart points={timeline} measure="confirmedValue" />
            : <Empty>No confirmed partnerships yet on this date.</Empty>}
          <Note>Reported value, not bank receipts. The Targets sheet has no rupee target.</Note>
          <ChartData
            head={["Date", "Confirmed value"]}
            rows={timeline.map((p) => [shortDate(p.date), money(p.confirmedValue)])}
          />
        </Card>
        <Card title="Confirmed partnerships against target">
          <TimeChart points={timeline} measure="confirmed" />
          <Note>The target steps up when the plan was revised.</Note>
          <ChartData
            head={["Date", "Confirmed", "Target"]}
            rows={timeline.map((p) => [shortDate(p.date), p.confirmed, p.goal ?? "n/a"])}
          />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <PlanCard plan={nextSeasonPlan(data)} />
        <Card title="2025 pace against the 2027 plan">
          <PlanChart rows={projections} />
          <Note>
            2025 pace is reported confirmed cash ({money(runRate.cashToDate)} after {runRate.elapsedDays} of{" "}
            {runRate.totalDays} days) extended in a straight line to fest day. Base and stretch are next season&apos;s
            targets for cash collected before the fest.
          </Note>
          <ChartData head={["Scenario", "Amount"]} rows={projections.map((p) => [p.name, money(p.value)])} />
        </Card>
      </div>
    </>
  );
}
