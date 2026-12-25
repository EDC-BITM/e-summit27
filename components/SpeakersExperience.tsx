"use client";

import React, { useState } from "react";
import { SpeakersHero } from "@/components/SpeakersHero";
import { PastSpeakersSection } from "@/components/PastSpeakersSection";
import { SiteFooter } from "@/components/SiteFooter";

export function SpeakersExperience() {
  const [heroReady, setHeroReady] = useState(false);

  return (
    <>
      <main className="relative flex-1 bg-[#07020a]">
        <SpeakersHero onHeroReady={() => setHeroReady(true)} />
        <div
          className={`transition-opacity duration-700 ease-out motion-reduce:transition-none ${
            heroReady ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
        >
          <PastSpeakersSection />
        </div>
      </main>
      <div
        className={`transition-opacity duration-700 ease-out motion-reduce:transition-none ${
          heroReady ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      >
        <SiteFooter />
      </div>
    </>
  );
}
