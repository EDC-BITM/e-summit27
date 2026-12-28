"use client";

/* eslint-disable @next/next/no-img-element */
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import "@/app_styles/site-navbar.css";
import { TransitionLink } from "@/components/TransitionProvider";

// The homepage header (components/summit/Masthead.tsx) for every other route.
// Keep the markup and links of the two in step.
const NAV_ITEMS = [
  { href: "/#story", label: "About" },
  { href: "/#dates", label: "Schedule" },
  { href: "/events", label: "Events" },
  { href: "/speakers", label: "Speakers" },
  { href: "/venue", label: "Venue" },
  { href: "/contact", label: "Contact" },
];

export function SiteNavbar() {
  const pathname = usePathname() || "/";
  const [isScrolled, setIsScrolled] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [sound, setSound] = useState<"on" | "off" | "unavailable">("off");
  const headerRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 28);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const close = () => setIsOpen(false);
    const onClick = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) close();
    };
    const onFocusIn = (e: FocusEvent) => {
      if (!headerRef.current?.contains(e.target as Node)) close();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      menuRef.current?.focus();
    };
    const desktop = window.matchMedia("(min-width: 801px)");
    document.addEventListener("click", onClick);
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("keydown", onKeyDown);
    desktop.addEventListener("change", close);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("keydown", onKeyDown);
      desktop.removeEventListener("change", close);
    };
  }, [isOpen]);

  const toggleSound = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!audio.paused) {
      audio.pause();
      return;
    }
    audio.volume = 0.48;
    try {
      await audio.play();
    } catch {
      setSound("unavailable");
    }
  };

  return (
    <header
      ref={headerRef}
      className={`site-mast${isScrolled ? " is-scrolled" : ""}${isOpen ? " is-open" : ""}`}
    >
      <TransitionLink href="/" className="site-mast__brand" aria-label="EDC BIT Mesra, home">
        <img src="/summit/mark.svg" width={48} height={48} alt="" draggable={false} />
        <span>
          <strong>EDC</strong>
          <small>BIT MESRA</small>
        </span>
      </TransitionLink>

      <nav id="site-nav" className="site-mast__nav" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => (
          <TransitionLink
            key={item.href}
            href={item.href}
            aria-current={pathname === item.href ? "page" : undefined}
          >
            {item.label}
          </TransitionLink>
        ))}
      </nav>

      <div className="site-mast__ops">
        <button
          type="button"
          className="site-mast__sound"
          aria-pressed={sound === "on"}
          aria-label="Ambient sound"
          onClick={toggleSound}
        >
          <span className="site-mast__eq" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
          <span className="site-mast__sound-label">Sound {sound}</span>
        </button>

        <TransitionLink href="/#register" className="site-mast__register">
          Register <span aria-hidden="true">↗</span>
        </TransitionLink>

        <button
          ref={menuRef}
          type="button"
          className="site-mast__menu"
          aria-controls="site-nav"
          aria-expanded={isOpen}
          aria-label={isOpen ? "Close menu" : "Open menu"}
          onClick={() => setIsOpen((open) => !open)}
        >
          <span />
          <span />
        </button>
      </div>

      <audio
        ref={audioRef}
        src="/summit/assets/atmosphere.mp3"
        preload="none"
        loop
        onPlaying={() => setSound("on")}
        onPause={() => setSound("off")}
      />
    </header>
  );
}

export default SiteNavbar;
