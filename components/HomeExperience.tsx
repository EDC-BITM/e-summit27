"use client";

import React, { useEffect, useRef } from "react";
import "@/app_styles/home.css";
import "@/app_styles/sponsors.css";
import { TransitionLink } from "@/components/TransitionProvider";
import { mountLineSpiral } from "@/lib/line-spiral";
import { mountLightfall } from "@/lib/lightfall";
import { mountGradientText } from "@/lib/gradient-text";
import { mountHomeScene } from "@/lib/home-scene";
import { mountSponsorsGrid } from "@/lib/sponsors-grid";

export function HomeExperience() {
  const spiralRef = useRef<HTMLDivElement>(null);
  const lightfallRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cleanups: Array<() => void> = [];

    if (spiralRef.current) {
      const destroySpiral = mountLineSpiral(spiralRef.current, {
        colors: ["#ffd8e7", "#ff0a5c", "#8f1d4d"],
        lines: 5,
        layers: 3,
        twist: 1,
        speed: 0.85,
        spin: 0.18,
        streaks: 0.6,
        glow: 0.55,
        brightness: 0.85,
        opacity: 0.72,
        mouseInteraction: true,
        clickBurst: true,
        intro: true,
        dpr: 0.9,
      });
      if (typeof destroySpiral === "function") cleanups.push(destroySpiral);
    }

    if (lightfallRef.current) {
      const destroyLightfall = mountLightfall(lightfallRef.current, {
        colors: ["#ffd8e7", "#ff0a5c", "#f0407a"],
        backgroundColor: "#8f1d4d",
        speed: 0.35,
        streakCount: 3,
        streakWidth: 0.85,
        twinkle: 0.3,
        backgroundGlow: 0.14,
        headGlow: 0.65,
        bloom: 0.38,
        opacity: 0.85,
        mouseInteraction: true,
        holdToWarp: true,
        intro: true,
        paused: true,
        dpr: 0.85,
      });
      if (typeof destroyLightfall === "function") cleanups.push(destroyLightfall);
    }

    if (rootRef.current) {
      rootRef.current.querySelectorAll<HTMLElement>("[data-gradient-text]").forEach((el) => {
        const destroyGrad = mountGradientText(el, {});
        if (typeof destroyGrad === "function") cleanups.push(destroyGrad);
      });
    }

    const destroyHome = mountHomeScene();
    cleanups.push(destroyHome);

    const destroySponsors = mountSponsorsGrid();
    cleanups.push(destroySponsors);

    return () => {
      for (let i = cleanups.length - 1; i >= 0; i--) {
        try {
          cleanups[i]();
        } catch {
          // ignore cleanup failures during unmount
        }
      }
    };
  }, []);

  return (
    <div ref={rootRef} className="home-root">
      <div id="bg" />
      <div ref={spiralRef} id="line-spiral-bg" aria-hidden="true" />
      <div ref={lightfallRef} id="lightfall-bg" aria-hidden="true" />
      <div id="glow" />
      <canvas id="gl" />

      <section id="hero">
        <div className="pin">
          <div id="intro-logo">
            <img
              src="/assets/images/esummit-logo-new.png"
              alt="BIT Mesra's E-Summit '27 — The Economy of Ideas"
            />
          </div>
          <div id="hint">
            Scroll<i />
          </div>
        </div>
      </section>

      <section id="past-speakers">
        <div className="pin">
          <div id="about" className="hm-about-overlay" aria-label="About E-Summit">
            <div className="hm-shell hm-about-overlay__inner">
              <div className="hm-head">
                <span className="hm-eyebrow hm-eyebrow--lined">About E-Summit</span>
                <h2 className="hm-title hm-title--display">
                  Why You Absolutely Should
                  <br />
                  Attend{" "}
                  <span
                    className="gradient-text"
                    data-gradient-text=""
                    data-colors='["#ff2e79","#FF9FFC","#B497CF","#5227FF"]'
                    data-animation-speed="8"
                    data-variant="flow"
                    data-glow="0.4"
                  >
                    E-Summit&apos;27
                  </span>
                </h2>
              </div>
              <div className="hm-about-body">
                <div className="hm-about-copy">
                  <p className="hm-lead">
                    <strong>E-Summit</strong> is BIT Mesra&rsquo;s flagship entrepreneurship
                    festival, organised by EDC. It brings together bold dreamers, aspiring
                    entrepreneurs, industry experts, investors, mentors and innovators from
                    across India.
                  </p>
                  <p className="hm-copy">
                    Whether you&rsquo;re an aspiring founder, tech-enthusiast, designer,
                    investor or simply curious, E-Summit&apos;27 offers something for everyone.
                  </p>
                </div>
                <div className="hm-coins">
                  <canvas id="about-coins" aria-label="3D E-Summit'27 silver coin" />
                </div>
              </div>
            </div>
          </div>

          <div id="spk-title">
            <span className="hm-eyebrow hm-eyebrow--lined">Voices from previous editions</span>
            <h2 className="hm-title hm-title--display">
              Meet Our
              <br />
              Past{" "}
              <span
                className="gradient-text"
                data-gradient-text=""
                data-colors='["#ff2e79","#FF9FFC","#B497CF","#5227FF"]'
                data-animation-speed="8"
                data-variant="flow"
                data-glow="0.4"
              >
                Speakers
              </span>
            </h2>
            <p className="hm-lead">
              <strong>Founders, creators and industry leaders</strong> have shared their
              journeys on the E-Summit stage.
            </p>
            <p className="hm-copy">
              Real stories, hard-won lessons and fresh ideas from the people who have been
              there.
            </p>
          </div>
          <div id="speakers" />
          <div id="spk-nav" className="spk-nav" aria-label="Browse past speakers">
            <button
              id="spk-prev"
              className="spk-nav__btn"
              type="button"
              aria-label="Previous speakers"
            >
              &lt;
            </button>
            <span id="spk-page" className="spk-nav__count">
              1 / 2
            </span>
            <button
              id="spk-next"
              className="spk-nav__btn"
              type="button"
              aria-label="Next speakers"
            >
              &gt;
            </button>
          </div>
        </div>
      </section>

      <section id="events" className="col">
        <div className="pin">
          <div className="ev-header">
            <div className="ev-header__left">
              <h2>
                Events in
                <br />
                <span
                  className="gradient-text"
                  data-gradient-text=""
                  data-colors='["#ff2e79","#FF9FFC","#B497CF","#5227FF"]'
                  data-animation-speed="8"
                  data-variant="flow"
                  data-glow="0.38"
                >
                  E-Summit
                </span>
              </h2>
            </div>
            <p className="ev-header__desc">
              From high-stakes founder pitches and investor roundtables to strategy battles
              and design sprints&mdash;compete, build, and showcase your vision across BIT
              Mesra&rsquo;s flagship entrepreneurship stages.
            </p>
          </div>
          <div className="list" id="event-list" />
          <div className="ev-footer">
            <TransitionLink className="ev-ticket-btn" href="/events">
              <span className="ev-ticket-btn__label">Explore more events</span>
              <span className="ev-ticket-btn__stub" aria-hidden="true">
                <svg viewBox="0 0 24 22" fill="currentColor">
                  <rect x="0" y="0" width="2" height="22" />
                  <rect x="4" y="0" width="1.2" height="22" />
                  <rect x="7" y="0" width="2.4" height="22" />
                  <rect x="11" y="0" width="1.2" height="22" />
                  <rect x="14" y="0" width="2" height="22" />
                  <rect x="18" y="0" width="1.2" height="22" />
                  <rect x="21" y="0" width="2.4" height="22" />
                </svg>
              </span>
            </TransitionLink>
          </div>
        </div>
      </section>

      <section id="sponsors" aria-label="Sponsors">
        <div className="sp-stage">
          <h2 className="sp-title">
            Our Sponsors<small>The partners behind E-Summit &apos;27</small>
          </h2>
          <div className="sp-grid" id="sponsor-grid" />
          <TransitionLink className="ev-more-btn sp-more" href="/sponsors">
            View All Sponsors
          </TransitionLink>
        </div>
      </section>

      <main className="home-content">
        <section id="for-whom" className="hm-section">
          <div className="hm-shell">
            <div className="hm-head">
              <span className="hm-eyebrow">For Whom?</span>
              <h2 className="hm-title">Who Should Attend E-Summit &apos;27</h2>
              <p className="hm-sub">
                Explore emerging opportunities, expand your network, and turn bold ideas
                into real-world impact.
              </p>
            </div>
            <div className="hm-audience-grid">
              <article className="hm-card hm-card--glass hm-audience-card">
                <span className="hm-audience-tag">01</span>
                <h3>Business Professionals</h3>
                <p>
                  Explore emerging opportunities, expand your network, and discover
                  innovative solutions that redefine how you lead and grow your organization.
                </p>
              </article>
              <article className="hm-card hm-card--glass hm-audience-card">
                <span className="hm-audience-tag">02</span>
                <h3>Investors</h3>
                <p>
                  Spot high-potential campus startups, evaluate live pitches at the
                  Investor&rsquo;s Summit, and connect with the next wave of founders.
                </p>
              </article>
              <article className="hm-card hm-card--glass hm-audience-card">
                <span className="hm-audience-tag">03</span>
                <h3>Founders</h3>
                <p>
                  Stay ahead of change by learning from industry pioneers, pitching your
                  B-Plan, and turning sharp insight into real-world traction.
                </p>
              </article>
              <article className="hm-card hm-card--glass hm-audience-card">
                <span className="hm-audience-tag">04</span>
                <h3>Developers</h3>
                <p>
                  Collaborate with builders, compete in UI/UX and product arenas, and build
                  alongside fellow tech enthusiasts from across India.
                </p>
              </article>
            </div>
          </div>
        </section>

        <section id="schedule" className="hm-section">
          <div className="hm-shell">
            <div className="hm-head">
              <span className="hm-eyebrow">Event Schedule</span>
              <h2 className="hm-title">Discover the Full E-Summit &apos;27 Schedule</h2>
            </div>
            <div className="hm-tabs" role="tablist" aria-label="Schedule days">
              <button
                className="hm-tab is-active"
                type="button"
                role="tab"
                aria-selected="true"
                data-day="1"
              >
                Day 1
              </button>
              <button
                className="hm-tab"
                type="button"
                role="tab"
                aria-selected="false"
                data-day="2"
              >
                Day 2
              </button>
              <button
                className="hm-tab"
                type="button"
                role="tab"
                aria-selected="false"
                data-day="3"
              >
                Day 3
              </button>
            </div>
            <div className="hm-schedule-panel" id="schedule-panel" role="tabpanel" />
          </div>
        </section>

        <section id="faq" className="hm-section">
          <div className="hm-shell hm-shell--narrow">
            <div className="hm-head">
              <span className="hm-eyebrow">Questions</span>
              <h2 className="hm-title">All the Important Details Before Attending</h2>
            </div>
            <div className="hm-faq-list" id="faq-list">
              <details className="hm-faq-item hm-card--glass" open>
                <summary>How can I register for E-Summit &apos;27?</summary>
                <p>
                  Each event card on the Events page includes its registration details and
                  portal link where you can register for individual competitions and passes.
                </p>
              </details>
              <details className="hm-faq-item hm-card--glass">
                <summary>How many members can form a team?</summary>
                <p>
                  One to four members can participate depending upon the event. Check each
                  competition&rsquo;s brief on the Events page for exact team limits.
                </p>
              </details>
              <details className="hm-faq-item hm-card--glass">
                <summary>What is the dress code for the event?</summary>
                <p>
                  The dress code for the Summit is business casual. Feel free to wear
                  something comfortable yet professional as you network with industry leaders
                  and experts.
                </p>
              </details>
              <details className="hm-faq-item hm-card--glass">
                <summary>Can I submit my project or research for the summit?</summary>
                <p>
                  While formal research submissions are not open, there will be ample
                  networking time and pitch arenas where you can share your project with
                  fellow attendees, mentors, and speakers.
                </p>
              </details>
              <details className="hm-faq-item hm-card--glass">
                <summary>How can I become a sponsor or exhibitor at the event?</summary>
                <p>
                  To explore sponsorship or exhibitor opportunities, reach out via the Contact
                  page and our EDC team will get back to you with sponsorship packages and
                  benefits.
                </p>
              </details>
              <details className="hm-faq-item hm-card--glass">
                <summary>Will there be opportunities for networking at the summit?</summary>
                <p>
                  Absolutely! The summit includes dedicated networking breaks, founder
                  circles, and mixer sessions to connect with speakers, investors, and
                  fellow attendees.
                </p>
              </details>
            </div>
          </div>
        </section>

        <footer className="hm-footer">
          <div className="hm-shell hm-footer__inner">
            <div className="hm-footer__brand">
              <img
                src="/assets/images/esummit-logo-transition.png"
                alt="BIT Mesra's E-Summit '27"
                className="hm-footer__logo"
              />
              <p>BIT Mesra&rsquo;s Premier Entrepreneurship Festival by EDC</p>
            </div>
            <nav className="hm-footer__nav" aria-label="Footer navigation">
              <TransitionLink href="/speakers">Speakers</TransitionLink>
              <TransitionLink href="/events">Events</TransitionLink>
              <TransitionLink href="/sponsors">Sponsors</TransitionLink>
              <TransitionLink href="/venue">Venue</TransitionLink>
              <TransitionLink href="/contact">Contact</TransitionLink>
            </nav>
            <div className="hm-footer__copy">
              <span>All copyrights @2027 EDC, BIT Mesra</span>
              <span>Designed By Team EDC</span>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
