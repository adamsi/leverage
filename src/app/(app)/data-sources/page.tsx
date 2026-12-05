import { requireContext } from "@/server/auth";
import { CATEGORY_INFO } from "@/domain/types";
import { listSources, recentRuns } from "@/server/stores/data";
import { removeSourceAction } from "@/server/actions/settings";
import { gmailConfigured } from "@/server/services/gmail";
import { AddData } from "@/components/add-data";
import { ActionButton } from "@/components/action-button";
import { ModeSwitch } from "@/components/mode-switch";
import { timeAgo } from "@/components/format";
import { Card, Chip, PageHeader, SimulatedBadge, cx } from "@/components/ui";

export const metadata = { title: "Data sources" };

const KIND_LABEL = { simulated: "Simulated", upload: "File upload", gmail: "Gmail" } as const;
const COMING_SOON = ["Shopify", "Square", "QuickBooks", "Xero", "Google Ads", "Meta Ads"];

export default async function DataSourcesPage({ searchParams }: { searchParams: Promise<{ add?: string }> }) {
  const { add } = await searchParams;
  const { org } = await requireContext();
  const [sources, runs] = await Promise.all([listSources(org.id), recentRuns(org.id)]);
  const hasReal = sources.some((s) => !s.isSimulated);
  const hasDemo = sources.some((s) => s.isSimulated);
  const sourceById = new Map(sources.map((s) => [s.id, s]));

  return (
    <>
      <PageHeader
        title="Data sources"
        subtitle="Bring in your sales, marketing, inventory and finance numbers. The more areas we can see, the more we can find."
        action={(hasReal || hasDemo) && <ModeSwitch mode={org.dataMode} hasReal={hasReal} hasDemo={hasDemo} />}
      />

      {hasReal && org.dataMode === "simulated" && (
        <div role="status" className="mb-6 rounded-2xl border border-brand/30 bg-brand/5 p-4 text-ink-soft">
          You have your own data now. Switch <strong>Analyze</strong> to <strong>My data</strong> to see opportunities from it.
        </div>
      )}

      <section aria-labelledby="add-h" className="mb-10">
        <h2 id="add-h" className="mb-4 text-2xl font-semibold">Add data</h2>
        <AddData initial={add === "gmail" ? "gmail" : add === "demo" ? "demo" : "upload"} gmailConfigured={gmailConfigured()} hasDemo={hasDemo} />
      </section>

      <section aria-labelledby="src-h" className="mb-10">
        <h2 id="src-h" className="mb-4 text-2xl font-semibold">Your sources</h2>
        {sources.length === 0 ? (
          <Card><p className="text-muted">No sources yet. Upload a file above to get started.</p></Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {sources.map((s) => (
              <Card key={s.id} className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xl font-semibold">{CATEGORY_INFO[s.category].label}</h3>
                  {s.isSimulated ? <SimulatedBadge /> : <Chip className="bg-good/10 text-good">{KIND_LABEL[s.kind]}</Chip>}
                </div>
                <p className="num text-ink-soft">
                  {s.rows.toLocaleString("en-US")} rows · {s.months} month{s.months === 1 ? "" : "s"} · updated {timeAgo(s.lastSyncedAt)}
                </p>
                <p className={cx("text-sm font-medium", s.status === "failed" ? "text-bad" : "text-muted")}>
                  {s.status === "failed" ? `Last import failed: ${s.lastError}` : s.status === "ok" ? "Up to date" : s.status}
                </p>
                {!s.isSimulated && (
                  <div className="mt-auto">
                    <ActionButton action={removeSourceAction.bind(null, s.id)} label="Remove" pendingLabel="Removing…" variant="ghost" confirm="Remove this source and its rows?" />
                  </div>
                )}
              </Card>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="hist-h" className="mb-10">
        <h2 id="hist-h" className="mb-4 text-2xl font-semibold">Import history</h2>
        {runs.length === 0 ? (
          <Card><p className="text-muted">Nothing imported yet.</p></Card>
        ) : (
          <Card className="overflow-x-auto p-0">
            <table className="w-full text-left">
              <thead className="bg-surface text-sm text-muted">
                <tr><th className="px-5 py-3">When</th><th className="px-5 py-3">Source</th><th className="px-5 py-3">Result</th><th className="px-5 py-3 text-right">Rows</th></tr>
              </thead>
              <tbody>
                {runs.map((r) => {
                  const s = sourceById.get(r.sourceId);
                  return (
                    <tr key={r.id} className="border-t border-line">
                      <td className="whitespace-nowrap px-5 py-3">{timeAgo(r.startedAt)}</td>
                      <td className="px-5 py-3">{s ? `${CATEGORY_INFO[s.category].label} · ${KIND_LABEL[s.kind]}` : "Removed"}{r.fileName && <span className="block text-sm text-muted">{r.fileName}</span>}</td>
                      <td className={cx("px-5 py-3 font-medium", r.status === "failed" ? "text-bad" : r.status === "running" ? "text-warn" : "text-good")}>
                        {r.status === "succeeded" ? "Succeeded" : r.status === "running" ? "Running" : `Failed: ${r.error}`}
                      </td>
                      <td className="num px-5 py-3 text-right">{r.records.toLocaleString("en-US")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        )}
      </section>

      <section aria-labelledby="soon-h">
        <h2 id="soon-h" className="mb-2 text-2xl font-semibold">Direct connections</h2>
        <p className="mb-4 text-muted">Coming soon. Until then, export a CSV from these tools and upload it.</p>
        <div className="flex flex-wrap gap-2">
          {COMING_SOON.map((p) => <Chip key={p} className="border border-line bg-white text-muted">{p} · soon</Chip>)}
        </div>
      </section>
    </>
  );
}
