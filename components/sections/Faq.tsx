"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { faq, site } from "@/lib/content";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Plus } from "@/components/ui/Icons";
import { Reveal } from "@/components/ui/Reveal";
import { SplitText } from "@/components/ui/SplitText";

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id="faq" className="relative scroll-mt-24 px-4 py-28 md:px-[30px]">
      <div className="mx-auto grid max-w-[1380px] gap-14 lg:grid-cols-[minmax(0,420px)_1fr] lg:gap-10">
        <Reveal className="lg:sticky lg:top-32 lg:self-start">
          <Chip>{faq.index}</Chip>
          <h2 className="display mt-5 text-[clamp(56px,6.7vw,96px)]">
            <SplitText text={faq.titleTop} letterClassName="text-cream" className="block" />
            <SplitText text={faq.titleBottom} letterClassName="text-sunset-warm pb-[0.08em]" className="block" delay={0.15} />
          </h2>
          <p className="mt-5 max-w-[360px] text-[16px] leading-[1.45] text-cream/80">{faq.blurb}</p>
          <div className="mt-7">
            <Button href={site.contactUrl} external variant="cream">
              {faq.cta}
            </Button>
          </div>
          <div className="mt-10 max-w-[380px] border-[3px] border-ink bg-yellow p-4 text-ink shadow-[8px_8px_0_0_var(--color-pink)]">
            <span className="label text-[10.5px]">{faq.card.k}</span>
            <p className="display mt-1 text-[48px] leading-none">{faq.card.v}</p>
            <p className="mt-2 text-[14px] font-semibold">{faq.card.note}</p>
          </div>
        </Reveal>

        <div className="space-y-5">
          {faq.items.map((item, i) => {
            const isOpen = open === i;
            return (
              <Reveal key={item.q} delay={i * 0.04}>
                <div
                  className={cn(
                    "border-[3px] bg-ink transition-[box-shadow,border-color] duration-200",
                    isOpen ? "border-yellow shadow-[7px_7px_0_0_var(--color-pink)]" : "border-cream shadow-[7px_7px_0_0_var(--color-yellow)]",
                  )}
                >
                  <h3>
                    <button
                      type="button"
                      onClick={() => setOpen(isOpen ? null : i)}
                      aria-expanded={isOpen}
                      aria-controls={`faq-${i}`}
                      className="flex w-full items-center justify-between gap-6 px-5 py-5 text-left"
                    >
                      <span className="display text-[clamp(20px,1.8vw,24px)] leading-tight text-cream">{item.q}</span>
                      <span
                        className={cn(
                          "grid size-[28px] shrink-0 place-items-center border-2 border-ink text-ink transition-[transform,background-color] duration-200",
                          isOpen ? "rotate-45 bg-pink" : "bg-yellow",
                        )}
                      >
                        <Plus />
                      </span>
                    </button>
                  </h3>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        id={`faq-${i}`}
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="max-w-[720px] px-5 pb-6 text-[15.5px] leading-[1.55] text-cream/80">{item.a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
