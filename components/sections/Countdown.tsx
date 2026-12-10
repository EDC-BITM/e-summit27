"use client";

import { AnimatePresence, motion } from "motion/react";
import { countdown, site } from "@/lib/content";
import { pad, useCountdown } from "@/lib/useCountdown";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { StarField } from "@/components/ui/StarField";
import { SplitText } from "@/components/ui/SplitText";

export function Countdown() {
  const left = useCountdown(site.startsAt);
  const units = [
    { label: "Days", value: pad(left?.days) },
    { label: "Hrs", value: pad(left?.hours) },
    { label: "Min", value: pad(left?.minutes) },
    { label: "Sec", value: pad(left?.seconds) },
  ];

  return (
    <section
      id="countdown"
      className="relative scroll-mt-24 overflow-hidden border-y-2 border-cream/80 px-4 pt-28 md:px-[30px]"
      style={{ background: "linear-gradient(180deg,#0e0b14 0%,#1d0d2e 45%,#4a1250 80%,#7a1a62 100%)" }}
    >
      <StarField count={90} seed={11} className="absolute inset-0" />

      <span className="display absolute top-[22%] left-[3%] hidden -rotate-[10deg] items-center gap-2 border-2 border-ink bg-pink px-3 py-1 text-[18px] text-ink shadow-[4px_4px_0_0_var(--color-ink)] md:flex">
        <span className="size-2 animate-rec rounded-full bg-ink" />
        {countdown.stickerLeft}
      </span>
      <span className="display absolute top-[17%] right-[4%] hidden rotate-[9deg] border-2 border-ink bg-yellow px-3 py-1 text-[18px] text-ink shadow-[4px_4px_0_0_var(--color-pink)] md:block">
        {countdown.stickerRight}
      </span>

      <div className="relative z-10 mx-auto flex max-w-[1000px] flex-col items-center text-center">
        <Chip tone="yellow">{countdown.index}</Chip>
        <h2 className="display mt-5 text-[clamp(48px,6.4vw,92px)] text-cream">
          <SplitText text={countdown.title} />
        </h2>

        <div className="mt-6 flex items-start gap-1 sm:gap-4" role="timer" aria-live="off">
          {units.map((u, i) => (
            <div key={u.label} className="flex items-start gap-1 sm:gap-4">
              <div className="flex flex-col items-center">
                <div className="flex gap-[3px] border-2 border-ink bg-cream px-2 shadow-[5px_5px_0_0_var(--color-pink)] max-sm:px-1.5 sm:px-3 sm:shadow-[7px_7px_0_0_var(--color-pink)]">
                  {u.value.split("").map((d, j) => (
                    <Digit key={j} d={d} />
                  ))}
                </div>
                <span className="label mt-4 text-[11px] text-cream">{u.label}</span>
              </div>
              {i < units.length - 1 && <span className="display mt-[0.3em] text-[clamp(24px,5vw,64px)] leading-none text-cream/80">:</span>}
            </div>
          ))}
        </div>

        <p className="mt-9 border-2 border-cream bg-ink/70 px-4 py-2 text-[15px] font-semibold text-cream">{countdown.note}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-5">
          <Button href={site.registerUrl} external>
            {countdown.primary}
          </Button>
          <Button href="#roles" variant="cream">
            {countdown.secondary}
          </Button>
        </div>
      </div>

      {/* sunset + floor */}
      <div className="relative mt-10 h-[300px]" aria-hidden="true">
        <div className="sun absolute bottom-[110px] left-1/2 aspect-square w-[min(330px,70vw)] -translate-x-1/2 rounded-full" />
        <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="absolute inset-x-0 bottom-[108px] h-[70px] w-full">
          <path
            d="M0 120 L0 90 L90 60 L200 85 L300 40 L420 80 L520 70 L560 120 Z M880 120 L920 70 L1040 85 L1150 45 L1260 80 L1360 60 L1440 85 L1440 120 Z"
            fill="#1a0820"
            stroke="#ff4fa3"
            strokeWidth="3"
          />
        </svg>
        <div className="absolute inset-x-[-40%] bottom-0 h-[110px] overflow-hidden border-t-[3px] border-pink">
          <div className="synth-floor absolute inset-x-0 top-0 h-[300%]" />
        </div>
      </div>
    </section>
  );
}

function Digit({ d }: { d: string }) {
  return (
    <span className="display relative inline-block h-[1.05em] w-[0.6em] overflow-hidden text-center text-[clamp(34px,9vw,104px)] leading-[1.05] text-ink">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={d}
          className="absolute inset-0"
          initial={{ y: "-100%" }}
          animate={{ y: "0%" }}
          exit={{ y: "100%", opacity: 0.3 }}
          transition={{ duration: 0.35, ease: [0.65, 0, 0.35, 1] }}
        >
          {d}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
