"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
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

  // Settle the destination under the closed curtain, before the first paint.
  useLayoutEffect(() => {
    if (pendingRef.current !== pathname) return;
    pendingRef.current = null;
    window.clearTimeout(safetyTimerRef.current);
    const target = document.getElementById(window.location.hash.slice(1));
    if (target) target.scrollIntoView({ behavior: "instant" });
    else window.scrollTo({ top: 0, behavior: "instant" });

    return runEnterReveal();
  }, [pathname, runEnterReveal, safetyTimerRef]);

  // History navigation can interrupt either half of an in-flight wipe.
  useEffect(() => {
    const interrupt = () => {
      if (!busyRef.current) return;
      pendingRef.current = null;
      resetImmediate();
    };

    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) interrupt();
    };
    window.addEventListener("pageshow", onPageShow);
    window.addEventListener("popstate", interrupt);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      window.removeEventListener("popstate", interrupt);
    };
  }, [busyRef, resetImmediate]);

  const navigate = useCallback(
    (rawHref: string) => {
      if (!rawHref || busyRef.current) return;
      if (rawHref.startsWith("#")) {
        const target = document.getElementById(rawHref.slice(1));
        if (target) {
          target.scrollIntoView({ behavior: prefersReducedMotion() ? "instant" : "smooth" });
        }
        return;
      }

      const href = normalizeAppHref(rawHref);
      const { pathname: targetPath, hash: fragment, search } = new URL(href, location.href);
      const hash = fragment.slice(1);
      const currentPath = pathname || "/";

      if (targetPath === currentPath && search !== location.search) {
        router.push(href);
        return;
      }
      if (targetPath === currentPath) {
        if (hash) {
          const target = document.getElementById(hash);
          if (target) {
            target.scrollIntoView({ behavior: prefersReducedMotion() ? "instant" : "smooth" });
          }
        } else {
          window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "instant" : "smooth" });
        }
        return;
      }

      if (prefersReducedMotion()) {
        router.push(href);
        return;
      }

      if (targetPath !== "/") router.prefetch(href);
      pendingRef.current = targetPath;
      startExit(
        () => {
          if (targetPath === "/") {
            // Crossing back to Pages Router `/` triggers a document navigation.
            markPendingCurvedEnter(targetPath);
            pendingRef.current = null;
            window.location.assign(href);
            return;
          }
          router.push(href, { scroll: false });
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
      !shouldInterceptAnchor(e.currentTarget, href)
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
