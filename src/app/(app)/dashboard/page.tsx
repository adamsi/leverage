import { requireContext } from "@/server/auth";
import { latestAnalysis } from "@/server/stores/analysis";
import { listOpportunities } from "@/server/stores/opportunities";
import { runAnalysisAction } from "@/server/actions/analysis";
import { formatMoney, formatPercent } from "@/domain/money";
import { ANALYZER_LABELS } from "@/engine";
import { ActionButton } from "@/components/action-button";
import { BridgeChart, TrendChart } from "@/components/charts";
import { KpiTile } from "@/components/kpi";
import { OpportunityCard } from "@/components/opportunity-card";
import { change, monthName, timeAgo } from "@/components/format";
import { ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const { org } = await requireContext();
  const [{ last, lastSuccess }, opps] = await Promise.all([latestAnalysis(org.id, org.dataMode), listOpportunities(org.id, org.dataMode)]);
  const run = (
    <ActionButton action={runAnalysisAction} label="Run analysis" pendingLabel="Analyzing…" variant="secondary" />
  );
  const m = lastSuccess?.result?.metrics;

  if (!m || !m.month) {
    return (
      <>
        <PageHeader title={`Hi, ${org.name}`} subtitle="Your profit overview appears here once there's data to analyze." />
        {last?.status === "failed" && <FailedRun error={last.error} />}
        <EmptyState
          title="No data yet"
          body="Upload a sales, marketing, inventory or finance file (CSV or Excel), import attachments from Gmail, or explore with demo data."
          action={<ButtonLink href="/data-sources" size="lg">Add your data</ButtonLink>}
        />
      </>
    );
  }

  const open = opps.filter((o) => o.detected && (o.status === "new" || o.status === "accepted"));
  const potential = open.reduce((s, o) => s + o.impactMonthly, 0);
  const top = opps.filter((o) => o.detected && o.status !== "rejected").slice(0, 3);
  const notApplicable = lastSuccess.result!.coverage.filter((c) => c.status !== "finding");

  return (
    <>
      <PageHeader
        title={org.name}
        subtitle={<>Profit overview for <strong className="text-ink">{monthName(m.month)}</strong> · analyzed {timeAgo(lastSuccess.finishedAt)}</>}
        action={run}
      />
      {last?.status === "failed" && <FailedRun error={last.error} />}

      <section aria-label="Key numbers" className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <KpiTile label="Monthly revenue" value={formatMoney(m.revenue, org.currency, { compact: true })} change={change(m.revenue, m.previous?.revenue, "money")} />
        <KpiTile label="Operating profit" value={formatMoney(m.operatingProfit, org.currency, { compact: true })} change={change(m.operatingProfit, m.previous?.operatingProfit, "money")} />
        <KpiTile label="Profit margin" value={formatPercent(m.margin, 1)} change={change(m.margin, m.previous?.margin, "points")} />
        <KpiTile label="Opportunities" value={String(open.length)} hint={open.length ? "waiting for a decision" : "nothing open right now"} />
        <div className="col-span-2 lg:col-span-1">
          <KpiTile accent label="You could recover" value={formatMoney(potential, org.currency, { compact: true })} hint="per month · estimate from open opportunities" />
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <h2 className="text-2xl font-semibold">Profit bridge</h2>
          <p className="mb-4 text-muted">From today&apos;s operating profit to what&apos;s possible. Hatched bars are estimates.</p>
          <BridgeChart
            start={m.operatingProfit}
            steps={open.map((o) => ({ label: ANALYZER_LABELS[o.analyzer], value: o.impactMonthly }))}
            currency={org.currency}
          />
        </Card>
        <Card className="lg:col-span-2">
          <h2 className="text-2xl font-semibold">Last 12 months</h2>
          <p className="mb-4 text-muted">Revenue and operating profit.</p>
          <TrendChart trend={m.trend} currency={org.currency} />
        </Card>
      </div>

      <section className="mt-10">
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-3xl font-semibold">Top opportunities</h2>
          <ButtonLink href="/opportunities" variant="ghost">See all →</ButtonLink>
        </div>
        {top.length === 0 ? (
          <EmptyState title="Nothing to fix right now" body="The analysis didn't find a problem big enough to act on. Run it again after adding more data." />
        ) : (
          <div className="grid gap-5 md:grid-cols-3">
            {top.map((o) => <OpportunityCard key={o.id} o={o} compact />)}
          </div>
        )}
        {notApplicable.length > 0 && (
          <ul className="mt-5 space-y-1 text-[0.95rem] text-muted">
            {notApplicable.map((c) => (
              <li key={c.analyzer}><strong className="font-semibold text-ink-soft">{ANALYZER_LABELS[c.analyzer]}:</strong> {c.reason}</li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function FailedRun({ error }: { error: string | null }) {
  return (
    <div role="alert" className="mb-6 rounded-2xl border border-bad/30 bg-bad/5 p-4 text-bad">
      <strong className="font-semibold">The last analysis failed.</strong> {error ?? "Unknown error"} — the numbers below are from the last successful run.
    </div>
  );
}
