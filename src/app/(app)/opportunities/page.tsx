import Link from "next/link";
import { requireContext } from "@/server/auth";
import { listOpportunities } from "@/server/stores/opportunities";
import type { Level, OpportunityKind, OpportunityStatus } from "@/domain/types";
import { getI18n } from "@/i18n/server";
import { OpportunityCard } from "@/components/opportunity-card";
import { ButtonLink, EmptyState, PageHeader, cx } from "@/components/ui";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t.app.nav.opportunities };
}

type Search = { status?: string; type?: string; risk?: string; sort?: string };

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

  const href = (patch: Partial<Search>) => {
    const next = { ...sp, ...patch };
    const qs = new URLSearchParams(Object.entries(next).filter(([, v]) => v) as [string, string][]).toString();
    return `/opportunities${qs ? `?${qs}` : ""}`;
  };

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
          <div className="mb-6 space-y-3">
            <FilterRow label={p.status}>
              <Pill href={href({ status: undefined })} active={!sp.status}>{p.openAndDone}</Pill>
              {(Object.keys(t.common.status) as OpportunityStatus[]).map((s) => (
                <Pill key={s} href={href({ status: s })} active={sp.status === s}>{t.common.status[s]}</Pill>
              ))}
            </FilterRow>
            <FilterRow label={p.type}>
              <Pill href={href({ type: undefined })} active={!sp.type}>{p.all}</Pill>
              {(Object.keys(t.common.kind) as OpportunityKind[]).map((k) => (
                <Pill key={k} href={href({ type: k })} active={sp.type === k}>{t.common.kind[k]}</Pill>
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
            <div className="grid gap-5 sm:gap-6 md:grid-cols-2">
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
    <div className="flex items-start gap-3">
      <span className="w-14 shrink-0 pt-2 text-sm font-semibold text-muted">{label}</span>
      <div className="flex min-w-0 flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Pill({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cx("whitespace-nowrap rounded-full border px-4 py-1.5 text-[0.95rem] font-medium transition", active ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-soft hover:border-ink/30")}
    >
      {children}
    </Link>
  );
}
