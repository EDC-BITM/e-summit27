import { cn } from "@/lib/cn";
import { site } from "@/lib/content";

export function Logo({ tone = "cream", className }: { tone?: "cream" | "ink"; className?: string }) {
  return (
    <a href="#top" className={cn("group flex items-center gap-2", className)} aria-label={`${site.name}${site.edition} home`}>
      <span className={cn("display text-[24px] leading-none tracking-[0.01em] whitespace-nowrap sm:text-[27px]", tone === "cream" ? "text-cream" : "text-ink")}>
        {site.name}
      </span>
      <span className="label -rotate-6 border-2 border-ink bg-pink px-[5px] py-[1px] text-[11px] text-ink shadow-[2px_2px_0_0_var(--color-ink)] transition-transform group-hover:rotate-0">
        {site.edition}
      </span>
    </a>
  );
}
