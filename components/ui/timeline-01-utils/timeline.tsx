"use client";

import { memo, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export interface TimelineItem {
  title: string;
  description: string;
  date: string;
  image?: string;
}

export interface TimelineProps {
  items: TimelineItem[];
  title?: string;
  subtitle?: string;
  coverImage?: string;
  className?: string;
}

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export default memo(function Timeline({
  items,
  title = "Summit Format & Funnel",
  subtitle = "Round 1 — Round 2 · TBD",
  coverImage = "/assets/images/gallery/esummit-2.jpg",
  className,
}: TimelineProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const fillRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sec = sectionRef.current;
    const pane = paneRef.current;
    const track = trackRef.current;
    const rail = railRef.current;
    const fill = fillRef.current;
    if (!sec || !pane || !track || !rail || !fill) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nodes = Array.from(rail.querySelectorAll<HTMLElement>("[data-ht-node]"));
    let maxX = 0;
    let paneH = 0;
    let paneW = 0;
    let railWidth = 1;
    let nodeFractions: number[] = [];
    let currentP = -1;
    let currentBarP = -1;
    let raf = 0;
    let measureRaf = 0;
    let last = performance.now();
    let running = false;

    const measure = () => {
      paneW = pane.clientWidth || window.innerWidth;
      paneH = pane.clientHeight || window.innerHeight;
      maxX = Math.max(0, track.scrollWidth - paneW);
      const nextHeight = reduced ? "auto" : `calc(100svh + ${Math.round(maxX * 1.1)}px)`;
      if (sec.style.height !== nextHeight) {
        sec.style.height = nextHeight;
      }

      railWidth = Math.max(1, rail.offsetWidth);
      const railRect = rail.getBoundingClientRect();
      nodeFractions = nodes.map(node => {
        const nr = node.getBoundingClientRect();
        return clamp((nr.left - railRect.left) / railWidth);
      });
    };

    const tick = (now: number) => {
      if (document.hidden) {
        running = false;
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const vh = pane.clientHeight || window.innerHeight || paneH;
      const rect = sec.getBoundingClientRect();
      const onScreen = rect.bottom > -240 && rect.top < vh + 240;

      if (reduced) {
        track.style.transform = "none";
        const targetBar = clamp((vh * 0.75 - rect.top) / Math.max(1, sec.offsetHeight));
        currentBarP =
          !onScreen || currentBarP < 0
            ? targetBar
            : currentBarP + (targetBar - currentBarP) * (1 - Math.exp(-dt * 12));
        const pct = Math.max(2.5, currentBarP * 100);
        fill.style.width = `${pct.toFixed(2)}%`;
        nodes.forEach((node, i) => {
          const threshold = nodeFractions[i] ?? (i + 1) / (nodes.length + 1);
          node.setAttribute("data-reached", currentBarP >= threshold - 0.01 ? "true" : "false");
        });
        if (onScreen && Math.abs(targetBar - currentBarP) > 1e-4) {
          raf = requestAnimationFrame(tick);
        } else {
          running = false;
        }
        return;
      }

      const travel = Math.max(1, sec.offsetHeight - vh);
      const target = clamp(-rect.top / travel);
      currentP =
        !onScreen || currentP < 0
          ? target
          : currentP + (target - currentP) * (1 - Math.exp(-dt * 14));

      const panX = currentP * maxX;
      track.style.transform = `translate3d(${(-panX).toFixed(1)}px, 0, 0)`;

      // Begin advancing slightly as the section enters the viewport, then sweep 10% -> 100% across the pinned scroll
      const entryBoost = clamp((vh * 0.45 - rect.top) / Math.max(1, vh * 0.45)) * 0.1;
      const targetBar = currentP > 0 ? clamp(0.1 + currentP * 0.9) : entryBoost;
      currentBarP =
        !onScreen || currentBarP < 0
          ? targetBar
          : currentBarP + (targetBar - currentBarP) * (1 - Math.exp(-dt * 14));

      const pct = Math.max(2.2, currentBarP * 100);
      fill.style.width = `${pct.toFixed(2)}%`;

      nodes.forEach((node, i) => {
        const threshold = nodeFractions[i] ?? (i + 1) / (nodes.length + 1);
        node.setAttribute("data-reached", currentBarP >= threshold - 0.01 ? "true" : "false");
      });

      const needsPan = Math.abs(target - currentP) > 1e-4;
      const needsBar = Math.abs(targetBar - currentBarP) > 1e-4;
      track.style.willChange = onScreen && needsPan ? "transform" : "auto";
      if (onScreen && (needsPan || needsBar)) {
        raf = requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const wake = () => {
      if (running || document.hidden) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const onImageReady = () => {
      measure();
      wake();
    };
    const img = track.querySelector("img");
    if (img && !img.complete) {
      img.addEventListener("load", onImageReady, { once: true });
    }

    measure();
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(measureRaf);
      measureRaf = requestAnimationFrame(() => {
        measure();
        wake();
      });
    });
    ro.observe(pane);
    ro.observe(track);

    window.addEventListener("scroll", wake, { passive: true });
    window.addEventListener("resize", wake, { passive: true });
    document.addEventListener("visibilitychange", wake);
    wake();

    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(measureRaf);
      ro.disconnect();
      img?.removeEventListener("load", onImageReady);
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [items.length]);

  return (
    <section
      ref={sectionRef}
      className={cn("relative w-full", className)}
      style={{ height: "calc(100svh + 1500px)" }}
      aria-label={title}
    >
      <div
        ref={paneRef}
        className="sticky top-0 h-svh w-full overflow-hidden flex items-center pt-[64px] pb-[16px]"
      >
        <div
          ref={trackRef}
          className="relative flex shrink-0 items-center pl-[max(24px,calc((100vw-1120px)/2))] pr-[10vw]"
        >
          {/* Cover image on the far left */}
          <div className="shrink-0 pr-10 md:pr-14">
            <div className="w-[200px] sm:w-[240px] md:w-[270px] aspect-[3/4] rounded-2xl overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.75)] border border-white/10">
              <img
                src={coverImage}
                alt={title}
                loading="eager"
                decoding="sync"
                className="h-full w-full object-cover block"
              />
            </div>
          </div>

          {/* Unified continuous horizontal rail spanning from the intro title through all stages */}
          <div ref={railRef} className="relative flex items-center">
            {/* Recessed 3D capsule progress track matching E-Summit's muted pink & plum theme */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-0 right-0 top-1/2 -translate-y-1/2 h-[12px] rounded-full overflow-hidden border border-white/10"
              style={{
                background:
                  "linear-gradient(180deg, rgba(16, 8, 14, 0.96) 0%, rgba(28, 14, 24, 0.92) 55%, rgba(20, 10, 17, 0.96) 100%)",
                boxShadow:
                  "inset 0 2px 5px rgba(0, 0, 0, 0.9), inset 0 -1px 1px rgba(255, 255, 255, 0.07)"
              }}
            >
              <div
                ref={fillRef}
                className="relative isolate h-full min-w-[16px] rounded-full"
                style={{ width: "2.2%" }}
              >
                {/* Soft forward glow behind the capsule so the rounded tip never shows a seam */}
                <span
                  className="pointer-events-none absolute -right-10 top-0 bottom-0 w-12 -z-10"
                  style={{
                    background:
                      "radial-gradient(ellipse at 18% 50%, rgba(224, 38, 104, 0.32) 0%, rgba(154, 24, 88, 0.12) 55%, transparent 100%)"
                  }}
                />
                {/* Unified rounded capsule surface */}
                <span
                  className="pointer-events-none absolute inset-0 rounded-full"
                  style={{
                    background:
                      "linear-gradient(180deg, rgba(255, 224, 240, 0.22) 0%, rgba(255, 224, 240, 0.02) 48%, rgba(30, 4, 18, 0.45) 100%), linear-gradient(90deg, #4a0b2e 0%, #7d134a 30%, #b82262 60%, #e284ae 81%, #b8265c 93%, #8c1444 100%)",
                    boxShadow:
                      "inset 0 1px 1.5px rgba(255, 214, 234, 0.32), inset 0 -1.5px 2.5px rgba(32, 4, 18, 0.72), 0 0 14px rgba(212, 36, 98, 0.28)"
                  }}
                />
              </div>
            </div>

            {/* Intro title anchored above the start of the bar, subtitle below it */}
            <div className="relative h-[440px] md:h-[480px] w-[280px] sm:w-[320px] md:w-[360px] shrink-0 mr-10 md:mr-16">
              <h2 className="m-0 absolute left-0 right-0 bottom-[calc(50%+28px)] text-3xl sm:text-4xl md:text-5xl font-medium tracking-tight text-white leading-[1.06]">
                {title}
              </h2>
              <p className="m-0 absolute left-0 right-0 top-[calc(50%+26px)] font-mono text-xs sm:text-sm tracking-[0.06em] text-muted-foreground">
                {subtitle}
              </p>
            </div>

            <ol className="relative m-0 flex list-none items-center gap-14 md:gap-20 pr-16 p-0">
              {items.map((item, idx) => {
                const isUp = idx % 2 === 0;
                return (
                  <li
                    key={`${item.date}-${item.title}-${idx}`}
                    data-ht-node
                    data-reached="false"
                    className="group relative h-[440px] md:h-[480px] w-[310px] md:w-[370px] shrink-0"
                  >
                    {/* Sleek vertical stem meeting the recessed 12px capsule rail */}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute left-0 -translate-x-1/2 w-[2px] rounded-full transition-colors duration-300",
                        isUp ? "bottom-[calc(50%+6px)] top-4" : "top-[calc(50%+6px)] bottom-4",
                        "bg-white/15 group-data-[reached=true]:bg-gradient-to-b group-data-[reached=true]:from-[#e0528c] group-data-[reached=true]:to-[#ffd678]"
                      )}
                    />

                    {/* Subtle terminal pin */}
                    <span
                      aria-hidden="true"
                      className={cn(
                        "absolute left-0 -translate-x-1/2 h-2.5 w-2.5 rounded-full transition-all duration-300",
                        isUp ? "top-3" : "bottom-3",
                        "bg-white/25 group-data-[reached=true]:bg-[#ffd678] group-data-[reached=true]:shadow-[0_0_12px_rgba(255,214,120,0.9)]"
                      )}
                    />

                    {/* Stage copy anchored away from the centerline */}
                    <div
                      className={cn(
                        "absolute left-7 right-0 space-y-2 transition-opacity duration-500",
                        isUp ? "bottom-[calc(50%+28px)]" : "top-[calc(50%+28px)]",
                        "opacity-45 group-data-[reached=true]:opacity-100"
                      )}
                    >
                      <span className="block font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#ffd678]">
                        {item.date}
                      </span>
                      <h3 className="m-0 text-xl md:text-2xl font-medium tracking-tight text-white leading-snug">
                        {item.title}
                      </h3>
                      <p className="m-0 text-sm leading-relaxed text-muted-foreground">
                        {item.description}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
});
