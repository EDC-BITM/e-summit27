'use client';

import { memo, useCallback, useState } from 'react';
import { ChevronLeft, ChevronRight, FileText, ShieldCheck, Video } from 'lucide-react';

interface PitchSlideSpec {
  number: string;
  title: string;
  deliverable: string;
  icFocus: string;
  tag: string;
}

const PITCH_SLIDES: PitchSlideSpec[] = [
  {
    number: '01',
    title: 'Cover Slide',
    deliverable: 'Logo & Tagline',
    icFocus: 'Immediate clarity on venture identity, category positioning, and founder contact metadata.',
    tag: 'Identity',
  },
  {
    number: '02',
    title: 'Problem',
    deliverable: 'Problem being solved',
    icFocus: 'Specificity of the customer pain point, urgency, and why existing workarounds fail.',
    tag: 'Validation',
  },
  {
    number: '03',
    title: 'Solution',
    deliverable: 'Proposed solution',
    icFocus: 'Problem–Solution Fit and the core insight that makes your approach 10x better.',
    tag: 'Core Fit',
  },
  {
    number: '04',
    title: 'Market Size',
    deliverable: 'Opportunity value',
    icFocus: 'Bottom-up TAM / SAM / SOM sizing proving venture-scale upside for angel & VC capital.',
    tag: 'Scale',
  },
  {
    number: '05',
    title: 'Product / Tech',
    deliverable: 'MVP status (ideation) or Demo (live product)',
    icFocus: 'Execution proof, architectural defensibility, and technical readiness ahead of D-Day.',
    tag: 'Execution',
  },
  {
    number: '06',
    title: 'Business Model',
    deliverable: 'Revenue strategy',
    icFocus: 'Unit economics, pricing mechanics, and hygiene metrics demonstrating commercial viability.',
    tag: 'Economics',
  },
  {
    number: '07',
    title: 'Competition',
    deliverable: 'Competitive landscape matrix',
    icFocus: 'Honest mapping of incumbents and alternatives alongside your proprietary moat or IP.',
    tag: 'Defensibility',
  },
  {
    number: '08',
    title: 'Team',
    deliverable: 'Founders and key members',
    icFocus: 'Balance of technical and business execution across the 1–4 member founding roster.',
    tag: 'Founders',
  },
  {
    number: '09',
    title: 'The Ask',
    deliverable: 'Funding amount and equity offered',
    icFocus: 'Capital raise target, runway milestones, and readiness for Soft Commitments or LOIs.',
    tag: 'Deal Terms',
  },
];

const ELIGIBILITY_ITEMS = [
  {
    code: '01',
    text: 'Open to startups with a clear Problem–Solution Fit and defined Market Sizing',
  },
  {
    code: '02',
    text: 'Mandatory submission of a comprehensive Pitch Deck (PDF) and a 3-minute Video Pitch',
  },
  {
    code: '03',
    text: 'Strict adherence to Y-Combinator–modeled documentation standards',
  },
  {
    code: '04',
    text: 'Clear disclosure of incorporation status and IP ownership is required',
  },
];

export const InvestorPitchDeckDossier = memo(function InvestorPitchDeckDossier() {
  const [activeSlide, setActiveSlide] = useState(0);
  const current = PITCH_SLIDES[activeSlide];

  const stepSlide = useCallback((delta: number) => {
    setActiveSlide((prev) => (prev + delta + PITCH_SLIDES.length) % PITCH_SLIDES.length);
  }, []);

  return (
    <section
      className="section-block investor-guidelines-section"
      aria-labelledby="guidelines-heading"
    >
      <div className="investor-section-head">
        <span className="investor-section-kicker">Filing Standards &amp; Blueprint</span>
        <h2 id="guidelines-heading" className="section-heading">
          Eligibility &amp; Pitch Deck Guidelines
        </h2>
      </div>

      <div className="investor-dossier-grid">
        <article className="investor-card investor-glass-card investor-eligibility-dossier">
          <div className="investor-dossier-card__head">
            <h3>Eligibility Requirements</h3>
            <span className="investor-dossier-pill">1&ndash;4 Members</span>
          </div>
          <p className="investor-dossier-lead">
            Teams of 1&ndash;4 members must register online and meet the following standards:
          </p>

          <ol className="investor-numbered-rules">
            {ELIGIBILITY_ITEMS.map((item) => (
              <li key={item.code} className="investor-numbered-rule">
                <span className="investor-numbered-rule__idx">{item.code}</span>
                <span>{item.text}</span>
              </li>
            ))}
          </ol>

          <div className="investor-filing-badges" aria-label="Submission deliverables">
            <span className="investor-filing-badge">
              <FileText size={14} aria-hidden="true" />
              9-Slide PDF Deck
            </span>
            <span className="investor-filing-badge">
              <Video size={14} aria-hidden="true" />
              3-Min Video Pitch
            </span>
            <span className="investor-filing-badge">
              <ShieldCheck size={14} aria-hidden="true" />
              YC Standards &amp; IP Disclosure
            </span>
          </div>
        </article>

        <article
          className="investor-card investor-glass-card investor-deck-inspector"
          aria-label="Required Pitch Deck Structure"
        >
          <div className="investor-dossier-card__head">
            <h3>Required Pitch Deck Structure</h3>
            <span className="investor-dossier-pill investor-dossier-pill--gold">
              PDF &middot; Max 9 Slides
            </span>
          </div>

          <div className="investor-slide-stage" aria-live="polite">
            <div className="investor-slide-stage__meta">
              <span className="investor-slide-stage__count">
                SLIDE {current.number} / 09
              </span>
              <span className="investor-slide-stage__tag">{current.tag}</span>
            </div>

            <div className="investor-slide-stage__body">
              <h4 className="investor-slide-stage__title">{current.title}</h4>
              <p className="investor-slide-stage__deliverable">
                <strong>Required Content:</strong> {current.deliverable}
              </p>
              <p className="investor-slide-stage__focus">{current.icFocus}</p>
            </div>

            <div className="investor-slide-stage__controls">
              <div className="investor-slide-progress" aria-hidden="true">
                {PITCH_SLIDES.map((s, idx) => (
                  <span
                    key={s.number}
                    className={`investor-slide-progress__pip${idx === activeSlide ? ' is-active' : ''}`}
                  />
                ))}
              </div>
              <div className="investor-slide-arrows">
                <button
                  type="button"
                  className="investor-slide-arrow"
                  onClick={() => stepSlide(-1)}
                  aria-label="Previous slide specification"
                >
                  <ChevronLeft size={16} />
                </button>
                <button
                  type="button"
                  className="investor-slide-arrow"
                  onClick={() => stepSlide(1)}
                  aria-label="Next slide specification"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>

          <div className="investor-slide-tabs" role="tablist" aria-label="Pitch deck slides 1 to 9">
            {PITCH_SLIDES.map((slide, index) => {
              const selected = index === activeSlide;
              return (
                <button
                  key={slide.number}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`investor-slide-tab${selected ? ' is-active' : ''}`}
                  onClick={() => setActiveSlide(index)}
                >
                  <span className="investor-slide-tab__num">{slide.number}</span>
                  <span className="investor-slide-tab__name">{slide.title}</span>
                </button>
              );
            })}
          </div>
        </article>
      </div>
    </section>
  );
});
