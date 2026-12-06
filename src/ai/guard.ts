import type { Finding, Narrative, Quantity } from "@/domain/types";

/**
 * Numeric guard: every number in AI text must match a number in the finding's facts
 * (allowing normal rounding and "k" shorthand). Anything else is treated as invented.
 */
export function allowedNumbers(facts: Finding["facts"]): number[] {
  const out: number[] = [];
  for (const f of Object.values(facts)) {
    if (typeof f === "string") {
      // Text facts (e.g. "small orders (under $35)") are shown to the AI as-is, so their numbers are allowed too.
      for (const n of f.match(/\d[\d,]*(?:\.\d+)?/g) ?? []) out.push(Number(n.replace(/,/g, "")));
      continue;
    }
    if ("key" in f) continue; // Msg facts are labels (segment names etc.) with no numbers
    const q = f as Quantity;
    const v = Math.abs(q.value);
    if (q.unit === "money") {
      const dollars = v / 100;
      out.push(Math.round(dollars), Number(dollars.toFixed(2)), Math.round(dollars / 100) * 100, Math.round(dollars / 1000) * 1000);
    } else if (q.unit === "percent") {
      out.push(Math.round(v * 100), Number((v * 100).toFixed(1)));
    } else if (q.unit === "ratio") {
      out.push(Number(v.toFixed(1)), Number(v.toFixed(2)), Math.round(v));
    } else out.push(Math.round(v));
  }
  return out;
}

// A number with an optional k/m shorthand. "5.9x" reads as 5.9 (the x is a unit, not part of the number).
const NUMBER = /\d[\d,]*(?:\.\d+)?(?:\s?[kKmM]\b)?/g;

export function findInventedNumbers(text: string, facts: Finding["facts"]): string[] {
  const allowed = allowedNumbers(facts);
  const bad: string[] = [];
  for (const raw of text.match(NUMBER) ?? []) {
    const suffix = raw.trim().slice(-1).toLowerCase();
    const base = Number(raw.replace(/[,\skKmM]/g, ""));
    const value = suffix === "k" ? base * 1000 : suffix === "m" ? base * 1_000_000 : base;
    if (!allowed.some((a) => Math.abs(a - value) < 0.011)) bad.push(raw.trim());
  }
  return bad;
}

export function narrativePassesGuard(n: Narrative, facts: Finding["facts"]): boolean {
  return [n.title, n.problem, n.rootCause, n.recommendedAction].every((t) => findInventedNumbers(t, facts).length === 0);
}
