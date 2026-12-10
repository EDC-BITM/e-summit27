"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/cn";
import { sectionRail } from "@/lib/content";

/** Fixed index on the right edge: highlights the section in view and labels it. */
export function SectionRail() {
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const els = sectionRail
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => Boolean(el));

    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length) {
          const top = visible.sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
          setActive(top.target.id);
        }
      },
      { rootMargin: "-40% 0px -50% 0px", threshold: [0, 0.25, 0.5, 1] },
    );
    els.forEach((el) => io.observe(el));

    const onScroll = () => {
      if (window.scrollY < window.innerHeight * 0.6) setActive(null);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const activeIndex = sectionRail.findIndex((s) => s.id === active);

  return (
    <nav
      aria-label="Sections"
      className={cn(
        "fixed top-1/2 right-[14px] z-40 hidden -translate-y-1/2 flex-col gap-[7px] transition-opacity duration-300 xl:flex",
        active ? "opacity-100" : "pointer-events-none opacity-0",
      )}
    >
      {sectionRail.map((s, i) => {
        const isActive = s.id === active;
        const isPast = activeIndex > -1 && i < activeIndex;
        return (
          <a key={s.id} href={`#${s.id}`} className="group relative flex items-center justify-end">
            <span
              className={cn(
                "display pointer-events-none absolute right-[30px] border-2 border-ink bg-cream px-2 py-[3px] text-[14px] whitespace-nowrap text-ink shadow-[3px_3px_0_0_var(--color-ink)] transition-all duration-200",
                "translate-x-2 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100",
              )}
            >
              {s.label}
            </span>
            <span
              className={cn(
                "label grid size-[20px] place-items-center border-2 text-[9px] leading-none transition-colors",
                isActive
                  ? "border-cream bg-pink text-ink"
                  : isPast
                    ? "border-ink bg-yellow text-ink"
                    : "border-cream bg-ink text-cream",
              )}
            >
              0{i + 1}
            </span>
          </a>
        );
      })}
    </nav>
  );
}
