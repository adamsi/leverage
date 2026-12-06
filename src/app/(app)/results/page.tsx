import Link from "next/link";
import { requireContext } from "@/server/auth";
import { listOpportunities, listOutcomes } from "@/server/stores/opportunities";
import { formatMoney } from "@/domain/money";
import { implementedEstimate, summarizeResults } from "@/domain/results";
import { getI18n } from "@/i18n/server";
import { EstimateVsVerified } from "@/components/charts";
import { ButtonLink, Card, EmptyState, MoreDetails, PageHeader, cx } from "@/components/ui";

const BIG = "num mt-2 font-display text-[clamp(1.5rem,15cqi,3rem)] font-semibold leading-tight whitespace-nowrap";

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
        <Card className="@container hatch min-w-0 border-dashed border-estimate/60">
          <p className="font-medium text-muted">{rs.estimated} <span className="text-sm">{rs.notVerified}</span></p>
          <p className={cx(BIG, "text-ink-soft")}><bdi>{formatMoney(totals.expected, cur)}</bdi></p>
        </Card>
        <Card className="@container min-w-0 border-brand/30">
          <p className="font-medium text-muted">{rs.verified}</p>
          <p className={cx(BIG, totals.actual < 0 ? "text-bad" : "text-brand")}><bdi>{formatMoney(totals.actual, cur)}</bdi></p>
        </Card>
        <Card className="@container min-w-0">
          <p className="font-medium text-muted">{rs.implemented}</p>
          <p className={BIG}>{rows.length}</p>
          <p className="num mt-2 text-sm text-muted">{rs.worth(formatMoney(totals.monthlyRunRate, cur))}</p>
        </Card>
      </section>
      <MoreDetails label={t.app.moreDetails} className="mt-3">
        <p>{rs.apart}</p>
        <p><strong className="font-semibold">{rs.estimated}:</strong> {rs.estimatedHint}</p>
        <p><strong className="font-semibold">{rs.verified}:</strong> {rs.verifiedHint}</p>
      </MoreDetails>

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
          <Card className="mt-8 min-w-0">
            <h2 className="mb-5 text-2xl font-semibold">{rs.chartTitle}</h2>
            <EstimateVsVerified rows={rows.map((r) => ({ label: byId.get(r.id)!.narrative[locale].title, expected: r.expected, actual: r.actual }))} currency={cur} locale={locale} />
          </Card>
          {/* Phones: one stacked card per change. Wider screens: a table. */}
          <ul className="mt-6 space-y-3 md:hidden">
            {rows.map((r) => {
              const o = byId.get(r.id)!;
              return (
                <li key={r.id}>
                  <Card className="space-y-3">
                    <div>
                      <Link href={`/opportunities/${o.id}`} className="font-semibold [overflow-wrap:anywhere] hover:text-brand">{o.narrative[locale].title}</Link>
                      <p className="text-sm text-muted">{rs.colLiveSince} <bdi>{o.implementedOn}</bdi> · {rs.monthsRecorded(r.monthsRecorded, r.monthsLive)}</p>
                    </div>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                      <Cell label={rs.colEstimate} value={formatMoney(implementedEstimate(o), cur)} />
                      <Cell label={rs.colEstimatedToDate} value={formatMoney(r.expected, cur)} />
                      <Cell label={rs.colVerifiedToDate} value={formatMoney(r.actual, cur)} strong />
                      <Cell
                        label={rs.colDifference}
                        value={`${r.variance >= 0 ? "+" : ""}${formatMoney(r.variance, cur)}`}
                        strong
                        className={r.variance < 0 ? "text-bad" : "text-good"}
                      />
                    </dl>
                  </Card>
                </li>
              );
            })}
          </ul>
          <Card className="mt-6 hidden overflow-x-auto p-0! md:block">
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
                      <td className="num px-5 py-4 text-end text-muted"><bdi>{formatMoney(implementedEstimate(o), cur)}</bdi></td>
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

function Cell({ label, value, strong, className }: { label: string; value: string; strong?: boolean; className?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-muted">{label}</dt>
      <dd className={cx("num", strong && "font-semibold", className)}><bdi>{value}</bdi></dd>
    </div>
  );
}
