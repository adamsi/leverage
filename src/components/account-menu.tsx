"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useClerk, useUser } from "@clerk/nextjs";
import { useI18n } from "@/i18n/client";
import { cx } from "./ui";

const ICONS = {
  account: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-4.4 0-8 2.2-8 5v1h16v-1c0-2.8-3.6-5-8-5Z",
  admin: "M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3Zm-1 14-4-4 1.4-1.4L11 13.200l4.600-4.600L17 10l-6 6Z",
  signOut: "M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5v-2H6V6h4V4Zm6.500 4.500L15 10l1 1H9v2h7l-1 1 1.500 1.500L20 12l-3.500-3.500Z",
};

/**
 * The signed-in person: who they are, which business, and what they can do from here.
 * "sidebar" is the full-width button at the foot of the desktop nav (menu opens upward);
 * "compact" is just the avatar, for the mobile top bar (menu opens downward).
 */
export function AccountMenu({ orgName, roleLabel, isAdmin, variant }: { orgName: string; roleLabel: string; isAdmin: boolean; variant: "sidebar" | "compact" }) {
  const { user } = useUser();
  const clerk = useClerk();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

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

  const email = user?.primaryEmailAddress?.emailAddress ?? "";
  // Until Clerk has loaded the person, the business stands in for the name.
  const name = user?.fullName || email || orgName;
  const context = name === orgName ? roleLabel : `${orgName} · ${roleLabel}`;
  const avatar = (size: string) => (
    <span className={cx("grid shrink-0 place-items-center overflow-hidden rounded-full bg-brand-gradient font-semibold text-white", size)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- Clerk-hosted avatar, already small */}
      {user?.imageUrl ? <img src={user.imageUrl} alt="" className="h-full w-full object-cover" /> : name.charAt(0).toUpperCase()}
    </span>
  );
  const item = "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start text-[0.95rem] font-medium text-ink-soft transition hover:bg-surface hover:text-ink";
  const icon = (d: string) => <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 fill-current opacity-70" aria-hidden><path d={d} /></svg>;
  const sidebar = variant === "sidebar";

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={sidebar ? undefined : t.app.nav.account}
        onClick={() => setOpen((o) => !o)}
        className={cx(
          "flex items-center transition",
          sidebar ? "w-full gap-3 rounded-2xl border border-line bg-white p-2.5 text-start hover:border-brand/40 hover:shadow-[var(--shadow-soft)]" : "rounded-full ring-2 ring-white hover:ring-brand/30",
        )}
      >
        {avatar(sidebar ? "h-10 w-10" : "h-8 w-8 text-sm")}
        {sidebar && (
          <>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold leading-tight">{name}</span>
              <span className="block truncate text-sm text-muted">{context}</span>
            </span>
            <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4 shrink-0 text-muted">
              <path d="m7 15 5 5 5-5M7 9l5-5 5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </>
        )}
      </button>
      {open && (
        <div
          role="menu"
          aria-label={t.app.nav.account}
          className={cx(
            "absolute z-50 animate-[fadeUp_.15s_ease-out] rounded-2xl border border-line bg-white p-1.5 text-ink shadow-[var(--shadow-lift)]",
            sidebar ? "inset-x-0 bottom-full mb-2" : "end-0 top-full mt-2 w-72 max-w-[calc(100vw-2rem)]",
          )}
        >
          <div className="flex items-center gap-3 border-b border-line px-3 pb-3 pt-2">
            {avatar("h-10 w-10")}
            <div className="min-w-0">
              <p className="truncate font-semibold leading-tight">{name}</p>
              {email !== name && <p className="truncate text-sm text-muted" dir="ltr">{email}</p>}
              <p className="truncate text-sm text-muted">{context}</p>
            </div>
          </div>
          <div className="pt-1.5">
            <button type="button" role="menuitem" className={item} onClick={() => { setOpen(false); clerk.openUserProfile(); }}>
              {icon(ICONS.account)}{t.app.nav.manageAccount}
            </button>
            {isAdmin && (
              <Link href="/admin" role="menuitem" className={item} onClick={() => setOpen(false)}>
                {icon(ICONS.admin)}{t.app.nav.admin}
              </Link>
            )}
            <button type="button" role="menuitem" className={cx(item, "hover:text-bad")} onClick={() => clerk.signOut({ redirectUrl: "/" })}>
              {icon(ICONS.signOut)}{t.app.nav.signOut}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
