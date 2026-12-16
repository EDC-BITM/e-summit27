import type { Metadata } from "next";
import "@/app_styles/subpages.css";
import { SubpageBackground } from "@/components/SubpageBackground";
import { SiteFooter } from "@/components/SiteFooter";
import { TypewriterMount } from "@/components/TypewriterMount";
import { SpeakersContent } from "@/components/SpeakersContent";

export const metadata: Metadata = {
  title: "Speakers — E-Summit '27",
};

export default function SpeakersPage() {
  return (
    <div className="subpage-root">
      <SubpageBackground />
      <main className="page-shell">
        <TypewriterMount>
          <header className="page-header page-header--hero">
            <div className="page-header__copy">
              <div className="hero-eyebrow">E-Summit 2027</div>
              <h1 className="hero-display-title" data-typewriter="">
                Speakers<span className="hero-display-title__dot">.</span>
              </h1>
              <p className="hero-display-lead">
                Founders, operators, and investors across editions.
              </p>
            </div>
            <span className="status-tag">
              <span className="status-tag__dot" aria-hidden="true" />
              2027 Lineup TBD
            </span>
          </header>
        </TypewriterMount>

        <SpeakersContent />
      </main>
      <SiteFooter />
    </div>
  );
}
