import { requireContext } from "@/server/auth";
import { orgDomains } from "@/domain/onboarding";
import { lastCompleteMonth } from "@/domain/results";
import { buildSnapshot } from "@/domain/snapshot";
import { getI18n } from "@/i18n/server";
import { intlLocale } from "@/i18n/config";
import { listSources, recentRuns, snapshotRows } from "@/server/stores/data";
import { removeSourceAction } from "@/server/actions/settings";
import { gmailConfigured } from "@/server/services/gmail";
import { priorityConfigured } from "@/server/services/priority";
import { getConnection } from "@/server/stores/priority";
import { lastJob } from "@/server/stores/jobs";
import { AddData } from "@/components/add-data";
import { DomainIcon } from "@/components/domain-icon";
import { Snapshot } from "@/components/snapshot";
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
  const [sources, runs, connection, totals, job] = await Promise.all([
    listSources(org.id), recentRuns(org.id), getConnection(org.id), snapshotRows(org.id, org.dataMode), lastJob(org.id),
  ]);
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
        <div role="status" className="mb-6 rounded-2xl border border-brand/30 bg-brand/5 px-4 py-3 text-ink-soft">
          {ds.switchHint}
        </div>
      )}

      <section aria-labelledby="add-h" className="mb-10">
        <h2 id="add-h" className="sr-only">{ds.addTitle}</h2>
        <AddData
          initial={add === "gmail" || add === "demo" || add === "priority" ? add : "upload"}
          gmailConfigured={gmailConfigured()}
          priority={{
            configured: priorityConfigured(),
            connectedTo: connection?.serviceUrl ?? null,
            autoPaused: connection?.syncPaused ?? false,
            lastAuto: job && { status: job.status, at: job.finishedAt ?? job.createdAt, error: job.error },
          }}
          hasDemo={hasDemo}
        />
      </section>

      <div className="mb-10">
        <Snapshot
          items={buildSnapshot(totals, orgDomains(org.onboardingAnswers))}
          currency={org.currency}
          current={lastCompleteMonth(new Date())}
          simulated={org.dataMode === "simulated"}
        />
      </div>

      <section aria-labelledby="src-h" className="mb-10">
        <h2 id="src-h" className="mb-4 text-2xl font-semibold">{ds.sourcesTitle}</h2>
        {sources.length === 0 ? (
          <Card><p className="text-muted">{ds.noSources}</p></Card>
        ) : (
          <Card className="p-0!">
            <ul className="divide-y divide-line">
              {sources.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
                  <DomainIcon category={s.category} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-semibold">{t.app.categories[s.category].label}</h3>
                      {s.isSimulated ? <SimulatedBadge /> : <Chip className="bg-good/10 text-good">{ds.kind[s.kind]}</Chip>}
                    </div>
                    <p className="num mt-1 text-sm text-muted">
                      {ds.rows(num(s.rows))} · {ds.months(s.months)} · {ds.updated(timeAgo(s.lastSyncedAt, locale))}
                    </p>
                    {s.status === "failed" && (
                      <p className="mt-1 text-sm font-medium text-bad [overflow-wrap:anywhere]">{ds.lastFailed(s.lastError ?? "")}</p>
                    )}
                  </div>
                  {!s.isSimulated && (
                    <ActionButton action={removeSourceAction.bind(null, s.id)} label={ds.remove} pendingLabel={ds.removing} variant="ghost" confirm={ds.removeConfirm} />
                  )}
                </li>
              ))}
            </ul>
          </Card>
        )}
      </section>

      <section aria-labelledby="hist-h" className="mb-10">
        <h2 id="hist-h" className="mb-4 text-2xl font-semibold">{ds.historyTitle}</h2>
        {runs.length === 0 ? (
          <Card><p className="text-muted">{ds.noHistory}</p></Card>
        ) : (
          <Card className="p-0!">
            <ul className="divide-y divide-line text-[0.95rem]">
              {runs.map((r) => {
                const s = sourceById.get(r.sourceId);
                return (
                  <li key={r.id} className="flex items-start justify-between gap-4 px-5 py-3">
                    <div className="min-w-0">
                      <p className="font-medium">
                        {s ? `${t.app.categories[s.category].label} · ${ds.kind[s.kind]}` : ds.removed}
                        <span className="font-normal text-muted"> · {timeAgo(r.startedAt, locale)}</span>
                      </p>
                      {r.fileName && <bdi className="block text-sm text-muted [overflow-wrap:anywhere]">{r.fileName}</bdi>}
                      {r.status !== "succeeded" && (
                        <p className={cx("text-sm font-medium [overflow-wrap:anywhere]", r.status === "running" ? "text-warn" : "text-bad")}>
                          {r.status === "running" ? ds.running : ds.failed(r.error ?? "")}
                        </p>
                      )}
                    </div>
                    <p className="num shrink-0 text-muted">{ds.rows(num(r.records))}</p>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </section>

      <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <span className="font-medium">{ds.soonTitle}</span>
        {COMING_SOON.map((p) => <Chip key={p} className="border border-line bg-white px-2.5 py-0.5 text-sm text-muted">{p}</Chip>)}
      </p>
    </>
  );
}
