"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLocaleAction } from "@/i18n/actions";
import { useI18n } from "@/i18n/client";
import { cx } from "./ui";

/** עברית / English toggle. Remembered in a cookie; same URLs for both languages. */
export function LanguageSwitch({ className, tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      lang={locale === "he" ? "en" : "he"}
      aria-label={t.common.switchLabel}
      onClick={() =>
        start(async () => {
          await setLocaleAction(locale === "he" ? "en" : "he");
          router.refresh();
        })
      }
      className={cx(
        "rounded-full border px-3.5 py-1.5 text-sm font-semibold transition disabled:opacity-60",
        tone === "dark" ? "border-white/25 text-white hover:bg-white/10" : "border-line bg-white text-ink-soft hover:border-ink/30",
        className,
      )}
    >
      {t.common.switchTo}
    </button>
  );
}
