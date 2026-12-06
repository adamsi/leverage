"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoMark } from "./brand";
import { cx } from "./ui";

const SECTIONS = [
  { group: "Product", href: "/admin", label: "Overview" },
  { group: "Product", href: "/admin/businesses", label: "Businesses" },
  { group: "Product", href: "/admin/users", label: "Users" },
  { group: "Product", href: "/admin/activity", label: "Activity" },
  { group: "Resources", href: "/admin/examples", label: "Example businesses" },
];

/** Left rail on desktop, a scrolling row of tabs on a phone: the same links either way. */
export function AdminRail({ email }: { email: string }) {
  const path = usePathname();
  return (
    <aside className="no-print sticky top-0 z-30 flex shrink-0 flex-col gap-4 border-b border-white/10 bg-ink p-4 text-white lg:h-screen lg:w-64 lg:border-b-0 lg:p-5">
      <div className="flex items-center gap-3">
        <LogoMark className="h-8 w-8" id="admin-mark" />
        <span className="font-display text-xl font-semibold">Leverage</span>
        <span className="rounded-full border border-brand-bright/60 px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-widest text-brand-bright">Admin</span>
      </div>
      <nav aria-label="Admin sections" className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
        {SECTIONS.map((s, i) => {
          const active = s.href === "/admin" ? path === "/admin" : path.startsWith(s.href);
          return (
            <div key={s.href} className="contents">
              {s.group !== SECTIONS[i - 1]?.group && <p className="hidden px-3 pt-4 text-xs font-semibold uppercase tracking-widest text-white/45 lg:block">{s.group}</p>}
              <Link
                href={s.href}
                aria-current={active ? "page" : undefined}
                className={cx("whitespace-nowrap rounded-xl px-3 py-2 text-[0.95rem] font-medium transition", active ? "bg-white/15 text-white" : "text-white/70 hover:bg-white/10 hover:text-white")}
              >
                {s.label}
              </Link>
            </div>
          );
        })}
      </nav>
      <div className="mt-auto hidden space-y-2 lg:block">
        <p className="truncate px-3 text-sm text-white/55" title={email}>{email}</p>
        <Link href="/dashboard" className="block rounded-xl px-3 py-2 text-[0.95rem] font-medium text-white/70 hover:bg-white/10 hover:text-white">← Back to the app</Link>
      </div>
      <Link href="/dashboard" className="absolute end-4 top-4 text-sm font-medium text-white/70 hover:text-white lg:hidden">← App</Link>
    </aside>
  );
}
