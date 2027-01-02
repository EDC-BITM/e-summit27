"use client";
import React, { useState } from "react";
import { ArrowUpRight, Trophy } from "lucide-react";
import { TransitionLink } from "@/components/TransitionProvider";
import { BuildathonHero } from "@/components/buildathon/BuildathonHero";
import {
  CHALLENGE_TRACKS,
  CODE_OF_CONDUCT,
  CORE_OBJECTIVES,
  DELIVERABLE_CHECKLIST,
  ELIGIBILITY_POINTS,
  JUDGING_CRITERIA,
  OVERVIEW_SNAPSHOT,
  PRIZES_RECOGNITION,
  SPRINT_MILESTONES,
} from "@/lib/buildathon/heroConfig";

export function BuildathonPage() {
  const [activeTrackId, setActiveTrackId] = useState(CHALLENGE_TRACKS[0].id);
  const activeTrack =
    CHALLENGE_TRACKS.find((t) => t.id === activeTrackId) ?? CHALLENGE_TRACKS[0];

  return (
    <div id="top" className="bd-root">
      <BuildathonHero />
      <main>
        <nav className="bd-guide" aria-label="Event guide">
          <a href="#about">Overview</a>
          <a href="#challenges">Tracks</a>
          <a href="#format">Timeline</a>
          <a href="#guidelines">Eligibility</a>
          <a href="#judging">Judging</a>
        </nav>
        <section id="about" className="bd-section" aria-labelledby="about-heading">
          <div className="bd-shell">
            <div className="bd-section-head">
              <h2 id="about-heading" className="bd-h2">
                The brief
              </h2>
            </div>

            <div className="bd-about-grid">
              <div className="bd-about-prose">
                <p>
                  Twenty finalist teams take on problems set by industry partners.
                  You’ll need to show how your product works and who would pay for it.
                </p>
                <p>
                  Work with founders and CTOs at overnight mentor sessions, then
                  pitch your prototype on stage to founders and venture partners.
                </p>
              </div>

              <div className="bd-snapshot-grid">
                {OVERVIEW_SNAPSHOT.map((cell) => (
                  <div key={cell.kicker} className="bd-snapshot-cell">
                    <span className="bd-snapshot-cell__kicker">{cell.kicker}</span>
                    <span className="bd-snapshot-cell__value">{cell.value}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Core Objectives & Challenge Tracks */}
        <section id="challenges" className="bd-section" aria-labelledby="challenges-heading">
          <div className="bd-shell">
            <div className="bd-section-head">
              <h2 id="challenges-heading" className="bd-h2">
                Challenge tracks
              </h2>
              <p className="bd-lead">
                Four engineering tracks scoped with visiting founders and industry partners.
                Pick a track at kickoff and ship a working product in 36 hours.
              </p>
            </div>

            <div className="bd-objectives-grid">
              {CORE_OBJECTIVES.map((obj) => (
                <article key={obj.title} className="bd-objective-item">
                  <h3>{obj.title}</h3>
                  <p>{obj.line}</p>
                </article>
              ))}
            </div>

            <div className="bd-tracks-matrix">
              <div className="bd-tracks-list" role="group" aria-label="Hackathon tracks">
                {CHALLENGE_TRACKS.map((track) => {
                  const selected = track.id === activeTrack.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      aria-controls="bd-track"
                      aria-pressed={selected}
                      className="bd-track-tab"
                      onClick={() => setActiveTrackId(track.id)}
                    >
                      <span className="bd-track-tab__code">{track.code}</span>
                      <span className="bd-track-tab__title">{track.title}</span>
                    </button>
                  );
                })}
              </div>

              <div className="bd-track-detail" id="bd-track" aria-live="polite">
                <div>
                  <h3>{activeTrack.title}</h3>
                  <p>{activeTrack.summary}</p>
                </div>

                <div className="bd-track-focus">{activeTrack.promptFocus}</div>

                <ul className="bd-deliverables">
                  {activeTrack.deliverables.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>

                <span className="bd-track-lens">{activeTrack.partnerLens}</span>
              </div>
            </div>
          </div>
        </section>

        {/* 36-Hour Sprint Format & Timeline */}
        <section id="format" className="bd-section" aria-labelledby="format-heading">
          <div className="bd-shell">
            <div className="bd-section-head">
              <h2 id="format-heading" className="bd-h2">
                36-hour timeline
              </h2>
              <p className="bd-lead">
                5 Mar, 8:00 PM &mdash; 7 Mar, 8:00 AM. 20 teams on campus at BIT Mesra from
                kickoff through live jury demos.
              </p>
            </div>

            <div className="bd-sprint-list">
              {SPRINT_MILESTONES.map((step) => (
                <article key={step.phase} className="bd-sprint-row">
                  <span className="bd-sprint-row__time">{step.time}</span>
                  <div className="bd-sprint-row__body">
                    <h3>{step.phase}</h3>
                    <p>{step.detail}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Eligibility & Submission Checklist */}
        <section id="guidelines" className="bd-section" aria-labelledby="guidelines-heading">
          <div className="bd-shell">
            <div className="bd-section-head">
              <h2 id="guidelines-heading" className="bd-h2">
                Who can enter
              </h2>
            </div>

            <div className="bd-two-col">
              <article className="bd-glass-card">
                <h3>Eligibility &amp; Team Format</h3>
                <p>
                  Teams of 2&ndash;4 builders must register online and meet the following
                  sprint standards:
                </p>
                <ul className="bd-glass-list">
                  {ELIGIBILITY_POINTS.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </article>

              <article className="bd-glass-card">
                <h3>Required Final Deliverables</h3>
                <ol className="bd-glass-list">
                  {DELIVERABLE_CHECKLIST.map((item) => (
                    <li key={item.label}>
                      <strong>{item.label}:</strong> {item.desc}
                    </li>
                  ))}
                </ol>
              </article>
            </div>
          </div>
        </section>

        {/* Judging Criteria, Prizes & Code of Conduct */}
        <section id="judging" className="bd-section" aria-labelledby="judging-heading">
          <div className="bd-shell">
            <div className="bd-section-head">
              <h2 id="judging-heading" className="bd-h2">
                How judging works
              </h2>
            </div>

            <div className="bd-criteria-grid">
              {JUDGING_CRITERIA.map((metric) => (
                <article key={metric.title} className="bd-metric-card">
                  <span className="bd-metric-card__value">{metric.weight}</span>
                  <h3>{metric.title}</h3>
                  <p>{metric.desc}</p>
                </article>
              ))}
            </div>

            <div className="bd-two-col">
              <article className="bd-glass-card bd-prizes">
                <h3><Trophy aria-hidden="true" size={24} /> Prizes &amp; Recognition</h3>
                <ul className="bd-glass-list">
                  {PRIZES_RECOGNITION.map((item) => (
                    <li key={item.label}>
                      <strong>{item.label}:</strong> {item.desc}
                    </li>
                  ))}
                </ul>
              </article>

              <article className="bd-glass-card">
                <h3>Code of Conduct</h3>
                <ul className="bd-glass-list">
                  {CODE_OF_CONDUCT.map((item) => (
                    <li key={item.label}>
                      <strong>{item.label}:</strong> {item.desc}
                    </li>
                  ))}
                </ul>
              </article>
            </div>
          </div>
        </section>

        {/* Registration CTA */}
        <section id="register" className="bd-section" aria-labelledby="register-heading">
          <div className="bd-shell">
            <div className="bd-register-box">
              <div className="bd-register-copy">
                <h2 id="register-heading" className="bd-h2">
                  Ready to build?
                </h2>
                <p className="bd-lead">
                  Form a team of 2–4 and contact the E-Summit team for registration details.
                </p>
              </div>

              <div className="bd-actions">
                <TransitionLink href="/contact" className="bd-btn bd-primary">
                  <span>Contact organisers</span>
                  <ArrowUpRight size={16} />
                </TransitionLink>
                <TransitionLink href="/events" className="bd-btn">
                  <span>All events</span>
                </TransitionLink>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="bd-shell bd-footer">
        <TransitionLink href="/">E-Summit ’27 · BIT Mesra</TransitionLink>
        <a href="#top">Back to top ↑</a>
      </footer>
    </div>
  );
}
