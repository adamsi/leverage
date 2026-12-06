import { requireContext } from "@/server/auth";
import { getI18n } from "@/i18n/server";
import { intlLocale } from "@/i18n/config";
import { listSources, recentRuns } from "@/server/stores/data";
import { removeSourceAction } from "@/server/actions/settings";
import { gmailConfigured } from "@/server/services/gmail";
import { AddData } from "@/components/add-data";
import { ActionButton } from "@/components/action-button";
import { ModeSwitch } from "@/components/mode-switch";
import { timeAgo } from "@/components/format";
import { SimulatedBadge } from "@/components/chips";
import { Card, Chip, PageHeader, cx } from "@/components/ui";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t.app.dataSources.title };
}

const COMING_SOON = ["Shopify", "Square", "QuickBooks", "Xero", "Google Ads", "Meta Ads"];

export default async function DataSourcesPage({ searchParams }: { searchParams: Promise<{ add?: string }> }) {
  const { add } = await searchParams;
  const [{ org }, { locale, t }] = await Promise.all([requireContext(), getI18n()]);
  const ds = t.app.dataSources;
  const num = (n: number) => n.toLocaleString(intlLocale(locale));
  const [sources, runs] = await Promise.all([listSources(org.id), recentRuns(org.id)]);
  const hasReal = sources.some((s) => !s.isSimulated);
  const hasDemo = sources.some((s) => s.isSimulated);
  const sourceById = new Map(sources.map((s) => [s.id, s]));

  return (
    <>
      <PageHeader
        title={ds.title}
        subtitle={ds.subtitle}
        action={(hasReal || hasDemo) && <ModeSwitch mode={org.dataMode} hasReal={hasReal} hasDemo={hasDemo} />}
      />

      {hasReal && org.dataMode === "simulated" && (
        <div role="status" className="mb-6 rounded-2xl border border-brand/30 bg-brand/5 p-4 text-ink-soft">
          {ds.switchHint}
        </div>
      )}

      <section aria-labelledby="add-h" className="mb-10">
        <h2 id="add-h" className="mb-4 text-2xl font-semibold">{ds.addTitle}</h2>
        <AddData initial={add === "gmail" ? "gmail" : add === "demo" ? "demo" : "upload"} gmailConfigured={gmailConfigured()} hasDemo={hasDemo} />
      </section>

      <section aria-labelledby="src-h" className="mb-10">
        <h2 id="src-h" className="mb-4 text-2xl font-semibold">{ds.sourcesTitle}</h2>
        {sources.length === 0 ? (
          <Card><p className="text-muted">{ds.noSources}</p></Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {sources.map((s) => (
              <Card key={s.id} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xl font-semibold">{t.app.categories[s.category].label}</h3>
                  {s.isSimulated ? <SimulatedBadge /> : <Chip className="bg-good/10 text-good">{ds.kind[s.kind]}</Chip>}
                </div>
                <p className="num text-ink-soft">
                  {ds.rows(num(s.rows))} · {ds.months(s.months)} · {ds.updated(timeAgo(s.lastSyncedAt, locale))}
                </p>
                <p className={cx("text-sm font-medium", s.status === "failed" ? "text-bad" : "text-muted")}>
                  {s.status === "failed" ? ds.lastFailed(s.lastError ?? "") : s.status === "ok" ? ds.upToDate : s.status}
                </p>
                {!s.isSimulated && (
                  <div className="mt-auto">
                    <ActionButton action={removeSourceAction.bind(null, s.id)} label={ds.remove} pendingLabel={ds.removing} variant="ghost" confirm={ds.removeConfirm} />
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="hist-h" className="mb-10">
        <h2 id="hist-h" className="mb-4 text-2xl font-semibold">{ds.historyTitle}</h2>
        {runs.length === 0 ? (
          <Card><p className="text-muted">{ds.noHistory}</p></Card>
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-start">
              <thead className="bg-surface text-sm text-muted">
                <tr><th className="px-5 py-3 text-start">{ds.colWhen}</th><th className="px-5 py-3 text-start">{ds.colSource}</th><th className="px-5 py-3 text-start">{ds.colResult}</th><th className="px-5 py-3 text-end">{ds.colRows}</th></tr>
              </thead>
              <tbody>
                {runs.map((r) => {
                  const s = sourceById.get(r.sourceId);
                  return (
                    <tr key={r.id} className="border-t border-line">
                      <td className="whitespace-nowrap px-5 py-3">{timeAgo(r.startedAt, locale)}</td>
                      <td className="px-5 py-3">{s ? `${t.app.categories[s.category].label} · ${ds.kind[s.kind]}` : ds.removed}{r.fileName && <bdi className="block text-sm text-muted">{r.fileName}</bdi>}</td>
                      <td className={cx("px-5 py-3 font-medium", r.status === "failed" ? "text-bad" : r.status === "running" ? "text-warn" : "text-good")}>
                        {r.status === "succeeded" ? ds.succeeded : r.status === "running" ? ds.running : ds.failed(r.error ?? "")}
                      </td>
                      <td className="num px-5 py-3 text-end">{num(r.records)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        )}
      </section>

      <section aria-labelledby="soon-h">
        <h2 id="soon-h" className="mb-2 text-2xl font-semibold">{ds.directTitle}</h2>
        <p className="mb-4 text-muted">{ds.directBody}</p>
        <div className="flex flex-wrap gap-2">
          {COMING_SOON.map((p) => <Chip key={p} className="border border-line bg-white text-muted">{p} · {ds.soon}</Chip>)}
        </div>
      </section>
    </>
  );
}
