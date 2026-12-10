"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useScrollSkew } from "@/lib/useScrollSkew";
import { Chip, type ChipTone } from "./Chip";
import { Reveal } from "./Reveal";
import { SplitText } from "./SplitText";

/**
 * The two-line headline block every section opens with: a boxed index chip,
 * a big Anton headline (second line accented) and a short blurb on the right.
 * The headline rises in letter by letter and leans slightly with scroll speed.
 */
export function SectionHeading({
  index,
  top,
  bottom,
  blurb,
  aside,
  chipTone = "cream",
  topClass = "text-cream",
  bottomClass = "text-sunset-warm",
  blurbClass = "text-cream/80",
  size = "lg",
}: {
  index: string;
  top: string;
  bottom: string;
  blurb?: ReactNode;
  aside?: ReactNode;
  chipTone?: ChipTone;
  topClass?: string;
  bottomClass?: string;
  blurbClass?: string;
  size?: "lg" | "md";
}) {
  const skewY = useScrollSkew(1.2);
  return (
    <div className="grid items-end gap-8 md:grid-cols-[1fr_minmax(0,360px)] md:gap-16">
      <div>
        <Reveal>
          <Chip tone={chipTone}>{index}</Chip>
        </Reveal>
        <motion.h2
          style={{ skewY }}
          className={cn("display mt-5", size === "lg" ? "text-[clamp(56px,7.8vw,112px)]" : "text-[clamp(52px,6.7vw,96px)]")}
        >
          <SplitText text={top} letterClassName={topClass} className="block" />
          <SplitText text={bottom} letterClassName={cn(bottomClass, "pb-[0.08em]")} className="block" delay={0.15} />
        </motion.h2>
      </div>
      {(blurb || aside) && (
        <Reveal delay={0.1} className="md:pb-3">
          {blurb && <p className={cn("text-[17px] leading-[1.45] md:text-lg", blurbClass)}>{blurb}</p>}
          {aside}
        </Reveal>
      )}
    </div>
  );
}
