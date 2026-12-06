import { requireAdmin } from "@/server/auth";
import { isAdminEmail } from "@/server/admins";
import { adminUsers } from "@/server/stores/admin";
import { getI18n } from "@/i18n/server";
import { AdminHeader, Search, Table, Tag, when } from "@/components/admin";

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = ((await searchParams).q ?? "").trim();
  const [rows, { t, locale }] = await Promise.all([adminUsers(q), getI18n()]);
  const a = t.admin;
  const u = a.users;
  return (
    <>
      <AdminHeader title={a.nav.users} line={u.line(rows.length)} action={<Search q={q} placeholder={u.search} label={a.search} />} />
      <Table head={Object.values(u.cols)} empty={rows.length === 0 && u.empty}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td className="[overflow-wrap:anywhere]">
              <bdi dir="ltr">{r.email ?? a.none}</bdi> {isAdminEmail(r.email) && <Tag tone="brand">{u.admin}</Tag>}
            </td>
            <td>{r.orgName ?? <span className="text-muted">{u.noBusiness}</span>}</td>
            <td>{r.role ? <Tag>{t.app.team.roles[r.role]}</Tag> : a.none}</td>
            <td className="whitespace-nowrap">{when(r.createdAt, locale)}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
