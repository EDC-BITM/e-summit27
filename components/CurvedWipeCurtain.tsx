"use client";

/* eslint-disable @next/next/no-img-element */
import React, { useId } from "react";
import {
  CURVED_WIPE_VIEWBOX,
  type CurtainPhase,
} from "@/lib/curved-wipe";

interface CurvedWipeCurtainProps {
  phase: CurtainPhase;
  curtainRef: React.RefObject<HTMLDivElement | null>;
  mainPathRef: React.RefObject<SVGPathElement | null>;
  rimPathRef: React.RefObject<SVGPathElement | null>;
  brandRef: React.RefObject<HTMLDivElement | null>;
  ruleRef: React.RefObject<HTMLSpanElement | null>;
}

export function CurvedWipeCurtain({
  phase,
  curtainRef,
  mainPathRef,
  rimPathRef,
  brandRef,
  ruleRef,
}: CurvedWipeCurtainProps) {
  const uid = useId().replace(/:/g, "");
  const fillGradId = `pt-fill-${uid}`;
  const rimGradId = `pt-rim-${uid}`;

  const curtainClass =
    phase === "exit"
      ? "pt-curtain is-active"
      : phase === "enter"
      ? "pt-curtain pt-curtain--enter"
      : phase === "revealing"
      ? "pt-curtain pt-curtain--enter is-revealing"
      : "pt-curtain";

  return (
    <div ref={curtainRef} className={curtainClass} aria-hidden="true">
      <svg
        className="pt-curtain__svg"
        viewBox={CURVED_WIPE_VIEWBOX}
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id={fillGradId} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#07020a" />
            <stop offset="50%" stopColor="#240717" />
            <stop offset="100%" stopColor="#07020a" />
          </linearGradient>
          <linearGradient id={rimGradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#f0407a" stopOpacity="0.15" />
            <stop offset="35%" stopColor="#f0407a" stopOpacity="0.72" />
            <stop offset="50%" stopColor="#ffd678" stopOpacity="0.88" />
            <stop offset="65%" stopColor="#f0407a" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#f0407a" stopOpacity="0.15" />
          </linearGradient>
        </defs>

        {/* Path geometry is owned imperatively by animateCurvedWipe / setCurvedWipeStatic
            so React phase re-renders never reset the active curve. */}
        <path
          ref={mainPathRef}
          className="pt-curtain__fill"
          fill={`url(#${fillGradId})`}
        />
        <path
          ref={rimPathRef}
          className="pt-curtain__rim"
          fill="none"
          stroke={`url(#${rimGradId})`}
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      <div ref={brandRef} className="pt-curtain__brand">
        <img
          className="pt-curtain__logo"
          src="/assets/images/esummit-logo-transition.png"
          alt=""
          width={180}
          height={60}
        />
        <span ref={ruleRef} className="pt-curtain__rule" />
      </div>
    </div>
  );
}
