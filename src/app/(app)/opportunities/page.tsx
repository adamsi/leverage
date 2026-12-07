import { requireContext } from "@/server/auth";
import { listOpportunities } from "@/server/stores/opportunities";
import { getI18n } from "@/i18n/server";
import { OpportunityCard } from "@/components/opportunity-card";
import { OpportunityFilters, type OpportunitySearch as Search } from "@/components/opportunity-filters";
import { ButtonLink, EmptyState, PageHeader } from "@/components/ui";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t.app.nav.opportunities };
}

export default async function OpportunitiesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const [{ org }, { t }] = await Promise.all([requireContext(), getI18n()]);
  const p = t.app.opportunities;
  const all = await listOpportunities(org.id, org.dataMode);
  const shown = all
    .filter((o) => (sp.status ? o.status === sp.status : o.status !== "rejected"))
    .filter((o) => !sp.type || (o.finding.kind ?? "money") === sp.type)
    .filter((o) => !sp.risk || o.riskLevel === sp.risk)
    .sort((a, b) => (sp.sort === "confidence" ? b.confidenceScore - a.confidenceScore : Number(b.detected) - Number(a.detected) || b.impactMonthly - a.impactMonthly));

  return (
    <>
      <PageHeader
        title={p.title}
        subtitle={p.subtitle}
        action={all.length > 0 && <a href="/api/export/opportunities" className="font-semibold text-brand underline underline-offset-2">{p.exportCsv}</a>}
      />
      {all.length === 0 ? (
        <EmptyState
          title={p.emptyTitle}
          body={p.emptyBody}
          action={<ButtonLink href="/data-sources">{p.addData}</ButtonLink>}
        />
      ) : (
        <>
          <OpportunityFilters value={{ status: sp.status, type: sp.type, risk: sp.risk, sort: sp.sort }} shown={shown.length} total={all.length} />
          {shown.length === 0 ? (
            <EmptyState title={p.noMatchTitle} body={p.noMatchBody} action={<ButtonLink href="/opportunities" variant="secondary">{p.clear}</ButtonLink>} />
          ) : (
            <div className="grid gap-5 transition-opacity peer-data-[pending=true]:opacity-50 sm:gap-6 md:grid-cols-2">
              {shown.map((o) => <OpportunityCard key={o.id} o={o} />)}
            </div>
          )}
        </>
      )}
    </>
  );
}
