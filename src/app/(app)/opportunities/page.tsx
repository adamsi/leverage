import Link from "next/link";
import { requireContext } from "@/server/auth";
import { listOpportunities } from "@/server/stores/opportunities";
import { STATUS_LABELS } from "@/domain/opportunity-status";
import type { AnalyzerId, Level, OpportunityStatus } from "@/domain/types";
import { ANALYZER_LABELS } from "@/engine";
import { OpportunityCard } from "@/components/opportunity-card";
import { ButtonLink, EmptyState, PageHeader, cx } from "@/components/ui";

export const metadata = { title: "Opportunities" };

type Search = { status?: string; area?: string; risk?: string; sort?: string };

export default async function OpportunitiesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const { org } = await requireContext();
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
      <PageHeader title="Profit opportunities" subtitle="Each one is calculated from your data. Open it to see every number behind the estimate." />
      {all.length === 0 ? (
        <EmptyState
          title="No opportunities yet"
          body="Run an analysis once you have data. We'll look across sales, marketing, inventory and finance."
          action={<ButtonLink href="/data-sources">Add data</ButtonLink>}
        />
      ) : (
        <>
          <div className="mb-6 space-y-3">
            <FilterRow label="Status">
              <Pill href={href({ status: undefined })} active={!sp.status}>Open & done</Pill>
              {(Object.keys(STATUS_LABELS) as OpportunityStatus[]).map((s) => (
                <Pill key={s} href={href({ status: s })} active={sp.status === s}>{STATUS_LABELS[s]}</Pill>
              ))}
            </FilterRow>
            <FilterRow label="Area">
              <Pill href={href({ area: undefined })} active={!sp.area}>All</Pill>
              {(Object.keys(ANALYZER_LABELS) as AnalyzerId[]).map((a) => (
                <Pill key={a} href={href({ area: a })} active={sp.area === a}>{ANALYZER_LABELS[a]}</Pill>
              ))}
            </FilterRow>
            <FilterRow label="Risk">
              <Pill href={href({ risk: undefined })} active={!sp.risk}>Any</Pill>
              {(["low", "medium", "high"] as Level[]).map((r) => (
                <Pill key={r} href={href({ risk: r })} active={sp.risk === r}>{r[0].toUpperCase() + r.slice(1)}</Pill>
              ))}
            </FilterRow>
            <FilterRow label="Sort">
              <Pill href={href({ sort: undefined })} active={sp.sort !== "confidence"}>Biggest impact</Pill>
              <Pill href={href({ sort: "confidence" })} active={sp.sort === "confidence"}>Most confident</Pill>
            </FilterRow>
          </div>
          {shown.length === 0 ? (
            <EmptyState title="Nothing matches these filters" body="Try another status or area." action={<ButtonLink href="/opportunities" variant="secondary">Clear filters</ButtonLink>} />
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
