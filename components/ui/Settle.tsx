"use client";

import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useRef, type ReactNode } from "react";

/**
 * Big panels drift up, grow to full size and straighten out as they scroll
 * into view (tied to scroll position, so it reverses when scrolling back).
 */
export function Settle({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 0.25"] });
  const y = useTransform(scrollYProgress, [0, 1], [70, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.96, 1]);
  const rotate = useTransform(scrollYProgress, [0, 1], [-1, 0]);
  return (
    <motion.div ref={ref} className={className} style={reduce ? undefined : { y, scale, rotate }}>
      {children}
    </motion.div>
  );
}
