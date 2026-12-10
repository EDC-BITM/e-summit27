"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { loaderTips, site } from "@/lib/content";
import { finishIntro } from "@/lib/intro";

/** Full-screen loading card shown once on first paint. */
export function Preloader() {
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  // picked after mount so the prerendered HTML stays stable
  const [tip, setTip] = useState<number | null>(null);

  useEffect(() => {
    document.body.classList.add("is-loading");
    const next = () => setTip((t) => (t === null ? Math.floor(Math.random() * loaderTips.length) : (t + 1) % loaderTips.length));
    const firstTip = setTimeout(next, 0);
    const tipTimer = setInterval(next, 2200);

    let raf = 0;
    const start = performance.now();
    const minDuration = 1400;
    let loaded = document.readyState === "complete";
    const onLoad = () => {
      loaded = true;
    };
    window.addEventListener("load", onLoad);

    const tick = (now: number) => {
      const t = Math.min((now - start) / minDuration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      const target = loaded ? eased : Math.min(eased, 0.9);
      setProgress(Math.round(target * 100));
      if (target >= 1) {
        setTimeout(() => {
          setDone(true);
          finishIntro();
        }, 220);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(firstTip);
      clearInterval(tipTimer);
      window.removeEventListener("load", onLoad);
    };
  }, []);

  useEffect(() => {
    if (done) document.body.classList.remove("is-loading");
  }, [done]);

  return (
    <AnimatePresence>
      {!done && (
        <motion.div
          className="fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-ink"
          exit={{ clipPath: "inset(0 0 100% 0)" }}
          transition={{ duration: 0.7, ease: [0.65, 0, 0.35, 1] }}
          aria-busy="true"
          aria-label="Loading"
        >
          {/* tilted stripes */}
          <div className="pointer-events-none absolute -inset-x-40 top-[64%] flex h-[110px] animate-stripes gap-[56px] opacity-60">
            {Array.from({ length: 40 }).map((_, i) => (
              <span key={i} className="h-full w-[56px] shrink-0 bg-[#4a1838]" />
            ))}
          </div>

          <div className="relative w-[min(640px,86vw)] text-center">
            <div className="display drop-hard-sm-pink text-sunset-warm text-[clamp(72px,14vw,150px)] leading-[0.9]">
              {site.name}
            </div>
            <div className="label mt-5 text-[12px] tracking-[0.22em] text-cream">
              {site.org} · Edition {site.editionNumber}
            </div>

            <div className="mx-auto mt-9 h-[24px] w-full border-2 border-cream p-[3px] shadow-[6px_6px_0_0_var(--color-pink)]">
              <div className="h-full bg-yellow transition-[width] duration-100" style={{ width: `${progress}%` }} />
            </div>
            <div className="label mt-3 flex justify-between text-[11px] text-cream">
              <span>Loading summit…</span>
              <span>{progress}%</span>
            </div>
          </div>

          <div className="absolute inset-x-7 bottom-7 flex items-start gap-3">
            <span className="label shrink-0 bg-yellow px-2 py-[3px] text-[11px] text-ink">Tip</span>
            <AnimatePresence mode="wait">
              {tip !== null && (
                <motion.span
                  key={tip}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="pt-[2px] font-mono text-[12px] text-cream/75"
                >
                  {loaderTips[tip]}
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
