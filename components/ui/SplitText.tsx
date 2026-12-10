"use client";

import { motion, useReducedMotion, type Variants } from "motion/react";
import { Fragment } from "react";
import { cn } from "@/lib/cn";

const letter: Variants = {
  hidden: { opacity: 0, y: 80, filter: "blur(8px)" },
  show: (delay: number) => ({
    opacity: 1,
    y: 0,
    filter: "blur(0px)",
    transition: { delay, duration: 0.5, ease: [0.22, 1.18, 0.36, 1] },
  }),
};

/**
 * Headline text that rises in letter by letter, each one fading up out of a
 * blur, the first time it scrolls into view. `letterClassName` goes on every
 * letter, so gradient text (background-clip) keeps working.
 * Screen readers get the plain text.
 */
export function SplitText({
  text,
  letterClassName,
  className,
  delay = 0,
  stagger = 0.045,
}: {
  text: string;
  letterClassName?: string;
  className?: string;
  delay?: number;
  stagger?: number;
}) {
  const reduce = useReducedMotion();
  const words = text.split(" ");
  let n = 0;
  return (
    <span className={className}>
      <span className="sr-only">{text}</span>
      <motion.span
        aria-hidden="true"
        initial={reduce ? false : "hidden"}
        whileInView="show"
        viewport={{ once: true, margin: "0px 0px -8% 0px" }}
      >
        {words.map((word, w) => (
          <Fragment key={w}>
            <span className="inline-block whitespace-nowrap">
              {[...word].map((ch, c) => (
                <motion.span key={c} variants={letter} custom={delay + n++ * stagger} className={cn("inline-block", letterClassName)}>
                  {ch}
                </motion.span>
              ))}
            </span>
            {w < words.length - 1 && " "}
          </Fragment>
        ))}
      </motion.span>
    </span>
  );
}
