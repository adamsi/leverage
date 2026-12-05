import { CATEGORIES, type Category } from "@/domain/types";
import { templateCsv } from "@/integrations/file-import";

export async function GET(_req: Request, { params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  if (!CATEGORIES.includes(category as Category)) return new Response("Unknown category", { status: 404 });
  return new Response(templateCsv(category as Category), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="leverage-${category}-template.csv"`,
    },
  });
}
