import { AfterPageReveal } from "@/components/AfterPageReveal";
import type { Metadata } from "next";
import "@/app_styles/subpages.css";
import "@/app_styles/investor-summit.css";
import Spotlight from "@/components/ui/spotlight";
import TimelineBlock01 from "@/components/ui/timeline-01";
import { InvestorContactTicket } from "@/components/InvestorContactTicket";
import { InvestorFocusFlipCards } from "@/components/InvestorFocusFlipCards";
import { InvestorJudgingMatrix } from "@/components/InvestorJudgingMatrix";
import { InvestorObjectivesDeal } from "@/components/InvestorObjectivesDeal";
import { InvestorPitchDeckDossier } from "@/components/InvestorPitchDeckDossier";
import { InvestorQuoteSection } from "@/components/InvestorQuoteSection";
import { InvestorSummitScrollShell } from "@/components/InvestorSummitScrollShell";
import { InvestorWalletSection } from "@/components/InvestorWalletSection";
import { SiteFooter } from "@/components/SiteFooter";
import { TypewriterMount } from "@/components/TypewriterMount";

const INVESTOR_TIMELINE_ITEMS = [
  {
    date: "Round 1 · Online Qualifier",
    title: "Pitch Deck & Video Screening",
    description:
      "Submit a 9-slide Pitch Deck (PDF) and a 3-minute Video Pitch. The Investment Committee evaluates submissions asynchronously on Problem–Solution Fit, Market Sizing, and Hygiene Metrics.",
    image: "/images/currency/inr-500.jpg",
  },
  {
    date: "Shortlist · Dealbook",
    title: "Top 10–12 Finalists & Dossier",
    description:
      "Top 10–12 startups advance as finalists while non-shortlisted teams receive constructive feedback. Finalists are compiled into a physical Dealbook handed to investors 1 hour prior to the summit.",
    image: "/images/currency/usd-1.jpg",
  },
  {
    date: "Round 2 · Seminar Hall 1",
    title: "The Summit Boardroom Pitch",
    description:
      "Physical final round at Seminar Hall, BIT Mesra featuring a 7-minute Founder Presentation followed by 5 minutes of sharp Investor Q&A.",
    image: "/images/currency/cny-100.jpg",
  },
  {
    date: "Post-Pitch · Soft Commit",
    title: "LOIs & Due Diligence Access",
    description:
      "Investors signal follow-up interest during the Soft Commit phase, opening doors to Letters of Intent (LOIs) and external Due Diligence meetings with Angels, VCs, and BIT Alumni.",
    image: "/images/currency/eur-100.jpg",
  },
];

const HERO_TELEMETRY = [
  { label: "Equity Policy", value: "0% Taken" },
  { label: "Finalist Cohort", value: "10–12 Startups" },
  { label: "Investor Briefing", value: "Dealbook 1 Hr Prior" },
  { label: "Boardroom Venue", value: "Seminar Hall 1" },
];

export const metadata: Metadata = {
  title: "Investor Summit — E-Summit '27",
  description:
    "A strategic networking and deal-pipeline forum connecting vetted startups with Angel Investors, VCs, and industry stakeholders at BIT Mesra.",
};

