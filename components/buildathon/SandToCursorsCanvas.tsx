"use client";

import React, { useEffect, useRef } from "react";
import { MULTIPLAYER_CURSORS } from "@/lib/buildathon/heroConfig";

interface SandGrain {
  ox: number;
  oy: number;
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  size: number;
  delay: number;
  mass: number;
  seed: number;
  shimmerRate: number;
  r: number;
  g: number;
  b: number;
  alpha: number;
  targetX: number;
  targetY: number;
}

const DISINTEGRATE_START = 1.78;
const CONVERGE_START = 3.25;
const CONVERGE_END = 4.78;
const HANDOFF_FADE_END = 5.02;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeInOutQuart(t: number): number {
  return t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
}

/**
 * Sample interior points inside the actual SVG cursor arrow polygon:
 * M2.5 2 L16.5 9.2 L10.1 11.4 L7.7 17.5 Z (normalized relative to pointer tip at 2.5, 2)
 */
function samplePointInCursorShape(seedA: number, seedB: number): { dx: number; dy: number } {
  // Split cursor arrow into two triangles sharing vertex (0,0)-(7.6,9.4):
  // Upper wing: A=(0,0), B=(14,7.2), C=(7.6,9.4)
  // Lower wing: A=(0,0), C=(7.6,9.4), D=(5.2,15.5)
  const useUpper = seedA < 0.56;
  let u = seedB;
  let v = (seedA * 7.31) % 1;
  if (u + v > 1) {
    u = 1 - u;
    v = 1 - v;
  }
  const scale = 1.05;
  if (useUpper) {
    return {
      dx: (u * 14.0 + v * 7.6) * scale,
      dy: (u * 7.2 + v * 9.4) * scale,
    };
  }
  return {
    dx: (u * 7.6 + v * 5.2) * scale,
    dy: (u * 9.4 + v * 15.5) * scale,
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function sampleLogo(
  logo: HTMLImageElement,
  cursorTargets: Array<{ x: number; y: number; color: [number, number, number] }>,
  lowPower: boolean
): SandGrain[] {
  const size = Math.round(logo.clientWidth);
  if (!size || !logo.naturalWidth) return [];
  const off = document.createElement("canvas");
  off.width = off.height = size;
  const octx = off.getContext("2d");
  if (!octx) return [];
  const height = size * logo.naturalHeight / logo.naturalWidth;
  octx.drawImage(logo, 0, (size - height) / 2, size, height);
  const img = octx.getImageData(0, 0, size, size).data;
  const maxGrains = lowPower ? 2100 : 6600;
  const candidates: Array<{ x: number; y: number; r: number; g: number; b: number; a: number }> = [];
  const minX = 0, minY = 0, maxX = size - 1, maxY = size - 1;
  const step = 1;
  const originX = (window.innerWidth - size) / 2;
  const originY = window.innerHeight * .43 - size / 2;
  for (let y = minY; y <= maxY; y += step) {
    for (let x = minX; x <= maxX; x += step) {
      const idx = (y * off.width + x) * 4;
      const a = img[idx + 3];
      if (a > 64) {
        candidates.push({
          x,
          y,
          r: img[idx],
          g: img[idx + 1],
          b: img[idx + 2],
          a: a / 255,
        });
      }
    }
  }

  if (candidates.length === 0) return [];

  const stride = candidates.length > maxGrains ? candidates.length / maxGrains : 1;
  const grains: SandGrain[] = [];
  const totalWidth = Math.max(1, maxX - minX);

  for (let i = 0; i < candidates.length; i += stride) {
    const c = candidates[Math.floor(i)];
    const normX = (c.x - minX) / totalWidth;
    const h1 = Math.sin(c.x * 12.9898 + c.y * 78.233) * 43758.5453;
    const r1 = h1 - Math.floor(h1);
    const r2 = (Math.sin(r1 * 137.5 + i * 0.37) * 43758.5453) % 1;
    const rand2 = r2 < 0 ? r2 + 1 : r2;

    // Distribute across the 24 cursors smoothly while keeping local coherence
    const bestIdx = grains.length % Math.max(1, cursorTargets.length);
    const tCursor = cursorTargets[bestIdx] ?? {
      x: originX + size / 2,
      y: originY + size / 2,
      color: [255, 92, 151] as [number, number, number],
    };

    // Sculpt each cursor's arrow silhouette from ~260 fine mineral grains
    const shapeOffset = samplePointInCursorShape(r1, rand2);

    // Organic diagonal wind erosion wave
    const diagWave = normX * 0.55 + ((c.y - minY) / Math.max(1, maxY - minY)) * 0.2;
    const delay = clamp(diagWave + r1 * 0.22, 0, 0.86);

    // Subtle mineral quartz variation (never uniform neon)
    const quartzShift = (rand2 - 0.5) * 26;
    const targetX = tCursor.x + shapeOffset.dx;
    const targetY = tCursor.y + shapeOffset.dy;

    grains.push({
      ox: originX + c.x + (r1 - 0.5) * 1.2,
      oy: originY + c.y + (rand2 - 0.5) * 1.2,
      x: originX + c.x,
      y: originY + c.y,
      px: originX + c.x,
      py: originY + c.y,
      vx: 32 + r1 * 115 + normX * 55,
      vy: -28 + (rand2 - 0.45) * 85,
      size: r1 > 0.88 ? 1.85 : 0.85 + rand2 * 0.8,
      delay,
      mass: 0.72 + rand2 * 0.56,
      seed: r1 * Math.PI * 2,
      shimmerRate: 4 + rand2 * 6,
      r: clamp(Math.round(c.r + quartzShift), 0, 255),
      g: clamp(Math.round(c.g + quartzShift * 0.7), 0, 255),
      b: clamp(Math.round(c.b + quartzShift * 0.85), 0, 255),
      alpha: c.a * (0.68 + rand2 * 0.32),
      targetX,
      targetY,
    });
  }

  return grains;
}

export function SandToCursorsCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const parent = canvas.parentElement;
    // Use the overlay's CSS clock so hydration delay cannot offset the handoff.
    const clock = parent?.getAnimations()[0];
    if (!parent || !clock) return;
    // Frame 4240 of the swarm timeline corresponds to 5.3 simulation seconds.
    const getElapsedSec = () => Number(clock.currentTime) * 5.3 / 3500;
    const rect = parent.getBoundingClientRect();
    const W = Math.max(320, rect.width || window.innerWidth);
    const H = rect.height || window.innerHeight;

    const lowPower =
      window.innerWidth < 768 ||
      (typeof navigator !== "undefined" &&
        typeof navigator.hardwareConcurrency === "number" &&
        navigator.hardwareConcurrency <= 4);

    const dpr = Math.min(window.devicePixelRatio || 1, lowPower ? 1.5 : 2);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cursorTargets = MULTIPLAYER_CURSORS.map((spec) => ({
      x: spec.entry.x * W,
      y: spec.entry.y * H,
      color: hexToRgb(spec.color),
    }));

    const logo = parent.querySelector<HTMLImageElement>(".bd-load-logo");
    if (!logo) return;
    let grains: SandGrain[] = [];
    const sample = () => {
      grains = sampleLogo(logo, cursorTargets, lowPower);
    };
    if (logo.complete) sample();
    else logo.addEventListener("load", sample, { once: true });
    let lastT = getElapsedSec();
    let rafId = 0;

    const stepSimulation = (t: number, dt: number) => {
      ctx.clearRect(0, 0, W, H);

      if (t < DISINTEGRATE_START - 0.1 || t > HANDOFF_FADE_END + 0.1) {
        return;
      }

      const globalAlphaMult =
        t < DISINTEGRATE_START
          ? clamp((t - (DISINTEGRATE_START - 0.1)) / 0.1, 0, 1)
          : t > CONVERGE_END
            ? clamp(1 - (t - CONVERGE_END) / (HANDOFF_FADE_END - CONVERGE_END), 0, 1)
            : 1;

      if (globalAlphaMult <= 0.01) return;

      const isConverging = t >= CONVERGE_START;
      const convergeRaw = isConverging
        ? clamp((t - CONVERGE_START) / (CONVERGE_END - CONVERGE_START), 0, 1)
        : 0;
      const convergeEase = easeInOutQuart(convergeRaw);

      for (let i = 0; i < grains.length; i++) {
        const g = grains[i];
        const grainAge = Math.max(0, t - (DISINTEGRATE_START + g.delay));
        g.px = g.x;
        g.py = g.y;

        if (grainAge <= 0) {
          g.x = g.ox;
          g.y = g.oy;
          g.px = g.ox;
          g.py = g.oy;
        } else if (Math.abs(dt) > 0.12) {
          // Deterministic scrub / seek preview curve
          const driftT = Math.min(grainAge, CONVERGE_START - DISINTEGRATE_START + 0.35);
          const flowX = Math.sin(driftT * 3.1 + g.oy * 0.015 + g.seed) * 52;
          const flowY = Math.cos(driftT * 2.5 + g.ox * 0.015 + g.seed) * 34;
          const freeX = g.ox + g.vx * driftT * 0.62 + flowX;
          const freeY = g.oy + g.vy * driftT * 0.48 + 0.5 * 58 * driftT * driftT * g.mass + flowY;
          const spiralR = (1 - convergeEase) * 26;
          const spiralA = g.seed + convergeEase * 6.5;
          g.x = lerp(freeX, g.targetX + Math.cos(spiralA) * spiralR, convergeEase);
          g.y = lerp(freeY, g.targetY + Math.sin(spiralA) * spiralR, convergeEase);
          g.px = g.x - 1.5;
          g.py = g.y - 0.8;
        } else {
          const safeDt = clamp(dt, 0.004, 0.035);
          if (!isConverging) {
            // Curl-like coherent wind filaments + soft gravity
            const nx = g.x * 0.009;
            const ny = g.y * 0.009;
            const curlX = Math.sin(ny * 3.2 + t * 2.1 + g.seed * 0.4) * 128;
            const curlY = Math.cos(nx * 3.0 - t * 1.8 + g.seed * 0.4) * 92;
            const gravity = 64 * g.mass;

            g.vx = (g.vx + curlX * safeDt) * 0.985;
            g.vy = (g.vy + (gravity + curlY) * safeDt) * 0.985;
            g.x += g.vx * safeDt;
            g.y += g.vy * safeDt;
          } else {
            // Swirl grains tightly into the cursor pointer polygon silhouette
            const dx = g.targetX - g.x;
            const dy = g.targetY - g.y;
            const springK = lerp(4.8, 24.0, convergeEase);
            const swirlAmp = (1 - convergeEase) * 85;
            const swirlAng = g.seed + t * 5.6;

            g.vx = g.vx * 0.84 + (dx * springK + Math.cos(swirlAng) * swirlAmp) * safeDt * 18;
            g.vy = g.vy * 0.84 + (dy * springK + Math.sin(swirlAng) * swirlAmp) * safeDt * 18;

            g.x += g.vx * safeDt;
            g.y += g.vy * safeDt;

            if (convergeEase > 0.72) {
              const lockMix = (convergeEase - 0.72) / 0.28;
              g.x = lerp(g.x, g.targetX, lockMix * 0.58);
              g.y = lerp(g.y, g.targetY, lockMix * 0.58);
            }
          }
        }

        // Shift tint organically from cursor particles toward warm white/magenta cursor dust
        const shimmer = 0.78 + 0.22 * Math.sin(t * g.shimmerRate + g.seed);
        const alpha = clamp(g.alpha * shimmer * globalAlphaMult, 0, 1);
        const sz = g.size * lerp(1, 0.88, convergeEase);

        ctx.fillStyle = `rgba(${g.r}, ${g.g}, ${g.b}, ${alpha.toFixed(3)})`;
        ctx.fillRect(g.x - sz * 0.5, g.y - sz * 0.5, sz, sz);

        // Subtle wind micro-streak during high velocity motion
        const speedSq = (g.x - g.px) * (g.x - g.px) + (g.y - g.py) * (g.y - g.py);
        if (speedSq > 4 && speedSq < 900) {
          ctx.fillStyle = `rgba(${g.r}, ${g.g}, ${g.b}, ${(alpha * 0.32).toFixed(3)})`;
          ctx.fillRect((g.x + g.px) * 0.5, (g.y + g.py) * 0.5, sz * 0.85, sz * 0.85);
        }
      }
    };

    const loop = () => {
      const nowT = getElapsedSec();
      const dt = nowT - lastT;
      lastT = nowT;
      stepSimulation(nowT, dt);
      if (nowT > HANDOFF_FADE_END) return;
      rafId = window.requestAnimationFrame(loop);
    };

    stepSimulation(lastT, 0.25);
    rafId = window.requestAnimationFrame(loop);

    return () => {
      logo.removeEventListener("load", sample);
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, W, H);
    };
  }, []);

  return <canvas ref={canvasRef} className="bd-sand-canvas" aria-hidden="true" />;
}
