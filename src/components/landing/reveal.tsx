"use client";

import { useEffect } from "react";
import { useI18n } from "@/i18n/client";

/** Marks every [data-reveal] element with data-in once it scrolls into view; CSS in globals.css does the animating. */
export function RevealObserver() {
  const { locale } = useI18n();
  // Runs again after a language switch, so anything the switch drew afresh is revealed too.
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>("[data-reveal]:not([data-in])");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      els.forEach((el) => (el.dataset.in = ""));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          (entry.target as HTMLElement).dataset.in = "";
          io.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.15 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [locale]);
  return null;
}
