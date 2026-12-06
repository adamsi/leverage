"use client";
import Link from "next/link";
import { formatMoney } from "@/domain/money";
import { useI18n } from "@/i18n/client";
import type { Opportunity } from "@/server/stores/opportunities";
import { ConfidenceChip, RiskChip, SimulatedBadge } from "./chips";
import { Chip, cx } from "./ui";

export function OpportunityCard({ o, compact = false }: { o: Opportunity; compact?: boolean }) {
  const { locale, t } = useI18n();
  const n = o.narrative[locale];
  const c = t.common;
  return (
    <Link
      href={`/opportunities/${o.id}`}
      className={cx(
        "group flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-card p-6 shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[var(--shadow-lift)]",
        !o.detected && "opacity-70",
      )}
    >
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Chip className="bg-brand/10 text-brand">{c.analyzer[o.analyzer]}</Chip>
        <Chip className="bg-surface text-ink-soft">{c.status[o.status]}</Chip>
        {o.dataMode === "simulated" && <SimulatedBadge />}
        {!o.detected && <Chip className="bg-surface text-muted">{c.card.noLongerDetected}</Chip>}
      </div>
      <h3 className="text-2xl font-semibold leading-snug group-hover:text-brand">{n.title}</h3>
      <div>
        <p className="num font-display text-4xl font-semibold text-ink">
          <bdi>{formatMoney(o.impactMonthly, o.currency)}</bdi>
          <span className="ms-1 text-lg font-medium text-muted">{c.perMonth}</span>
        </p>
        <p className="num mt-1 text-sm text-muted">
          {c.estimate} · {c.range} <bdi>{formatMoney(o.impactLow, o.currency)}–{formatMoney(o.impactHigh, o.currency)}</bdi>
        </p>
      </div>
      {compact ? (
        <p className="text-ink-soft">{n.problem}</p>
      ) : (
        <dl className="space-y-3 text-[0.98rem]">
          <div>
            <dt className="font-semibold">{c.detail.problem}</dt>
            <dd className="text-ink-soft">{n.problem}</dd>
          </div>
          <div>
            <dt className="font-semibold">{c.detail.rootCause}</dt>
            <dd className="text-ink-soft">{n.rootCause}</dd>
          </div>
          <div>
            <dt className="font-semibold">{c.detail.whatToDo}</dt>
            <dd className="text-ink-soft">{n.recommendedAction}</dd>
          </div>
        </dl>
      )}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
        <RiskChip level={o.riskLevel} />
        <ConfidenceChip level={o.confidenceLevel} />
        <span className="ms-auto font-semibold text-brand">{c.card.seeNumbers}</span>
      </div>
    </Link>
  );
}
