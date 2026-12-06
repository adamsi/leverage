"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CATEGORIES, type Category } from "@/domain/types";
import { commitImport, finishImports, previewImport, type Preview } from "@/server/actions/imports";
import type { RowError } from "@/integrations/file-import";
import { useI18n } from "@/i18n/client";
import { callAction } from "./call-action";
import { actionError, monthName } from "./format";
import { Button, Chip, MoreDetails, cx } from "./ui";

export interface GmailFile {
  messageId: string;
  attachmentId: string;
  fileName: string;
}

type Status = "waiting" | "reading" | "ready" | "attention" | "importing" | "done" | "failed";
interface Item {
  id: number;
  name: string;
  file?: File;
  gmail?: GmailFile;
  status: Status;
  category: Category | null;
  preview: Preview | null;
  mapping: Preview["mapping"];
  /** A failed step can be tried again; `failedAt` says which one. */
  error?: string;
  failedAt?: "read" | "import";
  done?: string;
}
type Progress = { text: string; done: number; total: number } | null;

const MAX_FILES = 12;
const MAX_BYTES = 4 * 1024 * 1024;
const TONE: Record<Status, string> = {
  waiting: "bg-surface text-muted",
  reading: "bg-brand/10 text-brand",
  importing: "bg-brand/10 text-brand",
  ready: "bg-good/10 text-good",
  done: "bg-good/10 text-good",
  attention: "bg-warn/10 text-warn",
  failed: "bg-bad/10 text-bad",
};

/**
 * Import several files in one go. Each file is read and its kind and columns are worked out
 * automatically; only files that can't be worked out ask for help. One button then imports
 * everything that is ready, with a progress bar. Also used for a single Gmail attachment.
 */
