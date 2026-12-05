import Link from "next/link";
import { formatMoney } from "@/domain/money";
import { STATUS_LABELS } from "@/domain/opportunity-status";
import { ANALYZER_LABELS } from "@/engine";
import type { Opportunity } from "@/server/stores/opportunities";
import { Chip, ConfidenceChip, RiskChip, SimulatedBadge, cx } from "./ui";

export function OpportunityCard({ o, compact = false }: { o: Opportunity; compact?: boolean }) {
  return (
    <Link
      href={`/opportunities/${o.id}`}
      className={cx(
        "group flex flex-col gap-4 rounded-[var(--radius-card)] border border-line bg-card p-6 shadow-[var(--shadow-soft)] transition hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-[var(--shadow-lift)]",
        !o.detected && "opacity-70",
      )}
    >
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Chip className="bg-brand/10 text-brand">{ANALYZER_LABELS[o.analyzer]}</Chip>
        <Chip className="bg-surface text-ink-soft">{STATUS_LABELS[o.status]}</Chip>
        {o.dataMode === "simulated" && <SimulatedBadge />}
        {!o.detected && <Chip className="bg-surface text-muted">No longer detected</Chip>}
      </div>
      <h3 className="text-2xl font-semibold leading-snug group-hover:text-brand">{o.narrative.title}</h3>
      <div>
        <p className="num font-display text-4xl font-semibold text-ink">
          {formatMoney(o.impactMonthly, o.currency)}
          <span className="ml-1 text-lg font-medium text-muted">/ month</span>
        </p>
        <p className="num mt-1 text-sm text-muted">
          Estimate · range {formatMoney(o.impactLow, o.currency)}–{formatMoney(o.impactHigh, o.currency)}
        </p>
      </div>
      {!compact && (
        <dl className="space-y-3 text-[0.98rem]">
          <div>
            <dt className="font-semibold">Problem</dt>
            <dd className="text-ink-soft">{o.narrative.problem}</dd>
          </div>
          <div>
            <dt className="font-semibold">Root cause</dt>
            <dd className="text-ink-soft">{o.narrative.rootCause}</dd>
          </div>
          <div>
            <dt className="font-semibold">What to do</dt>
            <dd className="text-ink-soft">{o.narrative.recommendedAction}</dd>
          </div>
        </dl>
      )}
      {compact && <p className="text-ink-soft">{o.narrative.problem}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
        <RiskChip level={o.riskLevel} />
        <ConfidenceChip level={o.confidenceLevel} />
        <span className="ml-auto font-semibold text-brand">See the numbers →</span>
      </div>
    </Link>
  );
}
