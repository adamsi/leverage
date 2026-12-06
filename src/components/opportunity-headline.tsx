import { formatMoney, formatQuantity } from "@/domain/money";
import type { Locale } from "@/i18n/config";
import { DICTIONARIES } from "@/i18n/dictionaries";
import { renderMsg } from "@/i18n/engine";
import type { Opportunity } from "@/server/stores/opportunities";
import { cx } from "./ui";

/** The opportunity's main result: money per month, or its own unit (%, points) plus money when estimated. */
export function OpportunityHeadline({ o, locale, size = "md", tone = "dark" }: { o: Opportunity; locale: Locale; size?: "md" | "lg"; tone?: "dark" | "light" }) {
  const c = DICTIONARIES[locale].common;
  const h = o.finding.headline;
  const isMoney = h.unit === "money";
  const big = size === "lg" ? "text-5xl sm:text-6xl" : "text-4xl";
  const sub = tone === "light" ? "text-white/85" : "text-muted";
  return (
    <div className="min-w-0">
      <p className={cx("num font-display font-semibold leading-none", big)}>
        <bdi>{isMoney ? formatMoney(o.impactMonthly, o.currency) : formatQuantity(h, o.currency, locale)}</bdi>
        {isMoney && <span className={cx("ms-1 text-lg font-medium", sub)}>{c.perMonth}</span>}
      </p>
      <p className={cx("mt-2 text-sm", sub)}>
        {isMoney ? (
          <>
            {c.estimate} · {c.range} <bdi className="num">{formatMoney(o.impactLow, o.currency)}–{formatMoney(o.impactHigh, o.currency)}</bdi>
          </>
        ) : (
          <>
            {renderMsg(h.label, locale, o.currency)}
            {o.impactMonthly > 0 && (
              <>
                {" · "}
                <bdi className="num">{c.card.alsoMoney(formatMoney(o.impactMonthly, o.currency))}</bdi>
              </>
            )}
          </>
        )}
      </p>
    </div>
  );
}
