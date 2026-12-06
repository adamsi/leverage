import { requireAdmin } from "@/server/auth";
import { CATEGORIES, type Category } from "@/domain/types";
import { lastCompleteMonth } from "@/domain/results";
import { checkExample, exampleCategories, exampleTable, getExample, tableCsv, tableXlsx } from "@/integrations/examples";

const TYPES = {
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  json: "application/json; charset=utf-8",
};

/** Admin only. `sales.csv`, `sales.xlsx` (same for the other files) or `analysis.json` of one example business. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; file: string }> }) {
  await requireAdmin();
  const { id, file } = await params;
  const ex = getExample(id);
  const [name, ext] = file.split(".");
  if (!ex) return new Response("Not found", { status: 404 });
  const month = lastCompleteMonth(new Date());
  let body: string | Buffer;
  if (file === "analysis.json") {
    const { files, result } = await checkExample(ex, month);
    body = JSON.stringify({ business: { id: ex.id, name: ex.name, profile: ex.profile, currency: ex.currency }, dataUpTo: month, files, ...result }, null, 1);
  } else if (CATEGORIES.includes(name as Category) && exampleCategories(ex).includes(name as Category) && (ext === "csv" || ext === "xlsx")) {
    const table = exampleTable(ex, name as Category, month);
    body = ext === "csv" ? tableCsv(table) : await tableXlsx(name as Category, table);
  } else return new Response("Not found", { status: 404 });
  console.info(JSON.stringify({ event: "admin_download", example: ex.id, file }));
  return new Response(body as BodyInit, {
    headers: { "Content-Type": TYPES[ext as keyof typeof TYPES], "Content-Disposition": `attachment; filename="${ex.id}-${file}"`, "Cache-Control": "no-store" },
  });
}
