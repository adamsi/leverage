import Link from "next/link";
import { requireContext } from "@/server/auth";
import { listOpportunities } from "@/server/stores/opportunities";
import type { AnalyzerId, Level, OpportunityStatus } from "@/domain/types";
import { getI18n } from "@/i18n/server";
import { OpportunityCard } from "@/components/opportunity-card";
import { ButtonLink, EmptyState, PageHeader, cx } from "@/components/ui";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t.app.nav.opportunities };
}

type Search = { status?: string; area?: string; risk?: string; sort?: string };

export default async function OpportunitiesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const [{ org }, { t }] = await Promise.all([requireContext(), getI18n()]);
  const p = t.app.opportunities;
  const all = await listOpportunities(org.id, org.dataMode);
  const shown = all
    .filter((o) => (sp.status ? o.status === sp.status : o.status !== "rejected"))
    .filter((o) => !sp.area || o.analyzer === sp.area)
    .filter((o) => !sp.risk || o.riskLevel === sp.risk)
    .sort((a, b) => (sp.sort === "confidence" ? b.confidenceScore - a.confidenceScore : Number(b.detected) - Number(a.detected) || b.impactMonthly - a.impactMonthly));

  const href = (patch: Partial<Search>) => {
    const next = { ...sp, ...patch };
    const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
    return `/opportunities${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      <PageHeader title={p.title} subtitle={p.subtitle} />
      {all.length === 0 ? (
        <EmptyState
          title={p.emptyTitle}
          body={p.emptyBody}
          action={<ButtonLink href="/data-sources">{p.addData}</ButtonLink>}
        />
      ) : (
        <>
          <div className="mb-6 space-y-3">
            <FilterRow label={p.status}>
              <Pill href={href({ status: undefined })} active={!sp.status}>{p.openAndDone}</Pill>
              {(Object.keys(t.common.status) as OpportunityStatus[]).map((s) => (
                <Pill key={s} href={href({ status: s })} active={sp.status === s}>{t.common.status[s]}</Pill>
              ))}
            </FilterRow>
            <FilterRow label={p.area}>
              <Pill href={href({ area: undefined })} active={!sp.area}>{p.all}</Pill>
              {(Object.keys(t.common.analyzer) as AnalyzerId[]).map((a) => (
                <Pill key={a} href={href({ area: a })} active={sp.area === a}>{t.common.analyzer[a]}</Pill>
              ))}
            </FilterRow>
            <FilterRow label={p.risk}>
              <Pill href={href({ risk: undefined })} active={!sp.risk}>{p.any}</Pill>
              {(["low", "medium", "high"] as Level[]).map((r) => (
                <Pill key={r} href={href({ risk: r })} active={sp.risk === r}>{t.common.level[r]}</Pill>
              ))}
            </FilterRow>
            <FilterRow label={p.sort}>
              <Pill href={href({ sort: undefined })} active={sp.sort !== "confidence"}>{p.biggest}</Pill>
              <Pill href={href({ sort: "confidence" })} active={sp.sort === "confidence"}>{p.confident}</Pill>
            </FilterRow>
          </div>
          {shown.length === 0 ? (
            <EmptyState title={p.noMatchTitle} body={p.noMatchBody} action={<ButtonLink href="/opportunities" variant="secondary">{p.clear}</ButtonLink>} />
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {shown.map((o) => <OpportunityCard key={o.id} o={o} />)}
            </div>
          )}
        </>
      )}
    </>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-14 text-sm font-semibold text-muted">{label}</span>
      {children}
    </div>
  );
}

function Pill({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cx("rounded-full border px-4 py-1.5 text-[0.95rem] font-medium transition", active ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-soft hover:border-ink/30")}
    >
      {children}
    </Link>
  );
}
