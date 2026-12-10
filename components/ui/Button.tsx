import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { ArrowUpRight } from "./Icons";

type Variant = "yellow" | "cream" | "ink";

export function Button({
  href,
  children,
  variant = "yellow",
  shadow = "pink",
  external,
  className,
  icon = true,
}: {
  href: string;
  children: ReactNode;
  variant?: Variant;
  shadow?: "pink" | "ink" | "yellow" | "cream";
  external?: boolean;
  className?: string;
  icon?: boolean;
}) {
  return (
    <a
      href={href}
      className={cn("btn", `btn-${variant}`, className)}
      style={{ ["--btn-shadow" as string]: `var(--color-${shadow})` }}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      <span>{children}</span>
      {icon && <ArrowUpRight />}
    </a>
  );
}
