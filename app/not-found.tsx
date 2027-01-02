import type { Metadata } from "next";
import { TransitionLink } from "@/components/TransitionProvider";
import { notFound, site } from "@/lib/content";
import { NightScene } from "@/components/ui/NightScene";

export const metadata: Metadata = {
  title: `Off the map | E-Summit '${site.editionNumber}`,
};

/** Game-over style 404: the night scene drained of colour, five flashing stars and a respawn button. */
export default function NotFound() {
  return (
    <main className="relative grid min-h-svh place-items-center overflow-hidden bg-ink px-4 py-16 text-center">
      <NightScene variant="finale" className="grayscale-[0.85] brightness-[0.55]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_50%_45%,transparent,rgba(7,4,13,.85))]" />

      <div className="relative">
        <span className="label inline-block border-2 border-ink bg-yellow px-2 py-[3px] text-[11px] text-ink shadow-[4px_4px_0_0_var(--color-pink)]">
          {notFound.chip}
        </span>
        <p className="mt-6 animate-blink text-[26px] tracking-[0.3em] text-yellow" aria-hidden="true">
          ★★★★★
        </p>
        <h1 className="display mt-2 text-[clamp(72px,16vw,200px)] leading-[0.85] text-pink-hot [-webkit-text-stroke:3px_var(--color-ink)] [text-shadow:6px_6px_0_var(--color-ink)]">
          {notFound.title}
        </h1>
        <p className="mx-auto mt-6 max-w-[460px] text-[17px] leading-[1.45] font-semibold text-cream">{notFound.blurb}</p>
        <div className="mt-9 flex flex-wrap justify-center gap-5">
          <TransitionLink href="/" className="btn btn-yellow" style={{ ["--btn-shadow" as string]: "var(--color-pink)" }}>
            <span>{notFound.primary}</span>
          </TransitionLink>
          <TransitionLink href="/#map" className="btn btn-cream" style={{ ["--btn-shadow" as string]: "var(--color-pink)" }}>
            <span>{notFound.secondary}</span>
          </TransitionLink>
        </div>
      </div>
    </main>
  );
}
