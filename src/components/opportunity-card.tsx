"use client";
import Link from "next/link";
import { useI18n } from "@/i18n/client";
import type { Opportunity } from "@/server/stores/opportunities";
import { ConfidenceChip, RiskChip, SimulatedBadge } from "./chips";
import { OpportunityHeadline } from "./opportunity-headline";
import { Chip, cx } from "./ui";

/** Title, main result, the problem and (in the full list) what to do. Reasons and numbers are on the detail page. */
export function OpportunityCard({ o, compact = false }: { o: Opportunity; compact?: boolean }) {
  const { locale, t } = useI18n();
  const n = o.narrative[locale];
  const c = t.common;
  return (
    <Link
      href={`/opportunities/${o.id}`}
      data-analyzer={o.analyzer}
      className={cx(
        "group flex min-w-0 flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-card p-5 shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[var(--shadow-lift)] sm:p-6",
        !o.detected && "opacity-70",
      )}
    >
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Chip className="bg-brand/10 text-brand">{c.kind[o.finding.kind ?? "money"]}</Chip>
        <Chip className="bg-surface text-ink-soft">{c.status[o.status]}</Chip>
        {o.dataMode === "simulated" && <SimulatedBadge />}
        {!o.detected && <Chip className="bg-surface text-muted">{c.card.noLongerDetected}</Chip>}
      </div>
      <h3 className="text-xl font-semibold leading-snug [overflow-wrap:anywhere] group-hover:text-brand sm:text-2xl">{n.title}</h3>
      <OpportunityHeadline o={o} locale={locale} />
      <p className="text-ink-soft [overflow-wrap:anywhere]">{n.problem}</p>
      {!compact && (
        <p className="text-ink-soft [overflow-wrap:anywhere]">
          <strong className="font-semibold text-ink">{c.detail.whatToDo}: </strong>
          {n.recommendedAction}
        </p>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
        {!compact && <RiskChip level={o.riskLevel} />}
        {!compact && <ConfidenceChip level={o.confidenceLevel} />}
        <span className="ms-auto font-semibold text-brand">{c.card.seeNumbers}</span>
      </div>
    </Link>
  );
}
