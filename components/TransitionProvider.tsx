"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  markPendingCurvedEnter,
  normalizeAppHref,
  prefersReducedMotion,
  shouldInterceptAnchor,
} from "@/lib/curved-wipe";
import { useCurvedWipeController } from "@/lib/useCurvedWipeController";
import { CurvedWipeCurtain } from "@/components/CurvedWipeCurtain";

export { normalizeAppHref };

interface TransitionContextValue {
  navigate: (href: string) => void;
}

const TransitionContext = createContext<TransitionContextValue>({
  navigate: () => {},
});

export function usePageTransition() {
  return useContext(TransitionContext);
}

export function TransitionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const pendingRef = useRef<string | null>(null);
  const {
    curtainPhase,
    curtainRef,
    mainPathRef,
    rimPathRef,
    brandRef,
    ruleRef,
    busyRef,
    safetyTimerRef,
    resetImmediate,
    runEnterReveal,
    startExit,
  } = useCurvedWipeController();

  // Trigger curved reveal whenever pathname changes after a pending App Router transition
  useEffect(() => {
    if (pendingRef.current === null) return;
    pendingRef.current = null;
    window.clearTimeout(safetyTimerRef.current);

    if (window.location.hash) {
      const hashTarget = document.getElementById(window.location.hash.slice(1));
      if (hashTarget) {
        hashTarget.scrollIntoView({
          behavior: prefersReducedMotion() ? "auto" : "smooth",
        });
      }
    }

    return runEnterReveal();
  }, [pathname, runEnterReveal, safetyTimerRef]);

  // Recover cleanly if restored from browser back/forward cache
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      pendingRef.current = null;
      resetImmediate();
    };

    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [resetImmediate]);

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

      if (prefersReducedMotion()) {
        router.push(href);
        return;
      }

      pendingRef.current = targetPath;
      startExit(
        () => {
          if (targetPath === "/") {
            // Crossing back to Pages Router `/` triggers a document navigation.
            markPendingCurvedEnter(targetPath);
            pendingRef.current = null;
          }
          router.push(href);
        },
        () => {
          pendingRef.current = null;
        }
      );
    },
    [busyRef, pathname, router, startExit]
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

      const rawHref = anchor.getAttribute("href") ?? "";
      if (!shouldInterceptAnchor(anchor, rawHref)) return;

      e.preventDefault();
      navigate(rawHref);
    };

    document.addEventListener("click", onDocumentClick);
    return () => document.removeEventListener("click", onDocumentClick);
  }, [navigate]);

  return (
    <TransitionContext.Provider value={{ navigate }}>
      {children}
      <CurvedWipeCurtain
        phase={curtainPhase}
        curtainRef={curtainRef}
        mainPathRef={mainPathRef}
        rimPathRef={rimPathRef}
        brandRef={brandRef}
        ruleRef={ruleRef}
      />
    </TransitionContext.Provider>
  );
}

interface TransitionLinkProps
  extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  children: React.ReactNode;
}

export function TransitionLink({
  href,
  onClick,
  children,
  ...rest
}: TransitionLinkProps) {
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
