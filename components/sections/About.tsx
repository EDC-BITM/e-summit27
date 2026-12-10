"use client";

import { animate, useInView } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { about, site } from "@/lib/content";
import { useCountdown } from "@/lib/useCountdown";
import { Reveal } from "@/components/ui/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";

export function About() {
  return (
    <section id="about" className="relative scroll-mt-24 px-4 pt-16 pb-28 md:px-[30px]">
      <div className="mx-auto max-w-[1380px]">
        <SectionHeading index={about.index} top={about.titleTop} bottom={about.titleBottom} blurb={about.blurb} />

        <div className="mt-16 grid border-[3px] border-cream md:grid-cols-2 xl:grid-cols-4">
          {about.features.map((f, i) => (
            <Reveal
              key={f.n}
              delay={i * 0.08}
              className="flex flex-col justify-between gap-8 border-cream p-6 max-xl:border-b-[3px] md:p-7 md:odd:border-r-[3px] xl:border-r-[3px]"
            >
              <div>
                <span className="label text-[12px] text-pink">{f.n} ——</span>
                <h3 className="display mt-8 text-[34px] leading-none text-cream">{f.title}</h3>
                <p className="mt-3 text-[15px] leading-[1.45] text-cream/75">{f.body}</p>
              </div>
              <div className="border-t-2 border-cream/25 pt-4">
                <span className="display block text-[44px] leading-none text-yellow">{f.stat}</span>
                <span className="label mt-1 block text-[10.5px] text-cream/70">{f.statLabel}</span>
              </div>
            </Reveal>
          ))}
          <DaysCard />
        </div>
      </div>
    </section>
  );
}

function DaysCard() {
  const left = useCountdown(site.startsAt);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true });
  const [shown, setShown] = useState(0);

  useEffect(() => {
    if (!inView || !left) return;
    const controls = animate(0, left.days, {
      duration: 1.6,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setShown(Math.round(v)),
    });
    return () => controls.stop();
    // Only animate once, when the card first appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, left === null]);

  return (
    <div ref={ref} className="flex flex-col justify-between gap-6 bg-yellow p-6 text-ink md:p-7">
      <span className="label text-[11px]">Countdown / Live</span>
      <div>
        <span className="display block text-[clamp(84px,8vw,112px)] leading-[0.9] tabular-nums">{shown}</span>
        <span className="label mt-2 block text-[11.5px]">Days to E-Summit {site.edition}</span>
      </div>
      <div className="flex items-center justify-between border-t-2 border-ink pt-3">
        <span className="display text-[26px] leading-none text-pink-hot">{site.dateLabel.split(",")[0]}</span>
        <span className="label text-[10px]">{site.venue}</span>
      </div>
    </div>
  );
}
