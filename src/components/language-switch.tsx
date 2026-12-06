"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { setLocaleAction } from "@/i18n/actions";
import { useI18n } from "@/i18n/client";
import type { Locale } from "@/i18n/config";
import { cx } from "./ui";

/**
 * עברית / English dropdown (same pattern as Rulebell's LanguagePicker): flag + the current language's
 * name + chevron; the menu lists each language in its OWN language so someone who lands in the wrong one
 * can read their way out. Remembered in a cookie; same URLs for both languages.
 */
const LANGS: { value: Locale; label: string }[] = [
  { value: "he", label: "עברית" },
  { value: "en", label: "English" },
];

// Decorative flags (aria-hidden); the language name is the accessible label.
const FLAGS: Record<Locale, React.ReactNode> = {
  en: (
    <svg viewBox="0 0 22 14">
      <rect width="22" height="14" fill="#fff" />
      {[0, 4, 8, 12].map((y) => <rect key={y} y={y} width="22" height="2" fill="#d94b52" />)}
      <rect width="10" height="8" fill="#31558b" />
    </svg>
  ),
  he: (
    <svg viewBox="0 0 22 14">
      <rect width="22" height="14" fill="#fff" />
      <rect y="2" width="22" height="1.6" fill="#315ca8" />
      <rect y="10.4" width="22" height="1.6" fill="#315ca8" />
      <path d="M11 4.2 8.6 8h4.8L11 4.2Zm0 5.6L8.6 6h4.8L11 9.8Z" fill="none" stroke="#315ca8" strokeWidth=".7" />
    </svg>
  ),
};

const Flag = ({ locale }: { locale: Locale }) => (
  <span aria-hidden className="inline-block h-3.5 w-[22px] shrink-0 overflow-hidden rounded-[3px] ring-1 ring-black/10">
    {FLAGS[locale]}
  </span>
);

export function LanguageSwitch({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDivElement>(null);
  const active = LANGS.find((l) => l.value === locale) ?? LANGS[0];

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (e.target instanceof Node && !ref.current?.contains(e.target)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const choose = (next: Locale) => {
    setOpen(false);
    if (next === locale) return;
    start(async () => {
      // On a bad connection the language simply stays as it was.
      await setLocaleAction(next).then(() => router.refresh(), () => {});
    });
  };

  const dark = tone === "dark";
  return (
    <div ref={ref} className={cx("relative", className)}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${t.common.language}: ${active.label}`}
        disabled={pending}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold transition disabled:opacity-60",
          dark ? "border-white/25 text-white hover:bg-white/10" : "border-line bg-white text-ink-soft hover:border-ink/30",
        )}
      >
        <Flag locale={active.value} />
        <span lang={active.value}>{active.label}</span>
        <svg viewBox="0 0 24 24" aria-hidden className={cx("h-3.5 w-3.5 transition", open && "rotate-180")}>
          <path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div
          role="menu"
          aria-label={t.common.chooseLanguage}
          className="absolute end-0 top-full z-50 mt-2 min-w-40 animate-[fadeUp_.15s_ease-out] rounded-2xl border border-line bg-white p-1.5 text-ink shadow-[var(--shadow-lift)]"
        >
          {LANGS.map((l) => {
            const selected = l.value === locale;
            return (
              <button
                key={l.value}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                lang={l.value}
                onClick={() => choose(l.value)}
                className={cx(
                  "flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-start text-sm font-medium transition hover:bg-surface",
                  selected && "bg-surface",
                )}
              >
                <Flag locale={l.value} />
                <span className="flex-1">{l.label}</span>
                <svg viewBox="0 0 24 24" aria-hidden className={cx("h-4 w-4 text-brand", !selected && "invisible")}>
                  <path d="m5 12 5 5 9-10" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
