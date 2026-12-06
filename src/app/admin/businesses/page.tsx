import { requireAdmin } from "@/server/auth";
import { adminBusinesses } from "@/server/stores/admin";
import { formatMoney } from "@/domain/money";
import { AdminHeader, Search, Table, Tag, when } from "@/components/admin";

export default async function AdminBusinessesPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = ((await searchParams).q ?? "").trim();
  const rows = await adminBusinesses(q);
  return (
    <>
      <AdminHeader title="Businesses" line={`${rows.length} shown, newest first.`} action={<Search q={q} placeholder="Business name or email" />} />
      <Table head={["Business", "Owner", "Data", "People", "Open opportunities", "Last analysis", "Created"]} empty={rows.length === 0 && "No businesses match."}>
        {rows.map((b) => (
          <tr key={b.id}>
            <td>
              <p className="font-semibold">{b.name}</p>
              <p className="text-sm text-muted">{b.industryProfile.replace(/_/g, " ")} · {b.currency}</p>
            </td>
            <td className="[overflow-wrap:anywhere]">{b.ownerEmail ?? "—"}</td>
            <td>
              <Tag tone={b.dataMode === "real" ? "brand" : "neutral"}>{b.dataMode === "real" ? "own data" : "demo"}</Tag>
              {b.sources > 0 && <p className="mt-1 text-sm text-muted">{b.sources} sources</p>}
            </td>
            <td className="num">{b.members}</td>
            <td className="num whitespace-nowrap">
              {b.openOpportunities}
              {b.openImpactMonthly > 0 && <span className="text-muted"> · {formatMoney(b.openImpactMonthly, b.currency, { compact: true })}/mo</span>}
            </td>
            <td className="whitespace-nowrap">
              {when(b.lastAnalysisAt)}
              {b.lastAnalysisStatus && b.lastAnalysisStatus !== "succeeded" && <> <Tag tone={b.lastAnalysisStatus === "failed" ? "failed" : "running"}>{b.lastAnalysisStatus}</Tag></>}
            </td>
            <td className="whitespace-nowrap">{when(b.createdAt)}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
