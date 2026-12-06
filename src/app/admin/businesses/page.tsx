import { requireAdmin } from "@/server/auth";
import { adminBusinesses } from "@/server/stores/admin";
import { formatMoney } from "@/domain/money";
import type { ProfileId } from "@/engine/profiles";
import { getI18n } from "@/i18n/server";
import { AdminHeader, Search, Table, Tag, when } from "@/components/admin";

export default async function AdminBusinessesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = ((await searchParams).q ?? "").trim();
  const [rows, { t, locale }] = await Promise.all([adminBusinesses(q), getI18n()]);
  const a = t.admin;
  const b = a.businesses;
  return (
    <>
      <AdminHeader title={a.nav.businesses} line={b.line(rows.length)} action={<Search q={q} placeholder={b.search} label={a.search} />} />
      <Table head={Object.values(b.cols)} empty={rows.length === 0 && b.empty}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td>
              <p className="font-semibold">{r.name}</p>
              <p className="text-sm text-muted">{t.common.profile[r.industryProfile as ProfileId] ?? r.industryProfile} · {r.currency}</p>
            </td>
            <td dir="ltr" className="text-start [overflow-wrap:anywhere]">{r.ownerEmail ?? a.none}</td>
            <td>
              <Tag tone={r.dataMode === "real" ? "brand" : "neutral"}>{r.dataMode === "real" ? b.own : b.demo}</Tag>
              {r.sources > 0 && <p className="mt-1 text-sm text-muted">{b.sources(r.sources)}</p>}
            </td>
            <td className="num">{r.members}</td>
            <td className="num whitespace-nowrap">
              {r.openOpportunities}
              {r.openImpactMonthly > 0 && <span className="text-muted"> · <bdi>{formatMoney(r.openImpactMonthly, r.currency, { compact: true })}</bdi>{b.perMonth}</span>}
            </td>
            <td className="whitespace-nowrap">
              {when(r.lastAnalysisAt, locale)}
              {(r.lastAnalysisStatus === "failed" || r.lastAnalysisStatus === "running") && <> <Tag tone={r.lastAnalysisStatus}>{a.status[r.lastAnalysisStatus]}</Tag></>}
            </td>
            <td className="whitespace-nowrap">{when(r.createdAt, locale)}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
