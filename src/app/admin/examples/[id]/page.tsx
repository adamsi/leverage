import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/auth";
import { lastCompleteMonth } from "@/domain/results";
import { formatMoney, formatQuantity } from "@/domain/money";
import { templateNarrative } from "@/ai/templates";
import { checkExample, exampleTable, getExample } from "@/integrations/examples";
import { getI18n } from "@/i18n/server";
import { AdminHeader, Stat, Table, Tag } from "@/components/admin";
import { Card, MoreDetails } from "@/components/ui";

const PREVIEW_ROWS = 6;

export default async function AdminExamplePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const ex = getExample((await params).id);
  if (!ex) notFound();
  const { t, locale } = await getI18n();
  const x = t.admin.examples;
  const month = lastCompleteMonth(new Date());
  // The check runs on every visit: each file goes through the real import steps, then the real analysis.
  const { files, result } = await checkExample(ex, month);
  const csvFiles = files.filter((f) => f.format === "csv");
  const allOk = files.every((f) => f.errors.length === 0 && f.accepted === f.rows);
  const money = (cents: number, compact = true) => formatMoney(cents, ex.currency, { compact });
  const link = (file: string, label: string) => (
    <a href={`/api/admin/examples/${ex.id}/${file}`} download className="font-semibold text-brand hover:underline">{label}</a>
  );
  return (
    <>
      <p className="mb-3"><Link href="/admin/examples" className="font-semibold text-brand hover:underline">{x.back}</Link></p>
      <AdminHeader title={ex.name} line={x.description[ex.id]} action={link("analysis.json", x.downloadAnalysis)} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label={x.check} value={allOk ? x.passed : x.problems} tone={allOk ? "good" : "bad"} hint={x.checkHint(files.length)} />
        <Stat label={x.revenue} value={money(result.metrics.revenue)} hint={x.dataUpTo(month)} />
        <Stat label={x.profit} value={money(result.metrics.operatingProfit)} hint={x.margin((result.metrics.margin * 100).toFixed(1))} />
        <Stat label={x.findings} value={result.findings.length} hint={x.findingsHint(money(result.findings.reduce((s, f) => s + f.impact.monthly, 0)))} />
      </div>

      <h2 className="mb-3 mt-8 text-xl font-semibold">{x.filesTitle}</h2>
      <Table head={Object.values(x.cols)}>
        {csvFiles.map((f) => {
          const xlsx = files.find((o) => o.category === f.category && o.format === "xlsx")!;
          return (
            <tr key={f.category}>
              <td className="font-semibold">{t.admin.files[f.category]}</td>
              <td className="num">{f.rows}</td>
              <td className="num">{f.months}</td>
              {[f, xlsx].map((c) => (
                <td key={c.format}>
                  {c.errors.length === 0 && c.accepted === c.rows ? <Tag tone="succeeded">{x.accepted(c.accepted)}</Tag> : <Tag tone="failed">{x.rowProblems(c.errors.length)}</Tag>}
                </td>
              ))}
              <td className="whitespace-nowrap">{link(`${f.category}.csv`, "CSV")} · {link(`${f.category}.xlsx`, x.excel)}</td>
            </tr>
          );
        })}
      </Table>

      <h2 className="mb-3 mt-8 text-xl font-semibold">{x.analysisTitle}</h2>
      <Table head={Object.values(x.findingCols)} empty={result.findings.length === 0 && x.noFindings}>
        {result.findings.map((f) => (
          <tr key={f.key}>
            <td>
              <p className="font-semibold">{templateNarrative(f, ex.currency, locale).title}</p>
              <p className="text-sm text-muted">{t.common.analyzer[f.analyzer]}</p>
            </td>
            <td className="num whitespace-nowrap"><bdi>{formatQuantity(f.headline, ex.currency, locale)}</bdi></td>
            <td className="num whitespace-nowrap">{f.impact.monthly > 0 ? <bdi>{money(f.impact.monthly, false)}</bdi> : <span className="text-muted">{t.common.noMoneyEstimate}</span>}</td>
            <td><Tag>{t.common.level[f.confidence.level]} · {f.confidence.score}</Tag></td>
          </tr>
        ))}
      </Table>

      <h2 className="mb-3 mt-8 text-xl font-semibold">{x.insideTitle}</h2>
      <div className="space-y-3">
        {csvFiles.map((f) => {
          const table = exampleTable(ex, f.category, month);
          return (
            <Card key={f.category} className="p-5">
              <MoreDetails label={x.preview(t.admin.files[f.category], PREVIEW_ROWS, f.rows)}>
                <div dir="ltr" className="mt-3 overflow-x-auto">
                  <table className="num w-full text-sm">
                    <thead><tr>{table.headers.map((h) => <th key={h} scope="col" className="whitespace-nowrap border-b border-line px-2 py-1.5 text-start font-mono font-semibold">{h}</th>)}</tr></thead>
                    <tbody>{table.rows.slice(0, PREVIEW_ROWS).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="whitespace-nowrap px-2 py-1.5">{c}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              </MoreDetails>
            </Card>
          );
        })}
      </div>
    </>
  );
}
