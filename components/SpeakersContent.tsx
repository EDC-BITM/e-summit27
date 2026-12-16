"use client";

import React, { useState } from "react";
import { TransitionLink } from "@/components/TransitionProvider";

const ROSTER = [
  {
    id: "2027-slot",
    year: "2027",
    monogram: "?",
    name: "2027 Featured Speaker Slot",
    role: "Role & Company — TBD",
    talk: "Session topic to be announced",
    isTbd: true,
    editionLabel: "2027 · TBD",
  },
  {
    id: "sara-khan",
    year: "2025",
    monogram: "SK",
    name: "Sara Khan",
    role: "Partner, Northwind VC (Prototype Slot)",
    talk: "Funding the Next Decade",
    isTbd: false,
    editionLabel: "2025",
  },
  {
    id: "priya-sharma",
    year: "2024",
    monogram: "PS",
    name: "Priya Sharma",
    role: "Head of Design, Orbit (Prototype Slot)",
    talk: "Design at Scale",
    isTbd: false,
    editionLabel: "2024",
  },
  {
    id: "rohan-das",
    year: "2024",
    monogram: "RD",
    name: "Rohan Das",
    role: "CTO, Nimbus AI (Prototype Slot)",
    talk: "The Future of Agents",
    isTbd: false,
    editionLabel: "2024",
  },
  {
    id: "aarav-mehta",
    year: "2023",
    monogram: "AM",
    name: "Aarav Mehta",
    role: "Founder, Lumen Labs (Prototype Slot)",
    talk: "Building in Public",
    isTbd: false,
    editionLabel: "2023",
  },
] as const;

const FILTERS = [
  { id: "all", label: "All Editions" },
  { id: "2027", label: "2027 (TBD)" },
  { id: "2025", label: "2025" },
  { id: "2024", label: "2024" },
  { id: "2023", label: "2023" },
] as const;

export function SpeakersContent() {
  const [filter, setFilter] = useState<string>("all");

  const visibleRoster =
    filter === "all" ? ROSTER : ROSTER.filter((item) => item.year === filter);

  return (
    <>
      <section className="section-block" aria-labelledby="keynote-heading">
        <h2 id="keynote-heading" className="section-heading">
          2027 Keynote Spotlight
        </h2>
        <div className="spotlight-panel">
          <div className="portrait-slot" aria-label="Keynote speaker portrait placeholder">
            <svg
              width="36"
              height="36"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <circle cx="12" cy="8.5" r="4" />
              <path d="M4.5 20c1.4-3.7 4.4-5.5 7.5-5.5s6.1 1.8 7.5 5.5" />
            </svg>
            <span>Headliner Portrait Slot (4:5)</span>
          </div>
          <div className="spotlight-details">
            <span className="tbd-pill">Opening Keynote &middot; Slot TBD</span>
            <h3>Keynote Speaker Name &mdash; TBD</h3>
            <p className="section-sub" style={{ margin: 0 }}>
              Reserved hero spotlight for the flagship E-Summit &apos;27 opening address.
              Speaker bio, organization, and talk abstract will drop directly into this
              frame once announced.
            </p>
            <div className="spotlight-meta">
              <div>
                <span className="meta-label">Role &amp; Organization</span>
                <span className="meta-value">To be announced</span>
              </div>
              <div>
                <span className="meta-label">Session Topic</span>
                <span className="meta-value">Keynote Title TBD</span>
              </div>
              <div>
                <span className="meta-label">Stage &amp; Timing</span>
                <span className="meta-value">Main Auditorium &middot; TBD</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section-block" aria-labelledby="roster-heading">
        <h2 id="roster-heading" className="section-heading">
          Edition Roster
        </h2>
        <p className="section-sub">
          Entries below mirror the current prototype speaker slots from the homepage
          reveal and can be filtered by edition year.
        </p>

        <div className="filter-bar" role="group" aria-label="Filter speakers by edition">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              className="filter-btn"
              type="button"
              aria-pressed={filter === f.id}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="roster-list" id="roster-list">
          {visibleRoster.map((item) => (
            <article key={item.id} className="roster-row" data-year={item.year}>
              <div className="roster-monogram" aria-hidden="true">
                {item.monogram}
              </div>
              <div>
                <h3 className="roster-name">{item.name}</h3>
                <p className="roster-role">{item.role}</p>
              </div>
              <p className="roster-talk">{item.talk}</p>
              <span className={item.isTbd ? "tbd-pill" : "roster-edition"}>
                {item.editionLabel}
              </span>
            </article>
          ))}
        </div>
      </section>

      <section className="cta-band" aria-label="Speaker nominations">
        <div>
          <h2>Recommend a Speaker for E-Summit &apos;27</h2>
          <p>Have a founder, operator, or investor in mind for the 2027 stage?</p>
        </div>
        <TransitionLink className="btn-primary" href="/contact">
          Submit Speaker Inquiry
        </TransitionLink>
      </section>
    </>
  );
}
