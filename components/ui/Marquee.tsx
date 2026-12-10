import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * Infinite horizontal ticker. Content is rendered twice and the track is
 * shifted by exactly half its width, so the loop is seamless.
 */
export function Marquee({
  children,
  duration = 30,
  className,
  trackClassName,
}: {
  children: ReactNode;
  duration?: number;
  className?: string;
  trackClassName?: string;
}) {
  return (
    <div className={cn("overflow-hidden", className)}>
      <div
        className={cn("flex w-max animate-marquee", trackClassName)}
        style={{ ["--marquee-duration" as string]: `${duration}s` }}
      >
        <div className="flex shrink-0 items-center">{children}</div>
        <div className="flex shrink-0 items-center" aria-hidden="true">
          {children}
        </div>
      </div>
    </div>
  );
}
