"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n/client";

/** The ad, playing silently in a loop like part of the page, with one button to turn the sound on or off. */
export function AdVideo() {
  const v = useI18n().t.landing.video;
  const [muted, setMuted] = useState(true);
  const ref = useRef<HTMLVideoElement>(null);

  // Phones that are saving battery refuse to start a video by themselves and show their own play button.
  // That button is hidden (globals.css), and the video starts at the visitor's first touch instead.
  useEffect(() => {
    const play = () => void ref.current?.play().catch(() => {});
    play();
    document.addEventListener("pointerdown", play, { once: true });
    return () => document.removeEventListener("pointerdown", play);
  }, []);
  return (
    <div className="relative overflow-hidden rounded-[1.75rem] border border-line bg-ink shadow-[0_40px_100px_-40px_rgb(20_80_230_/_0.45)]">
      <video ref={ref} autoPlay loop muted={muted} playsInline poster="/landing/ad-poster.jpg" aria-label={v.label} className="lv-video block aspect-video w-full">
        <source src="/landing/ad-en.mp4" type="video/mp4" />
      </video>
      <button
        type="button"
        onClick={() => setMuted((m) => !m)}
        aria-label={muted ? v.unmute : v.mute}
        title={muted ? v.unmute : v.mute}
        className="absolute end-3 bottom-3 flex h-11 w-11 items-center justify-center rounded-full bg-ink/60 text-white backdrop-blur transition hover:bg-ink/80 sm:end-5 sm:bottom-5"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M11 5 6 9H3v6h3l5 4V5z" fill="currentColor" />
          {muted ? <path d="m16 9 5 6m0-6-5 6" /> : <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />}
        </svg>
      </button>
    </div>
  );
}
