"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CATEGORIES, type Category } from "@/domain/types";
import { commitImport, previewImport, type Preview } from "@/server/actions/imports";
import type { RowError } from "@/integrations/file-import";
import { useI18n } from "@/i18n/client";
import { actionError, monthName } from "./format";
import { Button, MoreDetails, cx } from "./ui";

export type ImportSource = { type: "file" } | { type: "gmail"; messageId: string; attachmentId: string; fileName: string };

/** One flow for uploads and Gmail attachments: choose category → check column mapping → import. */
export function ImportWizard({ source, onDone }: { source: ImportSource; onDone?: () => void }) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const tx = t.app.importer;
  const fieldLabel = (key: string) => (category ? (t.app.fields[category] as Record<string, string>)[key] : undefined) ?? key;
  const rowError = (e: RowError) => {
    const text =
      e.code === "missing_columns"
        ? tx.rowError.missing_columns(e.value.split(",").map(fieldLabel).join(tx.listSeparator))
        : tx.rowError[e.code](e.value);
    return e.row ? tx.rowPrefix(e.row, fieldLabel(e.field)) + text : text;
  };
  const [category, setCategory] = useState<Category | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [mapping, setMapping] = useState<Preview["mapping"]>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const form = (withMapping: boolean) => {
    const fd = new FormData();
    fd.set("category", category ?? "");
    if (source.type === "file" && file) fd.set("file", file);
    if (source.type === "gmail") {
      fd.set("messageId", source.messageId);
      fd.set("attachmentId", source.attachmentId);
      fd.set("fileName", source.fileName);
    }
    if (withMapping) fd.set("mapping", JSON.stringify(mapping));
    return fd;
  };

  const check = (withMapping: boolean) =>
    start(async () => {
      setError(null);
      const res = await previewImport(form(withMapping));
      if (!res.ok) return setError(actionError(t, res.error));
      setPreview(res.data);
      setMapping(res.data.mapping);
    });

  const commit = () =>
    start(async () => {
      setError(null);
      const res = await commitImport(form(true));
      if (!res.ok) return setError(actionError(t, res.error));
      setDone(res.data.duplicate ? tx.duplicate : tx.imported(res.data.records));
      router.refresh();
      onDone?.();
    });

  if (done)
    return (
      <div role="status" className="rounded-2xl border border-good/30 bg-good/5 p-5">
        <p className="text-lg font-semibold text-good">{done}</p>
        <Button variant="secondary" className="mt-3" onClick={() => { setDone(null); setPreview(null); setFile(null); setCategory(null); }}>
          {tx.another}
        </Button>
      </div>
    );

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-2 font-semibold">{tx.step1}</legend>
        <div className="grid grid-cols-2 gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => { setCategory(c); setPreview(null); }}
              aria-pressed={category === c}
              className={cx("min-w-0 rounded-2xl border px-4 py-3 text-start font-semibold transition", category === c ? "border-brand bg-brand/5 ring-2 ring-brand/30" : "border-line bg-white hover:border-brand/40")}
            >
              {t.app.categories[c].label}
            </button>
          ))}
        </div>
        <MoreDetails label={tx.categoriesInfo} className="mt-2">
          <ul className="space-y-1">
            {CATEGORIES.map((c) => (
              <li key={c}><strong className="font-semibold">{t.app.categories[c].label}:</strong> {t.app.categories[c].hint}</li>
            ))}
          </ul>
        </MoreDetails>
        {category && (
          <a href={`/api/templates/${category}`} className="mt-2 inline-block text-sm font-medium text-brand underline">
            {tx.template(t.app.categories[category].label)}
          </a>
        )}
      </fieldset>

      {source.type === "file" ? (
        <label className="block">
          <span className="mb-2 block font-semibold">{tx.step2File}</span>
          {/* Visually hidden native input + our own translated button (the browser's "Choose File" text can't be translated). */}
          <input
            type="file"
            accept=".csv,.xlsx"
            onChange={(e) => { setFile(e.target.files?.[0] ?? null); setPreview(null); }}
            className="peer sr-only"
          />
          <span className="flex min-w-0 flex-wrap items-center gap-3 rounded-2xl border border-dashed border-line bg-surface p-3 text-sm peer-focus-visible:ring-2 peer-focus-visible:ring-brand sm:p-4">
            <span className="cursor-pointer rounded-full bg-ink px-4 py-2 font-semibold text-white">{tx.chooseFile}</span>
            <span className="min-w-0 [overflow-wrap:anywhere] text-muted">{file?.name ?? tx.noFile}</span>
          </span>
        </label>
      ) : (
        <p className="font-semibold [overflow-wrap:anywhere]">{tx.step2Attachment} <bdi className="font-normal">{source.fileName}</bdi></p>
      )}

      {!preview && (
        <Button disabled={!category || (source.type === "file" && !file) || pending} onClick={() => check(false)}>
          {pending ? tx.reading : tx.check}
        </Button>
      )}

      {preview && (
        <div className="space-y-4">
          <p className="font-semibold">{tx.step3}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {preview.fields.map((fl) => (
              <label key={fl.key} className="block">
                <span className="mb-1 block text-sm font-medium">{fieldLabel(fl.key)}{fl.required && <span className="text-bad"> *</span>}</span>
                <select
                  value={mapping[fl.key] ?? ""}
                  onChange={(e) => setMapping({ ...mapping, [fl.key]: e.target.value === "" ? null : Number(e.target.value) })}
                  className="w-full rounded-xl border border-line bg-white px-3 py-2"
                >
                  <option value="">{fl.required ? tx.chooseColumn : tx.notInFile}</option>
                  {preview.headers.map((h, i) => <option key={`${h}-${i}`} value={i}>{h || tx.column(i + 1)}</option>)}
                </select>
              </label>
            ))}
          </div>
          <div className="overflow-x-auto rounded-2xl border border-line">
            <table className="w-full text-sm">
              <thead className="bg-surface"><tr>{preview.headers.map((h, i) => <th key={i} className="whitespace-nowrap px-3 py-2 text-start font-semibold">{h}</th>)}</tr></thead>
              <tbody>{preview.sample.map((r, i) => <tr key={i} className="border-t border-line">{preview.headers.map((_, j) => <td key={j} className="num whitespace-nowrap px-3 py-1.5">{r[j]}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <p className={cx("font-medium", preview.errors.length ? "text-bad" : "text-good")}>
            {tx.ready(preview.validRows, preview.totalRows)}
          </p>
          {preview.months && (
            <p className="text-ink-soft">{tx.monthsFound(monthName(preview.months.first, locale), monthName(preview.months.last, locale))}</p>
          )}
          {preview.replaces > 0 && (
            <div role="status" className="rounded-2xl border border-warn/40 bg-warn/5 p-4">
              <p className="font-medium text-warn">{tx.replaces(preview.replaces)}</p>
              <MoreDetails label={t.app.moreDetails} className="mt-1"><p>{tx.replacesMore}</p></MoreDetails>
            </div>
          )}
          {preview.errors.length > 0 && (
            <ul className="max-h-48 space-y-1 overflow-auto rounded-2xl bg-bad/5 p-4 text-sm text-bad">
              {preview.errors.map((e, i) => <li key={i}>{rowError(e)}</li>)}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => check(true)}>{tx.checkAgain}</Button>
            <Button disabled={pending || preview.errors.length > 0 || preview.validRows === 0} onClick={commit}>
              {pending ? tx.importing : tx.importRows(preview.validRows)}
            </Button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="text-bad [overflow-wrap:anywhere]">{error}</p>}
    </div>
  );
}
