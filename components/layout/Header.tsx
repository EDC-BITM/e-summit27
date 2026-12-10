"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { announcement, nav, site } from "@/lib/content";
import { Marquee } from "@/components/ui/Marquee";
import { ArrowUpRight, Instagram } from "@/components/ui/Icons";
import { Logo } from "./Logo";
import { WantedLevel } from "./WantedLevel";

export function Header() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <header className="fixed inset-x-0 top-0 z-50">
      {/* Announcement ticker */}
      <Marquee duration={40} className="h-[22px] bg-pink text-ink">
        {Array.from({ length: 6 }).map((_, i) => (
          <span key={i} className="label px-6 text-[11px] leading-[22px] whitespace-nowrap">
            {announcement}
          </span>
        ))}
      </Marquee>

      {/* Main bar */}
      <div className="border-b-2 border-cream/90 bg-ink">
        <div className="relative mx-auto flex h-[64px] max-w-[1440px] items-center justify-between px-5 md:px-[30px]">
          <Logo />
          <WantedLevel />

          <nav className="hidden items-center gap-7 lg:flex" aria-label="Primary">
            {nav.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="label text-[11.5px] text-cream/85 transition-colors hover:text-yellow"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-3 sm:gap-4">
            <a
              href="#"
              aria-label="Instagram"
              className="hidden size-[38px] place-items-center border-2 border-cream text-cream transition-colors hover:bg-cream hover:text-ink sm:grid"
            >
              <Instagram />
            </a>
            <a
              href={site.registerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-yellow !gap-3 !px-4 !py-[9px] !text-[18px] max-sm:hidden"
            >
              Register now <ArrowUpRight />
            </a>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="label grid h-[38px] place-items-center border-2 border-cream px-3 text-cream lg:hidden"
              aria-expanded={open}
              aria-controls="mobile-menu"
            >
              Menu
            </button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            id="mobile-menu"
            className="fixed inset-0 z-[60] flex flex-col bg-pink text-ink"
            initial={{ clipPath: "inset(0 0 100% 0)" }}
            animate={{ clipPath: "inset(0 0 0% 0)" }}
            exit={{ clipPath: "inset(0 0 100% 0)" }}
            transition={{ duration: 0.45, ease: [0.65, 0, 0.35, 1] }}
          >
            <div className="flex h-[86px] items-center justify-between px-5">
              <Logo tone="ink" />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="label grid h-[38px] place-items-center border-2 border-ink px-3"
              >
                Close
              </button>
            </div>
            <nav className="flex flex-1 flex-col justify-center gap-1 px-5" aria-label="Mobile">
              {nav.map((item, i) => (
                <motion.a
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className="display text-[clamp(44px,12vw,80px)] leading-[1.02]"
                  initial={{ opacity: 0, x: -24 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.15 + i * 0.05 }}
                >
                  <span className="label mr-3 align-middle text-[12px]">0{i + 1}</span>
                  {item.label}
                </motion.a>
              ))}
            </nav>
            <div className="p-5">
              <a
                href={site.registerUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-yellow w-full justify-between"
                style={{ ["--btn-shadow" as string]: "var(--color-ink)" }}
              >
                Register now <ArrowUpRight />
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
