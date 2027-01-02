'use client';

import { memo, useState } from 'react';
import { InvestorGradFlowCard } from '@/components/InvestorGradFlowCard';

interface JudgingCriterion {
  id: string;
  weight: number;
  title: string;
  desc: string;
  variant: 'primary' | 'secondary';
}

const CRITERIA: JudgingCriterion[] = [
  {
    id: 'execution',
    weight: 30,
    title: 'Execution & Traction',
    desc: 'Demonstrated ability to build and sell.',
    variant: 'primary',
  },
  {
    id: 'innovation',
    weight: 25,
    title: 'Innovation & IP',
    desc: 'Proprietary advantage and defensibility.',
    variant: 'secondary',
  },
  {
    id: 'market',
    weight: 25,
    title: 'Market Potential',
    desc: 'Market size suitability for venture-scale outcomes.',
    variant: 'primary',
  },
  {
    id: 'team',
    weight: 20,
    title: 'Team Composition',
    desc: 'Balance of technical and business expertise.',
    variant: 'secondary',
  },
];

export const InvestorJudgingMatrix = memo(function InvestorJudgingMatrix() {
  const [focusedId, setFocusedId] = useState<string | null>(null);

  return (
    <section className="section-block" aria-labelledby="judging-heading">
      <div className="investor-section-head">
        <span className="investor-section-kicker">Investment Committee Rubric</span>
        <h2 id="judging-heading" className="section-heading">
          Judging Criteria &amp; Guidelines
        </h2>
      </div>

      {/* Interactive proportional 100% allocation bar */}
      <div className="investor-weight-bar" role="group" aria-label="Evaluation weighting breakdown">
        {CRITERIA.map((item) => {
          const isActive = focusedId === item.id;
          const isDimmed = focusedId !== null && !isActive;
          return (
            <button
              key={item.id}
              type="button"
              className={`investor-weight-segment${isActive ? ' is-active' : ''}${isDimmed ? ' is-dimmed' : ''}`}
              style={{ flexGrow: item.weight }}
              onMouseEnter={() => setFocusedId(item.id)}
              onMouseLeave={() => setFocusedId(null)}
              onFocus={() => setFocusedId(item.id)}
              onBlur={() => setFocusedId(null)}
              onClick={() => setFocusedId((prev) => (prev === item.id ? null : item.id))}
            >
              <span className="investor-weight-segment__pct">{item.weight}%</span>
              <span className="investor-weight-segment__label">{item.title}</span>
            </button>
          );
        })}
      </div>

      <div className="investor-criteria-grid">
        {CRITERIA.map((item) => {
          const isActive = focusedId === item.id;
          const isDimmed = focusedId !== null && !isActive;
          return (
            <div
              key={item.id}
              className={`investor-metric-wrap${isActive ? ' is-active' : ''}${isDimmed ? ' is-dimmed' : ''}`}
              onMouseEnter={() => setFocusedId(item.id)}
              onMouseLeave={() => setFocusedId(null)}
            >
              <InvestorGradFlowCard
                type="aurora"
                variant={item.variant}
                className="investor-metric-card"
              >
                <span className="investor-metric-card__value">{item.weight}%</span>
                <h3>{item.title}</h3>
                <p>{item.desc}</p>
              </InvestorGradFlowCard>
            </div>
          );
        })}
      </div>

      <div className="investor-audience-grid">
        <article className="investor-card investor-glass-card investor-terms-card">
          <div className="investor-dossier-card__head">
            <h3>Prizes &amp; Recognition</h3>
            <span className="investor-dossier-pill investor-dossier-pill--gold">Capital Access</span>
          </div>
          <ul className="investor-terms-list">
            <li>
              <span className="investor-term-badge">LOIs</span>
              <div>
                <strong>Investment Opportunities:</strong> LOIs with Angel Investors, VCs, and BIT Alumni
              </div>
            </li>
            <li>
              <span className="investor-term-badge">Diligence</span>
              <div>
                <strong>Due Diligence Access:</strong> External meetings scheduled for potential funding
              </div>
            </li>
            <li>
              <span className="investor-term-badge">Advisory</span>
              <div>
                <strong>Strategic Feedback:</strong> Direct insights from the Investment Committee and external investors
              </div>
            </li>
          </ul>
        </article>

        <article className="investor-card investor-glass-card investor-terms-card">
          <div className="investor-dossier-card__head">
            <h3>Code of Conduct</h3>
            <span className="investor-dossier-pill">Charter</span>
          </div>
          <ul className="investor-terms-list">
            <li>
              <span className="investor-term-badge investor-term-badge--crimson">0% Equity</span>
              <div>
                <strong>Zero Equity Policy:</strong> EDC BIT Mesra acts solely as a non-profit facilitator and takes no equity or commission
              </div>
            </li>
            <li>
              <span className="investor-term-badge investor-term-badge--crimson">NDA</span>
              <div>
                <strong>Confidentiality:</strong> Round 1 is reviewed under NDA by the IC; Round 2 is semi-public, so avoid disclosing sensitive trade secrets
              </div>
            </li>
            <li>
              <span className="investor-term-badge investor-term-badge--crimson">D-Day</span>
              <div>
                <strong>Integrity &amp; Attendance:</strong> Misrepresentation causes immediate disqualification; physical presence at BIT Mesra is required on D-Day
              </div>
            </li>
          </ul>
        </article>
      </div>
    </section>
  );
});
