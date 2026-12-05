"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { CATEGORY_INFO, type Category } from "@/domain/types";
import { commitImport, previewImport, type Preview } from "@/server/actions/imports";
import { Button, cx } from "./ui";

export type ImportSource = { type: "file" } | { type: "gmail"; messageId: string; attachmentId: string; fileName: string };

/** One flow for uploads and Gmail attachments: choose category → check column mapping → import. */
export function ImportWizard({ source, onDone }: { source: ImportSource; onDone?: () => void }) {
  const router = useRouter();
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
      if (!res.ok) return setError(res.error.message);
      setPreview(res.data);
      setMapping(res.data.mapping);
    });

  const commit = () =>
    start(async () => {
      setError(null);
      const res = await commitImport(form(true));
      if (!res.ok) return setError(res.error.message);
      setDone(res.data.duplicate ? "This file was already imported. Nothing changed." : `Imported ${res.data.records} rows.`);
      router.refresh();
      onDone?.();
    });

  if (done)
    return (
      <div role="status" className="rounded-2xl border border-good/30 bg-good/5 p-5">
        <p className="text-lg font-semibold text-good">{done}</p>
        <Button variant="secondary" className="mt-3" onClick={() => { setDone(null); setPreview(null); setFile(null); setCategory(null); }}>
          Import another file
        </Button>
      </div>
    );

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-2 font-semibold">1. What&apos;s in this file?</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(CATEGORY_INFO) as Category[]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => { setCategory(c); setPreview(null); }}
              aria-pressed={category === c}
              className={cx("rounded-2xl border p-4 text-left transition", category === c ? "border-brand bg-brand/5 ring-2 ring-brand/30" : "border-line bg-white hover:border-brand/40")}
            >
              <span className="block font-semibold">{CATEGORY_INFO[c].label}</span>
              <span className="text-sm text-muted">{CATEGORY_INFO[c].hint}</span>
            </button>
          ))}
        </div>
        {category && (
          <a href={`/api/templates/${category}`} className="mt-2 inline-block text-sm font-medium text-brand underline">
            Download the {CATEGORY_INFO[category].label.toLowerCase()} template (CSV)
          </a>
        )}
      </fieldset>

      {source.type === "file" ? (
        <label className="block">
          <span className="mb-2 block font-semibold">2. Choose a file (.csv or .xlsx, up to 4 MB)</span>
          <input
            type="file"
            accept=".csv,.xlsx"
            onChange={(e) => { setFile(e.target.files?.[0] ?? null); setPreview(null); }}
            className="block w-full rounded-2xl border border-dashed border-line bg-surface p-4 file:mr-4 file:rounded-full file:border-0 file:bg-ink file:px-4 file:py-2 file:font-semibold file:text-white"
          />
        </label>
      ) : (
        <p className="font-semibold">2. Attachment: <span className="font-normal">{source.fileName}</span></p>
      )}

      {!preview && (
        <Button disabled={!category || (source.type === "file" && !file) || pending} onClick={() => check(false)}>
          {pending ? "Reading…" : "Check the file"}
        </Button>
      )}

      {preview && (
        <div className="space-y-4">
          <p className="font-semibold">3. Match your columns</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {preview.fields.map((fl) => (
              <label key={fl.key} className="block">
                <span className="mb-1 block text-sm font-medium">{fl.label}{fl.required && <span className="text-bad"> *</span>}</span>
                <select
                  value={mapping[fl.key] ?? ""}
                  onChange={(e) => setMapping({ ...mapping, [fl.key]: e.target.value === "" ? null : Number(e.target.value) })}
                  className="w-full rounded-xl border border-line bg-white px-3 py-2"
                >
                  <option value="">{fl.required ? "— choose a column —" : "— not in file —"}</option>
                  {preview.headers.map((h, i) => <option key={`${h}-${i}`} value={i}>{h || `Column ${i + 1}`}</option>)}
                </select>
              </label>
            ))}
          </div>
          <div className="overflow-x-auto rounded-2xl border border-line">
            <table className="w-full text-sm">
              <thead className="bg-surface"><tr>{preview.headers.map((h, i) => <th key={i} className="whitespace-nowrap px-3 py-2 text-left font-semibold">{h}</th>)}</tr></thead>
              <tbody>{preview.sample.map((r, i) => <tr key={i} className="border-t border-line">{preview.headers.map((_, j) => <td key={j} className="num whitespace-nowrap px-3 py-1.5">{r[j]}</td>)}</tr>)}</tbody>
            </table>
          </div>
          <p className={cx("font-medium", preview.errors.length ? "text-bad" : "text-good")}>
            {preview.validRows} of {preview.totalRows} rows are ready.
          </p>
          {preview.errors.length > 0 && (
            <ul className="max-h-48 space-y-1 overflow-auto rounded-2xl bg-bad/5 p-4 text-sm text-bad">
              {preview.errors.map((e, i) => <li key={i}>{e.row ? `Row ${e.row}, ${e.field}: ` : ""}{e.message}</li>)}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={pending} onClick={() => check(true)}>Check again</Button>
            <Button disabled={pending || preview.errors.length > 0 || preview.validRows === 0} onClick={commit}>
              {pending ? "Importing…" : `Import ${preview.validRows} rows`}
            </Button>
          </div>
        </div>
      )}
      {error && <p role="alert" className="text-bad">{error}</p>}
    </div>
  );
}
