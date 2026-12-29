"use client";

import React, { useCallback, useEffect, useRef } from "react";
import { preload } from "react-dom";
import "@/app_styles/subpages.css";
import "@/app_styles/events.css";
import { EventsStorm } from "@/components/events/EventsStorm";
import { FIRST_PICTURE } from "@/components/events/pictures";
import { initEventsStory, REGISTER_LINKS } from "@/lib/events-story";

/** Scrolls to the first event, to the same place where it snaps, without touching the address. */
function backToLineUp() {
  const first = document.getElementById("evx-ch-1");
  if (!first) return;
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const block = getComputedStyle(first).scrollSnapAlign === "start" ? "start" : "center";
  first.scrollIntoView({ behavior: calm ? "auto" : "smooth", block });
  first.querySelector<HTMLElement>(".evx-cta")?.focus({ preventScroll: true });
}

export function EventsExperience() {
  FIRST_PICTURE.forEach(({ href, media }) => preload(href, { as: "image", type: "image/webp", media }));
  const rootRef = useRef<HTMLElement>(null);

  const openPage = useCallback(() => {
    const rootEl = rootRef.current;
    if (!rootEl || rootEl.classList.contains("is-open")) return;
    rootEl.classList.add("is-open");
  }, []);

  useEffect(() => {
    const rootEl = rootRef.current;
    const destroyStory = initEventsStory();

    return () => {
      destroyStory();
      rootEl?.classList.remove("is-open");
    };
  }, []);

  useEffect(() => {
    // Back from the homepage: the browser may bring this page back exactly as it was left, which is under
    // the closed page-change curtain. Nothing opens that again, so load the page afresh.
    const onShow = (event: PageTransitionEvent) => {
      if (event.persisted && document.documentElement.classList.contains("pt-leave")) window.location.reload();
    };
    // A link to a group makes a history entry the router does not know, and coming back to it from another
    // page would then do nothing. Give such an entry the router's own state.
    let known: unknown = null;
    const onLink = (event: MouseEvent) => {
      if ((event.target as Element | null)?.closest?.('a[href^="#"]')) known = window.history.state;
    };
    const onHash = () => {
      if (!window.history.state && known) window.history.replaceState(known, "");
    };
    window.addEventListener("pageshow", onShow);
    window.addEventListener("hashchange", onHash);
    document.addEventListener("click", onLink, true);
    return () => {
      window.removeEventListener("pageshow", onShow);
      window.removeEventListener("hashchange", onHash);
      document.removeEventListener("click", onLink, true);
    };
  }, []);

  return (
    <main id="evx-root" ref={rootRef} className="evx">
      <EventsStorm onOpen={openPage} />
      <div id="evx-glow" className="evx-glow" aria-hidden="true" />

      <section id="evx-top" className="evx-hero">
        <div className="evx-hero-inner">
          <div className="evx-eyebrow">E-Summit 2027</div>
          <h1 className="evx-h1">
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
              <strong id="evx-hero-count">8</strong> events &middot; 2 flagship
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
              8 events, one story.
            </h2>
            <p className="evx-tentative">
              5&ndash;7 March 2027 &middot; Tentative schedule, timings may change.
            </p>
          </div>

          <div className="evx-story">
            <aside className="evx-pin" aria-label="Active event progress">
              <div id="evx-pin-cat" className="evx-pin-cat">
                <span id="evx-pin-dot" className="evx-pin-dot" />
                <span id="evx-pin-cat-text">Flagship events</span>
              </div>
              <div className="evx-pin-num">
                <span
                  id="evx-odo"
                  className="evx-odo"
                  role="img"
                  aria-label="Event 01 of 08"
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
                  / 08
                </span>
              </div>
              <div className="evx-prog" aria-hidden="true">
                <span id="evx-prog-fill" className="evx-prog-fill" />
              </div>
              <div className="evx-pin-foot">
                <span>
                  Next: <strong id="evx-next-title">02 Investor&rsquo;s Summit</strong> &darr;
                </span>
                <span className="evx-pin-jumps">
                  <a href="#evx-group-flagship">
                    Flagship
                  </a>
                  <a href="#evx-group-formal">
                    Formal
                  </a>
                  <a href="#evx-group-informal">
                    Informal
                  </a>
                </span>
              </div>
            </aside>

            <div id="evx-chapters" />
          </div>
        </div>
      </section>

      <section className="evx-close" aria-labelledby="evx-close-line">
        <div className="evx-close-in">
          {/* The grains build this line right over the real one. */}
          <h2 id="evx-close-line" className="evx-close-line">
            <span>Eight events.</span> <span>One weekend.</span>
          </h2>
          <div className="evx-close-row">
            {REGISTER_LINKS.all ? (
              <a href={REGISTER_LINKS.all} className="evx-cta evx-cta--main">
                Register
              </a>
            ) : (
              <button type="button" className="evx-cta evx-cta--main">
                Register
              </button>
            )}
            <button type="button" className="evx-cta" onClick={backToLineUp}>
              Back to the line-up
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
