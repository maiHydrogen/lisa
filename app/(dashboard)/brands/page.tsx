import { updateBrandAction } from "@/app/actions";
import { brandFields, brandValues } from "@/components/forms/fields";
import { FormDialog } from "@/components/forms/FormDialog";
import { Card, Note, PageTitle, Table } from "@/components/ui";
import { snapshot } from "@/lib/metrics";
import { loadPage, type PageProps } from "@/lib/page";

export default async function Brands(props: PageProps) {
  const { data, asOf, filters, asOfLabel } = await loadPage(props);
  const brands = snapshot(data, asOf, filters).brands
    .sort((a, b) => b.fit_score - a.fit_score || a.brand_name.localeCompare(b.brand_name));
  const yes = (value: boolean) => (value ? "Yes" : "No");

  return (
    <>
      <PageTitle title="Brands" subtitle={asOfLabel} />
      <Card title={`Brands by fit score (${brands.length})`} tag="Enrichment" tagTone="indigo">
        <Table
          head={["Brand", "Industry", "Sector", "Past sponsor", "Launch in window", "Event fit", "Fit score", "Edit"]}
          textColumns={[0, 1, 2, 3, 4]}
          rows={brands.map((b) => [
            b.brand_name, b.industry, b.sector === "psu" ? "PSU" : "Private", yes(b.past_sponsor),
            yes(b.launch_in_window), b.event_fit, b.fit_score,
            <FormDialog
              key={b.brand_id} label="Edit" title={`Edit ${b.brand_name}`} fields={brandFields}
              initial={brandValues(b)} action={updateBrandAction.bind(null, b.brand_id)}
            />,
          ])}
        />
        <Note>
          Sector, past sponsor, launch, event fit and fit score are enrichment, not 2025 history, and the
          starting values are simulated. Fit score: past sponsor 40, launch in window 30, plus 10 for each
          event fit point.
        </Note>
      </Card>
    </>
  );
}
