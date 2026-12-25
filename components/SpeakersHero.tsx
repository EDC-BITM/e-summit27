"use client";

import React from "react";
import { site } from "@/lib/content";
import { pad, useCountdown } from "@/lib/useCountdown";

export function SpeakersHero() {
  const left = useCountdown(site.startsAt);

  const units = [
    { label: "Days", value: pad(left?.days) },
    { label: "Hrs", value: pad(left?.hours) },
    { label: "Min", value: pad(left?.minutes) },
    { label: "Sec", value: pad(left?.seconds) },
  ];

  return (
    <section
      aria-labelledby="speakers-hero-heading"
      className="relative flex min-h-[min(100svh,54rem)] w-full flex-col items-center justify-center px-4 pt-28 pb-20 sm:min-h-[42rem] sm:px-6 sm:pt-32 sm:pb-24 md:min-h-[48rem] md:px-8"
    >
      <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center text-center">
        <h1
          id="speakers-hero-heading"
          className="text-balance text-[clamp(2.85rem,8vw,6.25rem)] leading-[0.94] font-extrabold tracking-[0.03em] text-white"
          style={{
            fontFamily: "var(--font-saira-condensed), 'Saira Condensed', sans-serif",
            fontWeight: 800,
          }}
        >
          Who&apos;s Taking the Stage?
        </h1>

        <div
          className="mt-8 flex items-center justify-center gap-1.5 sm:mt-10 sm:gap-3.5 md:gap-4"
          role="timer"
          aria-live="off"
          aria-label="Countdown to E-Summit speaker reveal"
        >
          {units.map((unit, index) => (
            <React.Fragment key={unit.label}>
              <div className="flex flex-col items-center">
                <div className="flex min-w-[4.1rem] items-center justify-center rounded-xl border border-white/15 bg-black/45 px-2.5 py-2.5 backdrop-blur-md sm:min-w-[5.75rem] sm:px-4 sm:py-3.5 md:min-w-[6.75rem] md:px-5 md:py-4">
                  <span
                    className="inline-block min-w-[2ch] text-center text-[clamp(1.65rem,5.2vw,3.35rem)] leading-none font-bold tracking-[0.06em] text-white tabular-nums"
                    style={{
                      fontFamily: "var(--font-orbitron), 'Orbitron', monospace",
                      fontWeight: 700,
                    }}
                  >
                    {unit.value}
                  </span>
                </div>
                <span className="mt-2.5 text-[10px] font-medium tracking-[0.22em] text-white/75 uppercase sm:mt-3 sm:text-[11px]">
                  {unit.label}
                </span>
              </div>

              {index < units.length - 1 && (
                <span
                  aria-hidden="true"
                  className="-mt-6 text-[clamp(1.35rem,4vw,2.6rem)] leading-none font-bold text-white/90 select-none"
                  style={{
                    fontFamily: "var(--font-orbitron), 'Orbitron', monospace",
                    fontWeight: 700,
                  }}
                >
                  :
                </span>
              )}
            </React.Fragment>
          ))}
        </div>

        <p className="mt-8 max-w-xl text-[clamp(0.95rem,1.6vw,1.15rem)] leading-relaxed tracking-[0.04em] text-white/85 sm:mt-10">
          The voices shaping what&apos;s next will be revealed soon.
        </p>
      </div>
    </section>
  );
}
