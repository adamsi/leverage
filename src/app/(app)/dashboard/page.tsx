import { requireContext } from "@/server/auth";
import { latestAnalysis } from "@/server/stores/analysis";
import { listOpportunities } from "@/server/stores/opportunities";
import { snapshotRows } from "@/server/stores/data";
import { runAnalysisAction } from "@/server/actions/analysis";
import { formatMoney, formatPercent } from "@/domain/money";
import { orgDomains } from "@/domain/onboarding";
import { lastCompleteMonth } from "@/domain/results";
import { buildSnapshot } from "@/domain/snapshot";
import { getI18n } from "@/i18n/server";
import { renderMsg } from "@/i18n/engine";
import type { Dictionary } from "@/i18n/dictionaries";
import { ActionButton } from "@/components/action-button";
import { BridgeChart, TrendChart } from "@/components/charts";
import { KpiTile } from "@/components/kpi";
import { OpportunityCard } from "@/components/opportunity-card";
import { change, monthName, timeAgo } from "@/components/format";
import { Snapshot } from "@/components/snapshot";
import { PrintButton } from "@/components/print-button";
import { ButtonLink, Card, EmptyState, MoreDetails, PageHeader } from "@/components/ui";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t.app.dashboard.title };
}

export default async function DashboardPage() {
  const [{ org }, { locale, t }] = await Promise.all([requireContext(), getI18n()]);
  const d = t.app.dashboard;
  const [{ last, lastSuccess }, opps, totals] = await Promise.all([
    latestAnalysis(org.id, org.dataMode), listOpportunities(org.id, org.dataMode), snapshotRows(org.id, org.dataMode),
  ]);
  const snapshot = (
    <Snapshot
      items={buildSnapshot(totals, orgDomains(org.onboardingAnswers))}
      currency={org.currency}
      current={lastCompleteMonth(new Date())}
      simulated={org.dataMode === "simulated"}
      compact
    />
  );
  const run = (
    <div className="no-print flex flex-wrap items-center gap-2">
      <PrintButton label={d.print} />
      <ActionButton action={runAnalysisAction} label={d.runAnalysis} pendingLabel={d.analyzing} variant="secondary" />
    </div>
  );
  const m = lastSuccess?.result?.metrics;

  if (!m || !m.month) {
    return (
      <>
        <PageHeader title={d.hi(org.name)} subtitle={d.emptySubtitle} />
        {last?.status === "failed" && <FailedRun t={t} />}
        <EmptyState
          title={d.noDataTitle}
          body={d.noDataBody}
          action={<ButtonLink href="/data-sources" size="lg">{d.addData}</ButtonLink>}
        />
        {org.dataMode === "real" && <div className="mt-6">{snapshot}</div>}
      </>
    );
  }

  const open = opps.filter((o) => o.detected && (o.status === "new" || o.status === "accepted"));
  // Only opportunities with a money estimate add to the bridge and the "could recover" sum.
  const withMoney = open.filter((o) => o.impactMonthly > 0);
  const potential = withMoney.reduce((s, o) => s + o.impactMonthly, 0);
  const top = opps.filter((o) => o.detected && o.status !== "rejected").slice(0, 3);
  const notApplicable = lastSuccess.result!.coverage.filter((c) => c.status !== "finding");

  return (
    <>
      <PageHeader
        title={org.name}
        subtitle={<><strong className="text-ink">{monthName(m.month, locale)}</strong> · {d.analyzed(timeAgo(lastSuccess.finishedAt, locale))}</>}
        action={run}
      />
      {last?.status === "failed" && <FailedRun t={t} />}

      <section aria-label={d.keyNumbers} className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4 xl:grid-cols-5 print:grid-cols-5">
        <KpiTile label={d.revenue} info={d.info.revenue} value={formatMoney(m.revenue, org.currency, { compact: true })} change={change(m.revenue, m.previous?.revenue, "money", locale)} />
        <KpiTile label={d.operatingProfit} info={d.info.operatingProfit} value={formatMoney(m.operatingProfit, org.currency, { compact: true })} change={change(m.operatingProfit, m.previous?.operatingProfit, "money", locale)} />
        <KpiTile label={d.margin} info={d.info.margin} value={formatPercent(m.margin, 1)} change={change(m.margin, m.previous?.margin, "points", locale)} />
        <KpiTile label={d.opportunities} info={d.info.opportunities} value={String(open.length)} hint={open.length ? d.waiting : d.nothingOpen} />
        <div className="col-span-2 md:col-span-4 xl:col-span-1 print:col-span-1">
          <KpiTile accent label={d.recover} info={d.info.recover} value={formatMoney(potential, org.currency, { compact: true })} hint={d.recoverHint} />
        </div>
      </section>

      <div className="mt-6 grid gap-6 xl:grid-cols-5 print:grid-cols-5">
        <Card className="min-w-0 xl:col-span-3 print:col-span-3">
          <h2 className="text-2xl font-semibold">{d.bridgeTitle}</h2>
          <p className="mb-4 text-muted">{d.bridgeBody}</p>
          <BridgeChart
            start={m.operatingProfit}
            steps={withMoney.map((o) => ({ label: t.common.analyzer[o.analyzer], value: o.impactMonthly }))}
            currency={org.currency}
            locale={locale}
          />
        </Card>
        <Card className="min-w-0 xl:col-span-2 print:col-span-2">
          <h2 className="text-2xl font-semibold">{d.trendTitle}</h2>
          <p className="mb-4 text-muted">{d.trendBody}</p>
          <TrendChart trend={m.trend} currency={org.currency} locale={locale} />
        </Card>
      </div>

      <div className="mt-10">{snapshot}</div>

      <section className="mt-10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <h2 className="min-w-0 text-3xl font-semibold">{d.topTitle}</h2>
          <ButtonLink href="/opportunities" variant="ghost">{d.seeAll} {t.app.arrow}</ButtonLink>
        </div>
        {top.length === 0 ? (
          <EmptyState title={d.nothingTitle} body={d.nothingBody} />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 print:grid-cols-3">
            {top.map((o) => <OpportunityCard key={o.id} o={o} compact />)}
          </div>
        )}
        {notApplicable.length > 0 && (
          <MoreDetails label={d.coverageTitle} className="mt-5">
            <ul className="space-y-1">
              {notApplicable.map((c) => (
                <li key={c.analyzer}><strong className="font-semibold">{t.common.analyzer[c.analyzer]}:</strong> {renderMsg(c.reason, locale, org.currency)}</li>
              ))}
            </ul>
          </MoreDetails>
        )}
      </section>
    </>
  );
}

function FailedRun({ t }: { t: Dictionary }) {
  const d = t.app.dashboard;
  return (
    <div role="alert" className="mb-6 rounded-2xl border border-bad/30 bg-bad/5 p-4 text-bad [overflow-wrap:anywhere]">
      <strong className="font-semibold">{d.failedTitle}</strong> {d.failedTail}
    </div>
  );
}
