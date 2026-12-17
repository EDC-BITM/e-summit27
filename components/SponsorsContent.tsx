"use client";

import React, { useEffect, useRef } from "react";
import "@/app_styles/subpages.css";
import "@/app_styles/sponsors.css";
import { destroyTypewriter, initTypewriter } from "@/lib/typewriter";
import { mountSponsorsGrid } from "@/lib/sponsors-grid";

export function SponsorsContent() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cleanups: Array<() => void> = [];
    const rootEl = rootRef.current;
    if (rootEl) {
      initTypewriter(rootEl);
      cleanups.push(() => destroyTypewriter(rootEl));
    }
    const destroySponsors = mountSponsorsGrid();
    cleanups.push(destroySponsors);

    return () => {
      for (let i = cleanups.length - 1; i >= 0; i--) {
        try {
          cleanups[i]();
        } catch {
          // ignore cleanup failures
        }
      }
    };
  }, []);

  return (
    <div ref={rootRef} className="subpage-root">
      <main className="page-shell">
        <header className="page-header page-header--hero">
          <div className="page-header__copy">
            <div className="hero-eyebrow">E-Summit 2027</div>
            <h1 className="hero-display-title" data-typewriter="">
              Sponsors<span className="hero-display-title__dot">.</span>
            </h1>
            <p className="hero-display-lead">
              The partners powering the economy of ideas.
            </p>
          </div>
          <span className="status-tag">
            <span className="status-tag__dot" aria-hidden="true" />
            Sponsors TBD
          </span>
        </header>

        <section className="section-block" aria-labelledby="current-heading">
          <h2 id="current-heading" className="section-heading">
            E-Summit &apos;27 Sponsors
          </h2>
          <div className="spn-soon">
            <span className="tbd-pill">Coming Soon</span>
            <strong>Sponsors to be announced</strong>
            <span>Our partners for E-Summit &apos;27 will be revealed here. Stay tuned.</span>
          </div>
        </section>
      </main>

      <section id="sponsors" aria-label="Past sponsors">
        <div className="sp-stage">
          <h2 className="sp-title">
            Past Sponsors<small>The partners behind earlier editions</small>
          </h2>
          <div className="sp-grid" id="sponsor-grid" />
        </div>
      </section>
    </div>
  );
}
