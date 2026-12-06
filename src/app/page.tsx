import Link from "next/link";
import { Logo, LogoMark } from "@/components/brand";
import { ProductPreview } from "@/components/landing/product-preview";
import { RevealObserver } from "@/components/landing/reveal";
import { Silos } from "@/components/landing/silos";
import { LanguageSwitch } from "@/components/language-switch";
import { getI18n } from "@/i18n/server";

/** Keeps the brand name in Latin letters and isolated, so it sits right inside Hebrew text. */
function withBrand(text: string) {
  return text.split("Leverage").flatMap((part, i) => (i ? [<bdi key={i} lang="en">Leverage</bdi>, part] : [part]));
}

const wrap = "mx-auto w-full max-w-6xl px-4 sm:px-6";
const eyebrow = "text-sm font-semibold tracking-[0.14em] uppercase rtl:tracking-normal";

const stepIcons = [
  "M8 12h8M12 8v8M4 12a8 8 0 1 0 16 0 8 8 0 0 0-16 0",
  "M4 20V10M10 20V4M16 20v-7M22 20H2",
  "M5 12l5 5L20 7",
  "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4z",
];

const opportunities = [
  { amount: 3672, risk: "medium" },
  { amount: 7905, risk: "low" },
  { amount: 2633, risk: "medium" },
] as const;

const insight = [20000, -6000, -9400, -5000];

function Cta({ href, children, variant = "primary" }: { href: string; children: React.ReactNode; variant?: "primary" | "ghost" | "white" }) {
  const styles = {
    primary:
      "bg-brand-gradient text-white shadow-[0_10px_40px_-10px_rgb(10_140_255_/_0.8)] hover:shadow-[0_14px_50px_-8px_rgb(90_43_203_/_0.9)]",
    ghost: "text-white ring-1 ring-white/25 hover:bg-white/10",
    white: "bg-white text-ink hover:bg-white/90",
  };
  return (
    <Link
      href={href}
      className={`inline-flex h-14 items-center justify-center gap-2 rounded-full px-7 text-lg font-semibold transition hover:-translate-y-0.5 ${styles[variant]}`}
    >
      {children}
    </Link>
  );
}

