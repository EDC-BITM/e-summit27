"use client";

import React, { Component, Suspense, useCallback, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas } from "@react-three/fiber";
import { site } from "@/lib/content";
import { pad, type Remaining, useCountdown } from "@/lib/useCountdown";
import { AuditoriumScene } from "@/components/stage/AuditoriumScene";

interface StageErrorBoundaryProps {
  onError: () => void;
  children: React.ReactNode;
}

class StageErrorBoundary extends Component<StageErrorBoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function ScreenCountdownDriver({
  remainingRef,
  redrawRef,
}: {
  remainingRef: React.MutableRefObject<Remaining | null>;
  redrawRef: React.MutableRefObject<((r: Remaining | null) => void) | null>;
}) {
  const left = useCountdown(site.startsAt);

  useEffect(() => {
    remainingRef.current = left;
    redrawRef.current?.(left);
  }, [left, redrawRef, remainingRef]);

  return (
    <div
      className="sr-only"
      role="timer"
      aria-live="off"
      aria-label="Countdown to E-Summit speaker reveal"
    >
      {pad(left?.days)} days {pad(left?.hours)} hours {pad(left?.minutes)} minutes{" "}
      {pad(left?.seconds)} seconds
    </div>
  );
}

function detectWebglSupport(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const testCanvas = document.createElement("canvas");
    return Boolean(
      testCanvas.getContext("webgl2") ||
        testCanvas.getContext("webgl") ||
        testCanvas.getContext("experimental-webgl")
    );
  } catch {
    return false;
  }
}

interface SpeakersStage3DProps {
  onStageReady: () => void;
  onWebglFallback: () => void;
}

export function SpeakersStage3D({ onStageReady, onWebglFallback }: SpeakersStage3DProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const remainingRef = useRef<Remaining | null>(null);
  const redrawRef = useRef<((r: Remaining | null) => void) | null>(null);

  const [hasWebgl] = useState<boolean>(detectWebglSupport);
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(pointer: coarse)").matches || window.innerWidth < 768;
  });
  const [reducedMotion, setReducedMotion] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });
  const [isInView, setIsInView] = useState(true);
  const [isTabVisible, setIsTabVisible] = useState(true);

  useEffect(() => {
    if (!hasWebgl) {
      onWebglFallback();
      return;
    }

    const mobileMq = window.matchMedia("(pointer: coarse)");
    const reducedMq = window.matchMedia("(prefers-reduced-motion: reduce)");

    const syncEnv = () => {
      setIsMobile(mobileMq.matches || window.innerWidth < 768);
      setReducedMotion(reducedMq.matches);
    };

    mobileMq.addEventListener("change", syncEnv);
    reducedMq.addEventListener("change", syncEnv);
    window.addEventListener("resize", syncEnv, { passive: true });

    const onVisibility = () => setIsTabVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      mobileMq.removeEventListener("change", syncEnv);
      reducedMq.removeEventListener("change", syncEnv);
      window.removeEventListener("resize", syncEnv);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [hasWebgl, onWebglFallback]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const obs = new IntersectionObserver(
      ([entry]) => setIsInView(Boolean(entry?.isIntersecting)),
      { threshold: 0.02 }
    );
    obs.observe(host);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (isMobile || reducedMotion) return;

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const host = hostRef.current;
      if (!host) return;
      const rect = host.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      pointerRef.current.x = Math.max(-1, Math.min(1, nx));
      pointerRef.current.y = Math.max(-1, Math.min(1, ny));
    };

    const onLeave = () => {
      pointerRef.current.x = 0;
      pointerRef.current.y = 0;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("blur", onLeave);
    document.documentElement.addEventListener("mouseleave", onLeave);

    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("blur", onLeave);
      document.documentElement.removeEventListener("mouseleave", onLeave);
    };
  }, [isMobile, reducedMotion]);

  const handleTextureReady = useCallback((redraw: (r: Remaining | null) => void) => {
    redrawRef.current = redraw;
    redraw(remainingRef.current);
  }, []);

  const frameloop: "always" | "demand" | "never" = !isInView || !isTabVisible
    ? "never"
    : reducedMotion
    ? "demand"
    : "always";

  return (
    <div ref={hostRef} className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#07020a]">
      <ScreenCountdownDriver remainingRef={remainingRef} redrawRef={redrawRef} />
      {hasWebgl && (
        <StageErrorBoundary onError={onWebglFallback}>
          <Canvas
            className="h-full w-full"
            dpr={isMobile ? [1, 1.25] : [1, 1.5]}
            shadows={!isMobile}
            frameloop={frameloop}
            camera={{ fov: 38, near: 1, far: 1400, position: [-24, 215, 292] }}
            gl={{
              antialias: !isMobile,
              alpha: false,
              powerPreference: "high-performance",
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.05,
            }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener("webglcontextlost", (e) => {
                e.preventDefault();
                onWebglFallback();
              });
            }}
          >
            <Suspense fallback={null}>
              <AuditoriumScene
                remainingRef={remainingRef}
                onTextureReady={handleTextureReady}
                pointerRef={pointerRef}
                isMobile={isMobile}
                reducedMotion={reducedMotion}
                onFirstFrame={onStageReady}
              />
            </Suspense>
          </Canvas>
        </StageErrorBoundary>
      )}
    </div>
  );
}

export default SpeakersStage3D;
