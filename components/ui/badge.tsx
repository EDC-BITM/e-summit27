import type { HTMLAttributes } from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "secondary" | "outline";
}

const VARIANT_CLASSES: Record<NonNullable<BadgeProps["variant"]>, string> = {
  default: "border-transparent bg-[#f0407a] text-white",
  secondary: "border-transparent bg-[#1b0714] text-[#ffd678]",
  outline: "border-border text-foreground bg-transparent",
};

export function Badge({
  className,
  variant = "default",
  ...props
}: BadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors",
        VARIANT_CLASSES[variant],
        className
      )}
      {...props}
    />
  );
}
