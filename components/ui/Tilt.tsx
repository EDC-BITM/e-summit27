"use client";

import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import type { ReactNode } from "react";

const spring = { stiffness: 260, damping: 22 };

/**
 * Card that lifts and tilts towards the cursor in 3D while hovered.
 * Mouse and pen only; touch keeps the card flat.
 */
export function Tilt({ children, className, max = 3.6, lift = 8 }: { children: ReactNode; className?: string; max?: number; lift?: number }) {
  const reduce = useReducedMotion();
  const rx = useSpring(useMotionValue(0), spring);
  const ry = useSpring(useMotionValue(0), spring);
  const y = useSpring(useMotionValue(0), spring);

  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    if (reduce || e.pointerType === "touch") return;
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    rx.set(-py * 2 * max);
    ry.set(px * 2 * max);
    y.set(-lift);
  };
  const leave = () => {
    rx.set(0);
    ry.set(0);
    y.set(0);
  };

  return (
    <motion.div
      className={className}
      style={{ rotateX: rx, rotateY: ry, y, transformPerspective: 1000 }}
      onPointerMove={move}
      onPointerLeave={leave}
    >
      {children}
    </motion.div>
  );
}
