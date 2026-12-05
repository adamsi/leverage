"use client";

import { useEffect, useRef } from "react";

type Props = { value: number; prefix?: string; suffix?: string; decimals?: number };

function format(n: number, { prefix = "", suffix = "", decimals = 0 }: Omit<Props, "value">) {
  return prefix + n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix;
}

/** Renders the final number (server + no-JS), then counts up from zero the first time it scrolls into view. */
export function CountUp({ value, prefix, suffix, decimals }: Props) {
  const ref = useRef<HTMLSpanElement>(null);
  const opts = { prefix, suffix, decimals };
  const final = format(value, opts);

  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const o = { prefix, suffix, decimals };
    el.textContent = format(0, o);
    let raf = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        const start = performance.now();
        const tick = (now: number) => {
          const p = Math.min(1, (now - start) / 1600);
          el.textContent = format(value * (1 - Math.pow(1 - p, 3)), o);
          if (p < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, prefix, suffix, decimals]);

  return (
    <>
      <span className="sr-only">{final}</span>
      <span ref={ref} aria-hidden="true" className="num">
        {final}
      </span>
    </>
  );
}
