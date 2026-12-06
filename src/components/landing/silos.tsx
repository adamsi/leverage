import type { Dictionary } from "@/i18n/dictionaries";

// Physical positions on purpose: the layout is symmetric, so it reads the same in both directions.
const silos = [
  { key: "sales", x: 18, y: 17 },
  { key: "marketing", x: 82, y: 17 },
  { key: "inventory", x: 18, y: 83 },
  { key: "finance", x: 82, y: 83 },
] as const;

/** Four disconnected systems whose lines draw into one shared view when scrolled into sight. */
export function Silos({ t }: { t: Dictionary["landing"]["why"] }) {
  return (
    <div data-reveal className="relative mx-auto aspect-[4/3] w-full max-w-xl">
      <svg viewBox="0 0 400 300" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <linearGradient id="silo-line" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#0a8cff" />
            <stop offset="1" stopColor="#5a2bcb" />
          </linearGradient>
        </defs>
        {silos.map((s, i) => {
          const x = s.x * 4;
          const y = s.y * 3;
          return (
            <path
              key={s.key}
              d={`M${x} ${y} C ${x} 150, ${(x + 200) / 2} 150, 200 150`}
              pathLength={1}
              fill="none"
              stroke="url(#silo-line)"
              strokeWidth="2.5"
              strokeLinecap="round"
              className="lv-line"
              style={{ "--d": `${300 + i * 150}ms` } as React.CSSProperties}
            />
          );
        })}
      </svg>
      {silos.map((s) => (
        <div
          key={s.key}
          className="absolute w-[34%] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-line bg-card px-3 py-2.5 shadow-soft sm:px-4 sm:py-3"
          style={{ left: `${s.x}%`, top: `${s.y}%` }}
        >
          <p className="font-display text-base font-semibold sm:text-lg">{t.silos[s.key].name}</p>
          <p className="text-xs text-muted sm:text-sm">{t.silos[s.key].note}</p>
        </div>
      ))}
      <div className="lv-hub absolute top-1/2 left-1/2 flex w-[36%] -translate-x-1/2 -translate-y-1/2 flex-col items-center rounded-2xl bg-ink px-3 py-2.5 text-center text-white shadow-lift sm:py-4">
        <p className="font-display text-base font-semibold sm:text-xl">{t.hub}</p>
        <p className="hidden text-sm text-white/70 sm:block">{t.hubNote}</p>
      </div>
    </div>
  );
}
