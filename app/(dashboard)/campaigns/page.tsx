import { saveCampaignAction } from "@/app/actions";
import { campaignFields, campaignValues } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/FormDialog";
import { Card, Note, PageTitle, Pill, Table, Tag } from "@/components/ui";
import { money, percent, stageLabel } from "@/lib/format";
import { campaignHighlights, campaignTable } from "@/lib/metrics";
import { loadPage, type PageProps } from "@/lib/page";

export default async function Campaigns(props: PageProps) {
  const { data, asOf, filters, asOfLabel } = await loadPage(props);
  const rows = campaignTable(data, asOf, filters);
  const { best, worst } = campaignHighlights(rows);
  const name = (id: string, label: string) => (
    <span className="flex items-center gap-2 whitespace-nowrap">
      {label}
      {id === best && <Pill tone="green">Best</Pill>}
      {id === worst && <Pill tone="red">Weakest</Pill>}
    </span>
  );

  return (
    <>
      <PageTitle title="Campaigns" subtitle={asOfLabel} />
      <FormDialog
        primary label="New campaign" title="New campaign" fields={campaignFields(data)}
        initial={{ status: "active", budget_inr: "0" }}
        action={saveCampaignAction.bind(null, null)}
      />
      <Card title="Campaign performance">
        <Table
          head={[
            "Campaign", "Brands", "Reply rate", "Qualified", "Opps", "Confirmed", "Confirmed ₹",
            "Close rate", "Budget*", "Spend*", "Cost per qualified*", "Cost per confirmed*",
            "Status*", "Edit",
          ]}
          rows={rows.map((r) => [
            name(r.id, r.name), r.brands, percent(r.replyRate), r.qualified, r.opportunities,
            r.confirmed, money(r.confirmedValue), percent(r.closeRate), money(r.budget), money(r.spent),
            money(r.costPerQualified === null ? null : Math.round(r.costPerQualified)),
            money(r.costPerConfirmed === null ? null : Math.round(r.costPerConfirmed)),
            <Pill key={`${r.id}-status`} tone={r.status === "active" ? "green" : r.status === "paused" ? "amber" : "red"}>{stageLabel(r.status)}</Pill>,
            <FormDialog
              key={r.id} label="Edit" title={`Edit ${r.name}`} fields={campaignFields(data)}
              initial={campaignValues(data.sponsor_campaigns.find((x) => x.sponsor_campaign_id === r.id)!)}
              action={saveCampaignAction.bind(null, r.id)}
              note="Edits change the campaign as it is now. Changing the channel also changes whether its past activity counts as warm or cold."
            />,
          ])}
          rowClass={(i) => (rows[i].id === best ? "bg-emerald-50/40" : rows[i].id === worst ? "bg-rose-50/40" : "")}
        />
        <Note>
          <Tag>Simulated enrichment</Tag> *Budget, spend, both costs and status. The source has no spend data. Spend
          has no dates, so it stays the same at every snapshot.
        </Note>
        <Note>
          Best and weakest are ranked by confirmed value, then confirmed deals, then the share of brands that
          qualified. Close rate is confirmed deals over the campaign&apos;s opportunities. Reply rate is
          brands that replied over brands reached.
        </Note>
        <Note>Data note: attribution is observational; brands can appear in several campaigns.</Note>
      </Card>
    </>
  );
}
