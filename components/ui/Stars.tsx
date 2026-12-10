import { cn } from "@/lib/cn";

export function Stars({ value, max = 5, className }: { value: number; max?: number; className?: string }) {
  return (
    <span className={cn("tracking-[0.12em]", className)} aria-label={`${value} out of ${max}`}>
      {"★".repeat(value)}
      <span className="opacity-60">{"☆".repeat(max - value)}</span>
    </span>
  );
}
