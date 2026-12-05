import Link from "next/link";
import { Logo, LogoMark } from "@/components/brand";
import { ProductPreview } from "@/components/landing/product-preview";
import { RevealObserver } from "@/components/landing/reveal";
import { Silos } from "@/components/landing/silos";

const wrap = "mx-auto w-full max-w-6xl px-4 sm:px-6";
const eyebrow = "text-sm font-semibold tracking-[0.14em] uppercase";

const steps = [
  {
    title: "Connect",
    body: "Start with demo data, upload CSV or Excel exports, or pull attachments straight from Gmail.",
    icon: "M8 12h8M12 8v8M4 12a8 8 0 1 0 16 0 8 8 0 0 0-16 0",
  },
  {
    title: "Analyze",
    body: "Clear rules and calculations run across your sales, marketing, inventory and finance together.",
    icon: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  },
  {
    title: "Act",
    body: "Accept an opportunity, follow the steps to put it in place, and track it as you go.",
    icon: "M5 12l5 5L20 7",
  },
  {
    title: "Verify",
    body: "See what each change really earned. Estimated and verified results always stay separate.",
    icon: "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4z",
  },
];

const opportunities = [
  {
    title: "Rebalance Meta Ads spend",
    problem: "Part of the ad budget goes to campaigns whose orders mostly come back as returns.",
    amount: "$3,672",
    risk: "Medium risk",
  },
  {
    title: "Free cash from overstock and stop stockouts",
    problem: "Cash sits in slow sellers on the shelf while best sellers keep running out.",
    amount: "$7,905",
    risk: "Low risk",
  },
  {
    title: "Make small orders pay their way",
    problem: "Orders under $25 cost more to pick, pack and ship than they bring in.",
    amount: "$2,633",
    risk: "Medium risk",
  },
];

const trust = [
  {
    title: "Every figure is calculated",
    body: "Each number comes from a calculation on your own data, and you can trace where it came from.",
  },
  {
    title: "AI writes words, not numbers",
    body: "AI only writes the explanation. Every number in it is checked against the calculation, one by one.",
  },
  {
    title: "Demo data is labelled",
    body: "Anything built on sample data carries a clear “Simulated” label, everywhere it appears.",
  },
  {
    title: "Estimates stay estimates",
    body: "Expected gains and verified results are kept apart, so you always know what is real money.",
  },
];

const insight = [
  { label: "Sales from ads (4.0x ROAS)", value: "$20,000" },
  { label: "Returned orders", value: "−$6,000" },
  { label: "Product and shipping cost", value: "−$9,400" },
  { label: "Ad spend", value: "−$5,000" },
];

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

