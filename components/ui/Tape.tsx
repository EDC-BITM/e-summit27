"use client";

import { motion } from "motion/react";
import { cn } from "@/lib/cn";
import { useScrollSkew } from "@/lib/useScrollSkew";
import { Marquee } from "./Marquee";

/** Tilted caution-tape ticker that breaks up sections. It leans with scroll speed and springs back. */
export function Tape({
  items,
  rotate = -2,
  duration = 34,
  className,
}: {
  items: string[];
  rotate?: number;
  duration?: number;
  className?: string;
}) {
  const skewY = useScrollSkew(4);
  return (
    <motion.div className={cn("relative z-10 overflow-hidden py-10", className)} style={{ skewY }} aria-hidden="true">
      <div className="tape -mx-10" style={{ transform: `rotate(${rotate}deg)` }}>
        <motion.div initial={{ opacity: 0 }} whileInView={{ opacity: 1 }} viewport={{ once: true }} transition={{ duration: 0.6 }}>
          <Marquee duration={duration}>
            {[...items, ...items].map((item, i) => (
              <span key={i} className="display flex items-center text-[clamp(24px,2.6vw,36px)] leading-[1.45] whitespace-nowrap">
                <span className="px-4">{item}</span>
                <span className="text-[0.7em]">✦</span>
              </span>
            ))}
          </Marquee>
        </motion.div>
      </div>
    </motion.div>
  );
}
