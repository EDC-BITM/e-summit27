"use client";

import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  animateCurvedWipe,
  consumePendingCurvedEnter,
  WIPE_MS,
  prefersReducedMotion,
  setCurvedWipeStatic,
  type CurtainPhase,
  type CurvedWipeTargets,
} from "@/lib/curved-wipe";

export function useCurvedWipeController() {
  const curtainRef = useRef<HTMLDivElement>(null);
  const mainPathRef = useRef<SVGPathElement>(null);
  const rimPathRef = useRef<SVGPathElement>(null);
  const brandRef = useRef<HTMLDivElement>(null);
  const ruleRef = useRef<HTMLSpanElement>(null);

  const busyRef = useRef(false);
  const didCheckIncomingRef = useRef(false);
  const hasIncomingEnterRef = useRef(false);
  const cancelAnimRef = useRef<(() => void) | null>(null);
  const safetyTimerRef = useRef<number>(0);

  const [curtainPhase, setCurtainPhase] = useState<CurtainPhase>("idle");

  const getTargets = useCallback(
    (): CurvedWipeTargets => ({
      curtain: curtainRef.current,
      mainPath: mainPathRef.current,
      rimPath: rimPathRef.current,
      brand: brandRef.current,
      rule: ruleRef.current,
    }),
    []
  );

  const resetImmediate = useCallback(() => {
    cancelAnimRef.current?.();
    cancelAnimRef.current = null;
    window.clearTimeout(safetyTimerRef.current);
    document.documentElement.classList.remove(
      "pt-pre-enter",
      "pt-leave",
      "pt-curtain-on",
      "pt-enter"
    );
    setCurvedWipeStatic(getTargets(), "idle");
    setCurtainPhase("idle");
    busyRef.current = false;
    hasIncomingEnterRef.current = false;
  }, [getTargets]);

  useLayoutEffect(() => {
    const html = document.documentElement;
    html.classList.remove("pt-leave", "pt-curtain-on", "pt-enter");
    if (curtainPhase === "exit") {
      html.classList.add("pt-leave", "pt-curtain-on");
    } else if (curtainPhase === "enter") {
      html.classList.add("pt-enter");
    }
    return () => {
      html.classList.remove("pt-leave", "pt-curtain-on", "pt-enter");
    };
  }, [curtainPhase]);

  const runEnterReveal = useCallback(() => {
    cancelAnimRef.current?.();
    const targets = getTargets();

    if (prefersReducedMotion()) {
      document.documentElement.classList.remove("pt-pre-enter");
      setCurvedWipeStatic(targets, "idle");
      setCurtainPhase("idle");
      busyRef.current = false;
      hasIncomingEnterRef.current = false;
      return () => {};
    }

    busyRef.current = true;
    document.documentElement.classList.remove("pt-pre-enter");
    setCurtainPhase("enter");
    const cancel = animateCurvedWipe(targets, "enter", WIPE_MS, resetImmediate);
    cancelAnimRef.current = cancel;
    return () => {
      cancel();
      if (cancelAnimRef.current === cancel) cancelAnimRef.current = null;
    };
  }, [getTargets, resetImmediate]);

  useLayoutEffect(() => {
    if (!didCheckIncomingRef.current) {
      didCheckIncomingRef.current = true;
      if (consumePendingCurvedEnter()) {
        hasIncomingEnterRef.current = true;
      }
    }

    if (!hasIncomingEnterRef.current) {
      document.documentElement.classList.remove("pt-pre-enter");
      setCurvedWipeStatic(getTargets(), "idle");
      return;
    }

    return runEnterReveal();
  }, [getTargets, runEnterReveal]);

  const startExit = useCallback(
    (onClosed: () => void, onFallbackReset?: () => void) => {
      busyRef.current = true;
      setCurtainPhase("exit");

      const targets = getTargets();
      cancelAnimRef.current?.();
      cancelAnimRef.current = animateCurvedWipe(targets, "exit", WIPE_MS, () => {
        cancelAnimRef.current = null;
        window.clearTimeout(safetyTimerRef.current);
        safetyTimerRef.current = window.setTimeout(() => {
          setCurvedWipeStatic(targets, "idle");
          setCurtainPhase("idle");
          busyRef.current = false;
          onFallbackReset?.();
        }, 4000);
        onClosed();
      });
    },
    [getTargets]
  );

  return {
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
  };
}