export function ImportQueue({ gmail }: { gmail?: GmailFile }) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const tx = t.app.importer;
  const nextId = useRef(1);
  const [items, setItems] = useState<Item[]>(() =>
    gmail ? [{ id: 0, name: gmail.fileName, gmail, status: "waiting", category: null, preview: null, mapping: {} }] : [],
  );
  const [open, setOpen] = useState<number | null>(null);
  const [progress, setProgress] = useState<Progress>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const busy = progress !== null;

  const patch = (id: number, p: Partial<Item>) => setItems((list) => list.map((it) => (it.id === id ? { ...it, ...p } : it)));
  const retrying = () => setNotice(tx.retrying);

  const form = (it: Item, category: Category | null, mapping?: Preview["mapping"]) => {
    const fd = new FormData();
    if (category) fd.set("category", category);
    if (it.file) fd.set("file", it.file);
    if (it.gmail) {
      fd.set("messageId", it.gmail.messageId);
      fd.set("attachmentId", it.gmail.attachmentId);
      fd.set("fileName", it.gmail.fileName);
    }
    if (mapping) fd.set("mapping", JSON.stringify(mapping));
    return fd;
  };

  /** Reads one file. Without a category the server works it out from the column names. */
  const read = async (it: Item, category: Category | null = null, mapping?: Preview["mapping"]) => {
    patch(it.id, { status: "reading", error: undefined });
    const res = await callAction(() => previewImport(form(it, category, mapping)), retrying);
    setNotice(null);
    if (!res.ok) return patch(it.id, { status: "failed", failedAt: "read", error: actionError(t, res.error) });
    const p = res.data;
    const ready = p.category !== null && p.errors.length === 0 && p.validRows > 0;
    patch(it.id, { status: ready ? "ready" : "attention", category: p.category, preview: p, mapping: p.mapping });
    if (!ready) setOpen((cur) => cur ?? it.id);
  };

  const readAll = async (list: Item[]) => {
    for (const [i, it] of list.entries()) {
      setProgress({ text: tx.progressReading(i + 1, list.length), done: i, total: list.length });
      await read(it);
    }
    setProgress(null);
  };

  // A Gmail attachment is read as soon as it is picked.
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !gmail) return;
    started.current = true;
    void readAll(items);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addFiles = (files: File[]) => {
    if (busy || files.length === 0) return;
    const room = MAX_FILES - items.length;
    setNotice(files.length > room ? tx.tooMany : null);
    const added: Item[] = files.slice(0, Math.max(0, room)).map((file) => {
      const base = { id: nextId.current++, name: file.name, file, category: null, preview: null, mapping: {} };
      return file.size > MAX_BYTES
        ? { ...base, status: "failed", error: t.app.errors.file_too_large }
        : { ...base, status: "waiting" };
    });
    setItems((list) => [...list, ...added]);
    void readAll(added.filter((it) => it.status === "waiting"));
  };

  const importOne = async (it: Item): Promise<boolean> => {
    patch(it.id, { status: "importing", error: undefined });
    const fd = form(it, it.category, it.mapping);
    fd.set("defer", "1");
    const res = await callAction(() => commitImport(fd), retrying);
    setNotice(null);
    if (!res.ok) {
      patch(it.id, { status: "failed", failedAt: "import", error: actionError(t, res.error) });
      return false;
    }
    patch(it.id, { status: "done", done: res.data.duplicate ? tx.duplicate : tx.imported(res.data.records) });
    return !res.data.duplicate;
  };

  const importAll = async (list: Item[]) => {
    setOpen(null);
    let changed = false;
    for (const [i, it] of list.entries()) {
      setProgress({ text: tx.progressImporting(i + 1, list.length), done: i, total: list.length + 1 });
      changed = (await importOne(it)) || changed;
    }
    if (changed) {
      setProgress({ text: tx.progressAnalyzing, done: list.length, total: list.length + 1 });
      await callAction(finishImports, retrying);
      setNotice(null);
    }
    setProgress(null);
    router.refresh();
  };

  const ready = items.filter((it) => it.status === "ready");
  const finished = items.some((it) => it.status === "done" || it.status === "failed");
  /** An earlier ready file of the same kind that covers some of the same months. */
  const overlaps = (it: Item) =>
    ready.find((o) => o.id < it.id && o.category === it.category && o.preview?.months && it.preview?.months
      && o.preview.months.first <= it.preview.months.last && it.preview.months.first <= o.preview.months.last);

  return (
    <div className="space-y-4">
      {!gmail && (
        <label
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles([...e.dataTransfer.files]); }}
          className={cx("block rounded-2xl border-2 border-dashed p-5 text-center transition sm:p-8", dragging ? "border-brand bg-brand/5" : "border-line bg-surface", busy && "opacity-60")}
        >
          {/* Visually hidden native input + our own translated button (the browser's "Choose File" text can't be translated). */}
          <input
            type="file"
            multiple
            accept=".csv,.xlsx"
            disabled={busy}
            onChange={(e) => { addFiles([...(e.target.files ?? [])]); e.target.value = ""; }}
            className="peer sr-only"
          />
          <span className="flex flex-wrap items-center justify-center gap-3 text-lg peer-focus-visible:[&>span]:ring-2 peer-focus-visible:[&>span]:ring-brand">
            {tx.drop}
            <span className="cursor-pointer rounded-full bg-ink px-5 py-2.5 font-semibold text-white">{tx.chooseFiles}</span>
          </span>
          <span className="mt-2 block text-sm text-muted">{tx.dropHint}</span>
        </label>
      )}

      {items.length > 0 && (
        <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
          {items.map((it) => {
            const p = it.preview;
            const other = it.status === "ready" ? overlaps(it) : undefined;
            return (
              <li key={it.id} data-file={it.name} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <bdi className="font-semibold [overflow-wrap:anywhere]">{it.name}</bdi>
                      <Chip className={TONE[it.status]}>{tx.status[it.status]}</Chip>
                    </div>
                    {it.status === "done" && <p className="mt-1 text-sm text-good">{it.done}</p>}
                    {it.status === "failed" && <p role="alert" className="mt-1 text-sm text-bad [overflow-wrap:anywhere]">{it.error}</p>}
                    {(it.status === "ready" || it.status === "importing") && p?.category && (
                      <p className="mt-1 text-sm text-ink-soft">
                        {tx.rowsOf(t.app.categories[p.category].label, p.validRows)}
                        {p.months && <> · {tx.monthsFound(monthName(p.months.first, locale), monthName(p.months.last, locale))}</>}
                      </p>
                    )}
                    {it.status === "attention" && <p className="mt-1 text-sm text-warn">{p?.category ? (p.errors.some((e) => e.row === 0) ? tx.needColumns : tx.ready(p.validRows, p.totalRows)) : tx.needKind}</p>}
                    {it.status === "ready" && p && p.replaces > 0 && <p className="mt-1 text-sm text-warn">{tx.replaces(p.replaces)}</p>}
                    {other && <p className="mt-1 text-sm text-warn">{tx.overlap(other.name)}</p>}
                  </div>
                  {!busy && (
                    <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium">
                      {it.status === "failed" && it.failedAt && (
                        <button type="button" className="text-brand underline" onClick={() => (it.failedAt === "read" ? readAll([it]) : importAll([it]))}>{tx.retry}</button>
                      )}
                      {(it.status === "ready" || it.status === "attention") && (
                        <button type="button" className="text-brand underline" aria-expanded={open === it.id} onClick={() => setOpen(open === it.id ? null : it.id)}>
                          {open === it.id ? tx.close : it.status === "ready" ? tx.review : tx.fix}
                        </button>
                      )}
                      {!gmail && <button type="button" className="text-muted underline hover:text-bad" onClick={() => setItems((list) => list.filter((x) => x.id !== it.id))}>{tx.remove}</button>}
                    </div>
                  )}
                </div>
                {open === it.id && !busy && p && (it.status === "ready" || it.status === "attention") && (
                  <Editor
                    preview={p}
                    mapping={it.mapping}
                    onMapping={(mapping) => patch(it.id, { mapping })}
                    onCheck={() => read(it, it.category, it.mapping)}
                    readCategory={(category) => read(it, category)}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}

      {progress && (
        <div role="status">
          <p className="mb-1 text-sm font-medium text-ink-soft">{notice ?? progress.text}</p>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.done}
            className="h-2.5 overflow-hidden rounded-full bg-surface"
          >
            <div className="h-full rounded-full bg-brand-gradient transition-[width] duration-500" style={{ width: `${Math.round(((progress.done + 0.5) / progress.total) * 100)}%` }} />
          </div>
        </div>
      )}
      {!progress && notice && <p role="alert" className="text-sm text-warn">{notice}</p>}

      {!busy && (ready.length > 0 || finished) && (
        <div className="flex flex-wrap items-center gap-3">
          {ready.length > 0 && <Button onClick={() => importAll(ready)}>{tx.importFiles(ready.length)}</Button>}
          {finished && !gmail && (
            <Button variant="ghost" onClick={() => setItems((list) => list.filter((it) => it.status !== "done" && it.status !== "failed"))}>{tx.clear}</Button>
          )}
        </div>
      )}

      {!gmail && (
        <MoreDetails label={tx.categoriesInfo}>
          <ul className="space-y-1">
            {CATEGORIES.map((c) => (
              <li key={c}>
                <strong className="font-semibold">{t.app.categories[c].label}:</strong> {t.app.categories[c].hint}.{" "}
                <a href={`/api/templates/${c}`} className="font-medium text-brand underline">{tx.template(t.app.categories[c].label)}</a>
              </li>
            ))}
          </ul>
        </MoreDetails>
      )}
    </div>
  );
}

/** Shown only when a file needs help, or when the person wants to check what was matched. */
function Editor({
  preview,
  mapping,
  onMapping,
  onCheck,
  readCategory,
}: {
  preview: Preview;
  mapping: Preview["mapping"];
  onMapping: (m: Preview["mapping"]) => void;
  onCheck: () => void;
  readCategory: (c: Category) => void;
}) {
  const { t } = useI18n();
  const tx = t.app.importer;
  const category = preview.category;
  const fieldLabel = (key: string) => (category ? (t.app.fields[category] as Record<string, string>)[key] : undefined) ?? key;
  const rowError = (e: RowError) => {
    const text =
      e.code === "missing_columns"
        ? tx.rowError.missing_columns(e.value.split(",").map(fieldLabel).join(tx.listSeparator))
        : tx.rowError[e.code](e.value);
    return e.row ? tx.rowPrefix(e.row, fieldLabel(e.field)) + text : text;
  };
  return (
    <div className="mt-4 space-y-4 rounded-2xl bg-surface p-4">
      <fieldset>
        <legend className="mb-2 font-semibold">{tx.kindTitle}</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => readCategory(c)}
              aria-pressed={category === c}
              className={cx("min-w-0 rounded-2xl border px-4 py-3 text-start font-semibold transition", category === c ? "border-brand bg-brand/5 ring-2 ring-brand/30" : "border-line bg-white hover:border-brand/40")}
            >
              {t.app.categories[c].label}
            </button>
          ))}
        </div>
      </fieldset>
      {category && (
        <>
          <p className="font-semibold">{tx.columnsTitle}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {preview.fields.map((fl) => (
              <label key={fl.key} className="block">
                <span className="mb-1 block text-sm font-medium">{fieldLabel(fl.key)}{fl.required && <span className="text-bad"> *</span>}</span>
                <select
                  value={mapping[fl.key] ?? ""}
                  onChange={(e) => onMapping({ ...mapping, [fl.key]: e.target.value === "" ? null : Number(e.target.value) })}
                  className="w-full rounded-xl border border-line bg-white px-3 py-2"
                >
                  <option value="">{fl.required ? tx.chooseColumn : tx.notInFile}</option>
                  {preview.headers.map((h, i) => <option key={`${h}-${i}`} value={i}>{h || tx.column(i + 1)}</option>)}
                </select>
              </label>
            ))}
          </div>
        </>
      )}
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-sm">
          <thead className="bg-surface"><tr>{preview.headers.map((h, i) => <th key={i} className="whitespace-nowrap px-3 py-2 text-start font-semibold">{h}</th>)}</tr></thead>
          <tbody>{preview.sample.map((r, i) => <tr key={i} className="border-t border-line">{preview.headers.map((_, j) => <td key={j} className="num whitespace-nowrap px-3 py-1.5">{r[j]}</td>)}</tr>)}</tbody>
        </table>
      </div>
      {category && (
        <>
          <p className={cx("font-medium", preview.errors.length ? "text-bad" : "text-good")}>{tx.ready(preview.validRows, preview.totalRows)}</p>
          {preview.replaces > 0 && <MoreDetails label={tx.replaces(preview.replaces)}><p>{tx.replacesMore}</p></MoreDetails>}
          {preview.errors.length > 0 && (
            <ul className="max-h-48 space-y-1 overflow-auto rounded-2xl bg-bad/5 p-4 text-sm text-bad">
              {preview.errors.map((e, i) => <li key={i}>{rowError(e)}</li>)}
            </ul>
          )}
          <Button variant="secondary" onClick={onCheck}>{tx.checkAgain}</Button>
        </>
      )}
    </div>
  );
}
