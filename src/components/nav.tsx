"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { UserButton } from "@clerk/nextjs";
import { useI18n } from "@/i18n/client";
import type { Role } from "@/server/stores/org";
import { LogoMark } from "./brand";
import { LanguageSwitch } from "./language-switch";
import { cx } from "./ui";

const LINKS: { href: string; key: "dashboard" | "opportunities" | "results" | "dataSources" | "settings"; icon: string }[] = [
  { href: "/dashboard", key: "dashboard", icon: "M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z" },
  { href: "/opportunities", key: "opportunities", icon: "M12 2 4 6v6c0 5 3.4 9.4 8 10 4.6-.6 8-5 8-10V6l-8-4Zm-1 14-4-4 1.4-1.4L11 13.2l4.6-4.6L17 10l-6 6Z" },
  { href: "/results", key: "results", icon: "M4 20h16v2H4v-2Zm2-8h3v6H6v-6Zm5-5h3v11h-3V7Zm5 3h3v8h-3v-8Z" },
  { href: "/data-sources", key: "dataSources", icon: "M12 3C7 3 4 4.8 4 7v10c0 2.2 3 4 8 4s8-1.8 8-4V7c0-2.2-3-4-8-4Zm0 2c4 0 6 1.3 6 2s-2 2-6 2-6-1.3-6-2 2-2 6-2Zm0 14c-4 0-6-1.3-6-2v-2.3c1.5.8 3.6 1.3 6 1.3s4.5-.5 6-1.3V17c0 .7-2 2-6 2Zm0-5c-4 0-6-1.3-6-2V9.7c1.5.8 3.6 1.3 6 1.3s4.5-.5 6-1.3V12c0 .7-2 2-6 2Z" },
  { href: "/settings", key: "settings", icon: "M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6-2-3.4-2.5 1a7.4 7.4 0 0 0-1.7-1L15 3.3h-4l-.4 2.7a7.4 7.4 0 0 0-1.7 1l-2.5-1-2 3.4L6.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6 2 3.4 2.5-1c.5.4 1.1.7 1.7 1l.4 2.7h4l.4-2.7c.6-.3 1.2-.6 1.7-1l2.5 1 2-3.4-2.3-1.6ZM13 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z" },
];

export function Nav({ orgName, role }: { orgName: string; role: Role }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const { t } = useI18n();
  const links = (
    <ul className="space-y-1.5">
      {LINKS.map((l) => {
        const active = path === l.href || path.startsWith(`${l.href}/`);
        return (
          <li key={l.href}>
            <Link
              href={l.href}
              onClick={() => setOpen(false)}
              aria-current={active ? "page" : undefined}
              className={cx(
                "flex items-center gap-3 rounded-2xl px-4 py-3 text-[1.05rem] font-medium transition",
                active ? "bg-white text-ink shadow-[var(--shadow-soft)]" : "text-ink-soft hover:bg-white/60",
              )}
            >
              <svg viewBox="0 0 24 24" className={cx("h-5 w-5", active ? "fill-brand" : "fill-ink-soft/70")} aria-hidden>
                <path d={l.icon} />
              </svg>
              {t.app.nav[l.key]}
            </Link>
          </li>
        );
      })}
    </ul>
  );
  return (
    <>
      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-screen w-72 shrink-0 flex-col justify-between border-e border-line bg-surface/80 p-5 lg:flex">
        <div>
          <Link href="/dashboard" className="mb-8 flex items-center gap-3 px-2">
            <LogoMark className="h-9 w-9" id="nav-mark" />
            <span className="font-display text-2xl font-semibold">Leverage</span>
          </Link>
          <nav aria-label={t.app.nav.main}>{links}</nav>
        </div>
        <div className="space-y-3">
          <LanguageSwitch className="ms-2" />
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
            <UserButton />
            <div className="min-w-0">
              <p className="truncate font-semibold">{orgName}</p>
              <p className="text-sm text-muted">{t.app.team.roles[role]}</p>
            </div>
          </div>
        </div>
      </aside>
      {/* Mobile top bar */}
      <header onKeyDown={(e) => e.key === "Escape" && setOpen(false)} className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-line bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <Link href="/dashboard" className="flex min-w-0 items-center gap-2">
          <LogoMark className="h-8 w-8" id="nav-mark-m" />
          <span className="font-display text-xl font-semibold">Leverage</span>
        </Link>
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <LanguageSwitch />
          <UserButton />
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={t.app.nav.menu}
            className="rounded-xl border border-line p-2"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6 fill-ink" aria-hidden>
              <path d={open ? "M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19l5.6-5.6 5.6 5.6 1.4-1.4-5.6-5.6L19 6.4 17.6 5 12 10.6 6.4 5Z" : "M3 6h18v2H3V6Zm0 5h18v2H3v-2Zm0 5h18v2H3v-2Z"} />
            </svg>
          </button>
        </div>
        {/* Drops down right under the bar, whatever its height. */}
        {open && (
          <nav aria-label={t.app.nav.main} className="absolute inset-x-0 top-full max-h-[calc(100dvh-4.5rem)] overflow-y-auto border-b border-line bg-surface p-4 shadow-lg">
            {links}
          </nav>
        )}
      </header>
    </>
  );
}
