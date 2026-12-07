"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { BUSINESS_MODELS, CHANNELS, CONCERNS, INDUSTRIES, REVENUE_BANDS, START_OPTIONS, SYSTEMS, presetProfile, type OnboardingAnswers } from "@/domain/onboarding";
import { CATEGORIES, type Category } from "@/domain/types";
import { CURRENCIES } from "@/domain/money";
import { useI18n } from "@/i18n/client";
import type { Dictionary } from "@/i18n/dictionaries";
import { submitOnboarding } from "@/server/actions/onboarding";
import { LogoMark } from "./brand";
import { DomainIcon } from "./domain-icon";
import { LanguageSwitch } from "./language-switch";
import { callAction } from "./call-action";
import { actionError } from "./format";
import { Button, cx } from "./ui";

type Answers = Omit<OnboardingAnswers, "start"> & { start: OnboardingAnswers["start"] | "" };
type Labels = Record<string, string>;
type Step =
  | { key: "businessName"; kind: "text" }
  | { key: "industry" | "businessModel" | "revenueBand" | "concern"; kind: "single"; options: readonly string[]; labels: Labels; free?: boolean; optional?: boolean }
  | { key: "channels" | "systems" | "domains"; kind: "multi"; options: readonly string[]; labels: Labels; required?: boolean }
  | { key: "currency"; kind: "currency" }
  | { key: "start"; kind: "start" };

const stepsFor = (t: Dictionary["onboarding"], categories: Dictionary["app"]["categories"]): Step[] => [
  { key: "businessName", kind: "text" },
  { key: "industry", kind: "single", options: INDUSTRIES.map((i) => i.id), labels: t.industries, free: true },
  { key: "businessModel", kind: "single", options: BUSINESS_MODELS, labels: t.businessModels, free: true, optional: true },
  { key: "revenueBand", kind: "single", options: REVENUE_BANDS, labels: t.revenueBands, optional: true },
  { key: "channels", kind: "multi", options: CHANNELS, labels: t.channels },
  { key: "systems", kind: "multi", options: SYSTEMS, labels: t.systems },
  { key: "domains", kind: "multi", options: CATEGORIES, labels: Object.fromEntries(CATEGORIES.map((c) => [c, categories[c].label])), required: true },
  { key: "concern", kind: "single", options: CONCERNS, labels: t.concerns, free: true, optional: true },
  { key: "currency", kind: "currency" },
  { key: "start", kind: "start" },
];

