import Link from "next/link";
import { notFound } from "next/navigation";
import { requireContext } from "@/server/auth";
import { getOpportunity, listEvents, listOutcomes } from "@/server/stores/opportunities";
import { formatMoney, formatQuantity } from "@/domain/money";
import { STATUS_LABELS } from "@/domain/opportunity-status";
import { summarizeResults } from "@/domain/results";
import { ANALYZER_LABELS } from "@/engine";
import { BarList, EstimateVsVerified } from "@/components/charts";
import { DeleteOutcome, OutcomeForm, WorkflowControls } from "@/components/workflow";
import { monthName } from "@/components/format";
import { Card, Chip, SimulatedBadge, cap } from "@/components/ui";

export const metadata = { title: "Opportunity" };

export default async function OpportunityPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { org } = await requireContext();
  const o = await getOpportunity(org.id, id);
  if (!o) notFound();
  const [events, outcomes] = await Promise.all([listEvents(org.id, o.id), listOutcomes(org.id, o.id)]);
  const f = o.finding;
  const cur = o.currency;
  const result = summarizeResults([{ ...o, outcomes }], new Date()).rows[0];

  return (
    <article className="space-y-6">
      <Link href="/opportunities" className="text-muted hover:text-ink">← All opportunities</Link>

      <header className="grid gap-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="mb-3 flex flex-wrap gap-2">
            <Chip className="bg-brand/10 text-brand">{ANALYZER_LABELS[o.analyzer]}</Chip>
            <Chip className="bg-surface text-ink-soft">{STATUS_LABELS[o.status]}</Chip>
            {o.dataMode === "simulated" && <SimulatedBadge />}
            {!o.detected && <Chip className="bg-surface text-muted">No longer detected in the latest analysis</Chip>}
          </div>
          <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">{o.narrative.title}</h1>
          <p className="mt-4 text-xl text-ink-soft">{o.narrative.problem}</p>
          <p className="mt-3 text-sm text-muted">
            {o.narrativeSource === "ai" ? "AI-written explanation, checked: every number in it comes from the calculations below." : "Standard explanation, written from the calculations below."}
          </p>
        </div>
        <Card className="bg-brand-gradient text-white lg:col-span-2">
          <p className="font-medium text-white/85">Estimated monthly impact</p>
          <p className="num mt-2 font-display text-6xl font-semibold">{formatMoney(o.impactMonthly, cur)}</p>
          <p className="num mt-2 text-white/85">Range {formatMoney(o.impactLow, cur)} – {formatMoney(o.impactHigh, cur)} per month</p>
          <p className="mt-4 text-sm text-white/75">An estimate, not a verified result. Verified results are recorded after you implement it.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Chip className="bg-white text-ink">{cap(o.riskLevel)} risk</Chip>
            <Chip className="bg-white text-ink">{cap(o.confidenceLevel)} confidence · {o.confidenceScore}/100</Chip>
          </div>
        </Card>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-2xl font-semibold">Why it happens</h2>
          <p className="mt-2 text-lg text-ink-soft">{o.narrative.rootCause}</p>
          <p className="mt-4 text-sm text-muted">Areas involved: {f.areas.join(" · ")}</p>
        </Card>
        <Card>
          <h2 className="text-2xl font-semibold">What to do</h2>
          <p className="mt-2 text-lg text-ink-soft">{o.narrative.recommendedAction}</p>
          <p className="mt-4 text-sm text-muted"><strong className="text-ink-soft">{cap(o.riskLevel)} risk:</strong> {f.risk.reason}</p>
        </Card>
      </div>

      <Card>
        <h2 className="text-2xl font-semibold">{f.chart.title}</h2>
        <div className="mt-5"><BarList points={f.chart.points} currency={cur} /></div>
      </Card>

      <Card>
        <h2 className="text-2xl font-semibold">How we calculated it</h2>
        <p className="mb-5 text-muted">Monthly averages. You can check every step by hand.</p>
        <ol className="space-y-4">
          {f.calculations.map((c, i) => (
            <li key={c.label} className="rounded-2xl border border-line p-4 sm:p-5">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                <h3 className="text-lg font-semibold"><span className="text-muted">{i + 1}.</span> {c.label}</h3>
                <p className="num text-xl font-semibold">= {formatQuantity(c.result, cur)}</p>
              </div>
              <p className="mt-1 font-mono text-sm text-muted">{c.formula}</p>
              <table className="mt-3 w-full text-[0.95rem]">
                <tbody>
                  {c.inputs.map((inp) => (
                    <tr key={inp.name} className="border-t border-line/70">
                      <td className="py-1.5 pr-3 text-ink-soft">{inp.name}</td>
                      <td className="num py-1.5 text-right font-medium">{formatQuantity(inp, cur)}</td>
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
          <h2 className="text-xl font-semibold">Assumptions</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-ink-soft">{f.assumptions.map((a) => <li key={a}>{a}</li>)}</ul>
        </Card>
        <Card>
          <h2 className="text-xl font-semibold">Limitations</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-ink-soft">{f.limitations.map((a) => <li key={a}>{a}</li>)}</ul>
        </Card>
        <Card>
          <h2 className="text-xl font-semibold">Confidence: {o.confidenceLevel} ({o.confidenceScore}/100)</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-ink-soft">{f.confidence.drivers.map((a) => <li key={a}>{a}</li>)}</ul>
          <p className="mt-3 text-sm text-muted">
            Data used: {o.dataMode === "simulated" ? "simulated demo sources" : "your uploaded / imported files"}.
          </p>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-2xl font-semibold">Decision</h2>
          <p className="mb-4 text-muted">Currently: <strong className="text-ink">{STATUS_LABELS[o.status]}</strong>{o.implementedOn && ` since ${o.implementedOn}`}</p>
          <WorkflowControls id={o.id} status={o.status} />
          <h3 className="mt-8 text-lg font-semibold">Activity</h3>
          {events.length === 0 ? (
            <p className="mt-2 text-muted">No decisions yet.</p>
          ) : (
            <ol className="mt-3 space-y-3 border-l-2 border-line pl-4">
              {events.map((e) => (
                <li key={e.id}>
                  <p className="font-medium">{STATUS_LABELS[e.fromStatus as keyof typeof STATUS_LABELS] ?? e.fromStatus} → {STATUS_LABELS[e.toStatus as keyof typeof STATUS_LABELS]}</p>
                  <p className="text-sm text-muted">{new Date(e.at).toLocaleString("en-US")}{e.email ? ` · ${e.email}` : ""}</p>
                  {e.note && <p className="text-ink-soft">“{e.note}”</p>}
                </li>
              ))}
            </ol>
          )}
        </Card>
        <Card>
          <h2 className="text-2xl font-semibold">Verified results</h2>
          {o.status !== "implemented" || !o.implementedOn ? (
            <p className="mt-2 text-muted">Once you mark this implemented, record what actually happened each month here. We keep it separate from the estimate.</p>
          ) : (
            <div className="mt-4 space-y-6">
              {result && (
                <EstimateVsVerified rows={[{ label: `Since ${monthName(o.implementedOn.slice(0, 7))}`, expected: result.expected, actual: result.actual }]} currency={cur} />
              )}
              {outcomes.length > 0 && (
                <ul className="divide-y divide-line">
                  {outcomes.map((x) => (
                    <li key={x.id} className="flex items-center justify-between gap-3 py-2">
                      <span>{monthName(x.month)}{x.note && <span className="block text-sm text-muted">{x.note}</span>}</span>
                      <span className="flex items-center gap-3"><span className="num font-semibold">{formatMoney(x.actualImpact, cur)}</span><DeleteOutcome id={x.id} /></span>
                    </li>
                  ))}
                </ul>
              )}
              <OutcomeForm id={o.id} minMonth={o.implementedOn.slice(0, 7)} />
            </div>
          )}
        </Card>
      </div>
    </article>
  );
}
