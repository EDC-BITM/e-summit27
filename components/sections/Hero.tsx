"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { hero, site } from "@/lib/content";
import { useIntroDone } from "@/lib/intro";
import { pad, useCountdown } from "@/lib/useCountdown";
import { Button } from "@/components/ui/Button";
import { Play } from "@/components/ui/Icons";
import { Magnetic } from "@/components/ui/Magnetic";
import { NightScene } from "@/components/ui/NightScene";
import { Stars } from "@/components/ui/Stars";

const hidden = { opacity: 0, y: 18, scale: 0.96 };

/** Pops a HUD element in once the preloader has lifted. */
const pop = (delay: number, ready: boolean) => ({
  initial: hidden,
  animate: ready ? { opacity: 1, y: 0, scale: 1 } : hidden,
  transition: { delay, duration: 0.6, ease: [0.16, 1, 0.3, 1] as const },
});

/** The info bar cells rise in one after another. */
const rise = (i: number, ready: boolean) => ({
  initial: { opacity: 0, y: 60 },
  animate: ready ? { opacity: 1, y: 0 } : { opacity: 0, y: 60 },
  transition: { delay: 0.55 + i * 0.12, duration: 0.6, ease: [0.22, 1.12, 0.36, 1] as const },
});

export function Hero() {
  const left = useCountdown(site.startsAt);
  const [pressed, setPressed] = useState(false);
  const ready = useIntroDone();
  const reduce = useReducedMotion();

  // the framed scene shrinks and tilts away as the page scrolls past it
  const frame = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: frame, offset: ["start 0.15", "end start"] });
  const frameScale = useTransform(scrollYProgress, [0, 1], [1, 0.88]);
  const frameRotate = useTransform(scrollYProgress, [0, 1], [0, -2.5]);

  // Press R anywhere (outside form fields) to jump to roles.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target instanceof HTMLElement ? e.target : null;
      if (el?.closest("input, textarea, select, [contenteditable]")) return;
      if (e.key.toLowerCase() !== hero.keyHint.toLowerCase() || e.metaKey || e.ctrlKey || e.altKey) return;
      setPressed(true);
      setTimeout(() => setPressed(false), 180);
      document.querySelector<HTMLAnchorElement>('a[href="#roles"]')?.click();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <section id="top" className="relative px-4 pt-[104px] md:px-[30px] md:pt-[118px]">
      <div className="relative mx-auto max-w-[1380px]">
        {/* camera strip */}
        <motion.div
          {...pop(0.1, ready)}
          className="label absolute -top-[14px] right-3 z-20 flex items-center gap-2 border-2 border-ink bg-yellow px-2 py-[3px] text-[10.5px] text-ink shadow-[4px_4px_0_0_var(--color-pink)] md:right-6"
        >
          <span className="size-[7px] animate-rec rounded-full bg-red" />
          {hero.camera}
        </motion.div>

        {/* framed scene */}
        <motion.div
          ref={frame}
          style={reduce ? undefined : { scale: frameScale, rotate: frameRotate }}
          className="relative h-[min(78vh,640px)] min-h-[520px] border-[3px] border-cream bg-ink shadow-[12px_12px_0_0_var(--color-pink)]"
        >
          <NightScene />

          {/* press-R card */}
          <motion.div
            {...pop(0.35, ready)}
            className="absolute top-5 left-4 z-10 hidden max-w-[300px] sm:flex items-start gap-3 border-2 border-ink bg-cream p-3 text-ink shadow-[6px_6px_0_0_var(--color-pink)] md:top-6 md:left-6"
          >
            <span
              className={`display grid size-[30px] shrink-0 place-items-center bg-ink text-[18px] text-cream shadow-[0_3px_0_0_#4a3d5c] transition-transform ${pressed ? "translate-y-[3px] shadow-none" : ""}`}
            >
              {hero.keyHint}
            </span>
            <p className="text-[13.5px] leading-[1.35] font-semibold">{hero.keyCopy}</p>
          </motion.div>

          {/* trailer card */}
          <Magnetic className="absolute top-[120px] left-4 z-10 hidden sm:block md:left-6">
          <motion.a
            {...pop(0.45, ready)}
            href={site.aftermovieUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-stretch"
          >
            <span className="grid w-[46px] place-items-center border-2 border-ink bg-yellow text-ink transition-colors group-hover:bg-pink">
              <Play />
            </span>
            <span className="border-y-2 border-r-2 border-ink bg-ink/90 px-3 py-[7px] backdrop-blur-sm">
              <span className="display block text-[18px] leading-none text-cream">{hero.trailerTitle}</span>
              <span className="label mt-1 block text-[10px] text-cream/60">{hero.trailerMeta}</span>
            </span>
          </motion.a>
          </Magnetic>

          {/* hype + T-minus */}
          <motion.div {...pop(0.5, ready)} className="absolute top-5 right-4 z-10 flex flex-col items-end gap-2 md:top-6 md:right-6">
            <span className="border-2 border-cream bg-ink px-2 py-[2px] text-[17px] text-cream">
              <Stars value={5} />
            </span>
            <span className="display border-2 border-green bg-ink px-3 py-[5px] text-[clamp(22px,2.4vw,32px)] leading-none text-green tabular-nums">
              T-{pad(left?.days)}:{pad(left?.hours)}:{pad(left?.minutes)}:{pad(left?.seconds)}
            </span>
          </motion.div>

          {/* edition badge */}
          <motion.div
            initial={{ opacity: 0, rotate: -40, scale: 0.6 }}
            animate={ready ? { opacity: 1, rotate: -12, scale: 1 } : { opacity: 0, rotate: -40, scale: 0.6 }}
            transition={{ delay: 0.6, type: "spring", stiffness: 160, damping: 12 }}
            className="absolute top-[44%] right-[7%] z-10 hidden size-[104px] flex-col items-center justify-center rounded-full border-[3px] border-ink bg-pink text-ink shadow-[5px_5px_0_0_var(--color-ink)] md:flex"
          >
            <span className="label text-[10px]">Edition</span>
            <span className="display text-[46px] leading-[0.9]">{site.editionNumber}</span>
          </motion.div>

          {/* title */}
          <div className="absolute inset-x-4 bottom-4 z-10 md:inset-x-6 md:bottom-2">
            <motion.span
              {...pop(0.55, ready)}
              className="label inline-block border-2 border-ink bg-ink px-2 py-[3px] text-[11px] text-green"
            >
              {hero.eyebrow}
            </motion.span>
            <motion.h1
              initial={{ opacity: 0, y: 140, scale: 1.15 }}
              animate={ready ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 140, scale: 1.15 }}
              transition={{ delay: 0.1, type: "spring", stiffness: 120, damping: 16, opacity: { delay: 0.1, duration: 0.35 } }}
              className="display drop-hard-sm-pink md:drop-hard-pink mt-1 text-[clamp(72px,13.4vw,192px)] leading-[0.88]"
            >
              <span className="text-sunset inline-block pb-[0.06em]">{site.name}</span>{" "}
              <span className="text-sunset inline-block pb-[0.06em]">{site.edition}</span>
            </motion.h1>
          </div>

          {/* radar */}
          <motion.div {...pop(0.7, ready)} className="absolute right-6 bottom-6 z-10 hidden size-[96px] lg:block">
            <Radar />
          </motion.div>
        </motion.div>

        {/* info bar */}
        <div className="mt-10 grid border-[3px] border-cream md:grid-cols-[1.45fr_1fr_1fr]">
          <motion.div {...rise(0, ready)} className="flex flex-col justify-between gap-7 p-6 md:p-7">
            <p className="max-w-[440px] text-[clamp(17px,1.5vw,21px)] leading-[1.35] text-cream">{hero.blurb}</p>
            <div className="flex flex-wrap gap-4">
              <Button href={site.registerUrl} external>
                Register now
              </Button>
              <Button href="#events" variant="cream">
                Explore events
              </Button>
            </div>
          </motion.div>

          <motion.div {...rise(1, ready)} className="flex flex-col justify-between gap-6 border-cream bg-pink p-6 text-ink max-md:border-t-[3px] md:border-l-[3px] md:p-7">
            <span className="label text-[11px] text-ink/80">{hero.status.kicker}</span>
            <p className="display text-[clamp(40px,3.6vw,52px)] leading-[0.95]">
              {hero.status.title[0]}
              <br />
              {hero.status.title[1]}
            </p>
            <span className="text-[14px] font-semibold">{hero.status.note}</span>
          </motion.div>

          <motion.div {...rise(2, ready)} className="flex flex-col justify-between gap-5 border-cream p-6 max-md:border-t-[3px] md:border-l-[3px] md:p-7">
            <span className="label flex items-center gap-2 text-[11px] text-green">
              <span className="size-2 animate-rec rounded-full bg-green" />
              {hero.live.kicker}
            </span>
            <p className="display text-[clamp(52px,4.8vw,68px)] leading-none text-yellow">
              {hero.live.value}
              <span className="ml-3 text-[0.5em] text-cream">{hero.live.unit}</span>
            </p>
            <div className="h-[14px] border-2 border-cream p-[2px]">
              <motion.div
                className="h-full bg-green"
                initial={{ width: 0 }}
                whileInView={{ width: `${hero.live.progress * 100}%` }}
                viewport={{ once: true }}
                transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
            <div>
              <span className="label block text-[10px] text-cream/60">{hero.live.footKicker}</span>
              <span className="label mt-1 block text-[12px] text-yellow">{hero.live.foot}</span>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

function Radar() {
  return (
    <div className="relative size-full overflow-hidden rounded-full border-2 border-cream bg-[#1a1030]">
      <svg viewBox="0 0 96 96" className="absolute inset-0 size-full" aria-hidden="true">
        <g stroke="rgba(168,140,255,.35)" strokeWidth="1" fill="none">
          <circle cx="48" cy="48" r="30" />
          <circle cx="48" cy="48" r="16" />
          <path d="M48 0v96M0 48h96" />
        </g>
        <path d="M20 70 L40 52 L52 58 L72 30" stroke="#ffe14d" strokeWidth="2.5" fill="none" />
        <circle cx="72" cy="30" r="4" fill="#ff4fa3" stroke="#0e0b14" strokeWidth="1.5" />
        <circle cx="40" cy="52" r="2.5" fill="#7cff8a" />
      </svg>
      <div
        className="absolute inset-0 animate-sweep"
        style={{ background: "conic-gradient(from 0deg, rgba(124,255,138,.35), transparent 22%)" }}
      />
    </div>
  );
}
