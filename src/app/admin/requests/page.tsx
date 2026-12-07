import { requireAdmin } from "@/server/auth";
import { adminRequests } from "@/server/stores/admin";
import { getI18n } from "@/i18n/server";
import { AdminHeader, Table, when } from "@/components/admin";

export default async function AdminRequestsPage() {
  await requireAdmin();
  const [rows, { t, locale }] = await Promise.all([adminRequests(), getI18n()]);
  const a = t.admin;
  const r = a.requests;
  return (
    <>
      <AdminHeader title={a.nav.requests} line={r.line(rows.length)} />
      <Table head={Object.values(r.cols)} empty={rows.length === 0 && r.empty}>
        {rows.map((row) => (
          <tr key={row.id}>
            <td className="whitespace-nowrap">{when(row.createdAt, locale)}</td>
            <td>{row.name}</td>
            <td>{row.company}</td>
            <td className="[overflow-wrap:anywhere]">
              <a href={`mailto:${row.email}`} className="text-brand hover:underline"><bdi dir="ltr">{row.email}</bdi></a>
            </td>
            <td className="whitespace-nowrap"><bdi dir="ltr">{row.phone ?? a.none}</bdi></td>
            <td className="[overflow-wrap:anywhere]"><bdi dir="ltr">{row.website ?? a.none}</bdi></td>
          </tr>
        ))}
      </Table>
    </>
  );
}
