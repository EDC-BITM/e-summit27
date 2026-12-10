import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const tones = {
  cream: "bg-cream text-ink",
  ink: "bg-ink text-cream",
  yellow: "bg-yellow text-ink",
  pink: "bg-pink text-ink",
  green: "bg-green text-ink",
  outline: "bg-transparent text-ink",
} as const;

export type ChipTone = keyof typeof tones;

/** Small boxed mono label, e.g. "01 / ABOUT". */
export function Chip({
  children,
  tone = "cream",
  className,
}: {
  children: ReactNode;
  tone?: ChipTone;
  className?: string;
}) {
  return (
    <span className={cn("label inline-flex items-center gap-2 border-2 border-ink px-2 py-[3px]", tones[tone], className)}>
      {children}
    </span>
  );
}
