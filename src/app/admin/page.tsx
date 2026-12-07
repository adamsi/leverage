import Link from "next/link";
import { requireAdmin } from "@/server/auth";
import { adminActivity, adminDaily, adminOverview } from "@/server/stores/admin";
import { getI18n } from "@/i18n/server";
import { AdminHeader, Stat, Table, Tag, when } from "@/components/admin";
import { Card } from "@/components/ui";

const REPO = "https://github.com/adamsi/leverage";

/** Settings the server can run without; the text says what is lost without each. */
const SETTINGS = ["OPENAI_API_KEY", "NEXT_PUBLIC_GMAIL_ENABLED", "SECRETS_KEY", "CRON_SECRET"] as const;

export default async function AdminOverviewPage() {
  await requireAdmin();
  const [o, daily, failures, { t, locale }] = await Promise.all([adminOverview(), adminDaily(), adminActivity(true), getI18n()]);
  const a = t.admin;
  const v = a.overview;
  const sha = process.env.VERCEL_GIT_COMMIT_SHA;
  const texts = o.aiTexts + o.templateTexts;
  const peak = Math.max(1, ...daily.map((d) => d.analyses));
  return (
    <>
      <AdminHeader title={a.nav.overview} line={v.line} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={v.businesses} value={o.businesses} hint={v.businessesHint(o.newBusinesses7d, o.realBusinesses)} />
        <Stat label={v.users} value={o.users} hint={v.usersHint(o.newUsers7d, o.pendingInvites)} />
        <Stat label={v.analyses} value={o.analyses7d} hint={v.analysesHint(o.analysesFailed7d, o.analysesRunning)} tone={o.analysesFailed7d ? "bad" : "neutral"} />
        <Stat label={v.imports} value={o.imports7d} hint={v.importsHint(o.importsFailed7d)} tone={o.importsFailed7d ? "bad" : "neutral"} />
        <Stat label={v.open} value={o.openOpportunities} hint={v.openHint} />
        <Stat label={v.implemented} value={o.implemented} hint={v.implementedHint} tone="good" />
        <Stat label={v.ai} value={texts ? `${Math.round((o.aiTexts / texts) * 100)}%` : a.none} hint={v.aiHint(o.aiTexts, o.templateTexts)} />
        <Stat label={v.version} value={sha ? sha.slice(0, 7) : v.local} hint={process.env.VERCEL_GIT_COMMIT_MESSAGE?.split("\n")[0].slice(0, 60) ?? v.notDeployed} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <h2 className="text-xl font-semibold">{v.perDay}</h2>
          <p className="text-muted">{v.perDayLine}</p>
          <div dir="ltr" className="mt-5 flex h-36 items-end gap-1.5" role="img" aria-label={`${v.perDay}: ${daily.map((d) => `${d.day} ${d.analyses}`).join(", ")}`}>
            {daily.map((d) => (
              <div key={d.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={v.dayTitle(d.day, d.analyses, d.businesses)}>
                <span className="num text-xs text-muted">{d.analyses || ""}</span>
                <div className="w-full rounded-t-md bg-brand" style={{ height: `${Math.max(2, (d.analyses / peak) * 100)}%`, opacity: d.analyses ? 1 : 0.15 }} />
                <span className="num text-[0.65rem] text-muted">{d.day.slice(8)}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="text-xl font-semibold">{v.system}</h2>
          <ul className="mt-3 space-y-3 text-[0.95rem]">
            <li className="flex items-center justify-between gap-3"><span>{v.database}</span><Tag tone="succeeded">{v.connected}</Tag></li>
            {SETTINGS.map((name) => (
              <li key={name}>
                <div className="flex items-center justify-between gap-3">
                  <span dir="ltr" className="min-w-0 break-all font-mono text-sm">{name}</span>
                  {process.env[name] ? <Tag tone="succeeded">{v.set}</Tag> : <Tag tone="running">{v.notSet}</Tag>}
                </div>
                {!process.env[name] && <p className="mt-1 text-sm text-muted">{v.without[name]}</p>}
              </li>
            ))}
            {sha && <li><a href={`${REPO}/commit/${sha}`} target="_blank" rel="noreferrer" className="font-semibold text-brand hover:underline">{v.commit}</a></li>}
          </ul>
        </Card>
      </div>

      <div className="mb-3 mt-8 flex items-end justify-between gap-3">
        <h2 className="text-xl font-semibold">{v.failures}</h2>
        <Link href="/admin/activity" className="font-semibold text-brand hover:underline">{v.allActivity}</Link>
      </div>
      <Table head={[v.cols.when, v.cols.business, v.cols.what, v.cols.error]} empty={failures.length === 0 && v.noFailures}>
        {failures.slice(0, 5).map((f) => (
          <tr key={f.id}>
            <td className="whitespace-nowrap">{when(f.startedAt, locale)}</td>
            <td>{f.orgName}</td>
            <td><Tag>{a.kind[f.kind]}</Tag></td>
            <td dir="ltr" className="text-start text-bad [overflow-wrap:anywhere]">{f.error ?? a.none}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
