"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { site, wanted } from "@/lib/content";
import { commit, MAX_STARS, onGain, useCrimes } from "@/lib/wanted";

/**
 * Wanted-level stars hanging under the header, like a game HUD. Stars fill
 * as the visitor explores (see `wanted.crimes`); new ones flash. Hidden at
 * the very top of the page, where the hero has its own HUD.
 */
export function WantedLevel() {
  const stars = Math.min(useCrimes().length, MAX_STARS);
  const [scrolled, setScrolled] = useState(false);
  const [toast, setToast] = useState<{ text: string; from: number; key: number } | null>(null);

  // site-wide crimes: scrolling a third of the page, reaching the roles section
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 160);
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max > 0 && window.scrollY / max > 0.33) commit("scrolled");
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    const roles = document.getElementById("roles");
    const io = new IntersectionObserver(([e]) => e.isIntersecting && commit("roles"), { threshold: 0.35 });
    if (roles) io.observe(roles);
    return () => {
      window.removeEventListener("scroll", onScroll);
      io.disconnect();
    };
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const off = onGain((added, total) => {
      const before = total - added.length;
      if (before >= MAX_STARS) return;
      setToast({ text: added.length === 1 ? wanted.crimes[added[0]] : wanted.max, from: before, key: Date.now() });
      clearTimeout(timer);
      timer = setTimeout(() => setToast(null), 3200);
    });
    return () => {
      off();
      clearTimeout(timer);
    };
  }, []);

  const show = scrolled || toast !== null;

  return (
    <div
      className={cn(
        "pointer-events-none absolute top-[calc(100%+2px)] right-5 flex flex-col items-end transition-[opacity,translate] duration-300 md:right-[30px]",
        show ? "opacity-100" : "-translate-y-2 opacity-0",
      )}
    >
      <div className="flex items-stretch">
        {stars >= MAX_STARS && (
          <a
            href={site.registerUrl}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={show ? 0 : -1}
            className={cn(
              "label flex items-center gap-1.5 border-2 border-t-0 border-r-0 border-cream/90 bg-pink px-2.5 text-[10px] text-ink hover:bg-yellow",
              show && "pointer-events-auto",
            )}
          >
            <span className="max-sm:hidden">{wanted.max} ·</span> {wanted.maxCta} ↗
          </a>
        )}
        <div
          role="img"
          aria-label={`Wanted level: ${stars} of ${MAX_STARS} stars`}
          className="flex items-center gap-[3px] border-2 border-t-0 border-cream/90 bg-ink px-2 py-1.5"
        >
          {Array.from({ length: MAX_STARS }, (_, i) => (
            <Star key={i} on={i < stars} flash={toast !== null && i >= toast.from && i < stars} />
          ))}
        </div>
      </div>

      <AnimatePresence>
        {toast && (
          <motion.p
            key={toast.key}
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="mt-2 border-2 border-ink bg-cream px-2 py-1 text-right text-ink shadow-[3px_3px_0_0_var(--color-pink)]"
            aria-live="polite"
          >
            <span className="label block text-[9px] text-pink-hot">{wanted.levelUp}</span>
            <span className="display block text-[15px] leading-tight">{toast.text}</span>
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}

function Star({ on, flash }: { on: boolean; flash: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-[17px]", flash && "animate-flash")} aria-hidden="true">
      <path
        d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6L2.5 9.4l6.6-.8z"
        strokeWidth="2"
        strokeLinejoin="round"
        className={on ? "fill-yellow stroke-yellow" : "fill-none stroke-cream/35"}
      />
    </svg>
  );
}
