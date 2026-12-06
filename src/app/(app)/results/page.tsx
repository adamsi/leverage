import Link from "next/link";
import { requireContext } from "@/server/auth";
import { listOpportunities, listOutcomes } from "@/server/stores/opportunities";
import { formatMoney } from "@/domain/money";
import { summarizeResults } from "@/domain/results";
import { getI18n } from "@/i18n/server";
import { EstimateVsVerified } from "@/components/charts";
import { ButtonLink, Card, EmptyState, PageHeader, cx } from "@/components/ui";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t.app.results.title };
}

export default async function ResultsPage() {
  const [{ org }, { locale, t }] = await Promise.all([requireContext(), getI18n()]);
  const rs = t.app.results;
  const [opps, outcomes] = await Promise.all([listOpportunities(org.id, org.dataMode), listOutcomes(org.id)]);
  const byId = new Map(opps.map((o) => [o.id, o]));
  const { rows, totals } = summarizeResults(
    opps.map((o) => ({ ...o, outcomes: outcomes.filter((x) => x.opportunityId === o.id) })),
    new Date(),
  );
  const cur = org.currency;

  return (
    <>
      <PageHeader title={rs.title} subtitle={rs.subtitle} />
      <section className="grid gap-4 sm:grid-cols-3">
        <Card className="hatch border-dashed border-estimate/60">
          <p className="font-medium text-muted">{rs.estimated} <span className="text-sm">{rs.notVerified}</span></p>
          <p className="num mt-2 font-display text-5xl font-semibold text-ink-soft"><bdi>{formatMoney(totals.expected, cur)}</bdi></p>
          <p className="mt-2 text-sm text-muted">{rs.estimatedHint}</p>
        </Card>
        <Card className="border-brand/30">
          <p className="font-medium text-muted">{rs.verified}</p>
          <p className={cx("num mt-2 font-display text-5xl font-semibold", totals.actual < 0 ? "text-bad" : "text-brand")}><bdi>{formatMoney(totals.actual, cur)}</bdi></p>
          <p className="mt-2 text-sm text-muted">{rs.verifiedHint}</p>
        </Card>
        <Card>
          <p className="font-medium text-muted">{rs.implemented}</p>
          <p className="num mt-2 font-display text-5xl font-semibold">{rows.length}</p>
          <p className="num mt-2 text-sm text-muted">{rs.worth(formatMoney(totals.monthlyRunRate, cur))}</p>
        </Card>
      </section>

      {rows.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title={rs.emptyTitle}
            body={rs.emptyBody}
            action={<ButtonLink href="/opportunities">{rs.review}</ButtonLink>}
          />
        </div>
      ) : (
        <>
          <Card className="mt-8">
            <h2 className="mb-5 text-2xl font-semibold">{rs.chartTitle}</h2>
            <EstimateVsVerified rows={rows.map((r) => ({ label: byId.get(r.id)!.narrative[locale].title, expected: r.expected, actual: r.actual }))} currency={cur} locale={locale} />
          </Card>
          <Card className="mt-6 overflow-x-auto p-0">
            <table className="w-full min-w-[640px] text-start">
              <thead className="bg-surface text-sm text-muted">
                <tr>
                  <th className="px-5 py-3 text-start">{rs.colChange}</th>
                  <th className="px-5 py-3 text-start">{rs.colLiveSince}</th>
                  <th className="px-5 py-3 text-end">{rs.colEstimate}</th>
                  <th className="px-5 py-3 text-end">{rs.colEstimatedToDate}</th>
                  <th className="px-5 py-3 text-end">{rs.colVerifiedToDate}</th>
                  <th className="px-5 py-3 text-end">{rs.colDifference}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const o = byId.get(r.id)!;
                  return (
                    <tr key={r.id} className="border-t border-line">
                      <td className="px-5 py-4"><Link href={`/opportunities/${o.id}`} className="font-semibold hover:text-brand">{o.narrative[locale].title}</Link></td>
                      <td className="px-5 py-4"><bdi>{o.implementedOn}</bdi><span className="block text-sm text-muted">{rs.monthsRecorded(r.monthsRecorded, r.monthsLive)}</span></td>
                      <td className="num px-5 py-4 text-end text-muted"><bdi>{formatMoney(o.impactMonthly, cur)}</bdi></td>
                      <td className="num px-5 py-4 text-end text-muted"><bdi>{formatMoney(r.expected, cur)}</bdi></td>
                      <td className="num px-5 py-4 text-end font-semibold"><bdi>{formatMoney(r.actual, cur)}</bdi></td>
                      <td className={cx("num px-5 py-4 text-end font-semibold", r.variance < 0 ? "text-bad" : "text-good")}>
                        <bdi>{r.variance >= 0 ? "+" : ""}{formatMoney(r.variance, cur)}</bdi>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </>
  );
}