export function Questionnaire() {
  const router = useRouter();
  const { locale, t: dict } = useI18n();
  const t = dict.onboarding;
  const STEPS = stepsFor(t, dict.app.categories);
  const [i, setI] = useState(0);
  const [a, setA] = useState<Answers>({ businessName: "", industry: "", businessModel: "", revenueBand: "", channels: [], systems: [], domains: [...CATEGORIES], concern: "", currency: locale === "he" ? "ILS" : "USD", start: "" });
  const [free, setFree] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const step = STEPS[i];
  const text = t.q[step.key] as { q: string; help: string; placeholder?: string; free?: string };
  const freeLabel = step.kind === "multi" || (step.kind === "single" && step.free) ? text.free : undefined;
  const last = i === STEPS.length - 1;

  const value = (k: string) => (a as unknown as Record<string, unknown>)[k];
  const set = (k: string, v: unknown) => setA((p) => ({ ...p, [k]: v }));
  const answered =
    step.kind === "text" ? a.businessName.trim().length > 0
    : step.kind === "single" ? Boolean(value(step.key)) || Boolean(free[step.key]?.trim())
    : step.kind === "start" ? Boolean(a.start)
    : step.kind === "multi" && step.required ? (value(step.key) as string[]).length > 0
    : true;
  const optional = (step.kind === "multi" && !step.required) || (step.kind === "single" && step.optional);

  const finish = () =>
    start(async () => {
      setError(null);
      const payload = {
        ...a,
        channels: [...a.channels, ...(free.channels ? [free.channels] : [])],
        systems: [...a.systems, ...(free.systems ? [free.systems] : [])],
      };
      const res = await callAction(() => submitOnboarding(payload));
      if (!res.ok) return setError(actionError(dict, res.error));
      router.push(res.data.redirectTo);
    });

  const next = () => (last ? finish() : setI(i + 1));

  return (
    <main className="relative min-h-screen overflow-hidden bg-surface">
      <div className="pointer-events-none absolute -end-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-brand-bright/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -start-40 h-[30rem] w-[30rem] rounded-full bg-violet/15 blur-3xl" />
      <div className="relative mx-auto flex min-h-screen max-w-3xl flex-col px-4 py-8 sm:px-8">
        <header className="flex items-center gap-3">
          <LogoMark className="h-9 w-9 shrink-0" id="ob-mark" />
          <span className="hidden font-display text-2xl font-semibold sm:inline">Leverage</span>
          <span className="ms-auto whitespace-nowrap text-muted num">{t.stepOf(i + 1, STEPS.length)}</span>
          <LanguageSwitch />
        </header>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={i + 1} aria-label={t.progress}>
          <div className="h-full rounded-full bg-brand-gradient transition-all duration-500" style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} />
        </div>

        <section key={step.key} className="flex flex-1 flex-col justify-center py-10 animate-[fadeUp_.35s_ease-out]">
          <h1 className="text-[2rem] font-semibold leading-tight sm:text-5xl">{text.q}</h1>
          <p className="mt-3 text-lg text-muted">{text.help}</p>

          <div className="mt-8">
            {step.kind === "text" && (
              <input
                autoFocus
                value={a.businessName}
                onChange={(e) => set("businessName", e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && answered && next()}
                placeholder={text.placeholder}
                maxLength={80}
                aria-label={text.q}
                className="w-full min-w-0 rounded-2xl border-2 border-line bg-white px-5 py-4 text-xl outline-none focus:border-brand sm:px-6 sm:py-5 sm:text-2xl"
              />
            )}

            {(step.kind === "single" || step.kind === "multi") && (
              <>
                <div className="flex flex-wrap gap-3">
                  {step.options.map((o) => {
                    const selected = step.kind === "multi" ? (value(step.key) as string[]).includes(o) : value(step.key) === o;
                    return (
                      <button
                        key={o}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => {
                          if (step.kind === "multi") {
                            const cur = value(step.key) as string[];
                            set(step.key, selected ? cur.filter((x) => x !== o) : [...cur, o]);
                          } else {
                            set(step.key, o);
                            setFree((f) => ({ ...f, [step.key]: "" }));
                            // A services business keeps no stock, so that area starts unselected.
                            if (step.key === "industry") set("domains", CATEGORIES.filter((c) => c !== "inventory" || presetProfile(o) !== "professional_services"));
                          }
                        }}
                        className={cx(
                          "flex max-w-full items-center gap-3 rounded-2xl border-2 px-5 py-3.5 text-start text-lg font-medium transition",
                          selected ? "border-brand bg-brand text-white shadow-[var(--shadow-lift)]" : "border-line bg-white hover:border-brand/50",
                        )}
                      >
                        {step.key === "domains" && <DomainIcon category={o as Category} className={cx("h-8 w-8", selected ? "bg-white/20 text-white" : "bg-brand/10 text-brand")} />}
                        {step.labels[o]}
                      </button>
                    );
                  })}
                </div>
                {freeLabel && (
                  <input
                    value={free[step.key] ?? ""}
                    onChange={(e) => {
                      setFree((f) => ({ ...f, [step.key]: e.target.value }));
                      if (step.kind === "single") set(step.key, e.target.value);
                    }}
                    placeholder={freeLabel}
                    maxLength={step.key === "concern" ? 300 : 120}
                    aria-label={freeLabel}
                    className="mt-4 w-full rounded-2xl border-2 border-dashed border-line bg-white/70 px-5 py-4 text-lg outline-none focus:border-brand"
                  />
                )}
              </>
            )}

            {step.kind === "currency" && (
              <div className="flex flex-wrap gap-3">
                {CURRENCIES.map((c) => (
                  <button key={c} type="button" aria-pressed={a.currency === c} onClick={() => set("currency", c)}
                    className={cx("rounded-2xl border-2 px-6 py-4 text-xl font-semibold transition", a.currency === c ? "border-brand bg-brand text-white" : "border-line bg-white hover:border-brand/50")}>
                    {c}
                  </button>
                ))}
              </div>
            )}

            {step.kind === "start" && (
              <div className="grid gap-4 sm:grid-cols-3">
                {START_OPTIONS.map((id) => (
                  <button key={id} type="button" aria-pressed={a.start === id} onClick={() => set("start", id)}
                    className={cx("flex flex-col gap-2 rounded-3xl border-2 p-6 text-start transition", a.start === id ? "border-brand bg-white shadow-[var(--shadow-lift)] ring-4 ring-brand/15" : "border-line bg-white hover:border-brand/50")}>
                    <span className="text-xl font-semibold">{t.startOptions[id].title}</span>
                    <span className="text-muted">{t.startOptions[id].body}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          {error && <p role="alert" className="mt-6 text-lg text-bad">{error}</p>}
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 pb-4">
          <Button variant="ghost" size="lg" onClick={() => setI(i - 1)} disabled={i === 0 || pending}>{t.back}</Button>
          <div className="ms-auto flex flex-wrap justify-end gap-3">
            {optional && !last && <Button variant="secondary" size="lg" onClick={() => setI(i + 1)}>{t.skip}</Button>}
            <Button size="lg" onClick={next} disabled={(!answered && !optional) || pending}>
              {pending ? (a.start === "demo" ? t.buildingDemo : t.settingUp) : last ? t.start : t.continue}
            </Button>
          </div>
        </footer>
      </div>
    </main>
  );
}
