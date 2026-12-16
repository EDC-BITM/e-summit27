"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { TransitionLink, usePageTransition } from "@/components/TransitionProvider";

if (typeof window !== "undefined") {
  gsap.registerPlugin(CustomEase);
}

const NAV_ITEMS = [
  { href: "/", label: "Home", shape: "1" },
  { href: "/speakers", label: "Speakers", shape: "2" },
  { href: "/events", label: "Events", shape: "3" },
  { href: "/sponsors", label: "Sponsors", shape: "6" },
  { href: "/venue", label: "Venue", shape: "4" },
  { href: "/contact", label: "Contact", shape: "5" },
] as const;

export function Component() {
  const containerRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname() || "/";
  const [openForPathname, setOpenForPathname] = useState<string | null>(null);
  const isMenuOpen = openForPathname === pathname;
  const [isScrolled, setIsScrolled] = useState(false);
  const { navigate } = usePageTransition();
  const hasMountedRef = useRef(false);

  // Scroll detection for feathered navbar emphasis
  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Menu auto-closes whenever pathname changes because isMenuOpen is scoped to openForPathname === pathname

  // Body scroll lock when drawer is open
  useEffect(() => {
    if (isMenuOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isMenuOpen]);

  // GSAP CustomEase setup & ambient shape hover listeners
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    try {
      if (!gsap.parseEase("main")) {
        CustomEase.create("main", "0.65, 0.01, 0.05, 0.99");
      }
      gsap.defaults({ ease: "main", duration: 0.7 });
    } catch {
      gsap.defaults({ ease: "power2.out", duration: 0.7 });
    }

    const cleanupFns: Array<() => void> = [];
    const ctx = gsap.context(() => {
      const menuItems = root.querySelectorAll<HTMLElement>(".menu-list-item[data-shape]");
      const shapesContainer = root.querySelector<HTMLElement>(".ambient-background-shapes");

      menuItems.forEach((item) => {
        const shapeIndex = item.getAttribute("data-shape");
        const shape = shapesContainer
          ? shapesContainer.querySelector<SVGElement>(`.bg-shape-${shapeIndex}`)
          : null;
        if (!shape) return;

        const shapeEls = shape.querySelectorAll(".shape-element");

        const onEnter = () => {
          shapesContainer
            ?.querySelectorAll(".bg-shape")
            .forEach((s) => s.classList.remove("active"));
          shape.classList.add("active");
          gsap.fromTo(
            shapeEls,
            { scale: 0.5, opacity: 0, rotation: -10 },
            {
              scale: 1,
              opacity: 1,
              rotation: 0,
              duration: 0.6,
              stagger: 0.08,
              ease: "back.out(1.7)",
              overwrite: "auto",
            }
          );
        };

        const onLeave = () => {
          gsap.to(shapeEls, {
            scale: 0.8,
            opacity: 0,
            duration: 0.3,
            ease: "power2.in",
            onComplete: () => shape.classList.remove("active"),
            overwrite: "auto",
          });
        };

        item.addEventListener("mouseenter", onEnter);
        item.addEventListener("mouseleave", onLeave);
        cleanupFns.push(() => {
          item.removeEventListener("mouseenter", onEnter);
          item.removeEventListener("mouseleave", onLeave);
        });
      });
    }, root);

    return () => {
      cleanupFns.forEach((fn) => fn());
      ctx.revert();
    };
  }, []);

  // GSAP Menu Open / Close Timeline
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const navWrap = root.querySelector<HTMLElement>(".nav-overlay-wrapper");
    const menu = root.querySelector<HTMLElement>(".menu-content");
    const overlay = root.querySelector<HTMLElement>(".overlay");
    const bgPanels = root.querySelectorAll(".backdrop-layer");
    const menuLinks = root.querySelectorAll(".nav-link");
    const menuButton = root.querySelector<HTMLElement>(".nav-close-btn");
    const menuButtonTexts = menuButton?.querySelectorAll("p") ?? [];
    const menuButtonIcon = menuButton?.querySelector(".menu-button-icon");

    // On initial mount keep closed immediately without running close animation
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      if (!isMenuOpen) {
        if (navWrap) {
          navWrap.setAttribute("data-nav", "closed");
          navWrap.style.display = "none";
        }
        return;
      }
    }

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      if (navWrap) {
        navWrap.setAttribute("data-nav", isMenuOpen ? "open" : "closed");
        navWrap.style.display = isMenuOpen ? "block" : "none";
      }
      return;
    }

    const ctx = gsap.context(() => {
      const tl = gsap.timeline();

      if (isMenuOpen) {
        navWrap?.setAttribute("data-nav", "open");
        tl.set(navWrap, { display: "block" });
        if (menu) tl.set(menu, { xPercent: 0 }, "<");
        if (menuButtonTexts.length) {
          tl.fromTo(menuButtonTexts, { yPercent: 0 }, { yPercent: -100, stagger: 0.2 });
        }
        if (menuButtonIcon) {
          tl.fromTo(menuButtonIcon, { rotate: 0 }, { rotate: 315 }, "<");
        }
        if (overlay) tl.fromTo(overlay, { autoAlpha: 0 }, { autoAlpha: 1 }, "<");
        tl.fromTo(
          bgPanels,
          { xPercent: 101 },
          { xPercent: 0, stagger: 0.12, duration: 0.575 },
          "<"
        ).fromTo(
          menuLinks,
          { yPercent: 140, rotate: 10 },
          { yPercent: 0, rotate: 0, stagger: 0.05 },
          "<+=0.35"
        );
      } else {
        navWrap?.setAttribute("data-nav", "closed");
        if (overlay) tl.to(overlay, { autoAlpha: 0 });
        if (menu) tl.to(menu, { xPercent: 120 }, "<");
        if (menuButtonTexts.length) tl.to(menuButtonTexts, { yPercent: 0 }, "<");
        if (menuButtonIcon) tl.to(menuButtonIcon, { rotate: 0 }, "<");
        if (navWrap) tl.set(navWrap, { display: "none" });
      }
    }, root);

    return () => ctx.revert();
  }, [isMenuOpen]);

  // Escape key closes open drawer
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isMenuOpen) {
        setOpenForPathname(null);
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isMenuOpen]);

  const toggleMenu = () =>
    setOpenForPathname((prev) => (prev === pathname ? null : pathname));
  const closeMenu = () => setOpenForPathname(null);

  const headerClasses = [
    "site-header-wrapper",
    isScrolled ? "is-scrolled" : "",
    isMenuOpen ? "is-open" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div ref={containerRef}>
      <div className={headerClasses}>
        <header className="header">
          <div className="container is--full">
            <nav className="nav-row" aria-label="Primary navigation">
              <TransitionLink
                href="/"
                aria-label="E-Summit '27 home"
                className="nav-logo-row"
              >
                <img
                  src="/assets/images/esummit-logo-new.png"
                  alt="E-Summit '27"
                  className="nav-logo-img"
                />
              </TransitionLink>

              <div className="nav-row__right">
                <button
                  type="button"
                  className="nav-close-btn"
                  aria-expanded={isMenuOpen}
                  aria-controls="kinetic-fullscreen-drawer"
                  onClick={toggleMenu}
                >
                  <div className="menu-button-text">
                    <p className="p-large">Menu</p>
                    <p className="p-large">Close</p>
                  </div>
                  <div className="icon-wrap" aria-hidden="true">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="100%"
                      viewBox="0 0 16 16"
                      fill="none"
                      className="menu-button-icon"
                    >
                      <path
                        d="M7.33333 16L7.33333 -3.2055e-07L8.66667 -3.78832e-07L8.66667 16L7.33333 16Z"
                        fill="currentColor"
                      />
                      <path
                        d="M16 8.66667L-2.62269e-07 8.66667L-3.78832e-07 7.33333L16 7.33333L16 8.66667Z"
                        fill="currentColor"
                      />
                      <path
                        d="M6 7.33333L7.33333 7.33333L7.33333 6C7.33333 6.73637 6.73638 7.33333 6 7.33333Z"
                        fill="currentColor"
                      />
                      <path
                        d="M10 7.33333L8.66667 7.33333L8.66667 6C8.66667 6.73638 9.26362 7.33333 10 7.33333Z"
                        fill="currentColor"
                      />
                      <path
                        d="M6 8.66667L7.33333 8.66667L7.33333 10C7.33333 9.26362 6.73638 8.66667 6 8.66667Z"
                        fill="currentColor"
                      />
                      <path
                        d="M10 8.66667L8.66667 8.66667L8.66667 10C8.66667 9.26362 9.26362 8.66667 10 8.66667Z"
                        fill="currentColor"
                      />
                    </svg>
                  </div>
                </button>
              </div>
            </nav>
          </div>
        </header>
      </div>

      <section
        id="kinetic-fullscreen-drawer"
        className="fullscreen-menu-container"
        aria-hidden={!isMenuOpen}
      >
        <div data-nav="closed" className="nav-overlay-wrapper">
          <div className="overlay" onClick={closeMenu} />
          <nav className="menu-content" aria-label="Fullscreen site navigation">
            <div className="menu-bg">
              <div className="backdrop-layer first" />
              <div className="backdrop-layer second" />
              <div className="backdrop-layer" />

              <div className="ambient-background-shapes">
                {/* Shape 1: Floating circles */}
                <svg className="bg-shape bg-shape-1" viewBox="0 0 400 400" fill="none">
                  <circle className="shape-element" cx="80" cy="120" r="40" fill="rgba(240,64,122,0.18)" />
                  <circle className="shape-element" cx="300" cy="80" r="60" fill="rgba(139,92,246,0.16)" />
                  <circle className="shape-element" cx="200" cy="300" r="80" fill="rgba(236,72,153,0.14)" />
                  <circle className="shape-element" cx="350" cy="280" r="30" fill="rgba(255,214,120,0.16)" />
                </svg>

                {/* Shape 2: Wave pattern */}
                <svg className="bg-shape bg-shape-2" viewBox="0 0 400 400" fill="none">
                  <path
                    className="shape-element"
                    d="M0 200 Q100 100, 200 200 T 400 200"
                    stroke="rgba(240,64,122,0.22)"
                    strokeWidth="60"
                    fill="none"
                  />
                  <path
                    className="shape-element"
                    d="M0 280 Q100 180, 200 280 T 400 280"
                    stroke="rgba(139,92,246,0.18)"
                    strokeWidth="40"
                    fill="none"
                  />
                </svg>

                {/* Shape 3: Grid dots */}
                <svg className="bg-shape bg-shape-3" viewBox="0 0 400 400" fill="none">
                  <circle className="shape-element" cx="50" cy="50" r="8" fill="rgba(240,64,122,0.32)" />
                  <circle className="shape-element" cx="150" cy="50" r="8" fill="rgba(139,92,246,0.3)" />
                  <circle className="shape-element" cx="250" cy="50" r="8" fill="rgba(255,214,120,0.3)" />
                  <circle className="shape-element" cx="350" cy="50" r="8" fill="rgba(240,64,122,0.32)" />
                  <circle className="shape-element" cx="100" cy="150" r="12" fill="rgba(139,92,246,0.28)" />
                  <circle className="shape-element" cx="200" cy="150" r="12" fill="rgba(236,72,153,0.28)" />
                  <circle className="shape-element" cx="300" cy="150" r="12" fill="rgba(255,214,120,0.28)" />
                  <circle className="shape-element" cx="50" cy="250" r="10" fill="rgba(236,72,153,0.3)" />
                  <circle className="shape-element" cx="150" cy="250" r="10" fill="rgba(240,64,122,0.3)" />
                  <circle className="shape-element" cx="250" cy="250" r="10" fill="rgba(139,92,246,0.3)" />
                  <circle className="shape-element" cx="350" cy="250" r="10" fill="rgba(255,214,120,0.3)" />
                  <circle className="shape-element" cx="100" cy="350" r="6" fill="rgba(240,64,122,0.3)" />
                  <circle className="shape-element" cx="200" cy="350" r="6" fill="rgba(139,92,246,0.3)" />
                  <circle className="shape-element" cx="300" cy="350" r="6" fill="rgba(236,72,153,0.3)" />
                </svg>

                {/* Shape 4: Organic blobs */}
                <svg className="bg-shape bg-shape-4" viewBox="0 0 400 400" fill="none">
                  <path
                    className="shape-element"
                    d="M100 100 Q150 50, 200 100 Q250 150, 200 200 Q150 250, 100 200 Q50 150, 100 100"
                    fill="rgba(240,64,122,0.16)"
                  />
                  <path
                    className="shape-element"
                    d="M250 200 Q300 150, 350 200 Q400 250, 350 300 Q300 350, 250 300 Q200 250, 250 200"
                    fill="rgba(139,92,246,0.14)"
                  />
                </svg>

                {/* Shape 5: Diagonal lines */}
                <svg className="bg-shape bg-shape-5" viewBox="0 0 400 400" fill="none">
                  <line className="shape-element" x1="0" y1="100" x2="300" y2="400" stroke="rgba(240,64,122,0.18)" strokeWidth="30" />
                  <line className="shape-element" x1="100" y1="0" x2="400" y2="300" stroke="rgba(139,92,246,0.14)" strokeWidth="25" />
                  <line className="shape-element" x1="200" y1="0" x2="400" y2="200" stroke="rgba(255,214,120,0.14)" strokeWidth="20" />
                </svg>

                {/* Shape 6: Orbit rings (Sponsors) */}
                <svg className="bg-shape bg-shape-6" viewBox="0 0 400 400" fill="none">
                  <circle className="shape-element" cx="260" cy="180" r="110" stroke="rgba(255,214,120,0.22)" strokeWidth="2" />
                  <circle className="shape-element" cx="260" cy="180" r="72" stroke="rgba(240,64,122,0.24)" strokeWidth="4" />
                  <circle className="shape-element" cx="150" cy="290" r="46" fill="rgba(139,92,246,0.16)" />
                </svg>
              </div>
            </div>

            <div className="menu-content-wrapper">
              <ul className="menu-list">
                {NAV_ITEMS.map((item) => {
                  const isActive =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);
                  return (
                    <li
                      key={item.href}
                      className="menu-list-item"
                      data-shape={item.shape}
                      data-active={isActive ? "true" : undefined}
                    >
                      <a
                        href={item.href}
                        className="nav-link"
                        aria-current={isActive ? "page" : undefined}
                        onClick={(e) => {
                          e.preventDefault();
                          closeMenu();
                          navigate(item.href);
                        }}
                      >
                        <p className="nav-link-text">{item.label}</p>
                        <span className="nav-link-meta" aria-hidden="true">
                          <svg viewBox="0 0 18 18" fill="none">
                            <path
                              d="M3.75 9H14.25M14.25 9L9.75 4.5M14.25 9L9.75 13.5"
                              stroke="currentColor"
                              strokeWidth="1.6"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                        <div className="nav-link-hover-bg" />
                      </a>
                    </li>
                  );
                })}
              </ul>
              <div className="menu-footer-note">
                <span>E-Summit &apos;27 &middot; BIT Mesra</span>
                <span>The Economy of Ideas</span>
              </div>
            </div>
          </nav>
        </div>
      </section>
    </div>
  );
}

export const SterlingGateKineticNav = Component;
export default Component;
