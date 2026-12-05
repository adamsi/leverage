"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { BUSINESS_MODELS, CHANNELS, CONCERNS, INDUSTRIES, REVENUE_BANDS, SYSTEMS, type OnboardingAnswers } from "@/domain/onboarding";
import { CURRENCIES } from "@/domain/money";
import { submitOnboarding } from "@/server/actions/onboarding";
import { LogoMark } from "./brand";
import { Button, cx } from "./ui";

type Answers = Omit<OnboardingAnswers, "start"> & { start: OnboardingAnswers["start"] | "" };
type Step =
  | { key: "businessName"; kind: "text"; q: string; help: string; placeholder: string }
  | { key: "industry" | "businessModel" | "revenueBand" | "concern"; kind: "single"; q: string; help: string; options: string[]; free?: string; optional?: boolean }
  | { key: "channels" | "systems"; kind: "multi"; q: string; help: string; options: string[]; free: string }
  | { key: "currency"; kind: "currency"; q: string; help: string }
  | { key: "start"; kind: "start"; q: string; help: string };

const STEPS: Step[] = [
  { key: "businessName", kind: "text", q: "What's your business called?", help: "We'll use it on your dashboard.", placeholder: "e.g. Northwind Outfitters" },
  { key: "industry", kind: "single", q: "What kind of business is it?", help: "This sets which checks we run and what “normal” looks like.", options: INDUSTRIES.map((i) => i.label), free: "Something else — describe it" },
  { key: "businessModel", kind: "single", q: "How do you sell?", help: "Pick the closest one.", options: BUSINESS_MODELS, free: "Describe it", optional: true },
  { key: "revenueBand", kind: "single", q: "Roughly how much do you sell each month?", help: "A rough range is fine. It's only used for context.", options: REVENUE_BANDS, optional: true },
  { key: "channels", kind: "multi", q: "Where do customers find you?", help: "Pick all that apply.", options: CHANNELS, free: "Other channels" },
  { key: "systems", kind: "multi", q: "Which tools do you use today?", help: "Pick all that apply. You can export CSV files from most of them.", options: SYSTEMS, free: "Other tools" },
  { key: "concern", kind: "single", q: "What worries you most about profit?", help: "We'll keep it in mind.", options: CONCERNS, free: "Tell us in your own words", optional: true },
  { key: "currency", kind: "currency", q: "Which currency do you report in?", help: "All amounts will be shown in it." },
  { key: "start", kind: "start", q: "How would you like to start?", help: "You can add the others any time." },
];

const START = [
  { id: "demo", title: "Explore with demo data", body: "See Leverage on a realistic simulated business like yours. Clearly labelled Simulated." },
  { id: "upload", title: "Upload files", body: "CSV or Excel exports from your shop, ads, inventory or accounting tools." },
  { id: "gmail", title: "Connect Gmail", body: "Import reports and exports that arrive as email attachments." },
] as const;

export function Questionnaire() {
  const router = useRouter();
  const [i, setI] = useState(0);
  const [a, setA] = useState<Answers>({ businessName: "", industry: "", businessModel: "", revenueBand: "", channels: [], systems: [], concern: "", currency: "USD", start: "" });
  const [free, setFree] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const step = STEPS[i];
  const last = i === STEPS.length - 1;

  const value = (k: string) => (a as unknown as Record<string, unknown>)[k];
  const set = (k: string, v: unknown) => setA((p) => ({ ...p, [k]: v }));
  const answered =
    step.kind === "text" ? a.businessName.trim().length > 0
    : step.kind === "single" ? Boolean(value(step.key)) || Boolean(free[step.key]?.trim())
    : step.kind === "start" ? Boolean(a.start)
    : true;
  const optional = step.kind === "multi" || (step.kind === "single" && step.optional);

  const finish = () =>
    start(async () => {
      setError(null);
      const payload = {
        ...a,
        channels: [...a.channels, ...(free.channels ? [free.channels] : [])],
        systems: [...a.systems, ...(free.systems ? [free.systems] : [])],
      };
      const res = await submitOnboarding(payload);
      if (!res.ok) return setError(res.error.message);
      router.push(res.data.redirectTo);
    });

  const next = () => (last ? finish() : setI(i + 1));

  return (
    <main className="relative min-h-screen overflow-hidden bg-surface">
      <div className="pointer-events-none absolute -right-40 -top-40 h-[32rem] w-[32rem] rounded-full bg-brand-bright/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -left-40 h-[30rem] w-[30rem] rounded-full bg-violet/15 blur-3xl" />
      <div className="relative mx-auto flex min-h-screen max-w-3xl flex-col px-4 py-8 sm:px-8">
        <header className="flex items-center gap-3">
          <LogoMark className="h-9 w-9" id="ob-mark" />
          <span className="font-display text-2xl font-semibold">Leverage</span>
          <span className="ml-auto text-muted num">{i + 1} / {STEPS.length}</span>
        </header>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={i + 1} aria-label="Progress">
          <div className="h-full rounded-full bg-brand-gradient transition-all duration-500" style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} />
        </div>

        <section key={step.key} className="flex flex-1 flex-col justify-center py-10 animate-[fadeUp_.35s_ease-out]">
          <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">{step.q}</h1>
          <p className="mt-3 text-lg text-muted">{step.help}</p>

          <div className="mt-8">
            {step.kind === "text" && (
              <input
                autoFocus
                value={a.businessName}
                onChange={(e) => set("businessName", e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && answered && next()}
                placeholder={step.placeholder}
                maxLength={80}
                aria-label={step.q}
                className="w-full rounded-2xl border-2 border-line bg-white px-6 py-5 text-2xl outline-none focus:border-brand"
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
                          }
                        }}
                        className={cx(
                          "rounded-2xl border-2 px-5 py-3.5 text-lg font-medium transition",
                          selected ? "border-brand bg-brand text-white shadow-[var(--shadow-lift)]" : "border-line bg-white hover:border-brand/50",
                        )}
                      >
                        {o}
                      </button>
                    );
                  })}
                </div>
                {step.free && (
                  <input
                    value={free[step.key] ?? ""}
                    onChange={(e) => {
                      setFree((f) => ({ ...f, [step.key]: e.target.value }));
                      if (step.kind === "single") set(step.key, e.target.value);
                    }}
                    placeholder={step.free}
                    maxLength={step.key === "concern" ? 300 : 120}
                    aria-label={step.free}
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
                {START.map((s) => (
                  <button key={s.id} type="button" aria-pressed={a.start === s.id} onClick={() => set("start", s.id)}
                    className={cx("flex flex-col gap-2 rounded-3xl border-2 p-6 text-left transition", a.start === s.id ? "border-brand bg-white shadow-[var(--shadow-lift)] ring-4 ring-brand/15" : "border-line bg-white hover:border-brand/50")}>
                    <span className="text-xl font-semibold">{s.title}</span>
                    <span className="text-muted">{s.body}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          {error && <p role="alert" className="mt-6 text-lg text-bad">{error}</p>}
        </section>

        <footer className="flex items-center justify-between gap-3 pb-4">
          <Button variant="ghost" size="lg" onClick={() => setI(i - 1)} disabled={i === 0 || pending}>← Back</Button>
          <div className="flex gap-3">
            {optional && !last && <Button variant="secondary" size="lg" onClick={() => setI(i + 1)}>Skip</Button>}
            <Button size="lg" onClick={next} disabled={(!answered && !optional) || pending}>
              {pending ? (a.start === "demo" ? "Building your dashboard…" : "Setting up…") : last ? "Start" : "Continue →"}
            </Button>
          </div>
        </footer>
      </div>
    </main>
  );
}
