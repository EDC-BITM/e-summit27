"use client";

import React, { useEffect } from "react";
import {
  markPendingCurvedEnter,
  normalizeAppHref,
  prefersReducedMotion,
  shouldInterceptAnchor,
} from "@/lib/curved-wipe";
import { useCurvedWipeController } from "@/lib/useCurvedWipeController";
import { CurvedWipeCurtain } from "@/components/CurvedWipeCurtain";

/**
 * Curved wipe page-transition bridge for the Pages Router (`/`), pairing with
 * `TransitionProvider` in the App Router so transitions work seamlessly both ways.
 */
export function PagesTransitionBridge({
  children,
}: {
  children: React.ReactNode;
}) {
  const {
    curtainPhase,
    curtainRef,
    mainPathRef,
    rimPathRef,
    brandRef,
    ruleRef,
    busyRef,
    resetImmediate,
    startExit,
  } = useCurvedWipeController();

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      resetImmediate();
    };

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

      const href = normalizeAppHref(rawHref);
      const targetPath = new URL(href, location.href).pathname;
      if (targetPath === "/") return;

      e.preventDefault();
      if (busyRef.current) return;

      if (prefersReducedMotion()) {
        window.location.assign(href);
        return;
      }

      startExit(() => {
        markPendingCurvedEnter(targetPath);
        window.location.assign(href);
      });
    };

    window.addEventListener("pageshow", onPageShow);
    document.addEventListener("click", onDocumentClick);
    return () => {
      window.removeEventListener("pageshow", onPageShow);
      document.removeEventListener("click", onDocumentClick);
    };
  }, [busyRef, resetImmediate, startExit]);

  return (
    <>
      {children}
      <CurvedWipeCurtain
        phase={curtainPhase}
        curtainRef={curtainRef}
        mainPathRef={mainPathRef}
        rimPathRef={rimPathRef}
        brandRef={brandRef}
        ruleRef={ruleRef}
      />
    </>
  );
}
