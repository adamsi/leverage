import Link from "next/link";
import { Logo, LogoMark } from "@/components/brand";
import { AccessForm } from "@/components/landing/access-form";
import { ProductPreview } from "@/components/landing/product-preview";
import { RevealObserver } from "@/components/landing/reveal";
import { LanguageSwitch } from "@/components/language-switch";
import { getI18n } from "@/i18n/server";

const EMAIL = "leverage.solutions26@gmail.com";

/** Keeps the brand name in Latin letters and isolated, so it sits right inside Hebrew text. */
function withBrand(text: string) {
  return text.split("Leverage").flatMap((part, i) => (i ? [<bdi key={i} lang="en">Leverage</bdi>, part] : [part]));
}

const wrap = "mx-auto w-full max-w-5xl px-5 sm:px-8";
const h2 = "text-3xl leading-[1.1] font-semibold text-balance sm:text-5xl";
const pill = "inline-flex h-13 items-center justify-center gap-2 rounded-full px-7 text-lg font-semibold transition";

const opportunities = [3672, 7905, 2633];

/** Landing page: what Leverage does, and a short form to ask for early access. */
export default async function JoinPage() {
  const { t: dict } = await getI18n();
  const t = dict.landing;
  return (
    <div className="lv-page overflow-x-clip bg-card">
      <noscript>
        <style>{"[data-reveal]{opacity:1!important;transform:none!important}.lv-bar{transform:none!important}.lv-fade{opacity:1!important}"}</style>
      </noscript>
      <RevealObserver />

      <nav aria-label={t.nav.label} className="sticky top-0 z-50 border-b border-line/70 bg-card/85 backdrop-blur-xl">
        <div className={`${wrap} flex h-16 items-center justify-between gap-3`}>
          <Link href="/join" aria-label={t.nav.home} className="shrink-0">
            <LogoMark id="nav-mark" className="h-8 w-8 sm:hidden" />
            <Logo className="hidden h-7 w-auto sm:block" />
          </Link>
          <div className="flex items-center gap-3 sm:gap-5">
            <LanguageSwitch className="whitespace-nowrap" />
            <Link href="/sign-in" className="text-[0.95rem] font-medium whitespace-nowrap text-ink-soft hover:text-ink">
              {t.nav.signIn}
            </Link>
            <a
              href="#access"
              className="hidden h-10 items-center rounded-full bg-ink px-5 text-[0.95rem] font-semibold whitespace-nowrap text-white transition hover:bg-brand-deep sm:inline-flex"
            >
              {t.nav.cta}
            </a>
          </div>
        </div>
      </nav>

      <main>
        {/* Hero */}
        <section aria-labelledby="hero-title" className="relative isolate">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 -z-10 h-[38rem] bg-[radial-gradient(60%_60%_at_50%_0%,rgb(10_140_255_/_0.14),transparent_70%)]"
          />
          <div className={`${wrap} flex flex-col items-center pt-14 text-center sm:pt-24`}>
            <p className="lv-rise inline-flex items-center gap-2 rounded-full border border-line bg-card px-4 py-1.5 text-sm font-medium text-ink-soft shadow-soft">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand" />
              {t.hero.badge}
            </p>
            <h1
              id="hero-title"
              className="lv-rise mt-7 max-w-4xl text-[2.5rem] leading-[1.05] font-semibold text-balance sm:text-6xl lg:text-7xl [animation-delay:80ms]"
            >
              {t.hero.title} <span className="text-gradient">{withBrand(t.hero.titleAccent)}</span>
            </h1>
            <p className="lv-rise mt-6 max-w-2xl text-lg leading-relaxed text-pretty text-ink-soft sm:text-xl [animation-delay:160ms]">
              {t.hero.lead}
            </p>
            <div className="lv-rise mt-9 flex w-full flex-col gap-3 sm:w-auto sm:flex-row [animation-delay:240ms]">
              <a href="#access" className={`${pill} bg-ink text-white hover:bg-brand-deep`}>
                {t.hero.cta}
                <span aria-hidden="true">{t.arrow}</span>
              </a>
              <a href="#how" className={`${pill} text-ink ring-1 ring-line hover:bg-surface`}>
                {t.hero.secondary}
              </a>
            </div>
            <p className="lv-rise mt-4 text-sm text-muted [animation-delay:240ms]">{t.hero.note}</p>
          </div>

          <div className={`${wrap} lv-rise mt-14 sm:mt-20 [animation-delay:400ms]`}>
            <ProductPreview t={t} />
          </div>
        </section>

        {/* How it works */}
        <section id="how" aria-labelledby="how-title" className="scroll-mt-16 py-24 sm:py-32">
          <div className={wrap}>
            <h2 id="how-title" data-reveal className={h2}>
              {t.how.title}
            </h2>
            <ol className="mt-12 grid gap-10 sm:grid-cols-3 sm:gap-8">
              {t.how.steps.map((s, i) => (
                <li key={s.title} data-reveal style={{ transitionDelay: `${i * 90}ms` }} className="border-t border-ink pt-5">
                  <span className="num font-display text-sm font-semibold text-brand">0{i + 1}</span>
                  <h3 className="mt-3 text-2xl font-semibold">{s.title}</h3>
                  <p className="mt-2 leading-relaxed text-ink-soft">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Opportunities */}
        <section aria-labelledby="opps-title" className="bg-surface py-24 sm:py-32">
          <div className={wrap}>
            <div data-reveal className="max-w-3xl">
              <h2 id="opps-title" className={h2}>
                {t.opps.title}
              </h2>
              <p className="mt-5 text-lg text-ink-soft">
                {t.opps.introBefore}
                <strong className="num font-semibold text-ink">{t.money(14210)}</strong>
                {t.opps.introAfter}
              </p>
            </div>
            <ul data-reveal className="mt-12 divide-y divide-line overflow-hidden rounded-[var(--radius-card)] border border-line bg-card">
              {t.opps.items.map((o, i) => (
                <li key={o.title} className="flex flex-col gap-3 p-6 sm:flex-row sm:items-center sm:justify-between sm:gap-10 sm:p-8">
                  <div className="max-w-xl">
                    <h3 className="text-xl font-semibold sm:text-2xl">{o.title}</h3>
                    <p className="mt-1.5 leading-relaxed text-ink-soft">{o.problem}</p>
                  </div>
                  <p className="num font-display text-3xl font-semibold whitespace-nowrap text-good sm:text-4xl">
                    <bdi>{t.money(opportunities[i], true)}</bdi>
                    <span className="text-base font-medium text-muted">{t.opps.perMonth}</span>
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Trust */}
        <section aria-labelledby="trust-title" className="py-24 sm:py-32">
          <div data-reveal className={`${wrap} flex flex-col items-center text-center`}>
            <h2 id="trust-title" className={h2}>
              {t.trust.title}
            </h2>
            <p className="mt-5 max-w-xl text-lg text-ink-soft sm:text-xl">{t.trust.body}</p>
            <ul className="mt-10 flex flex-col gap-3 text-start sm:flex-row sm:flex-wrap sm:justify-center sm:gap-x-8">
              {t.trust.items.map((item) => (
                <li key={item} className="flex items-center gap-2.5 text-ink-soft">
                  <Check />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Early access */}
        <section id="access" aria-labelledby="access-title" className="scroll-mt-16 bg-surface py-24 sm:py-32">
          <div className={`${wrap} grid gap-12 lg:grid-cols-[1fr_1.15fr] lg:items-center lg:gap-16`}>
            <div data-reveal>
              <h2 id="access-title" className={h2}>
                {t.access.title}
              </h2>
              <p className="mt-5 text-lg leading-relaxed text-ink-soft">{withBrand(t.access.body)}</p>
              <ul className="mt-8 space-y-3">
                {t.access.points.map((p) => (
                  <li key={p} className="flex items-start gap-2.5">
                    <Check />
                    {p}
                  </li>
                ))}
              </ul>
              <p className="mt-10 text-ink-soft">
                {t.access.emailLead}{" "}
                <a href={`mailto:${EMAIL}`} dir="ltr" className="font-semibold [overflow-wrap:anywhere] text-brand hover:underline">
                  {EMAIL}
                </a>
              </p>
            </div>
            <div data-reveal className="rounded-[1.75rem] border border-line bg-card p-6 shadow-lift sm:p-9">
              <AccessForm />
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
          <a href={`mailto:${EMAIL}`} dir="ltr" className="font-medium text-ink-soft hover:text-ink">
            {EMAIL}
          </a>
        </div>
      </footer>
    </div>
  );
}

function Check() {
  return (
    <svg viewBox="0 0 24 24" className="mt-0.5 h-5 w-5 shrink-0 text-brand" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12l5 5L20 7" />
    </svg>
  );
}
