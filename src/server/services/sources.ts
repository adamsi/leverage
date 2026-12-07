import "server-only";
import { createHash } from "node:crypto";
import { CATEGORIES, type Category } from "@/domain/types";
import { lastCompleteMonth } from "@/domain/results";
import type { ProfileId } from "@/engine/profiles";
import { generateSimulated } from "@/integrations/simulated";
import { validateRows, type Mapping, type Table } from "@/integrations/file-import";
import { addDomain, type Org } from "../stores/org";
import { ensureSource, fileAlreadyImported, finishRun, replaceFacts, startRun, type SourceKind } from "../stores/data";

const seedFor = (orgId: string) => parseInt(createHash("sha256").update(orgId).digest("hex").slice(0, 8), 16);

/** (Re)generate the simulated demo data for every category. Idempotent: replaces previous demo rows. */
export async function syncSimulated(org: Org): Promise<{ ok: boolean; error?: string }> {
  const data = generateSimulated(org.industryProfile as ProfileId, seedFor(org.id), lastCompleteMonth(new Date()));
  let error: string | undefined;
  for (const category of CATEGORIES) {
    const sourceId = await ensureSource(org.id, "simulated", category);
    const runId = await startRun(org.id, sourceId);
    try {
      const records = await replaceFacts(org.id, sourceId, category, data[category] as never[], { allMonths: true });
      await finishRun(org.id, runId, sourceId, { records });
    } catch (err) {
      error = (err as Error).message;
      await finishRun(org.id, runId, sourceId, { error });
    }
  }
  return { ok: !error, error };
}

export type ImportResult =
  | { ok: true; records: number; duplicate: boolean }
  | { ok: false; code: string; message: string; errors?: ReturnType<typeof validateRows>["errors"] };

/** Import a parsed file (upload or Gmail attachment). Same pipeline, same validation. */
export async function importTable(
  org: Org,
  kind: Exclude<SourceKind, "simulated">,
  category: Category,
  file: { name: string; bytes: Buffer },
  table: Table,
  mapping: Mapping,
  dayFirst = false,
): Promise<ImportResult> {
  const { records, errors } = validateRows(category, table, mapping, { dayFirst });
  if (errors.length > 0) return { ok: false, code: "invalid_rows", message: "Some rows need fixing before import.", errors };
  if (records.length === 0) return { ok: false, code: "no_rows", message: "No rows to import." };

  const hash = createHash("sha256").update(category).update(file.bytes).update(JSON.stringify(mapping)).update(String(dayFirst)).digest("hex");
  const sourceId = await ensureSource(org.id, kind, category);
  if (await fileAlreadyImported(org.id, sourceId, hash)) return { ok: true, records: 0, duplicate: true };

  const runId = await startRun(org.id, sourceId, { name: file.name, hash });
  try {
    const n = await replaceFacts(org.id, sourceId, category, records);
    await finishRun(org.id, runId, sourceId, { records: n });
    await addDomain(org.id, category);
    console.info(JSON.stringify({ event: "import", org: org.id, run: runId, kind, category, records: n }));
    return { ok: true, records: n, duplicate: false };
  } catch (err) {
    const error = (err as Error).message;
    console.error(JSON.stringify({ event: "import", org: org.id, run: runId, kind, category, outcome: "failed", error }));
    await finishRun(org.id, runId, sourceId, { error });
    return { ok: false, code: "import_failed", message: "We couldn't import that file." };
  }
}
