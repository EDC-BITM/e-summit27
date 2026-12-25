"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import "@/app_styles/site-navbar.css";
import { TransitionLink, usePageTransition } from "@/components/TransitionProvider";
import { GooeyNav, type GooeyNavItem } from "@/components/ui/GooeyNav";

const NAV_ITEMS: Array<GooeyNavItem & { href: string }> = [
  { href: "/", label: "Home" },
  { href: "/speakers", label: "Speakers" },
  { href: "/events", label: "Events" },
  { href: "/venue", label: "Venue" },
  { href: "/contact", label: "Contact" },
];

const GOOEY_COLORS = ["#ef3373", "#ff2e88", "#ff6aa3", "#d81b60"];

function EdcWordmark() {
  return (
    <svg
      className="site-navbar__edc"
      viewBox="0 0 100 30"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* E top angled pink accent */}
      <path d="M0.4 0.5H26.5V6.2H6.4L0.4 0.5Z" fill="#ef3373" />
      {/* E white stem + middle + bottom bars */}
      <path
        d="M0 9.4H6.2V12.4H23.2V18H6.2V23.8H26.5V29.5H2.6C1.16 29.5 0 28.34 0 26.9V9.4Z"
        fill="#FFFFFF"
      />
      {/* D */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M33.5 0.5H47.6C56.4 0.5 62.5 6.4 62.5 15C62.5 23.6 56.4 29.5 47.6 29.5H33.5V0.5ZM39.9 6.3V23.7H47.3C52.6 23.7 55.9 20.2 55.9 15C55.9 9.8 52.6 6.3 47.3 6.3H39.9Z"
        fill="#FFFFFF"
      />
      {/* C */}
      <path
        d="M93.6 21.8C91.5 23.4 88.9 24.1 85.8 24.1C79.8 24.1 76.1 20.3 76.1 15C76.1 9.7 79.8 5.9 85.8 5.9C88.9 5.9 91.5 6.7 93.6 8.2L97.5 3.6C94.3 1.2 90.3 0 85.6 0C75.7 0 69.3 6.3 69.3 15C69.3 23.7 75.7 30 85.6 30C90.3 30 94.3 28.8 97.5 26.4L93.6 21.8Z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function ScheduleIcon() {
  return (
    <svg
      className="site-navbar__schedule-icon"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect
        x="3.25"
        y="4.75"
        width="17.5"
        height="16"
        rx="2.6"
        stroke="currentColor"
        strokeWidth="1.9"
      />
      <path
        d="M8 2.75V6.25M16 2.75V6.25M3.5 9.75H20.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx="8" cy="13.75" r="1.15" fill="currentColor" />
      <circle cx="12" cy="13.75" r="1.15" fill="currentColor" />
      <circle cx="16" cy="13.75" r="1.15" fill="currentColor" />
      <circle cx="8" cy="17.25" r="1.15" fill="currentColor" />
      <circle cx="12" cy="17.25" r="1.15" fill="currentColor" />
    </svg>
  );
}

export function SiteNavbar() {
  const pathname = usePathname() || "/";
  const { navigate } = usePageTransition();
  const [isScrolled, setIsScrolled] = useState(false);
  const [openForPathname, setOpenForPathname] = useState<string | null>(null);
  const [pendingNav, setPendingNav] = useState<{ href: string; from: string } | null>(null);

  const isHiddenRoute = pathname.startsWith("/buildathon");

  const isMenuOpen = openForPathname === pathname;
  const activeHref = pendingNav && pendingNav.from === pathname ? pendingNav.href : pathname;

  const activeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) =>
      item.href === "/" ? activeHref === "/" : activeHref.startsWith(item.href)
    )
  );

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 18);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!isMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isMenuOpen]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpenForPathname(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMenuOpen]);

  const handleSelect = (index: number, item: GooeyNavItem, event?: React.MouseEvent) => {
    if (event) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
        return;
      }
      event.preventDefault();
    }
    const targetHref = item.href || "/";
    setPendingNav({ href: targetHref, from: pathname });
    setOpenForPathname(null);
    navigate(targetHref);
  };

  if (isHiddenRoute) {
    return null;
  }

  return (
    <div className={`site-header-wrapper${isScrolled ? " is-scrolled" : ""}`}>
      <header className="site-navbar">
        <div className="site-navbar__inner">
          <TransitionLink
            href="/"
            className="site-navbar__brand"
            aria-label="EDC BIT Mesra — E-Summit '27 Home"
            onClick={() => {
              setPendingNav({ href: "/", from: pathname });
              setOpenForPathname(null);
            }}
          >
            <EdcWordmark />
            <span className="site-navbar__divider" aria-hidden="true" />
            <span className="site-navbar__org">
              <span>BIT</span>
              <span>MESRA</span>
            </span>
          </TransitionLink>

          <div className="site-navbar__center">
            <GooeyNav
              items={NAV_ITEMS}
              activeIndex={activeIndex}
              onChange={handleSelect}
              color="#ef3373"
              activeTextColor="#ffffff"
              colors={GOOEY_COLORS}
              particleCount={15}
              spread={56}
              animationTime={600}
              timeVariance={300}
              gooeyness={0.5}
              wobble={0.5}
              hoverEffect={true}
            />
          </div>

          <div className="site-navbar__right">
            <TransitionLink
              href="/#schedule"
              className="site-navbar__schedule"
              onClick={() => setOpenForPathname(null)}
            >
              <ScheduleIcon />
              <span>Schedule</span>
            </TransitionLink>

            <button
              type="button"
              className="site-navbar__mobile-btn"
              aria-label={isMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={isMenuOpen}
              aria-controls="site-mobile-drawer"
              onClick={() =>
                setOpenForPathname((prev) => (prev === pathname ? null : pathname))
              }
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                {isMenuOpen ? (
                  <path
                    d="M5 5L15 15M15 5L5 15"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                ) : (
                  <path
                    d="M3.5 6H16.5M3.5 10H16.5M3.5 14H16.5"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                )}
              </svg>
            </button>
          </div>
        </div>
      </header>

      <nav
        id="site-mobile-drawer"
        className={`site-mobile-drawer${isMenuOpen ? " is-open" : ""}`}
        aria-label="Mobile navigation"
        aria-hidden={!isMenuOpen}
      >
        <ul className="site-mobile-drawer__list">
          {NAV_ITEMS.map((item) => {
            const isActive =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <TransitionLink
                  href={item.href}
                  className="site-mobile-drawer__link"
                  data-active={isActive ? "true" : undefined}
                  aria-current={isActive ? "page" : undefined}
                  tabIndex={isMenuOpen ? undefined : -1}
                  onClick={() => {
                    setPendingNav({ href: item.href, from: pathname });
                    setOpenForPathname(null);
                  }}
                >
                  <span>{item.label}</span>
                </TransitionLink>
              </li>
            );
          })}
          <li>
            <TransitionLink
              href="/#schedule"
              className="site-mobile-drawer__link"
              tabIndex={isMenuOpen ? undefined : -1}
              onClick={() => setOpenForPathname(null)}
            >
              <span>Schedule</span>
            </TransitionLink>
          </li>
        </ul>

        <div className="site-mobile-drawer__footer">
          <span>EDC &middot; BIT Mesra</span>
          <span>E-Summit &apos;27</span>
        </div>
      </nav>
    </div>
  );
}

export default SiteNavbar;
