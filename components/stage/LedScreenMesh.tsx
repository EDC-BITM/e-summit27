"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { pad, type Remaining } from "@/lib/useCountdown";

// Exact bounds of the central GLB LED screen mesh (Object353)
const SCREEN_WIDTH = 141.68;
const SCREEN_HEIGHT = 75.563;
const SCREEN_CENTER: [number, number, number] = [0, 56.636, -69.2];

function drawLedCountdown(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  remaining: Remaining | null
) {
  ctx.clearRect(0, 0, w, h);

  // Obsidian LED panel surface with subtle auditorium depth
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 24, w * 0.5, h * 0.5, w * 0.68);
  bg.addColorStop(0, "#120610");
  bg.addColorStop(0.55, "#07020a");
  bg.addColorStop(1, "#030105");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle LED matrix scanlines
  ctx.fillStyle = "rgba(255, 255, 255, 0.018)";
  for (let y = 0; y < h; y += 6) {
    ctx.fillRect(0, y, w, 1);
  }

  // Restrained E-Summit pink hairline framing
  const accent = ctx.createLinearGradient(w * 0.14, 0, w * 0.86, 0);
  accent.addColorStop(0, "rgba(255, 79, 163, 0)");
  accent.addColorStop(0.5, "rgba(255, 79, 163, 0.62)");
  accent.addColorStop(1, "rgba(255, 79, 163, 0)");
  ctx.fillStyle = accent;
  ctx.fillRect(w * 0.14, 58, w * 0.72, 2);
  ctx.fillRect(w * 0.2, h - 62, w * 0.6, 2);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // Subtle event kicker above countdown
  ctx.fillStyle = "rgba(255, 255, 255, 0.66)";
  ctx.font = '600 22px "Clash Display", sans-serif';
  ctx.fillText("E-SUMMIT '27  ·  SPEAKER REVEAL", w * 0.5, 118);

  const units = [
    { label: "DAYS", value: pad(remaining?.days) },
    { label: "HRS", value: pad(remaining?.hours) },
    { label: "MIN", value: pad(remaining?.minutes) },
    { label: "SEC", value: pad(remaining?.seconds) },
  ];

  const colSpacing = 278;
  const startX = w * 0.5 - colSpacing * 1.5;
  const digitY = h * 0.5 - 10;
  const labelY = digitY + 96;

  for (let i = 0; i < units.length; i++) {
    const cx = startX + i * colSpacing;

    ctx.save();
    ctx.shadowColor = "rgba(255, 255, 255, 0.22)";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#FFFFFF";
    ctx.font = '700 112px "Clash Display", sans-serif';
    ctx.fillText(units[i].value, cx, digitY);
    ctx.restore();

    ctx.fillStyle = "rgba(255, 255, 255, 0.74)";
    ctx.font = '600 21px "Clash Display", sans-serif';
    ctx.fillText(units[i].label, cx, labelY);

    if (i < units.length - 1) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.84)";
      ctx.font = '700 84px "Clash Display", sans-serif';
      ctx.fillText(":", cx + colSpacing * 0.5, digitY - 8);
    }
  }

  // Supporting announcement line integrated onto the LED wall
  ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
  ctx.font = '500 23px "Clash Display", sans-serif';
  ctx.fillText("The voices shaping what's next will be revealed soon.", w * 0.5, h - 108);
}

export function LedScreenMesh({
  remainingRef,
  onTextureReady,
}: {
  remainingRef: React.MutableRefObject<Remaining | null>;
  onTextureReady?: (redraw: (r: Remaining | null) => void) => void;
}) {
  const { gl, invalidate } = useThree();
  const materialRef = useRef<THREE.MeshStandardMaterial | null>(null);

  useEffect(() => {
    const mat = materialRef.current;
    if (!mat) return;

    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 684;

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;

    mat.map = tex;
    mat.emissiveMap = tex;
    mat.needsUpdate = true;

    const redraw = (nextRemaining: Remaining | null) => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      drawLedCountdown(ctx, canvas.width, canvas.height, nextRemaining);
      tex.needsUpdate = true;
      invalidate();
    };

    redraw(remainingRef.current);
    onTextureReady?.(redraw);

    let active = true;
    if (typeof document !== "undefined" && "fonts" in document) {
      void Promise.allSettled([
        document.fonts.load('700 112px "Clash Display", sans-serif'),
        document.fonts.load('600 22px "Clash Display", sans-serif'),
      ]).then(() => {
        if (active) redraw(remainingRef.current);
      });
    }

    return () => {
      active = false;
      mat.map = null;
      mat.emissiveMap = null;
      tex.dispose();
    };
  }, [gl, invalidate, onTextureReady, remainingRef]);

  return (
    <mesh position={SCREEN_CENTER}>
      <planeGeometry args={[SCREEN_WIDTH - 0.5, SCREEN_HEIGHT - 0.5]} />
      <meshStandardMaterial
        ref={materialRef}
        color="#ffffff"
        emissive="#ffffff"
        emissiveIntensity={0.95}
        roughness={0.38}
        metalness={0.08}
      />
    </mesh>
  );
}
