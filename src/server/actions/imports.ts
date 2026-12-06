"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { CATEGORIES, type Category } from "@/domain/types";
import { FIELDS, ImportError, detectCategory, parseFile, suggestMapping, validateRows, type Mapping, type RowError } from "@/integrations/file-import";
import { getLocale } from "@/i18n/server";
import { requireContext } from "../auth";
import { overLimit } from "../stores/analysis";
import { countRowsInMonths } from "../stores/data";
import { importTable } from "../services/sources";
import { runAnalysis } from "../services/analysis";
import { fetchAttachment, gmailConfigured, googleToken, listAttachments, type GmailAttachment } from "../services/gmail";
import { FORBIDDEN, TOO_MANY, fail, ok, type ActionResult } from "./result";

const MAX_BYTES = 4 * 1024 * 1024;
const MappingSchema = z.record(z.string().max(40), z.number().int().min(0).max(1000).nullable());
/** Dates like 01/10/2026 are day-first in Israel; the Hebrew UI is the best signal we have. */
const dayFirstDefault = async () => (await getLocale()) === "he";

/** Reads the file from the form: an uploaded file, or a Gmail attachment reference. The kind of data may be left out. */
async function readInput(fd: FormData, clerkUserId: string) {
  const given = String(fd.get("category") ?? "") as Category;
  const category = CATEGORIES.includes(given) ? given : null;
  const messageId = fd.get("messageId");
  if (messageId) {
    const token = await googleToken(clerkUserId);
    if (!token) throw new ImportError("gmail_not_connected", "Connect Gmail first.");
    const bytes = await fetchAttachment(token, String(messageId), String(fd.get("attachmentId")));
    if (bytes.length > MAX_BYTES) throw new ImportError("file_too_large", "Files can be up to 4 MB.");
    return { category, kind: "gmail" as const, name: String(fd.get("fileName")), bytes };
  }
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) throw new ImportError("no_file", "Choose a file to upload.");
  if (file.size > MAX_BYTES) throw new ImportError("file_too_large", "Files can be up to 4 MB.");
  return { category, kind: "upload" as const, name: file.name, bytes: Buffer.from(await file.arrayBuffer()) };
}

export interface Preview {
  /** The kind of data: what the person chose, else what the column names say, else null (they must choose). */
  category: Category | null;
  headers: string[];
  mapping: Mapping;
  fields: { key: string; required: boolean }[];
  sample: string[][];
  totalRows: number;
  validRows: number;
  errors: RowError[];
  /** First and last month found in the valid rows ("YYYY-MM"), so the user can check dates were read correctly. */
  months: { first: string; last: string } | null;
  /** Stored rows for those months that importing would replace. */
  replaces: number;
}

export async function previewImport(fd: FormData): Promise<ActionResult<Preview>> {
  const { org, role, clerkUserId } = await requireContext();
  if (role === "viewer") return FORBIDDEN;
  try {
    const input = await readInput(fd, clerkUserId);
    const table = await parseFile(input.name, input.bytes);
    const shape = { headers: table.headers, sample: table.rows.slice(0, 5), totalRows: table.rows.length };
    const category = input.category ?? detectCategory(table.headers);
    if (!category) return ok({ ...shape, category, mapping: {}, fields: [], validRows: 0, errors: [], months: null, replaces: 0 });
    const given = fd.get("mapping");
    const mapping: Mapping = given ? MappingSchema.parse(JSON.parse(String(given))) : suggestMapping(category, table.headers);
    const { records, errors } = validateRows(category, table, mapping, { dayFirst: await dayFirstDefault() });
    const months = [...new Set(records.map((r) => String(r.month)))].sort();
    return ok({
      ...shape,
      category,
      months: months.length ? { first: months[0], last: months.at(-1)! } : null,
      replaces: months.length ? await countRowsInMonths(org.id, input.kind, category, months) : 0,
      mapping,
      fields: FIELDS[category].map(({ key, required }) => ({ key, required })),
      validRows: records.length,
      errors,
    });
  } catch (err) {
    return err instanceof ImportError ? fail(err.code, err.message) : fail("preview_failed", "We couldn't read that file.");
  }
}

/** With `defer` set, the analysis is left to the caller: a batch of files is analyzed once, at the end. */
export async function commitImport(fd: FormData): Promise<ActionResult<{ records: number; duplicate: boolean }>> {
  const { org, role, clerkUserId } = await requireContext();
  if (role === "viewer") return FORBIDDEN;
  if (await overLimit(org.id)) return TOO_MANY;
  try {
    const input = await readInput(fd, clerkUserId);
    if (!input.category) throw new ImportError("no_category", "Choose what kind of data this is.");
    const table = await parseFile(input.name, input.bytes);
    const mapping: Mapping = MappingSchema.parse(JSON.parse(String(fd.get("mapping") ?? "{}")));
    const res = await importTable(org, input.kind, input.category, { name: input.name, bytes: input.bytes }, table, mapping, await dayFirstDefault());
    if (res.ok && !res.duplicate && org.dataMode === "real" && !fd.get("defer")) await runAnalysis(org);
    revalidatePath("/", "layout");
    return res.ok ? ok({ records: res.records, duplicate: res.duplicate }) : fail(res.code, res.message);
  } catch (err) {
    return err instanceof ImportError ? fail(err.code, err.message) : fail("import_failed", "We couldn't import that file.");
  }
}

export async function listGmailAction(): Promise<ActionResult<GmailAttachment[]>> {
  const { role, clerkUserId } = await requireContext();
  if (role === "viewer") return FORBIDDEN;
  if (!gmailConfigured()) return fail("gmail_setup_required", "Gmail needs a one-time setup by the app owner.");
  try {
    const token = await googleToken(clerkUserId);
    if (!token) return fail("gmail_not_connected", "Connect your Google account to read attachments.");
    return ok(await listAttachments(token));
  } catch (err) {
    console.error("[gmail] list failed:", (err as Error).message);
    return fail("gmail_failed", "Couldn't reach Gmail. Try reconnecting your Google account.");
  }
}

/** Run once after a batch of deferred imports: businesses on their own data get a fresh analysis. */
export async function finishImports(): Promise<ActionResult> {
  const { org, role } = await requireContext();
  if (role === "viewer") return FORBIDDEN;
  if (org.dataMode === "real") await runAnalysis(org);
  revalidatePath("/", "layout");
  return ok(null);
}
