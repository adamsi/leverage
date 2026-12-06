import Link from "next/link";
import { requireAdmin } from "@/server/auth";
import { adminActivity, adminDaily, adminOverview } from "@/server/stores/admin";
import { AdminHeader, Stat, Table, Tag, when } from "@/components/admin";
import { Card } from "@/components/ui";

const REPO = "https://github.com/adamsi/leverage";

/** Settings the server can run without, and what is lost without each. */
const SETTINGS = [
  { name: "OPENAI_API_KEY", without: "Explanations use the built-in templates instead of AI." },
  { name: "NEXT_PUBLIC_GMAIL_ENABLED", without: "Importing files from Gmail is hidden." },
];

export default async function AdminOverviewPage() {
  await requireAdmin();
  const [o, daily, failures] = await Promise.all([adminOverview(), adminDaily(), adminActivity(true)]);
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  const texts = o.aiTexts + o.templateTexts;
  const peak = Math.max(1, ...daily.map((d) => d.analyses));
  const missing = SETTINGS.filter((s) => !process.env[s.name]);
  return (
    <>
      <AdminHeader title="Overview" line="The whole product at a glance." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Businesses" value={o.businesses} hint={`${o.newBusinesses7d} new this week · ${o.realBusinesses} on their own data`} />
        <Stat label="Users" value={o.users} hint={`${o.newUsers7d} new this week · invites waiting: ${o.pendingInvites}`} />
        <Stat label="Analyses, 7 days" value={o.analyses7d} hint={`${o.analysesFailed7d} failed · ${o.analysesRunning} running now`} tone={o.analysesFailed7d ? "bad" : "neutral"} />
        <Stat label="Imports, 7 days" value={o.imports7d} hint={`${o.importsFailed7d} failed`} tone={o.importsFailed7d ? "bad" : "neutral"} />
        <Stat label="Open opportunities" value={o.openOpportunities} hint="Waiting for a decision or accepted" />
        <Stat label="Implemented" value={o.implemented} hint="Opportunities customers acted on" tone="good" />
        <Stat label="AI explanations" value={texts ? `${Math.round((o.aiTexts / texts) * 100)}%` : "—"} hint={`${o.aiTexts} AI · ${o.templateTexts} template`} />
        <Stat label="Live version" value={sha ? sha.slice(0, 7) : "local"} hint={process.env.VERCEL_GIT_COMMIT_MESSAGE?.split("\n")[0].slice(0, 60) ?? "Not a deployed build"} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <h2 className="text-xl font-semibold">Analyses per day</h2>
          <p className="text-muted">Last 14 days.</p>
          <div className="mt-5 flex h-36 items-end gap-1.5" role="img" aria-label={`Analyses per day: ${daily.map((d) => `${d.day} ${d.analyses}`).join(", ")}`}>
            {daily.map((d) => (
              <div key={d.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${d.day}: ${d.analyses} analyses, ${d.businesses} new businesses`}>
                <span className="num text-xs text-muted">{d.analyses || ""}</span>
                <div className="w-full rounded-t-md bg-brand" style={{ height: `${Math.max(2, (d.analyses / peak) * 100)}%`, opacity: d.analyses ? 1 : 0.15 }} />
                <span className="num text-[0.65rem] text-muted">{d.day.slice(8)}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="text-xl font-semibold">System</h2>
          <ul className="mt-3 space-y-3 text-[0.95rem]">
            <li className="flex items-center justify-between gap-3"><span>Database</span><Tag tone="succeeded">connected</Tag></li>
            {SETTINGS.map((s) => (
              <li key={s.name}>
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 break-all font-mono text-sm">{s.name}</span>
                  {missing.includes(s) ? <Tag tone="running">not set</Tag> : <Tag tone="succeeded">set</Tag>}
                </div>
                {missing.includes(s) && <p className="mt-1 text-sm text-muted">{s.without}</p>}
              </li>
            ))}
            {sha && <li><a href={`${REPO}/commit/${sha}`} target="_blank" rel="noreferrer" className="font-semibold text-brand hover:underline">View the live commit on GitHub</a></li>}
          </ul>
        </Card>
      </div>

      <div className="mb-3 mt-8 flex items-end justify-between gap-3">
        <h2 className="text-xl font-semibold">Latest failures</h2>
        <Link href="/admin/activity" className="font-semibold text-brand hover:underline">All activity →</Link>
      </div>
      <Table head={["When", "Business", "What", "Error"]} empty={failures.length === 0 && "Nothing has failed."}>
        {failures.slice(0, 5).map((f) => (
          <tr key={f.id}>
            <td className="whitespace-nowrap">{when(f.startedAt)}</td>
            <td>{f.orgName}</td>
            <td><Tag>{f.kind}</Tag></td>
            <td className="text-bad [overflow-wrap:anywhere]">{f.error ?? "—"}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
