"use server";
import { revalidatePath } from "next/cache";
import { CATEGORIES, type Category } from "@/domain/types";
import { FIELDS, ImportError, parseFile, suggestMapping, validateRows, type Mapping, type RowError } from "@/integrations/file-import";
import { requireContext } from "../auth";
import { importTable } from "../services/sources";
import { runAnalysis } from "../services/analysis";
import { fetchAttachment, gmailConfigured, googleToken, listAttachments, type GmailAttachment } from "../services/gmail";
import { fail, ok, type ActionResult } from "./result";

const MAX_BYTES = 4 * 1024 * 1024;

/** Reads the file from the form: an uploaded file, or a Gmail attachment reference. */
async function readInput(fd: FormData, clerkUserId: string) {
  const category = String(fd.get("category")) as Category;
  if (!CATEGORIES.includes(category)) throw new ImportError("invalid_input", "Choose what kind of data this is.");
  const messageId = fd.get("messageId");
  if (messageId) {
    const token = await googleToken(clerkUserId);
    if (!token) throw new ImportError("gmail_not_connected", "Connect Gmail first.");
    const bytes = await fetchAttachment(token, String(messageId), String(fd.get("attachmentId")));
    return { category, kind: "gmail" as const, name: String(fd.get("fileName")), bytes };
  }
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) throw new ImportError("invalid_input", "Choose a file to upload.");
  if (file.size > MAX_BYTES) throw new ImportError("file_too_large", "Files can be up to 4 MB.");
  return { category, kind: "upload" as const, name: file.name, bytes: Buffer.from(await file.arrayBuffer()) };
}

export interface Preview {
  headers: string[];
  mapping: Mapping;
  fields: { key: string; label: string; required: boolean }[];
  sample: string[][];
  totalRows: number;
  validRows: number;
  errors: RowError[];
}

export async function previewImport(fd: FormData): Promise<ActionResult<Preview>> {
  const { clerkUserId } = await requireContext();
  try {
    const input = await readInput(fd, clerkUserId);
    const table = await parseFile(input.name, input.bytes);
    const given = fd.get("mapping");
    const mapping: Mapping = given ? JSON.parse(String(given)) : suggestMapping(input.category, table.headers);
    const { records, errors } = validateRows(input.category, table, mapping);
    return ok({
      headers: table.headers,
      mapping,
      fields: FIELDS[input.category].map(({ key, label, required }) => ({ key, label, required })),
      sample: table.rows.slice(0, 5),
      totalRows: table.rows.length,
      validRows: records.length,
      errors,
    });
  } catch (err) {
    return err instanceof ImportError ? fail(err.code, err.message) : fail("preview_failed", "We couldn't read that file.");
  }
}

export async function commitImport(fd: FormData): Promise<ActionResult<{ records: number; duplicate: boolean }>> {
  const { org, clerkUserId } = await requireContext();
  try {
    const input = await readInput(fd, clerkUserId);
    const table = await parseFile(input.name, input.bytes);
    const mapping: Mapping = JSON.parse(String(fd.get("mapping") ?? "{}"));
    const res = await importTable(org, input.kind, input.category, { name: input.name, bytes: input.bytes }, table, mapping);
    if (res.ok && !res.duplicate && org.dataMode === "real") await runAnalysis(org);
    revalidatePath("/", "layout");
    return res.ok ? ok({ records: res.records, duplicate: res.duplicate }) : fail(res.code, res.message);
  } catch (err) {
    return err instanceof ImportError ? fail(err.code, err.message) : fail("import_failed", "We couldn't import that file.");
  }
}

export async function listGmailAction(): Promise<ActionResult<GmailAttachment[]>> {
  const { clerkUserId } = await requireContext();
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
