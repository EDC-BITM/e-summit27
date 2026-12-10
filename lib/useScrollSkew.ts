"use client";

import { useReducedMotion, useScroll, useSpring, useTransform, useVelocity } from "motion/react";

/**
 * Skew (in degrees) that follows scroll speed and springs back to 0 when
 * scrolling stops, like the tapes and headings in the original design.
 * Scrolling down leans the element to the left.
 */
export function useScrollSkew(max: number, speedForMax = 2500) {
  const reduce = useReducedMotion();
  const { scrollY } = useScroll();
  const velocity = useVelocity(scrollY);
  const smooth = useSpring(velocity, { stiffness: 380, damping: 60 });
  return useTransform(smooth, (v) => (reduce ? 0 : -Math.max(-1, Math.min(1, v / speedForMax)) * max));
}
