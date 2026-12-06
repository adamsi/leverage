import { CATEGORIES } from "@/domain/types";
import { lastCompleteMonth } from "@/domain/results";
import { getI18n } from "@/i18n/server";
import type { SourceRow } from "@/server/stores/data";
import { monthName } from "./format";
import { Chip } from "./ui";

/** The four kinds of data: which of the user's own files are in place, how far they reach, and what a missing one would unlock. */
export async function DataChecklist({ sources }: { sources: SourceRow[] }) {
  const { locale, t } = await getI18n();
  const c = t.app.checklist;
  const current = lastCompleteMonth(new Date());
  return (
    <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {CATEGORIES.map((category) => {
        const own = sources.filter((s) => s.category === category && !s.isSimulated && s.lastMonth);
        const last = own.map((s) => s.lastMonth!).sort().at(-1);
        const months = Math.max(0, ...own.map((s) => s.months));
        return (
          <li key={category} data-category={category} className="min-w-0 rounded-2xl border border-line bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-lg font-semibold">{t.app.categories[category].label}</h3>
              {!last ? <Chip className="bg-surface text-muted">{c.missing}</Chip>
                : last < current ? <Chip className="bg-warn/10 text-warn">{c.outdated}</Chip>
                : <Chip className="bg-good/10 text-good">{c.inPlace}</Chip>}
            </div>
            <p className="mt-1 text-sm text-muted">{last ? c.coverage(months, monthName(last, locale)) : c.unlocks[category]}</p>
          </li>
        );
      })}
    </ul>
  );
}
