"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { nightCheat } from "@/lib/campus/live";
import { cheats, type CheatCode } from "@/lib/content";
import { clearWanted, maxOut } from "@/lib/wanted";

type Bill = { left: number; delay: number; fall: number; drift: number; spin: number };

const codes = Object.keys(cheats) as CheatCode[];
const longest = Math.max(...codes.map((c) => c.length));

/**
 * Cheat codes: type one of `cheats` anywhere on the page (outside form
 * fields) and a "Cheat activated" banner confirms it.
 */
export function Cheats() {
  const [active, setActive] = useState<{ code: CheatCode; key: number } | null>(null);
  const [bills, setBills] = useState<Bill[]>([]);

  useEffect(() => {
    let typed = "";
    let hide: ReturnType<typeof setTimeout>;
    let rain: ReturnType<typeof setTimeout>;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const run = (code: CheatCode) => {
      if (code === "ESUMMIT27") maxOut();
      if (code === "LAYLOW") clearWanted();
      if (code === "NIGHTSHIFT") nightCheat.request();
      if (code === "FUNDED" && !calm) {
        setBills(
          Array.from({ length: 42 }, () => ({
            left: Math.random() * 100,
            delay: Math.random() * 1.4,
            fall: 2.2 + Math.random() * 1.6,
            drift: (Math.random() - 0.5) * 160,
            spin: (Math.random() - 0.5) * 720,
          })),
        );
        clearTimeout(rain);
        rain = setTimeout(() => setBills([]), 5200);
      }
      setActive({ code, key: Date.now() });
      clearTimeout(hide);
      hide = setTimeout(() => setActive(null), 3400);
    };

    const onKey = (e: KeyboardEvent) => {
      const el = e.target instanceof HTMLElement ? e.target : null;
      if (el?.closest("input, textarea, select, [contenteditable]") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key.length !== 1 || !/[a-z0-9]/i.test(e.key)) return;
      typed = (typed + e.key.toUpperCase()).slice(-longest);
      const hit = codes.find((c) => typed.endsWith(c));
      if (!hit) return;
      typed = "";
      run(hit);
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      clearTimeout(hide);
      clearTimeout(rain);
    };
  }, []);

  return (
    <>
      {bills.length > 0 && (
        <div className="pointer-events-none fixed inset-0 z-[90] overflow-hidden" aria-hidden="true">
          {bills.map((b, i) => (
            <span
              key={i}
              className="display absolute top-0 grid h-[30px] w-[62px] animate-money place-items-center border-2 border-ink bg-green text-[18px] text-ink shadow-[2px_2px_0_0_var(--color-ink)]"
              style={
                {
                  left: `${b.left}%`,
                  animationDelay: `${b.delay}s`,
                  "--fall": `${b.fall}s`,
                  "--drift": `${b.drift}px`,
                  "--spin-from": `${b.spin * 0.2}deg`,
                  "--spin-to": `${b.spin}deg`,
                } as React.CSSProperties
              }
            >
              ₹
            </span>
          ))}
        </div>
      )}

      <AnimatePresence>
        {active && (
          <motion.div
            key={active.key}
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-none fixed inset-x-0 bottom-10 z-[95] mx-auto w-fit max-w-[calc(100vw-32px)] border-[3px] border-cream bg-ink px-5 py-3 text-center shadow-[6px_6px_0_0_var(--color-pink)]"
            role="status"
          >
            <span className="label inline-block bg-yellow px-2 py-[3px] text-[10.5px] text-ink">Cheat activated · {active.code}</span>
            <p className="display mt-2 text-[34px] leading-[0.95] text-cream sm:text-[44px]">{cheats[active.code].title}</p>
            <p className="label mt-1.5 text-[10.5px] text-cream/70">{cheats[active.code].note}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
