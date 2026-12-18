import type { Metadata } from "next";
import "@/app_styles/subpages.css";
import "@/app_styles/investor-summit.css";
import FolderFloat from "@/components/ui/FolderFloat";
import ParticleRays from "@/components/ui/ParticleRays";
import TimelineBlock01 from "@/components/ui/timeline-01";
import { InvestorContactTicket } from "@/components/InvestorContactTicket";
import { InvestorFocusFlipCards } from "@/components/InvestorFocusFlipCards";
import { InvestorGradFlowCard } from "@/components/InvestorGradFlowCard";
import { InvestorObjectivesDeal } from "@/components/InvestorObjectivesDeal";
import { InvestorSummitScrollShell } from "@/components/InvestorSummitScrollShell";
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
            <ParticleRays
              color="#e00948"
              particleColor="#ffd678"
              intensity={1.05}
              angle={0}
              spread={1}
              particleCount={16500}
              sparkle={1}
              rippleStrength={1}
              intro={true}
            />
          </div>

          <div className="investor-hero-banner__content">
            <h1 className="investor-hero-banner__title" data-typewriter="">
              Investor Summit<span className="hero-display-title__dot">.</span>
            </h1>
            <a href="#cta-heading" className="investor-hero-cta">
              Register Now
            </a>
          </div>
        </header>
      </TypewriterMount>

      <main className="page-shell investor-main">
        {/* About Section (intact layout: description on left, wallet with currency notes on right) */}
        <section className="section-block investor-first-section" aria-labelledby="overview-heading">
          <div className="investor-overview-grid">
            <div className="investor-about-copy">
              <h2 id="overview-heading" className="section-heading">
                About Investor Summit
              </h2>
              <p className="investor-about-text">
                The Investor Summit is the flagship financial module of E-Summit &apos;27, designed not as a conventional competition but as a high-fidelity deal pipeline connecting high-potential startups with Angel Investors and Venture Capitalists (VCs) for seed funding and strategic mentorship. Built on a &ldquo;Validation First&rdquo; philosophy, a rigorous screening process ensures only vetted startups reach the high-stakes boardroom pitch&mdash;enabling immediate Soft Commitments, Letters of Intent (LOIs), and post-pitch due diligence.
              </p>
            </div>

            <div className="investor-about-folder">
              <FolderFloat
                variant="wallet"
                items={[
                  { label: "500 INR", value: "INR", image: "/images/currency/inr-500.jpg", alt: "Indian 500 Rupee note" },
                  { label: "1 USD", value: "USD", image: "/images/currency/usd-1.jpg", alt: "US 1 Dollar bill" },
                  { label: "100 CNY", value: "CNY", image: "/images/currency/cny-100.jpg", alt: "Chinese 100 Yuan note" },
                  { label: "100 EUR", value: "EUR", image: "/images/currency/eur-100.jpg", alt: "Euro 100 note" },
                ]}
                label="E-Summit '27 Wallet"
                sublabel="4 currencies"
                frontLogoSrc="/assets/images/esummit-logo-new.png"
                frontLogoAlt="E-Summit '27"
                trigger="hover"
                closeOnSelect={false}
                physics
                drift={0.55}
                folderColor="#0b0909"
                frontColor="#161313"
                paperColor="#ffd678"
                labelColor="#ffffff"
                width={268}
                height={192}
                radius={10}
                flapAngle={26}
                restAngle={0}
                openDuration={520}
                openDelay={280}
                stagger={55}
                spread={195}
                lift={34}
                tilt={10}
              />
            </div>
          </div>
        </section>

        {/* Key Details & Objectives */}
        <section className="section-block" aria-labelledby="objectives-heading">
          <h2 id="objectives-heading" className="section-heading">
            Event Overview &amp; Objectives
          </h2>
          <p className="section-sub">
            A strategic networking forum connecting founders with investors and industry stakeholders.
          </p>

          <InvestorFocusFlipCards />
        </section>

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

        {/* Eligibility & Pitch Deck Specifications */}
        <section
          className="section-block investor-guidelines-section"
          aria-labelledby="guidelines-heading"
        >
          <h2 id="guidelines-heading" className="section-heading">
            Eligibility &amp; Pitch Deck Guidelines
          </h2>
          <div className="investor-audience-grid">
            <article className="investor-card investor-glass-card">
              <h3>Eligibility Requirements</h3>
              <p>
                Teams of 1&ndash;4 members must register online and meet the following standards:
              </p>
              <ul className="investor-list">
                <li>Open to startups with a clear Problem&ndash;Solution Fit and defined Market Sizing</li>
                <li>Mandatory submission of a comprehensive Pitch Deck (PDF) and a 3-minute Video Pitch</li>
                <li>Strict adherence to Y-Combinator&ndash;modeled documentation standards</li>
                <li>Clear disclosure of incorporation status and IP ownership is required</li>
              </ul>
            </article>

            <article className="investor-card investor-glass-card">
              <h3>Required Pitch Deck Structure (PDF &middot; Max 9 Slides)</h3>
              <ol className="investor-slides-list">
                <li><strong>Cover Slide:</strong> Logo &amp; Tagline</li>
                <li><strong>Problem:</strong> Problem being solved</li>
                <li><strong>Solution:</strong> Proposed solution</li>
                <li><strong>Market Size:</strong> Opportunity value</li>
                <li><strong>Product / Tech:</strong> MVP status (ideation) or Demo (live product)</li>
                <li><strong>Business Model:</strong> Revenue strategy</li>
                <li><strong>Competition:</strong> Competitive landscape matrix</li>
                <li><strong>Team:</strong> Founders and key members</li>
                <li><strong>The Ask:</strong> Funding amount and equity offered</li>
              </ol>
            </article>
          </div>
        </section>

        {/* Judging Criteria & Code of Conduct */}
        <section className="section-block" aria-labelledby="judging-heading">
          <h2 id="judging-heading" className="section-heading">
            Judging Criteria &amp; Guidelines
          </h2>
          <div className="investor-criteria-grid">
            <InvestorGradFlowCard type="aurora" variant="primary" className="investor-metric-card">
              <span className="investor-metric-card__value">30%</span>
              <h3>Execution &amp; Traction</h3>
              <p>Demonstrated ability to build and sell.</p>
            </InvestorGradFlowCard>
            <InvestorGradFlowCard type="aurora" variant="secondary" className="investor-metric-card">
              <span className="investor-metric-card__value">25%</span>
              <h3>Innovation &amp; IP</h3>
              <p>Proprietary advantage and defensibility.</p>
            </InvestorGradFlowCard>
            <InvestorGradFlowCard type="aurora" variant="primary" className="investor-metric-card">
              <span className="investor-metric-card__value">25%</span>
              <h3>Market Potential</h3>
              <p>Market size suitability for venture-scale outcomes.</p>
            </InvestorGradFlowCard>
            <InvestorGradFlowCard type="aurora" variant="secondary" className="investor-metric-card">
              <span className="investor-metric-card__value">20%</span>
              <h3>Team Composition</h3>
              <p>Balance of technical and business expertise.</p>
            </InvestorGradFlowCard>
          </div>

          <div className="investor-audience-grid">
            <article className="investor-card investor-glass-card">
              <h3>Prizes &amp; Recognition</h3>
              <ul className="investor-list">
                <li><strong>Investment Opportunities:</strong> LOIs with Angel Investors, VCs, and BIT Alumni</li>
                <li><strong>Due Diligence Access:</strong> External meetings scheduled for potential funding</li>
                <li><strong>Strategic Feedback:</strong> Direct insights from the Investment Committee and external investors</li>
              </ul>
            </article>

            <article className="investor-card investor-glass-card">
              <h3>Code of Conduct</h3>
              <ul className="investor-list">
                <li><strong>Zero Equity Policy:</strong> EDC BIT Mesra acts solely as a non-profit facilitator and takes no equity or commission</li>
                <li><strong>Confidentiality:</strong> Round 1 is reviewed under NDA by the IC; Round 2 is semi-public, so avoid disclosing sensitive trade secrets</li>
                <li><strong>Integrity &amp; Attendance:</strong> Misrepresentation causes immediate disqualification; physical presence at BIT Mesra is required on D-Day</li>
              </ul>
            </article>
          </div>
        </section>

        {/* Contact & Registration Tear Ticket */}
        <section className="section-block investor-ticket-section" aria-labelledby="cta-heading">
          <InvestorContactTicket />
        </section>
      </main>
      <SiteFooter />
    </InvestorSummitScrollShell>
  );
}