export default function Home() {
  return (
    <div className="lv-page overflow-x-clip">
      <noscript>
        <style>{"[data-reveal]{opacity:1!important;transform:none!important}.lv-bar{transform:none!important}.lv-line{stroke-dashoffset:0!important}.lv-fade{opacity:1!important}"}</style>
      </noscript>
      <RevealObserver />

      <nav aria-label="Main" className="sticky top-0 z-50 border-b border-white/10 bg-[#060d22]/90 backdrop-blur-xl">
        <div className={`${wrap} flex h-16 items-center justify-between gap-4`}>
          <Link href="/" aria-label="Leverage home" className="shrink-0">
            <Logo light className="h-6 w-auto sm:h-8" />
          </Link>
          <div className="hidden items-center gap-8 text-[0.95rem] text-white/75 md:flex">
            <a href="#how" className="hover:text-white">How it works</a>
            <a href="#why" className="hover:text-white">Why</a>
            <a href="#trust" className="hover:text-white">Trust</a>
          </div>
          <div className="flex items-center gap-2 sm:gap-4">
            <Link href="/sign-in" className="px-1 text-[0.95rem] font-medium whitespace-nowrap text-white/85 hover:text-white">
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="inline-flex h-10 items-center rounded-full bg-white px-4 whitespace-nowrap text-[0.95rem] font-semibold text-ink transition hover:bg-white/90 sm:px-5"
            >
              Start free
            </Link>
          </div>
        </div>
      </nav>

      <main>
        {/* Hero */}
        <section aria-labelledby="hero-title" className="relative isolate flow-root -mt-16 bg-[#060d22] pt-16 text-white">
          <div aria-hidden="true" className="absolute inset-0 -z-10 overflow-hidden">
            <div className="lv-blob top-[-10%] left-[-10%] h-[38rem] w-[38rem] bg-brand-bright" />
            <div className="lv-blob lv-blob-2 top-[5%] right-[-15%] h-[34rem] w-[34rem] bg-violet" />
            <div className="lv-blob lv-blob-3 top-[45%] left-[25%] h-[30rem] w-[30rem] bg-brand-deep" />
            <div className="lv-grid absolute inset-0" />
            <div className="lv-noise absolute inset-0" />
            <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-b from-transparent to-ink" />
          </div>

          <div className={`${wrap} flex flex-col items-center pt-16 text-center sm:pt-24`}>
            <LogoMark id="hero-mark" className="lv-glow h-16 w-16 sm:h-20 sm:w-20" />
            <p className="lv-rise mt-8 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-sm text-white/80 [animation-delay:80ms]">
              For small and medium-sized businesses
            </p>
            <h1
              id="hero-title"
              className="lv-rise mt-6 max-w-5xl text-[2.6rem] text-balance leading-[1.02] font-semibold sm:text-7xl lg:text-[5.6rem] [animation-delay:160ms]"
            >
              Your business is leaking profit.{" "}
              <span className="lv-shine bg-gradient-to-r from-[#5fb4ff] via-[#8f8bff] to-[#c4a8ff] bg-clip-text text-transparent">
                Leverage finds it.
              </span>
            </h1>
            <p className="lv-rise mt-6 max-w-2xl text-lg leading-relaxed text-white/75 sm:text-xl [animation-delay:240ms]">
              We connect your sales, marketing, inventory and finance numbers, show where money slips away, and tell
              you how much you can win back every month.
            </p>
            <div className="lv-rise mt-10 flex w-full flex-col gap-3 sm:w-auto sm:flex-row [animation-delay:320ms]">
              <Cta href="/sign-up">
                Find my hidden profit
                <span aria-hidden="true">→</span>
              </Cta>
              <Cta href="#how" variant="ghost">
                See how it works
              </Cta>
            </div>
            <p className="lv-rise mt-5 text-sm text-white/55 [animation-delay:400ms]">Try it on demo data first. No setup needed.</p>
          </div>

          <div className={`${wrap} lv-rise relative z-10 mt-16 -mb-48 max-w-5xl sm:mt-20 [animation-delay:500ms]`}>
            <ProductPreview />
          </div>
        </section>

        {/* How it works */}
        <section id="how" aria-labelledby="how-title" className="scroll-mt-16 bg-surface pt-64 pb-24 sm:pb-32">
          <div className={wrap}>
            <div data-reveal className="max-w-3xl">
              <p className={`${eyebrow} text-brand`}>How it works</p>
              <h2 id="how-title" className="mt-4 text-4xl leading-[1.05] font-semibold sm:text-6xl">
                From scattered files to money back, in four steps.
              </h2>
            </div>
            <ol className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((s, i) => (
                <li
                  key={s.title}
                  data-reveal
                  style={{ transitionDelay: `${i * 90}ms` }}
                  className="group relative rounded-[var(--radius-card)] border border-line bg-card p-6 shadow-soft transition hover:-translate-y-1 hover:shadow-lift"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-gradient text-white">
                      <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d={s.icon} />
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
              <p className={`${eyebrow} text-brand`}>Why losses stay hidden</p>
              <h2 id="why-title" className="mt-4 text-4xl leading-[1.05] font-semibold sm:text-6xl">
                Each system looks fine. <span className="text-gradient">Together, they don’t.</span>
              </h2>
              <p className="mt-6 text-lg leading-relaxed text-ink-soft sm:text-xl">
                Your ad dashboard shows sales. Your store shows orders. Your stock sheet and your books each tell part
                of the story. Losses live in the gaps between them, and nobody has time to join them up by hand.
                Leverage does it for you.
              </p>
            </div>
            <Silos />
          </div>

          <div className={`${wrap} mt-20`}>
            <div data-reveal className="grid overflow-hidden rounded-[1.75rem] border border-line bg-surface md:grid-cols-[1.1fr_1fr]">
              <div className="p-7 sm:p-10">
                <p className="text-sm font-semibold text-muted">Example insight</p>
                <h3 className="mt-3 text-3xl leading-tight font-semibold sm:text-4xl">
                  The ad channel with a 4x return that actually loses money.
                </h3>
                <p className="mt-4 leading-relaxed text-ink-soft">
                  On the ad dashboard, every $1 spent brings $4 in sales. But many of those orders come back, and
                  the products cost money to make and ship. Only when sales, returns and costs sit side by side does the
                  real result show up.
                </p>
              </div>
              <dl className="flex flex-col justify-center gap-1 border-t border-line bg-card p-7 sm:p-10 md:border-t-0 md:border-l">
                {insight.map((row) => (
                  <div key={row.label} className="flex items-baseline justify-between gap-4 py-2">
                    <dt className="text-ink-soft">{row.label}</dt>
                    <dd className="num font-semibold">{row.value}</dd>
                  </div>
                ))}
                <div className="mt-2 flex items-baseline justify-between gap-4 border-t-2 border-ink pt-4">
                  <dt className="font-display text-xl font-semibold">Real result each month</dt>
                  <dd className="num font-display text-3xl font-semibold text-bad">−$400</dd>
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
                <p className={`${eyebrow} text-brand`}>What you get</p>
                <h2 id="opps-title" className="mt-4 text-4xl leading-[1.05] font-semibold sm:text-6xl">
                  Clear opportunities, priced in dollars.
                </h2>
              </div>
              <p className="max-w-sm text-lg text-ink-soft">
                Three findings from our example business, worth{" "}
                <strong className="num font-semibold text-ink">$14,210</strong> a month together.
              </p>
            </div>
            <ul className="mt-14 grid gap-5 lg:grid-cols-3">
              {opportunities.map((o, i) => (
                <li
                  key={o.title}
                  data-reveal
                  style={{ transitionDelay: `${i * 110}ms` }}
                  className="relative flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-line bg-card p-7 shadow-soft transition hover:-translate-y-1 hover:shadow-lift"
                >
                  <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-brand-gradient" />
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-muted">Estimated gain</span>
                    <span
                      className={`rounded-full px-3 py-1 text-xs font-semibold ${o.risk === "Low risk" ? "bg-good/10 text-good" : "bg-warn/10 text-warn"}`}
                    >
                      {o.risk}
                    </span>
                  </div>
                  <p className="num mt-2 font-display text-5xl font-semibold">
                    {o.amount}
                    <span className="text-xl font-medium text-muted">/mo</span>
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
              <p className={`${eyebrow} text-[#7cc0ff]`}>Trust</p>
              <h2 id="trust-title" className="mt-4 text-5xl leading-[1.02] font-semibold sm:text-7xl">
                AI never invents numbers.
              </h2>
              <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/70 sm:text-xl">
                Money decisions need numbers you can stand behind. So the math is done by plain calculations, and AI
                is only allowed to explain it.
              </p>
              <figure className="mt-10 rounded-2xl border border-white/15 bg-white/5 p-5 sm:p-6">
                <blockquote className="text-lg leading-relaxed text-white/90">
                  “Moving <mark className="lv-check">$2,100</mark> from your weakest campaign to your best one should add
                  about <mark className="lv-check">$3,672</mark> profit a month.”
                </blockquote>
                <figcaption className="mt-4 flex items-center gap-2 text-sm text-[#6ee7b7]">
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                    <path d="M5 12l5 5L20 7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                  2 of 2 numbers match the calculation
                </figcaption>
              </figure>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2">
              {trust.map((t, i) => (
                <li
                  key={t.title}
                  data-reveal
                  style={{ transitionDelay: `${i * 90}ms` }}
                  className="rounded-[var(--radius-card)] border border-white/10 bg-white/[0.04] p-6"
                >
                  <span className="num font-display text-sm font-semibold text-[#7cc0ff]">0{i + 1}</span>
                  <h3 className="mt-3 text-xl font-semibold">{t.title}</h3>
                  <p className="mt-2 leading-relaxed text-white/70">{t.body}</p>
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
              <LogoMark id="cta-mark" className="absolute -right-10 -bottom-10 -z-10 h-64 w-64 opacity-20 mix-blend-overlay sm:h-96 sm:w-96" />
              <h2 id="cta-title" className="mx-auto max-w-3xl text-4xl leading-[1.05] font-semibold sm:text-6xl">
                Find out how much profit you could keep.
              </h2>
              <p className="mx-auto mt-5 max-w-xl text-lg text-white/85 sm:text-xl">
                Start with demo data in a minute, then bring in your own files when you’re ready.
              </p>
              <div className="mt-10 flex justify-center">
                <Cta href="/sign-up" variant="white">
                  Find my hidden profit
                  <span aria-hidden="true">→</span>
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
            <span>© {new Date().getFullYear()} Leverage</span>
          </div>
          <Link href="/sign-in" className="font-medium text-ink-soft hover:text-ink">
            Sign in
          </Link>
        </div>
      </footer>
    </div>
  );
}
