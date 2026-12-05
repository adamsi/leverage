import Link from "next/link";
import { requireContext } from "@/server/auth";
import { listOpportunities, listOutcomes } from "@/server/stores/opportunities";
import { formatMoney } from "@/domain/money";
import { summarizeResults } from "@/domain/results";
import { EstimateVsVerified } from "@/components/charts";
import { ButtonLink, Card, EmptyState, PageHeader, cx } from "@/components/ui";

export const metadata = { title: "Results" };

export default async function ResultsPage() {
  const { org } = await requireContext();
  const [opps, outcomes] = await Promise.all([listOpportunities(org.id, org.dataMode), listOutcomes(org.id)]);
  const byId = new Map(opps.map((o) => [o.id, o]));
  const { rows, totals } = summarizeResults(
    opps.map((o) => ({ ...o, outcomes: outcomes.filter((x) => x.opportunityId === o.id) })),
    new Date(),
  );
  const cur = org.currency;

  return (
    <>
      <PageHeader title="Results" subtitle="What you've put in place, what we estimated, and what actually happened. Estimates and verified results are always kept apart." />
      <section className="grid gap-4 sm:grid-cols-3">
        <Card className="hatch border-dashed border-estimate/60">
          <p className="font-medium text-muted">Estimated so far <span className="text-sm">(not verified)</span></p>
          <p className="num mt-2 font-display text-5xl font-semibold text-ink-soft">{formatMoney(totals.expected, cur)}</p>
          <p className="mt-2 text-sm text-muted">Estimate × months since each change went live</p>
        </Card>
        <Card className="border-brand/30">
          <p className="font-medium text-muted">Verified results</p>
          <p className={cx("num mt-2 font-display text-5xl font-semibold", totals.actual < 0 ? "text-bad" : "text-brand")}>{formatMoney(totals.actual, cur)}</p>
          <p className="mt-2 text-sm text-muted">The gains you recorded month by month</p>
        </Card>
        <Card>
          <p className="font-medium text-muted">Implemented changes</p>
          <p className="num mt-2 font-display text-5xl font-semibold">{rows.length}</p>
          <p className="num mt-2 text-sm text-muted">Worth {formatMoney(totals.monthlyRunRate, cur)}/month if estimates hold</p>
        </Card>
      </section>

      {rows.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="Nothing implemented yet"
            body="Accept an opportunity, put it in place, then mark it implemented. You'll record the real results here."
            action={<ButtonLink href="/opportunities">Review opportunities</ButtonLink>}
          />
        </div>
      ) : (
        <>
          <Card className="mt-8">
            <h2 className="mb-5 text-2xl font-semibold">Estimated vs verified</h2>
            <EstimateVsVerified rows={rows.map((r) => ({ label: byId.get(r.id)!.narrative.title, expected: r.expected, actual: r.actual }))} currency={cur} />
          </Card>
          <Card className="mt-6 overflow-x-auto p-0">
            <table className="w-full min-w-[640px] text-left">
              <thead className="bg-surface text-sm text-muted">
                <tr>
                  <th className="px-5 py-3">Change</th>
                  <th className="px-5 py-3">Live since</th>
                  <th className="px-5 py-3 text-right">Estimate / month</th>
                  <th className="px-5 py-3 text-right">Estimated to date</th>
                  <th className="px-5 py-3 text-right">Verified to date</th>
                  <th className="px-5 py-3 text-right">Difference</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const o = byId.get(r.id)!;
                  return (
                    <tr key={r.id} className="border-t border-line">
                      <td className="px-5 py-4"><Link href={`/opportunities/${o.id}`} className="font-semibold hover:text-brand">{o.narrative.title}</Link></td>
                      <td className="px-5 py-4">{o.implementedOn}<span className="block text-sm text-muted">{r.monthsRecorded} of {r.monthsLive} months recorded</span></td>
                      <td className="num px-5 py-4 text-right text-muted">{formatMoney(o.impactMonthly, cur)}</td>
                      <td className="num px-5 py-4 text-right text-muted">{formatMoney(r.expected, cur)}</td>
                      <td className="num px-5 py-4 text-right font-semibold">{formatMoney(r.actual, cur)}</td>
                      <td className={cx("num px-5 py-4 text-right font-semibold", r.variance < 0 ? "text-bad" : "text-good")}>
                        {r.variance >= 0 ? "+" : ""}{formatMoney(r.variance, cur)}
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
