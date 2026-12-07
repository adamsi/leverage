import Link from "next/link";
import { requireAdmin } from "@/server/auth";
import { adminActivity } from "@/server/stores/admin";
import { getI18n } from "@/i18n/server";
import { AdminHeader, Table, Tag, when } from "@/components/admin";
import { cx } from "@/components/ui";

export default async function AdminActivityPage({ searchParams }: { searchParams: Promise<{ failed?: string }> }) {
  await requireAdmin();
  const onlyFailed = (await searchParams).failed === "1";
  const [rows, { t, locale }] = await Promise.all([adminActivity(onlyFailed), getI18n()]);
  const a = t.admin;
  const v = a.activity;
  const tab = (href: string, label: string, active: boolean) => (
    <Link href={href} aria-current={active ? "page" : undefined} className={cx("rounded-full px-4 py-2 text-[0.95rem] font-semibold", active ? "bg-ink text-white" : "border border-line bg-white hover:bg-surface")}>{label}</Link>
  );
  return (
    <>
      <AdminHeader
        title={a.nav.activity}
        line={v.line}
        action={<div className="flex gap-2">{tab("/admin/activity", v.all, !onlyFailed)}{tab("/admin/activity?failed=1", v.failedOnly, onlyFailed)}</div>}
      />
      <Table head={Object.values(v.cols)} empty={rows.length === 0 && v.empty}>
        {rows.map((r) => (
          <tr key={r.id}>
            <td className="whitespace-nowrap">{when(r.startedAt, locale)}</td>
            <td>{r.orgName}</td>
            <td><Tag tone={r.kind === "import" ? "neutral" : "brand"}>{a.kind[r.kind]}</Tag></td>
            <td><Tag tone={r.status}>{a.status[r.status]}</Tag></td>
            <td className="num whitespace-nowrap">{r.seconds == null ? a.none : v.seconds(r.seconds.toFixed(1))}</td>
            <td className="[overflow-wrap:anywhere]">
              {r.findings != null && v.findings(r.findings)}
              {r.category && [r.fileName ?? (r.sourceKind && v.source[r.sourceKind]), a.files[r.category], v.rows(r.records ?? 0)].join(" · ")}
              {r.kind === "job" && r.status === "succeeded" && v.rows(r.records ?? 0)}
              {r.error && <p dir="ltr" className="text-start text-bad">{r.error}</p>}
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}