export default async function Home() {
  const { t: dict } = await getI18n();
  const t = dict.landing;
  return (
    <div className="lv-page overflow-x-clip">
      <noscript>
        <style>{"[data-reveal]{opacity:1!important;transform:none!important}.lv-bar{transform:none!important}.lv-line{stroke-dashoffset:0!important}.lv-fade{opacity:1!important}"}</style>
      </noscript>
      <RevealObserver />

      <nav aria-label={t.nav.label} className="sticky top-0 z-50 border-b border-white/10 bg-[#060d22]/90 backdrop-blur-xl">
        <div className={`${wrap} flex h-16 items-center justify-between gap-4`}>
          <Link href="/" aria-label={t.nav.home} className="shrink-0">
            <LogoMark id="nav-mark" className="h-8 w-8 sm:hidden" />
            <Logo light className="hidden h-8 w-auto sm:block" />
          </Link>
          <div className="hidden items-center gap-8 text-[0.95rem] text-white/75 md:flex">
            <a href="#how" className="hover:text-white">{t.nav.how}</a>
            <a href="#why" className="hover:text-white">{t.nav.why}</a>
            <a href="#trust" className="hover:text-white">{t.nav.trust}</a>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <LanguageSwitch tone="dark" className="whitespace-nowrap" />
            <Link href="/sign-in" className="px-1 text-[0.95rem] font-medium whitespace-nowrap text-white/85 hover:text-white">
              {t.nav.signIn}
            </Link>
            <Link
              href="/sign-up"
              className="inline-flex h-10 items-center rounded-full bg-white px-4 whitespace-nowrap text-[0.95rem] font-semibold text-ink transition hover:bg-white/90 sm:px-5"
            >
              {t.nav.start}
            </Link>
          </div>
        </div>
      </nav>

      <main>
        {/* Hero */}
        <section aria-labelledby="hero-title" className="relative isolate flow-root -mt-16 bg-[#060d22] pt-16 text-white">
          <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
            <div className="lv-blob top-[-10%] left-[-10%] h-[20rem] w-[20rem] bg-brand-bright sm:h-[38rem] sm:w-[38rem]" />
            <div className="lv-blob lv-blob-2 top-[5%] right-[-15%] h-[18rem] w-[18rem] bg-violet sm:h-[34rem] sm:w-[34rem]" />
            <div className="lv-blob lv-blob-3 top-[45%] left-[25%] h-[16rem] w-[16rem] bg-brand-deep sm:h-[30rem] sm:w-[30rem]" />
            <div className="lv-grid absolute inset-0" />
            <div className="lv-noise absolute inset-0" />
            <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-b from-transparent to-ink" />
          </div>

          <div className={`${wrap} flex flex-col items-center pt-16 text-center sm:pt-24`}>
            <LogoMark id="hero-mark" className="lv-glow h-16 w-16 sm:h-20 sm:w-20" />
            <h1
              id="hero-title"
              className="lv-rise mt-8 max-w-5xl text-[2.6rem] text-balance leading-[1.02] font-semibold sm:text-7xl lg:text-[5.6rem] [animation-delay:160ms]"
            >
              {t.hero.title}{" "}
              <span className="lv-shine bg-gradient-to-r from-[#5fb4ff] via-[#8f8bff] to-[#c4a8ff] bg-clip-text text-transparent">
                {withBrand(t.hero.titleAccent)}
              </span>
            </h1>
            <p className="lv-rise mt-6 max-w-2xl text-lg leading-relaxed text-white/75 sm:text-xl [animation-delay:240ms]">
              {t.hero.lead}
            </p>
            <div className="lv-rise mt-10 flex w-full flex-col gap-3 sm:w-auto sm:flex-row [animation-delay:320ms]">
              <Cta href="/sign-up">
                {t.hero.cta}
                <span aria-hidden="true">{t.arrow}</span>
              </Cta>
              <Cta href="#how" variant="ghost">
                {t.hero.secondary}
              </Cta>
            </div>
          </div>

          <div className={`${wrap} lv-rise relative z-10 mt-16 -mb-48 max-w-5xl sm:mt-20 [animation-delay:500ms]`}>
            <ProductPreview t={t} />
          </div>
        </section>

        {/* How it works */}
        <section id="how" aria-labelledby="how-title" className="scroll-mt-16 bg-surface pt-64 pb-24 sm:pb-32">
          <div className={wrap}>
            <div data-reveal className="max-w-3xl">
              <p className={`${eyebrow} text-brand`}>{t.how.eyebrow}</p>
              <h2 id="how-title" className="mt-4 text-4xl leading-[1.05] font-semibold sm:text-6xl">
                {t.how.title}
              </h2>
            </div>
            <ol className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {t.how.steps.map((s, i) => (
                <li
                  key={s.title}
                  data-reveal
                  style={{ transitionDelay: `${i * 90}ms` }}
                  className="group relative rounded-[var(--radius-card)] border border-line bg-card p-6 shadow-soft transition hover:-translate-y-1 hover:shadow-lift"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-gradient text-white">
                      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d={stepIcons[i]} />
                      </svg>
                    </span>
                    <span className="num font-display text-5xl font-semibold text-line transition group-hover:text-brand/25">
                      0{i + 1}
                    </span>
                  </div>
                  <h3 className="mt-6 text-2xl font-semibold">{s.title}</h3>
                  <p className="mt-2 leading-relaxed text-ink-soft">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Why */}
        <section id="why" aria-labelledby="why-title" className="scroll-mt-16 bg-card py-24 sm:py-32">
          <div className={`${wrap} grid items-center gap-14 lg:grid-cols-2`}>
            <div data-reveal>
              <p className={`${eyebrow} text-brand`}>{t.why.eyebrow}</p>
              <h2 id="why-title" className="mt-4 text-4xl leading-[1.05] font-semibold sm:text-6xl">
                {t.why.title} <span className="text-gradient">{t.why.titleAccent}</span>
              </h2>
              <p className="mt-6 text-lg leading-relaxed text-ink-soft sm:text-xl">
                {withBrand(t.why.body)}
              </p>
            </div>
            <Silos t={t.why} />
          </div>

          <div className={`${wrap} mt-20`}>
            <div data-reveal className="grid overflow-hidden rounded-[1.75rem] border border-line bg-surface md:grid-cols-[1.1fr_1fr]">
              <div className="p-7 sm:p-10">
                <p className="text-sm font-semibold text-muted">{t.why.insight.eyebrow}</p>
                <h3 className="mt-3 text-3xl leading-tight font-semibold sm:text-4xl">
                  {t.why.insight.title}
                </h3>
                <details className="mt-4 text-ink-soft">
                  <summary className="cursor-pointer text-sm font-semibold text-brand">{t.why.insight.more}</summary>
                  <p className="mt-2 leading-relaxed">{t.why.insight.body}</p>
                </details>
              </div>
              <dl className="flex flex-col justify-center gap-1 border-t border-line bg-card p-7 sm:p-10 md:border-t-0 md:border-s">
                {insight.map((value, i) => (
                  <div key={i} className="flex items-baseline justify-between gap-4 py-2">
                    <dt className="text-ink-soft">{t.why.insight.rows[i]}</dt>
                    <dd dir="ltr" className="num font-semibold whitespace-nowrap">{t.money(value)}</dd>
                  </div>
                ))}
                <div className="mt-2 flex items-baseline justify-between gap-4 border-t-2 border-ink pt-4">
                  <dt className="font-display text-xl font-semibold">{t.why.insight.total}</dt>
                  <dd dir="ltr" className="num font-display text-3xl font-semibold whitespace-nowrap text-bad">{t.money(-400)}</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        {/* Opportunities */}
        <section aria-labelledby="opps-title" className="bg-surface py-24 sm:py-32">
          <div className={wrap}>
            <div data-reveal className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-3xl">
                <p className={`${eyebrow} text-brand`}>{t.opps.eyebrow}</p>
                <h2 id="opps-title" className="mt-4 text-4xl leading-[1.05] font-semibold sm:text-6xl">
                  {t.opps.title}
                </h2>
              </div>
              <p className="max-w-sm text-lg text-ink-soft">
                {t.opps.introBefore}
                <strong className="num font-semibold text-ink">{t.money(14210)}</strong>
                {t.opps.introAfter}
              </p>
            </div>
            <ul className="mt-14 grid gap-5 lg:grid-cols-3">
              {t.opps.items.map((o, i) => (
                <li
                  key={o.title}
                  data-reveal
                  style={{ transitionDelay: `${i * 110}ms` }}
                  className="relative flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-card p-7 shadow-soft transition hover:-translate-y-1 hover:shadow-lift"
                >
                  <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-brand-gradient" />
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-muted">{t.opps.estimated}</span>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${opportunities[i].risk === "low" ? "bg-good/10 text-good" : "bg-warn/10 text-warn"}`}
                    >
                      {t.opps.risk[opportunities[i].risk]}
                    </span>
                  </div>
                  <p className="num mt-2 font-display text-5xl font-semibold">
                    <bdi>{t.money(opportunities[i].amount)}</bdi>
                    <span className="text-xl font-medium text-muted">{t.opps.perMonth}</span>
                  </p>
                  <h3 className="mt-6 text-2xl leading-snug font-semibold">{o.title}</h3>
                  <p className="mt-2 leading-relaxed text-ink-soft">{o.problem}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Trust */}
        <section id="trust" aria-labelledby="trust-title" className="relative isolate scroll-mt-16 overflow-hidden bg-ink py-24 text-white sm:py-32">
          <div aria-hidden="true" className="lv-grid absolute inset-0 -z-10 opacity-60" />
          <div className={`${wrap} grid gap-14 lg:grid-cols-[1fr_1.1fr] lg:items-center`}>
            <div data-reveal>
              <p className={`${eyebrow} text-[#7cc0ff]`}>{t.trust.eyebrow}</p>
              <h2 id="trust-title" className="mt-4 text-5xl leading-[1.02] font-semibold sm:text-7xl">
                {t.trust.title}
              </h2>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/70 sm:text-xl">
                {t.trust.body}
              </p>
              <figure className="mt-10 rounded-2xl border border-white/15 bg-white/5 p-5 sm:p-6">
                <blockquote className="text-lg leading-relaxed text-white/90">
                  {t.trust.quote[0]}
                  <mark className="lv-check">{t.money(2100)}</mark>
                  {t.trust.quote[1]}
                  <mark className="lv-check">{t.money(3672)}</mark>
                  {t.trust.quote[2]}
                </blockquote>
                <figcaption className="mt-4 flex items-center gap-2 text-sm text-[#6ee7b7]">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                    <path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  {t.trust.check}
                </figcaption>
              </figure>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2">
              {t.trust.items.map((item, i) => (
                <li
                  key={item.title}
                  data-reveal
                  style={{ transitionDelay: `${i * 90}ms` }}
                  className="rounded-[var(--radius-card)] border border-white/10 bg-white/[0.04] p-6"
                >
                  <span className="num font-display text-sm font-semibold text-[#7cc0ff]">0{i + 1}</span>
                  <h3 className="mt-3 text-xl font-semibold">{item.title}</h3>
                  <p className="mt-2 leading-relaxed text-white/70">{item.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Final CTA */}
        <section aria-labelledby="cta-title" className="bg-surface py-20 sm:py-28">
          <div className={wrap}>
            <div
              data-reveal
              className="relative isolate overflow-hidden rounded-[2rem] bg-brand-gradient px-6 py-16 text-center text-white sm:px-12 sm:py-24"
            >
              <div aria-hidden="true" className="lv-grid absolute inset-0 -z-10 opacity-70" />
              <LogoMark id="cta-mark" className="absolute -inset-e-10 -bottom-10 -z-10 h-64 w-64 opacity-20 mix-blend-overlay sm:h-96 sm:w-96" />
              <h2 id="cta-title" className="mx-auto max-w-3xl text-4xl leading-[1.05] font-semibold sm:text-6xl">
                {t.cta.title}
              </h2>
              <p className="mx-auto mt-5 max-w-xl text-lg text-white/85 sm:text-xl">
                {t.cta.body}
              </p>
              <div className="mt-10 flex justify-center">
                <Cta href="/sign-up" variant="white">
                  {t.hero.cta}
                  <span aria-hidden="true">{t.arrow}</span>
                </Cta>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-surface pb-10">
        <div className={`${wrap} flex flex-col items-center justify-between gap-4 border-t border-line pt-8 text-sm text-muted sm:flex-row`}>
          <div className="flex items-center gap-3">
            <LogoMark id="footer-mark" className="h-6 w-6" />
            <span>© {new Date().getFullYear()} <bdi lang="en">Leverage</bdi></span>
          </div>
          <Link href="/sign-in" className="font-medium text-ink-soft hover:text-ink">
            {t.nav.signIn}
          </Link>
        </div>
      </footer>
    </div>
  );
}
