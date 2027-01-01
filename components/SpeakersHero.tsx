"use client";

import React, { useCallback, useEffect, useState } from "react";
import { afterPageReveal } from "@/lib/curved-wipe";
import dynamic from "next/dynamic";
import { site } from "@/lib/content";
import { pad, useCountdown } from "@/lib/useCountdown";
import { Spotlight } from "@/components/ui/spotlight";

const SpeakersStage3D = dynamic(() => import("@/components/SpeakersStage3D"), {
  ssr: false,
});

function WebglFallbackStage() {
  const left = useCountdown(site.startsAt);
  const units = [
    { label: "Days", value: pad(left?.days) },
    { label: "Hrs", value: pad(left?.hours) },
    { label: "Min", value: pad(left?.minutes) },
    { label: "Sec", value: pad(left?.seconds) },
  ];

  return (
    <div className="relative z-10 mx-auto flex w-full max-w-5xl flex-col items-center px-4 text-center">
      <p
        className="text-balance text-[clamp(2.5rem,7.2vw,5.5rem)] leading-[0.94] font-extrabold tracking-[0.03em] text-white"
        style={{
          fontFamily: "var(--font-saira-condensed), 'Saira Condensed', sans-serif",
          fontWeight: 800,
        }}
      >
        WHO&apos;S TAKING THE STAGE?
      </p>
      <div
        className="mt-8 flex items-center justify-center gap-2 rounded-2xl border border-white/15 bg-black/55 px-5 py-4 backdrop-blur-md sm:gap-5 sm:px-8 sm:py-5"
        role="timer"
        aria-live="off"
      >
        {units.map((u, idx) => (
          <React.Fragment key={u.label}>
            <div className="flex min-w-[3.4rem] flex-col items-center sm:min-w-[4.75rem]">
              <span
                className="text-[clamp(1.6rem,5vw,3.2rem)] leading-none font-bold text-white tabular-nums"
                style={{ fontFamily: "var(--font-orbitron), 'Orbitron', monospace", fontWeight: 700 }}
              >
                {u.value}
              </span>
              <span className="mt-2 text-[10px] tracking-[0.2em] text-white/75 uppercase">{u.label}</span>
            </div>
            {idx < units.length - 1 && (
              <span className="-mt-4 text-[clamp(1.3rem,3.6vw,2.4rem)] font-bold text-white/85">:</span>
            )}
          </React.Fragment>
        ))}
      </div>
      <p className="mt-7 text-sm tracking-[0.04em] text-white/80 sm:text-base">
        The voices shaping what&apos;s next will be revealed soon.
      </p>
    </div>
  );
}

export function SpeakersHero({ onHeroReady }: { onHeroReady?: () => void }) {
  const [mountStage, setMountStage] = useState(false);
  useEffect(() => afterPageReveal(() => setMountStage(true)), []);
  const [stageReady, setStageReady] = useState(false);
  const [useFallback, setUseFallback] = useState(false);

  const handleStageReady = useCallback(() => {
    setStageReady(true);
    onHeroReady?.();
  }, [onHeroReady]);

  const handleWebglFallback = useCallback(() => {
    setUseFallback(true);
    setStageReady(true);
    onHeroReady?.();
  }, [onHeroReady]);

  return (
    <section
      aria-labelledby="speakers-hero-heading"
      className="relative isolate flex h-[100svh] min-h-[38rem] w-full flex-col items-center justify-center overflow-hidden bg-[#07020a]"
    >
      {/* Semantic heading for accessibility; visually rendered as actual 3D geometry on the GLB stage */}
      <h1 id="speakers-hero-heading" className="sr-only">
        Who&apos;s Taking the Stage?
      </h1>

      {/* Show the countdown during the wipe and while the 3D stage loads. */}
      <div
        aria-hidden={stageReady && !useFallback}
        className={`transition-opacity duration-700 motion-reduce:transition-none ${stageReady && !useFallback ? "opacity-0" : "opacity-100"}`}
      >
        <WebglFallbackStage />
      </div>
      <div
        className={`absolute inset-0 transition-opacity duration-700 ease-out motion-reduce:transition-none ${
          stageReady && !useFallback ? "opacity-100" : "opacity-0"
        }`}
      >
        {/* Layer 1 (z-0): Full-screen GLB auditorium, 3D Text3D heading, and LED screen countdown */}
        {mountStage && !useFallback && (
          <SpeakersStage3D
            onStageReady={handleStageReady}
            onWebglFallback={handleWebglFallback}
          />
        )}

        {/* Layer 2 (z-[1]): Subtle dark auditorium perimeter vignette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(ellipse_78%_70%_at_50%_48%,transparent_44%,rgba(7,2,10,0.68)_100%)]"
        />

        {/* Layer 3 (z-[2]): Overhead stage spotlights illuminating the 3D auditorium */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[2] overflow-hidden mix-blend-screen"
        >
          <Spotlight
            className="h-full w-full opacity-55 blur-[3px] sm:blur-[5px]"
            color="#ff008a"
            count={3}
            dust={0}
            haze={0.85}
            intensity={0.28}
            interactive={true}
            reach={1.0}
            softness={0.2}
            sway={1.8}
            width={0.46}
          />
        </div>
      </div>
    </section>
  );
}
