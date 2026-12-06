import type { Finding, Msg, Narrative, Quantity } from "@/domain/types";
import { formatQuantity } from "@/domain/money";
import type { Locale } from "@/i18n/config";
import { renderMsg } from "@/i18n/engine";

/** Deterministic explanations built only from the finding's facts. Used when AI is off or fails. */
export function templateNarrative(f: Finding, currency: string, locale: Locale = "en"): Narrative {
  const s = (k: string) => {
    const x = f.facts[k];
    return x == null ? "" : typeof x === "string" ? x : renderMsg(x as Msg, locale, currency);
  };
  const v = (k: string) => formatQuantity(f.facts[k] as Quantity, currency, locale);
  const better = s("better_channel") !== "none";

  if (locale === "he")
    switch (f.analyzer) {
      case "ad_spend":
        return {
          title: `לאזן מחדש את תקציב ${s("channel")}`,
          problem: `${s("channel")} נראה טוב עם החזר של ${v("roas")} על הוצאות הפרסום, אבל אחרי החזרות, הנחות, עלות מוצר ומשלוח הוא מפסיד ${v("monthly_loss")} בחודש.`,
          rootCause: `${v("return_rate")} מההכנסות של ${s("channel")} חוזרות כהחזרות, וההנחות שם כבדות יותר משאר הערוצים. ROAS סופר את המכירה, לא את מה שנשאר ממנה.`,
          recommendedAction: better
            ? `לקצץ בהדרגה ${v("spend_cut")} בחודש מתקציב ${s("channel")} ולהעביר חלק ממנו ל-${s("better_channel")}, שמרוויח אחרי כל העלויות.`
            : `לקצץ בהדרגה ${v("spend_cut")} בחודש מתקציב ${s("channel")} ולעקוב אחרי מספר הלקוחות החדשים.`,
        };
      case "inventory":
        return {
          title: "לשחרר כסף מעודפי מלאי ולעצור חוסרים במוצרים המובילים",
          problem: `ב-${v("overstock_products")} מוצרים יש מלאי בשווי ${v("excess_value")} מעבר למה שהמכירות צריכות, ובמקביל ${v("stockout_products")} מוצרים מובילים נגמרים שוב ושוב.`,
          rootCause: "ההזמנות מהספקים נעשות מתוך הרגל ולא לפי קצב המכירות: מוצרים איטיים מוזמנים באותה תדירות כמו מהירים, אז הכסף תקוע על המדפים בזמן שהמוצרים הפופולריים נגמרים.",
          recommendedAction: `לעצור הזמנות של מוצרים עם מלאי עודף ולקבוע נקודות הזמנה למוצרים המובילים, כך שיכסו ${v("target_days")} של מכירות ועוד זמן האספקה.`,
        };
      case "ops_cost":
        return {
          title: `לגרום ל${s("segment")} להשתלם`,
          problem: `ל${s("segment")} יש שולי רווח של ${v("small_margin")}, לעומת ${v("regular_margin")} בכל השאר. כל אחת משאירה ${v("profit_per_small")} אחרי העלויות.`,
          rootCause: "משלוח, טיפול ועמלות סליקה עולים כמעט אותו דבר בהזמנה קטנה ובגדולה, ולכן הם אוכלים את רוב הרווח של הזמנה קטנה.",
          recommendedAction: `להוסיף ${s("proposed_fee_name")} של ${v("proposed_fee")}, או סכום הזמנה מינימלי, ולנסות את זה קודם על חלק מהתנועה.`,
        };
      case "retention":
        return {
          title: "להחזיר לקוחות שהפסיקו לחזור",
          problem: `שיעור ההזמנות מלקוחות חוזרים ירד מ-${v("share_before")} ל-${v("share_now")}.`,
          rootCause: "פחות לקוחות חוזרים לקנות שוב, אז כל מכירה תלויה יותר בפרסום ללקוחות חדשים.",
          recommendedAction: "לשלוח מייל או הטבה ללקוחות שלא קנו לאחרונה, ולבדוק מה גרם להם להפסיק.",
        };
      case "growth":
        return {
          title: `להשקיע ב-${s("category")}, שצומחת מהר`,
          problem: `ההכנסות מ-${s("category")} עלו ב-${v("growth")} בשלושת החודשים האחרונים.`,
          rootCause: `הקטגוריה רווחית (שולי רווח ${v("margin")}) וצומחת מהר משאר העסק.`,
          recommendedAction: "להוסיף לה מלאי, תקציב פרסום ומקום בולט באתר או בחנות, בהדרגה.",
        };
      case "returns":
        return {
          title: `להוריד את ההחזרות ב-${s("category")}`,
          problem: `${v("return_rate")} מההכנסות מ-${s("category")} חוזרות, פי ${v("ratio").replace("x", "")} משאר הקטגוריות.`,
          rootCause: "החזרות גבוהות בקטגוריה אחת מעידות בדרך כלל על בעיית מוצר, מידות או תיאור.",
          recommendedAction: "לבדוק סיבות החזרה וביקורות, ולשפר מדריך מידות, תמונות ותיאורים.",
        };
    }

  switch (f.analyzer) {
    case "ad_spend":
      return {
        title: `Rebalance ${s("channel")} ad spend`,
        problem: `${s("channel")} looks healthy at a ${v("roas")} return on ad spend, but after returns, discounts, product cost and shipping it loses ${v("monthly_loss")} a month.`,
        rootCause: `${v("return_rate")} of ${s("channel")} revenue comes back as returns, and discounts are heavier than on other channels. ROAS counts the sale, not what is left after it.`,
        recommendedAction: better
          ? `Cut ${s("channel")} spend by ${v("spend_cut")} a month in steps and move part of it to ${s("better_channel")}, which earns money after all costs.`
          : `Cut ${s("channel")} spend by ${v("spend_cut")} a month in steps while watching new-customer volume.`,
      };
    case "inventory":
      return {
        title: "Free cash from overstock and stop best-seller stockouts",
        problem: `${v("overstock_products")} products hold ${v("excess_value")} more stock than sales need, while ${v("stockout_products")} best sellers keep running out.`,
        rootCause: "Reorders follow habit rather than sales speed: slow products are restocked as often as fast ones, so cash sits on shelves while popular items sell out.",
        recommendedAction: `Pause reorders on overstocked products and set reorder points on best sellers to cover ${v("target_days")} of sales plus supplier lead time.`,
      };
    case "ops_cost":
      return {
        title: `Make ${s("segment")} pay their way`,
        problem: `${cap(s("segment"))} earn a ${v("small_margin")} margin versus ${v("regular_margin")} on everything else. Each one leaves ${v("profit_per_small")} after costs.`,
        rootCause: "Shipping, handling and payment fees cost about the same for a small order as a large one, so they eat most of a small order's profit.",
        recommendedAction: `Add a ${s("proposed_fee_name")} of ${v("proposed_fee")}, or a minimum order value, and test it on part of your traffic first.`,
      };
    case "retention":
      return {
        title: "Win back customers who stopped returning",
        problem: `Orders from returning customers fell from ${v("share_before")} to ${v("share_now")}.`,
        rootCause: "Fewer customers come back, so each sale depends more on paid ads for new customers.",
        recommendedAction: "Send a win-back email or offer to customers who haven't bought lately, and ask why they stopped.",
      };
    case "growth":
      return {
        title: `Invest in fast-growing ${s("category")}`,
        problem: `${s("category")} revenue grew ${v("growth")} in the last 3 months.`,
        rootCause: `It's profitable (${v("margin")} gross margin) and growing faster than the rest of the business.`,
        recommendedAction: "Give it more stock, ad budget and a prominent spot in your store, in steps.",
      };
    case "returns":
      return {
        title: `Cut returns in ${s("category")}`,
        problem: `${v("return_rate")} of ${s("category")} revenue comes back, ${v("ratio")} the rate of other categories.`,
        rootCause: "High returns in one category usually point to a product, sizing or description problem.",
        recommendedAction: "Check return reasons and reviews, then improve size guides, photos and descriptions.",
      };
  }
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
