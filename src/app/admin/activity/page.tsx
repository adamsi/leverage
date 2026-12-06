import Link from "next/link";
import { requireAdmin } from "@/server/auth";
import { adminActivity } from "@/server/stores/admin";
import { AdminHeader, Table, Tag, when } from "@/components/admin";
import { cx } from "@/components/ui";

export default async function AdminActivityPage({ searchParams }: { searchParams: Promise<{ failed?: string }> }) {
  await requireAdmin();
  const onlyFailed = (await searchParams).failed === "1";
  const rows = await adminActivity(onlyFailed);
  const tab = (href: string, label: string, active: boolean) => (
    <Link href={href} aria-current={active ? "page" : undefined} className={cx("rounded-full px-4 py-2 text-[0.95rem] font-semibold", active ? "bg-ink text-white" : "border border-line bg-white hover:bg-surface")}>{label}</Link>
  );
  return (
    <>
      <AdminHeader
        title="Activity"
        line="The latest 100 analysis runs and imports, with the real error customers never see."
        action={<div className="flex gap-2">{tab("/admin/activity", "All", !onlyFailed)}{tab("/admin/activity?failed=1", "Failed only", onlyFailed)}</div>}
      />
      <Table head={["When", "Business", "What", "Status", "Took", "Details"]} empty={rows.length === 0 && "Nothing here yet."}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td className="whitespace-nowrap">{when(r.startedAt)}</td>
            <td>{r.orgName}</td>
            <td><Tag tone={r.kind === "analysis" ? "brand" : "neutral"}>{r.kind}</Tag></td>
            <td><Tag tone={r.status}>{r.status}</Tag></td>
            <td className="num whitespace-nowrap">{r.seconds == null ? "—" : `${r.seconds.toFixed(1)} s`}</td>
            <td className="[overflow-wrap:anywhere]">
              {r.detail}
              {r.error && <p className="text-bad">{r.error}</p>}
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}
