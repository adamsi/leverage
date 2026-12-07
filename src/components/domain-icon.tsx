import type { Category } from "@/domain/types";
import { cx } from "./ui";

const PATHS: Record<Category, string> = {
  // Shopping bag
  sales: "M6 8h12l1 12H5L6 8Zm3 0V7a3 3 0 0 1 6 0v1",
  // Megaphone
  marketing: "M4 10v4h3l7 4V6l-7 4H4Zm4 4 1 5h2m6-10a4 4 0 0 1 0 6",
  // Box
  inventory: "m3 8 9-5 9 5v8l-9 5-9-5V8Zm0 0 9 5 9-5m-9 5v8",
  // Banknote
  finance: "M3 7h18v10H3V7Zm9 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM6.5 10v4m11-4v4",
};

/** The picture that stands for one area of data (sales, marketing, inventory, finance). */
export function DomainIcon({ category, className }: { category: Category; className?: string }) {
  return (
    <span className={cx("inline-flex shrink-0 items-center justify-center rounded-xl", className ?? "h-10 w-10 bg-brand/10 text-brand")} aria-hidden>
      <svg viewBox="0 0 24 24" className="h-[60%] w-[60%]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={PATHS[category]} />
      </svg>
    </span>
  );
}
