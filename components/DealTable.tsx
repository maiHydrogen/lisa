import { updateDealAction, updatePaymentAction } from "@/app/actions";
import { paymentFields, paymentValues, versionFields, versionValues } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/FormDialog";
import { StagePill } from "@/components/StagePill";
import { Card, Note, Table } from "@/components/ui";
import { money } from "@/lib/format";
import { snapshot, type Filters } from "@/lib/metrics";
import { currentDeal } from "@/lib/writes/deals";
import type { Dataset } from "@/lib/types";

export function DealTable({ data, asOf, filters }: { data: Dataset; asOf: string; filters: Filters }) {
  const deals = snapshot(data, asOf, filters).deals
    .sort((a, b) => a.brand_name.localeCompare(b.brand_name));
  const fields = versionFields(data);

  return (
    <Card title={`All deals (${deals.length})`}>
      <div className="max-h-[32rem] overflow-y-auto">
        <Table
          head={["Brand", "Stage", "Owner", "Proposed ₹", "Confirmed ₹", "Edit"]}
          textColumns={[0, 1, 2]}
          rows={deals.map((deal) => {
            // Forms start from today's values, even when the table shows an earlier date.
            const now = currentDeal(data, deal.opportunity_id);
            return [
              deal.brand_name, <StagePill key={`${deal.opportunity_id}-stage`} stage={deal.stage} />, deal.latest.owner_name,
              money(deal.proposed), money(deal.confirmed),
              <span key={deal.opportunity_id} className="flex justify-end gap-2">
                <FormDialog
                  label="Update" title={`Update ${deal.brand_name}`} fields={fields}
                  initial={versionValues(now)}
                  action={updateDealAction.bind(null, deal.opportunity_id)}
                  note="Saving adds a new history version. Earlier versions stay as they were."
                />
                <FormDialog
                  label="Payment" title={`Payment for ${deal.brand_name}`} fields={paymentFields}
                  initial={paymentValues(now)}
                  action={updatePaymentAction.bind(null, deal.opportunity_id)}
                  note="Payment fields are simulated. The source data has no bank receipts."
                />
              </span>,
            ];
          })}
        />
      </div>
      <Note>The table shows the snapshot date. Edit forms always start from the current values.</Note>
    </Card>
  );
}
