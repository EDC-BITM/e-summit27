"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { join, site } from "@/lib/content";
import { Button } from "@/components/ui/Button";
import { Settle } from "@/components/ui/Settle";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Slam } from "@/components/ui/Slam";
import { Tilt } from "@/components/ui/Tilt";

export function HowToJoin() {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section id="join" className="relative scroll-mt-24 border-t-2 border-cream/80 px-4 py-28 md:px-[30px]">
      <div className="mx-auto max-w-[1380px]">
        <SectionHeading index={join.index} top={join.titleTop} bottom={join.titleBottom} blurb={join.blurb} />

        <Settle className="mt-14">
          <div className="grid border-[3px] border-cream md:grid-cols-3">
            {join.steps.map((step, i) => {
              const featured = i === 1;
              const isOpen = open === i;
              return (
                <Tilt key={step.n} className={cn("relative hover:z-10", i > 0 && "border-cream max-md:border-t-[3px] md:border-l-[3px]")}>
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  className={cn(
                    "group relative flex size-full min-h-[440px] flex-col justify-between p-6 text-left md:p-7",
                    featured ? "bg-pink text-ink" : "bg-ink text-cream",
                  )}
                >
                  <div className="flex items-start justify-between">
                    <span className={cn("display text-[clamp(110px,10vw,150px)] leading-[0.85]", featured ? "text-ink" : "text-yellow")}>
                      {step.n}
                    </span>
                    <span
                      className={cn(
                        "label border-2 px-2 py-[3px] text-[10px]",
                        featured ? "border-ink bg-ink text-cream" : "border-cream bg-cream text-ink",
                      )}
                    >
                      {step.chip}
                    </span>
                  </div>

                  <div>
                    <h3 className="display text-[clamp(32px,2.8vw,40px)] leading-none">{step.title}</h3>
                    <p className={cn("mt-3 text-[15px] leading-[1.45]", featured ? "text-ink/85" : "text-cream/75")}>{step.body}</p>
                    <span
                      className={cn(
                        "label mt-6 inline-block text-[10.5px] underline-offset-4 group-hover:underline",
                        featured ? "text-ink" : "text-pink",
                      )}
                    >
                      Pro tip // click to open ↗
                    </span>
                  </div>

                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        initial={{ clipPath: "inset(100% 0 0 0)" }}
                        animate={{ clipPath: "inset(0% 0 0 0)" }}
                        exit={{ clipPath: "inset(100% 0 0 0)" }}
                        transition={{ duration: 0.35, ease: [0.65, 0, 0.35, 1] }}
                        className="absolute inset-0 flex flex-col justify-between bg-yellow p-6 text-ink md:p-7"
                      >
                        <span className="label text-[11px]">Pro tip // step {step.n}</span>
                        <p className="display text-[clamp(28px,2.4vw,36px)] leading-[1.02]">{step.tip}</p>
                        <span className="label text-[10.5px]">Click to close ✕</span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </button>
                </Tilt>
              );
            })}
          </div>
        </Settle>

        <div className="mt-10 flex flex-wrap items-center gap-5">
          <Button href={site.registerUrl} external>
            {join.primary}
          </Button>
          <Button href="#events" variant="cream">
            {join.secondary}
          </Button>
          <span className="label ml-auto text-[11px] text-cream/75">{join.footnote}</span>
        </div>
      </div>

      <Slam
        rotate={8}
        className="display absolute right-[8%] -bottom-6 z-10 border-[3px] border-ink bg-yellow px-4 py-2 text-[22px] text-ink shadow-[5px_5px_0_0_var(--color-pink)]"
      >
        {join.sticker}
      </Slam>
    </section>
  );
}
