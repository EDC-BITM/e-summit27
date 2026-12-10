"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

/** Sticker or stamp that slams down onto the page (big and tilted, then settles at `rotate`) when it scrolls in. */
export function Slam({ children, className, rotate = 0, delay = 0.2 }: { children: ReactNode; className?: string; rotate?: number; delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      className={className}
      initial={reduce ? false : { opacity: 0, scale: 1.8, rotate: rotate + 14 }}
      whileInView={{ opacity: 1, scale: 1, rotate }}
      viewport={{ once: true, margin: "0px 0px -10% 0px" }}
      transition={{ delay, type: "spring", stiffness: 420, damping: 18, opacity: { delay, duration: 0.12 } }}
      style={reduce ? { rotate } : undefined}
    >
      {children}
    </motion.span>
  );
}