export default function InvestorSummitPage() {
  return (
    <InvestorSummitScrollShell>
      <TypewriterMount>
        <header className="investor-hero-banner" aria-label="Investor Summit hero">
          <div className="investor-hero-banner__media">
            <AfterPageReveal>
              <Spotlight
                color="#e00948"
                count={4}
                interactive
                haze={0.9}
                dust={0.55}
                reach={1.5}
                softness={0.22}
                width={0.52}
                sway={1.8}
                speed={0.9}
                intensity={1.25}
              />
            </AfterPageReveal>
            <div className="investor-hero-banner__aura" aria-hidden="true" />
          </div>

          <div className="investor-hero-banner__content">
            <span className="investor-hero-eyebrow">
              Flagship Capital Pipeline &middot; E-Summit &apos;27
            </span>
            <h1 className="investor-hero-banner__title" data-typewriter="">
              Investor Summit<span className="hero-display-title__dot">.</span>
            </h1>
            <p className="investor-hero-subtitle">
              Where vetted student ventures meet Angel Investors, VCs, and BIT Alumni for seed capital, LOIs, and strategic mentorship.
            </p>

            <dl className="investor-hero-telemetry" aria-label="Summit highlights">
              {HERO_TELEMETRY.map((item) => (
                <div key={item.label} className="investor-hero-telemetry__item">
                  <dt>{item.label}</dt>
                  <dd>{item.value}</dd>
                </div>
              ))}
            </dl>

            <div className="investor-hero-actions">
              <a href="#cta-heading" className="investor-hero-cta">
                Register Now
              </a>
              <a href="#guidelines-heading" className="investor-hero-cta investor-hero-cta--ghost">
                Inspect 9-Slide Deck
              </a>
            </div>
          </div>
        </header>
      </TypewriterMount>

      <main className="page-shell investor-main">
        {/* About Section & Interactive Currency Wallet */}
        <section className="section-block investor-first-section" aria-labelledby="overview-heading">
          <div className="investor-overview-grid">
            <div className="investor-about-copy">
              <span className="investor-section-kicker">Validation First &middot; Zero Equity</span>
              <h2 id="overview-heading" className="section-heading">
                About Investor Summit
              </h2>
              <p className="investor-about-text">
                The Investor Summit is the flagship financial module of E-Summit &apos;27, designed not as a conventional competition but as a high-fidelity deal pipeline connecting high-potential startups with Angel Investors and Venture Capitalists (VCs) for seed funding and strategic mentorship. Built on a &ldquo;Validation First&rdquo; philosophy, a rigorous screening process ensures only vetted startups reach the high-stakes boardroom pitch&mdash;enabling immediate Soft Commitments, Letters of Intent (LOIs), and post-pitch due diligence.
              </p>

              <div className="investor-pipeline-pills" aria-label="Pipeline format highlights">
                <span className="investor-pipeline-pill">Round 1: 9-Slide PDF + 3-Min Video</span>
                <span className="investor-pipeline-pill">Physical Dealbook Dossier</span>
                <span className="investor-pipeline-pill">7-Min Pitch + 5-Min Investor Q&amp;A</span>
              </div>
            </div>

            <div className="investor-about-folder">
              <div className="investor-wallet-vault">
                <div className="investor-wallet-vault__halo" aria-hidden="true" />
                <InvestorWalletSection />
                <span className="investor-wallet-vault__hint">
                  Hover or tap wallet to fan currencies &middot; Drag notes
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Key Details & Objectives (sticky stack-to-grid deal on scroll) */}
        <div className="investor-overview-bleed">
          <InvestorFocusFlipCards />
        </div>

        {/* Objectives (scroll-dealt 3D curl cards via CardDeal) */}
        <div className="investor-objectives-bleed">
          <InvestorObjectivesDeal />
        </div>

        {/* Horizontal Scroll Timeline Section */}
        <div className="investor-timeline-bleed" aria-label="Summit Format & Funnel">
          <TimelineBlock01
            title="Summit Format & Funnel"
            description="Round 1 — Round 2 · TBD"
            coverImage="/assets/images/gallery/esummit-2.jpg"
            items={INVESTOR_TIMELINE_ITEMS}
          />
        </div>

        {/* Interactive Eligibility & 9-Slide Pitch Deck Dossier */}
        <InvestorPitchDeckDossier />

        {/* Interactive Judging Matrix & Term Sheet Guidelines */}
        <InvestorJudgingMatrix />

        {/* Editorial Quote */}
        <InvestorQuoteSection />

        {/* Contact & Registration Tear Ticket */}
        <section className="section-block investor-ticket-section" aria-labelledby="cta-heading">
          <InvestorContactTicket />
        </section>
      </main>
      <SiteFooter />
    </InvestorSummitScrollShell>
  );
}
