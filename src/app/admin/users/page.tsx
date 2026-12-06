import { requireAdmin } from "@/server/auth";
import { isAdminEmail } from "@/server/admins";
import { adminUsers } from "@/server/stores/admin";
import { AdminHeader, Search, Table, Tag, when } from "@/components/admin";

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireAdmin();
  const q = ((await searchParams).q ?? "").trim();
  const rows = await adminUsers(q);
  return (
    <>
      <AdminHeader title="Users" line={`${rows.length} shown, newest first.`} action={<Search q={q} placeholder="Email or business name" />} />
      <Table head={["Email", "Business", "Role", "Joined"]} empty={rows.length === 0 && "No users match."}>
        {rows.map((u) => (
          <tr key={u.id}>
            <td className="[overflow-wrap:anywhere]">
              {u.email ?? "—"} {isAdminEmail(u.email) && <Tag tone="brand">admin</Tag>}
            </td>
            <td>{u.orgName ?? <span className="text-muted">Has not finished onboarding</span>}</td>
            <td>{u.role ? <Tag>{u.role}</Tag> : "—"}</td>
            <td className="whitespace-nowrap">{when(u.createdAt)}</td>
          </tr>
        ))}
      </Table>
    </>
  );
}
