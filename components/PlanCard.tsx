import { Card, Note, Table } from "@/components/ui";
import { money } from "@/lib/format";
import type { nextSeasonPlan } from "@/lib/metrics";

export function PlanCard({ plan }: { plan: ReturnType<typeof nextSeasonPlan> }) {
  return (
    <Card title="2027 plan" tag="Next season" tagTone="indigo">
      <p className="text-sm">
        Starting point: <strong>{money(plan.baseline)}</strong> of confirmed cash reported for 2025.
      </p>
      <div className="mt-3">
        <Table
          head={["Case", "Cash target", "Gap from 2025", "Multiple of 2025"]}
          rows={(["base", "stretch"] as const).map((name) => [
            name === "base" ? "Base" : "Stretch",
            money(plan[name].target),
            money(plan[name].gap),
            `${plan[name].multiple?.toFixed(2) ?? "n/a"}x`,
          ])}
        />
      </div>
      <Note>
        These are next season&apos;s targets for cash collected before the fest, not 2025 targets. The date
        and filters above don&apos;t change this card.
      </Note>
    </Card>
  );
}
