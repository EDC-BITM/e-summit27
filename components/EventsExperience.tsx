"use client";

import React, { useEffect, useRef } from "react";
import "@/app_styles/subpages.css";
import "@/app_styles/events.css";
import { destroyTypewriter, initTypewriter } from "@/lib/typewriter";
import { initEventsStory } from "@/lib/events-story";

export function EventsExperience() {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const cleanups: Array<() => void> = [];
    const rootEl = rootRef.current;
    if (rootEl) {
      initTypewriter(rootEl);
      cleanups.push(() => destroyTypewriter(rootEl));
    }
    const destroyStory = initEventsStory();
    cleanups.push(destroyStory);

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
    <main id="evx-root" ref={rootRef} className="evx">
      <div id="evx-glow" className="evx-glow" aria-hidden="true" />

      <section id="evx-top" className="evx-hero">
        <div className="evx-hero-inner">
          <div className="evx-eyebrow">E-Summit 2027</div>
          <h1 className="evx-h1" data-typewriter="">
            Events<span className="evx-dot">.</span>
          </h1>
          <p className="evx-quote">
            Where ideas meet capital, and ambition becomes enterprise.
          </p>
          <div className="evx-hero-row">
            <a href="#evx-events" className="evx-cta">
              Explore the events &darr;
            </a>
            <span className="evx-hero-stat">
              <strong id="evx-hero-count">11</strong> events &middot; 3 formats
            </span>
          </div>
        </div>
      </section>

      <section
        id="evx-events"
        className="evx-events"
        aria-labelledby="evx-lineup-heading"
      >
        <div className="evx-wrap">
          <div className="evx-heading">
            <div className="evx-eyebrow">The line-up</div>
            <h2 id="evx-lineup-heading" className="evx-h2">
              11 events, one story.
            </h2>
          </div>

          <div className="evx-story">
            <aside className="evx-pin" aria-label="Active event progress">
              <div id="evx-pin-cat" className="evx-pin-cat">
                <span id="evx-pin-dot" className="evx-pin-dot" />
                <span id="evx-pin-cat-text">Formal events</span>
              </div>
              <div className="evx-pin-num">
                <span
                  id="evx-odo"
                  className="evx-odo"
                  role="img"
                  aria-label="Event 01 of 11"
                >
                  <span className="evx-odo-col">
                    <span id="evx-odo-tens" className="evx-odo-strip">
                      <span>0</span>
                      <span>1</span>
                      <span>2</span>
                      <span>3</span>
                      <span>4</span>
                      <span>5</span>
                      <span>6</span>
                      <span>7</span>
                      <span>8</span>
                      <span>9</span>
                    </span>
                  </span>
                  <span className="evx-odo-col">
                    <span id="evx-odo-ones" className="evx-odo-strip">
                      <span>0</span>
                      <span>1</span>
                      <span>2</span>
                      <span>3</span>
                      <span>4</span>
                      <span>5</span>
                      <span>6</span>
                      <span>7</span>
                      <span>8</span>
                      <span>9</span>
                    </span>
                  </span>
                </span>
                <span id="evx-pin-of" className="evx-pin-of">
                  / 11
                </span>
              </div>
              <div className="evx-prog" aria-hidden="true">
                <span id="evx-prog-fill" className="evx-prog-fill" />
              </div>
              <div className="evx-pin-foot">
                <span>
                  Next: <strong id="evx-next-title">02 Business Plan</strong> &darr;
                </span>
                <span className="evx-pin-jumps">
                  <a id="evx-jump-formal" href="#evx-ch-1">
                    Formal
                  </a>
                  <a id="evx-jump-semi" href="#evx-ch-6">
                    Semi-formal
                  </a>
                  <a id="evx-jump-informal" href="#evx-ch-7">
                    Informal
                  </a>
                </span>
              </div>
            </aside>

            <div id="evx-chapters" />
          </div>
        </div>
      </section>
    </main>
  );
}
