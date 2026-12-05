import Image from "next/image";

/** The Leverage arrow mark, redrawn as SVG from public/brand/leverage-logo-source.webp. */
export function LogoMark({ className = "h-8 w-8", id = "lm" }: { className?: string; id?: string }) {
  return (
    <svg viewBox="6 12 258 232" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-top`} x1="53" y1="99" x2="260" y2="17" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#0A8CFF" />
          <stop offset="1" stopColor="#0A5CF8" />
        </linearGradient>
        <linearGradient id={`${id}-side`} x1="230" y1="20" x2="200" y2="240" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1450E6" />
          <stop offset="1" stopColor="#5A2BCB" />
        </linearGradient>
        <linearGradient id={`${id}-tail`} x1="10" y1="237" x2="153" y2="148" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#0A6CF4" />
          <stop offset="1" stopColor="#0A2FB0" />
        </linearGradient>
      </defs>
      <path d="M53 99 L131 24 Q138 17 150 16 L254 17 Q259 17 258 20 L180 99 Z" fill={`url(#${id}-top)`} />
      <path d="M180 99 L258 20 Q261 21 261 25 L261 145 Q261 160 250 172 L181 240 Z" fill={`url(#${id}-side)`} />
      <path d="M10 190 Q10 183 16 178 L48 151 Q52 148 58 148 L153 148 L77 226 Q68 237 56 237 L10 237 Z" fill={`url(#${id}-tail)`} />
    </svg>
  );
}

/** Full lockup (mark + wordmark) cut from the supplied logo. `light` = white wordmark for dark backgrounds. */
export function Logo({ light = false, className = "h-8 w-auto" }: { light?: boolean; className?: string }) {
  return (
    <Image
      src={light ? "/brand/logo-light.png" : "/brand/logo.png"}
      alt="Leverage"
      width={626}
      height={113}
      className={className}
      priority
    />
  );
}
