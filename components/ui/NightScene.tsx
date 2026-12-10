import Image from "next/image";
import { cn } from "@/lib/cn";
import { StarField } from "./StarField";

/**
 * Synthwave night over the BIT Mesra main building: gradient sky, stars,
 * striped sun, the building in neon dusk tones and a perspective grid floor.
 */
export function NightScene({ className, variant = "hero" }: { className?: string; variant?: "hero" | "finale" }) {
  const finale = variant === "finale";
  return (
    <div className={cn("absolute inset-0 overflow-hidden", className)} aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background: finale
            ? "linear-gradient(180deg,#07040d 0%,#1d0b33 45%,#5a1350 78%,#ff4fa3 100%)"
            : "linear-gradient(180deg,#0b0716 0%,#24103f 38%,#6a1a5c 66%,#ff5f9e 84%,#ffb36b 100%)",
        }}
      />
      <StarField count={finale ? 70 : 55} seed={finale ? 7 : 3} className="absolute inset-x-0 top-0 h-[70%]" />

      {/* sun */}
      <div
        className={cn(
          "sun absolute left-1/2 aspect-square -translate-x-1/2 rounded-full",
          finale ? "bottom-[30%] w-[min(380px,46%)] opacity-60" : "bottom-[33%] w-[min(420px,46%)]",
        )}
      />
      <div className="absolute inset-x-0 bottom-[28%] h-[30%] bg-[radial-gradient(60%_80%_at_50%_100%,rgba(255,79,163,.55),transparent_70%)]" />

      {/* building */}
      <div
        className={cn(
          "absolute left-1/2 -translate-x-1/2",
          finale ? "bottom-[20%] w-[min(1120px,92%)] opacity-45" : "bottom-[30%] w-[min(980px,84%)] max-md:bottom-[36%]",
        )}
      >
        <Image
          src="/images/bit-building.webp"
          alt=""
          width={1012}
          height={322}
          priority={!finale}
          className="h-auto w-full"
          style={{
            filter: finale
              ? "brightness(.42) saturate(1.6) hue-rotate(-28deg) contrast(1.15)"
              : "brightness(.62) saturate(1.5) hue-rotate(-22deg) contrast(1.1)",
          }}
        />
        {/* neon window glow */}
        <div
          className="absolute inset-0 mix-blend-color-dodge"
          style={{
            background:
              "linear-gradient(180deg,rgba(168,140,255,.0) 20%,rgba(255,79,163,.35) 70%,rgba(255,225,77,.25) 100%)",
            WebkitMaskImage: "url(/images/bit-building.webp)",
            maskImage: "url(/images/bit-building.webp)",
            WebkitMaskSize: "100% 100%",
            maskSize: "100% 100%",
          }}
        />
      </div>

      {/* floor */}
      <div className={cn("absolute inset-x-[-30%] bottom-0 overflow-hidden", finale ? "h-[22%]" : "h-[31%] max-md:h-[37%]")}>
        <div className="synth-floor absolute inset-x-0 top-0 h-[260%]" />
        <div className="absolute inset-x-0 top-0 h-[3px] bg-pink shadow-[0_0_24px_6px_rgba(255,79,163,.7)]" />
      </div>

      {/* vignette + scanlines */}
      <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_40%,transparent_55%,rgba(14,11,20,.75)_100%)]" />
      <div className="scanlines absolute inset-0" />
    </div>
  );
}
