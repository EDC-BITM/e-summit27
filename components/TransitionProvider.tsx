"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

interface TransitionContextValue {
  navigate: (href: string) => void;
}

const TransitionContext = createContext<TransitionContextValue>({
  navigate: () => {},
});

export function usePageTransition() {
  return useContext(TransitionContext);
}

export function normalizeAppHref(href: string): string {
  if (!href) return "/";
  const clean = href.trim();
  if (clean === "index.html" || clean === "/index.html" || clean === "../index.html") {
    return "/";
  }
  const map: Record<string, string> = {
    "pages/speakers.html": "/speakers",
    "/pages/speakers.html": "/speakers",
    "speakers.html": "/speakers",
    "pages/events.html": "/events",
    "/pages/events.html": "/events",
    "events.html": "/events",
    "pages/sponsors.html": "/sponsors",
    "/pages/sponsors.html": "/sponsors",
    "sponsors.html": "/sponsors",
    "pages/venue.html": "/venue",
    "/pages/venue.html": "/venue",
    "venue.html": "/venue",
    "pages/contact.html": "/contact",
    "/pages/contact.html": "/contact",
    "contact.html": "/contact",
  };
  const [base, hash] = clean.split("#");
  const normalizedBase = map[base] || (base.startsWith("/") ? base : `/${base}`);
  return hash ? `${normalizedBase}#${hash}` : normalizedBase;
}

const EXIT_MS = 580;
const ENTER_MS = 840;

export function TransitionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const curtainRef = useRef<HTMLDivElement>(null);
  const busyRef = useRef(false);
  const pendingRef = useRef<string | null>(null);
  const [curtainPhase, setCurtainPhase] = useState<"idle" | "exit" | "enter" | "revealing">("idle");

  // Sync html transition classes cleanly
  useEffect(() => {
    const html = document.documentElement;
    html.classList.remove("pt-leave", "pt-curtain-on", "pt-enter");
    if (curtainPhase === "exit") {
      html.classList.add("pt-leave", "pt-curtain-on");
    } else if (curtainPhase === "enter" || curtainPhase === "revealing") {
      html.classList.add("pt-enter");
    }
    return () => {
      html.classList.remove("pt-leave", "pt-curtain-on", "pt-enter");
    };
  }, [curtainPhase]);

  // Trigger enter wipe whenever pathname changes after a pending transition
  useEffect(() => {
    if (pendingRef.current === null) return;
    pendingRef.current = null;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let raf1 = 0;
    let raf2 = 0;
    let timer = 0;

    raf1 = window.requestAnimationFrame(() => {
      if (window.location.hash) {
        const hashTarget = document.getElementById(window.location.hash.slice(1));
        if (hashTarget) {
          hashTarget.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth" });
        }
      }

      if (prefersReduced) {
        setCurtainPhase("idle");
        busyRef.current = false;
        return;
      }

      setCurtainPhase("enter");
      raf2 = window.requestAnimationFrame(() => {
        setCurtainPhase("revealing");
      });

      timer = window.setTimeout(() => {
        setCurtainPhase("idle");
        busyRef.current = false;
      }, ENTER_MS);
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
      window.clearTimeout(timer);
    };
  }, [pathname]);

  const navigate = useCallback(
    (rawHref: string) => {
      if (!rawHref) return;
      if (rawHref.startsWith("#")) {
        const target = document.getElementById(rawHref.slice(1));
        if (target) {
          target.scrollIntoView({ behavior: "smooth" });
        }
        return;
      }

      const href = normalizeAppHref(rawHref);
      const [targetPath, hash] = href.split("#");
      const currentPath = pathname || "/";

      if (targetPath === currentPath) {
        if (hash) {
          const target = document.getElementById(hash);
          if (target) {
            target.scrollIntoView({ behavior: "smooth" });
          }
        } else {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        return;
      }

      if (busyRef.current) return;

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (prefersReduced) {
        router.push(href);
        return;
      }

      busyRef.current = true;
      pendingRef.current = targetPath;
      setCurtainPhase("exit");

      window.setTimeout(() => {
        router.push(href);
      }, EXIT_MS);
    },
    [pathname, router]
  );

  // Intercept any standard internal <a> clicks cleanly if they point to another route
  useEffect(() => {
    const onDocumentClick = (e: MouseEvent) => {
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.("a");
      if (!anchor) return;
      if (anchor.hasAttribute("data-no-transition")) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref) return;
      if (
        rawHref.startsWith("mailto:") ||
        rawHref.startsWith("tel:") ||
        rawHref.startsWith("javascript:") ||
        rawHref.startsWith("http://") ||
        rawHref.startsWith("https://")
      ) {
        return;
      }
      if (rawHref.startsWith("#")) return;

      e.preventDefault();
      navigate(rawHref);
    };

    document.addEventListener("click", onDocumentClick);
    return () => document.removeEventListener("click", onDocumentClick);
  }, [navigate]);

  const curtainClass =
    curtainPhase === "exit"
      ? "pt-curtain is-active"
      : curtainPhase === "enter"
      ? "pt-curtain pt-curtain--enter"
      : curtainPhase === "revealing"
      ? "pt-curtain pt-curtain--enter is-revealing"
      : "pt-curtain";

  return (
    <TransitionContext.Provider value={{ navigate }}>
      {children}
      <div
        ref={curtainRef}
        className={curtainClass}
        aria-hidden="true"
      >
        <div className="pt-curtain__brand">
          <img
            className="pt-curtain__logo"
            src="/assets/images/esummit-logo-transition.png"
            alt=""
            width={180}
            height={60}
          />
          <span className="pt-curtain__rule" />
        </div>
      </div>
    </TransitionContext.Provider>
  );
}

interface TransitionLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  children: React.ReactNode;
}

export function TransitionLink({ href, onClick, children, ...rest }: TransitionLinkProps) {
  const { navigate } = usePageTransition();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    if (
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      href.startsWith("http") ||
      href.startsWith("mailto:") ||
      href.startsWith("tel:")
    ) {
      return;
    }
    e.preventDefault();
    navigate(href);
  };

  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}
