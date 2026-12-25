import type { Metadata } from "next";
import "@/app_styles/subpages.css";
import { sairaCondensed, orbitron } from "@/app/speakers/fonts";
import { Spotlight } from "@/components/ui/spotlight";
import { SpeakersHero } from "@/components/SpeakersHero";
import { PastSpeakersSection } from "@/components/PastSpeakersSection";
import { SiteFooter } from "@/components/SiteFooter";

export const metadata: Metadata = {
  title: "Speakers — E-Summit '27",
  description:
    "Who's Taking the Stage? E-Summit '27 speaker reveal countdown and past speakers.",
};

export default function SpeakersPage() {
  return (
    <div
      className={`subpage-root relative z-0 ${sairaCondensed.variable} ${orbitron.variable}`}
      style={{ background: "transparent" }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#07020a]"
      >
        <Spotlight
          className="h-full w-full scale-105 opacity-75 blur-[1px] sm:blur-[1px] md:blur-[1px]"
          color="#ff008a"
          count={3}
          dust={0.1}
          haze={1}
          intensity={0.75}
          interactive={true}
          reach={1.5}
          softness={0.15}
          sway={2}
          width={0.5}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-[#07020a]/90" />
      </div>

      <main className="relative z-10 flex-1">
        <SpeakersHero />
        <PastSpeakersSection />
      </main>
      <div className="relative z-10">
        <SiteFooter />
      </div>
    </div>
  );
}
