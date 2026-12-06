import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/server/auth";
import { lastCompleteMonth } from "@/domain/results";
import { formatMoney, formatQuantity } from "@/domain/money";
import { templateNarrative } from "@/ai/templates";
import { checkExample, exampleTable, getExample } from "@/integrations/examples";
import { AdminHeader, Stat, Table, Tag } from "@/components/admin";
import { Card, MoreDetails } from "@/components/ui";

const PREVIEW_ROWS = 6;

export default async function AdminExamplePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const ex = getExample((await params).id);
  if (!ex) notFound();
  const month = lastCompleteMonth(new Date());
  // The check runs on every visit: each file goes through the real import steps, then the real analysis.
  const { files, result } = await checkExample(ex, month);
  const csvFiles = files.filter((f) => f.format === "csv");
  const allOk = files.every((f) => f.errors.length === 0 && f.accepted === f.rows);
  const link = (file: string, label: string) => (
    <a href={`/api/admin/examples/${ex.id}/${file}`} download className="font-semibold text-brand hover:underline">{label}</a>
  );
  return (
    <>
      <p className="mb-3"><Link href="/admin/examples" className="font-semibold text-brand hover:underline">← Example businesses</Link></p>
      <AdminHeader title={ex.name} line={ex.description} action={link("analysis.json", "Download the analysis (JSON)")} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="File check" value={allOk ? "Passed" : "Problems"} tone={allOk ? "good" : "bad"} hint={`${files.length} files read as CSV and Excel`} />
        <Stat label="Revenue, last month" value={formatMoney(result.metrics.revenue, ex.currency, { compact: true })} hint={`Data up to ${month}`} />
        <Stat label="Operating profit" value={formatMoney(result.metrics.operatingProfit, ex.currency, { compact: true })} hint={`${(result.metrics.margin * 100).toFixed(1)}% margin`} />
        <Stat label="Findings" value={result.findings.length} hint={`${formatMoney(result.findings.reduce((s, f) => s + f.impact.monthly, 0), ex.currency, { compact: true })} a month estimated`} />
      </div>

      <h2 className="mb-3 mt-8 text-xl font-semibold">Files</h2>
      <Table head={["File", "Rows", "Months", "CSV check", "Excel check", "Download"]}>
        {csvFiles.map((f) => {
          const xlsx = files.find((x) => x.category === f.category && x.format === "xlsx")!;
          return (
            <tr key={f.category}>
              <td className="font-semibold capitalize">{f.category}</td>
              <td className="num">{f.rows}</td>
              <td className="num">{f.months}</td>
              {[f, xlsx].map((c) => (
                <td key={c.format}>
                  {c.errors.length === 0 && c.accepted === c.rows ? <Tag tone="succeeded">✓ {c.accepted} rows accepted</Tag> : <Tag tone="failed">{c.errors.length} problems</Tag>}
                </td>
              ))}
              <td className="whitespace-nowrap">{link(`${f.category}.csv`, "CSV")} · {link(`${f.category}.xlsx`, "Excel")}</td>
            </tr>
          );
        })}
      </Table>

      <h2 className="mb-3 mt-8 text-xl font-semibold">What the analysis finds</h2>
      <Table head={["Finding", "Main result", "Estimate per month", "Confidence"]} empty={result.findings.length === 0 && "No findings."}>
        {result.findings.map((f) => (
          <tr key={f.key}>
            <td>
              <p className="font-semibold">{templateNarrative(f, ex.currency, "en").title}</p>
              <p className="text-sm text-muted">{f.analyzer.replace(/_/g, " ")}</p>
            </td>
            <td className="num whitespace-nowrap">{formatQuantity(f.headline, ex.currency)}</td>
            <td className="num whitespace-nowrap">{f.impact.monthly > 0 ? formatMoney(f.impact.monthly, ex.currency) : <span className="text-muted">No money estimate</span>}</td>
            <td><Tag>{f.confidence.level} · {f.confidence.score}</Tag></td>
          </tr>
        ))}
      </Table>

      <h2 className="mb-3 mt-8 text-xl font-semibold">Look inside the files</h2>
      <div className="space-y-3">
        {csvFiles.map((f) => {
          const t = exampleTable(ex, f.category, month);
          return (
            <Card key={f.category} className="p-5">
              <MoreDetails label={`${f.category}: first ${PREVIEW_ROWS} of ${f.rows} rows`}>
                <div className="mt-3 overflow-x-auto">
                  <table className="num w-full text-sm">
                    <thead><tr>{t.headers.map((h) => <th key={h} scope="col" className="whitespace-nowrap border-b border-line px-2 py-1.5 text-start font-mono font-semibold">{h}</th>)}</tr></thead>
                    <tbody>{t.rows.slice(0, PREVIEW_ROWS).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="whitespace-nowrap px-2 py-1.5">{c}</td>)}</tr>)}</tbody>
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
