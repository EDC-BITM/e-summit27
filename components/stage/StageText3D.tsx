"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";

const TEXT_WIDTH = 186;
const TEXT_HEIGHT = 17;
const TEXT_POSITION: [number, number, number] = [0, 100.2, -68.4];

function drawStageHeading(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.clearRect(0, 0, w, h);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.save();
  ctx.shadowColor = "rgba(255, 255, 255, 0.28)";
  ctx.shadowBlur = 14;
  ctx.fillStyle = "#FFFFFF";
  ctx.font = '700 116px "Clash Display", sans-serif';
  ctx.fillText("WHO'S TAKING THE STAGE?", w * 0.5, h * 0.52, w * 0.94);
  ctx.restore();
}

export function StageText3D() {
  const { gl, invalidate } = useThree();
  const materialRef = useRef<THREE.MeshBasicMaterial | null>(null);

  useEffect(() => {
    const mat = materialRef.current;
    if (!mat) return;

    const canvas = document.createElement("canvas");
    canvas.width = 2688;
    canvas.height = 246;

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;

    mat.map = tex;
    mat.needsUpdate = true;

    const redraw = () => {
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      drawStageHeading(ctx, canvas.width, canvas.height);
      tex.needsUpdate = true;
      invalidate();
    };

    redraw();

    let active = true;
    if (typeof document !== "undefined" && "fonts" in document) {
      void document.fonts
        .load('700 116px "Clash Display", sans-serif')
        .then(() => {
          if (active) redraw();
        });
    }

    return () => {
      active = false;
      mat.map = null;
      tex.dispose();
    };
  }, [gl, invalidate]);

  return (
    <mesh position={TEXT_POSITION}>
      <planeGeometry args={[TEXT_WIDTH, TEXT_HEIGHT]} />
      <meshBasicMaterial
        ref={materialRef}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}
