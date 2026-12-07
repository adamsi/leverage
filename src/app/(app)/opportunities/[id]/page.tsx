import Link from "next/link";
import { notFound } from "next/navigation";
import { requireContext } from "@/server/auth";
import { getOpportunity, listEvents, listOutcomes } from "@/server/stores/opportunities";
import { formatMoney, formatQuantity } from "@/domain/money";
import { summarizeResults } from "@/domain/results";
import type { Msg } from "@/domain/types";
import { getI18n } from "@/i18n/server";
import { intlLocale } from "@/i18n/config";
import { renderMsg } from "@/i18n/engine";
import { BarList, EstimateVsVerified } from "@/components/charts";
import { SimulatedBadge } from "@/components/chips";
import { DeleteOutcome, OutcomeForm, WorkflowControls } from "@/components/workflow";
import { monthName } from "@/components/format";
import { CloseDetails } from "@/components/close-details";
import { Card, Chip } from "@/components/ui";
import { OpportunityHeadline } from "@/components/opportunity-headline";

export async function generateMetadata() {
  const { locale } = await getI18n();
  return { title: locale === "he" ? "הזדמנות" : "Opportunity" };
}

export default async function OpportunityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [{ org }, { locale, t }] = await Promise.all([requireContext(), getI18n()]);
  const o = await getOpportunity(org.id, id);
  if (!o) notFound();
  const [events, outcomes] = await Promise.all([listEvents(org.id, o.id), listOutcomes(org.id, o.id)]);
  const f = o.finding;
  const cur = o.currency;
  const c = t.common;
  const d = c.detail;
  const n = o.narrative[locale];
  const msg = (m: Msg) => renderMsg(m, locale, cur);
  const level = (l: keyof typeof c.level) => c.level[l];
  const result = summarizeResults([{ ...o, outcomes }], new Date()).rows[0];

  return (
    <article className="space-y-6">
      <Link
        href="/opportunities"
        className="no-print inline-flex items-center gap-1.5 rounded-full border border-line bg-white py-2 ps-3 pe-4 text-sm font-semibold text-ink-soft shadow-[var(--shadow-soft)] transition hover:border-brand/40 hover:text-brand"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current rtl:rotate-180" aria-hidden>
          <path d="M15.4 7.4 14 6l-6 6 6 6 1.4-1.4L10.8 12l4.6-4.6Z" />
        </svg>
        {d.back}
      </Link>

      <header className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="mb-3 flex flex-wrap gap-2">
            <Chip className="bg-brand/10 text-brand">{c.kind[o.finding.kind]}</Chip>
            <Chip className="bg-surface text-ink-soft">{c.analyzer[o.analyzer]}</Chip>
            <Chip className="bg-surface text-ink-soft">{c.status[o.status]}</Chip>
            {o.dataMode === "simulated" && <SimulatedBadge />}
            {!o.detected && <Chip className="bg-surface text-muted">{d.noLongerDetected}</Chip>}
          </div>
          <h1 className="text-3xl font-semibold leading-tight [overflow-wrap:anywhere] sm:text-5xl">{n.title}</h1>
          <p className="mt-4 text-lg text-ink-soft sm:text-xl">{n.problem}</p>
        </div>
        <Card className="bg-brand-gradient text-white lg:col-span-2">
          <p className="mb-3 font-medium text-white/85">{o.finding.headline.unit === "money" ? d.impactTitle : c.kind[o.finding.kind]}</p>
          <OpportunityHeadline o={o} locale={locale} size="lg" tone="light" />
          <div className="mt-5 flex flex-wrap gap-2">
            <Chip className="bg-white text-ink">{c.risk(level(o.riskLevel))}</Chip>
            <Chip className="bg-white text-ink">{d.confidenceScore(c.confidence(level(o.confidenceLevel)), o.confidenceScore)}</Chip>
          </div>
        </Card>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border-brand/30">
          <h2 className="text-2xl font-semibold">{d.whatToDo}</h2>
          <p className="mt-2 text-lg text-ink-soft">{n.recommendedAction}</p>
          <p className="mt-3 text-sm text-muted"><strong className="text-ink-soft">{d.riskLabel(level(o.riskLevel))}</strong> {msg(f.risk.reason)}</p>
        </Card>
        <Card>
          <h2 className="text-2xl font-semibold">{d.why}</h2>
          <p className="mt-2 text-lg text-ink-soft">{n.rootCause}</p>
          <p className="mt-3 text-sm text-muted">{d.areas} {f.areas.map((a) => msg({ key: `area.${a}` })).join(" · ")}</p>
          <p className="mt-2 text-sm text-muted">{n.source === "ai" ? d.aiExplained : d.templateExplained}</p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-2xl font-semibold">{d.decision}</h2>
          <p className="mb-4 text-muted">{d.currently} <strong className="text-ink">{c.status[o.status]}</strong>{o.implementedOn && d.since(o.implementedOn)}</p>
          <WorkflowControls id={o.id} status={o.status} />
          <h3 className="mt-8 text-lg font-semibold">{d.activity}</h3>
          {events.length === 0 ? (
            <p className="mt-2 text-muted">{d.noDecisions}</p>
          ) : (
            <ol className="mt-3 space-y-3 border-s-2 border-line ps-4">
              {events.map((e) => (
                <li key={e.id}>
                  <p className="font-medium">
                    {c.status[e.fromStatus as keyof typeof c.status] ?? e.fromStatus} {locale === "he" ? "←" : "→"} {c.status[e.toStatus as keyof typeof c.status]}
                  </p>
                  <p className="text-sm text-muted">{new Date(e.at).toLocaleString(intlLocale(locale))}{e.email ? ` · ${e.email}` : ""}</p>
                  {e.note && <p className="text-ink-soft">“{e.note}”</p>}
                </li>
              ))}
            </ol>
          )}
        </Card>
        <Card>
          <h2 className="text-2xl font-semibold">{d.verifiedTitle}</h2>
          {o.status !== "implemented" || !o.implementedOn ? (
            <p className="mt-2 text-muted">{d.verifiedEmpty}</p>
          ) : (
            <div className="mt-4 space-y-6">
              {result && (
                <EstimateVsVerified
                  rows={[{ label: d.sinceMonth(monthName(o.implementedOn.slice(0, 7), locale)), expected: result.expected, actual: result.actual }]}
                  currency={cur}
                  locale={locale}
                />
              )}
              {outcomes.length > 0 && (
                <ul className="divide-y divide-line">
                  {outcomes.map((x) => (
                    <li key={x.id} className="flex items-center justify-between gap-3 py-2">
                      <span>{monthName(x.month, locale)}{x.note && <span className="block text-sm text-muted">{x.note}</span>}</span>
                      <span className="flex items-center gap-3"><bdi className="num font-semibold">{formatMoney(x.actualImpact, cur)}</bdi><DeleteOutcome id={x.id} /></span>
                    </li>
                  ))}
                </ul>
              )}
              <OutcomeForm id={o.id} minMonth={o.implementedOn.slice(0, 7)} />
            </div>
          )}
        </Card>
      </div>

      <details className="group rounded-[var(--radius-card)] border border-line bg-card shadow-[var(--shadow-soft)] open:pb-2">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 text-lg font-semibold text-brand sm:p-6 [&::-webkit-details-marker]:hidden">
          {c.moreDetails}
          <span className="flex items-center gap-1.5 rounded-full border border-line bg-white py-1.5 ps-3 pe-2.5 text-sm text-ink-soft">
            <span className="group-open:hidden">{d.open}</span>
            <span className="hidden group-open:inline">{d.close}</span>
            <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current transition group-open:rotate-180" aria-hidden>
              <path d="M12 15.4 6.6 10 8 8.6l4 4 4-4 1.4 1.4-5.4 5.4Z" />
            </svg>
          </span>
        </summary>
        <div className="space-y-6 px-3 pb-3 sm:px-4">
      <Card>
        <h2 className="font-sans text-lg font-semibold">{msg(f.chart.title)}</h2>
        <div className="mt-5"><BarList points={f.chart.points} currency={cur} locale={locale} /></div>
      </Card>

        <Card>
        <h2 className="font-sans text-lg font-semibold">{d.howCalculated}</h2>
        <p className="mb-4 text-[0.95rem] text-muted">{d.howCalculatedSub}</p>
        <ol className="space-y-4">
          {f.calculations.map((calc, i) => (
            <li key={i} className="rounded-2xl border border-line p-4 sm:p-5">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <h3 className="font-sans text-base font-semibold"><span className="text-muted">{i + 1}.</span> {msg(calc.label)}</h3>
                <p className="num text-base font-semibold"><bdi>= {formatQuantity(calc.result, cur, locale)}</bdi></p>
              </div>
              <p className="mt-1 text-sm text-muted">{msg(calc.formula)}</p>
              <table className="mt-3 w-full text-[0.95rem]">
                <tbody>
                  {calc.inputs.map((inp, j) => (
                    <tr key={j} className="border-t border-line/70">
                      <td className="py-1.5 pe-3 text-ink-soft">{msg(inp.label)}</td>
                      <td className="num py-1.5 text-end font-medium"><bdi>{formatQuantity(inp, cur, locale)}</bdi></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </li>
          ))}
        </ol>
      </Card>

        <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <h2 className="font-sans text-lg font-semibold">{d.assumptions}</h2>
          <ul className="mt-3 list-disc space-y-2 ps-5 text-[0.95rem] text-ink-soft">{f.assumptions.map((a, i) => <li key={i}>{msg(a)}</li>)}</ul>
        </Card>
        <Card>
          <h2 className="font-sans text-lg font-semibold">{d.limitations}</h2>
          <ul className="mt-3 list-disc space-y-2 ps-5 text-[0.95rem] text-ink-soft">{f.limitations.map((a, i) => <li key={i}>{msg(a)}</li>)}</ul>
        </Card>
        <Card>
          <h2 className="font-sans text-lg font-semibold">{d.confidenceTitle(level(o.confidenceLevel), o.confidenceScore)}</h2>
          <ul className="mt-3 list-disc space-y-2 ps-5 text-[0.95rem] text-ink-soft">{f.confidence.drivers.map((a, i) => <li key={i}>{msg(a)}</li>)}</ul>
          <p className="mt-3 text-sm text-muted">{o.dataMode === "simulated" ? d.dataUsedSimulated : d.dataUsedReal}</p>
        </Card>
      </div>

          <CloseDetails label={d.close} />
        </div>
      </details>
    </article>
  );
}
