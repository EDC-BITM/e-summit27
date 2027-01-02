"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import "@/app_styles/subpages.css";
import "@/app_styles/events.css";
import { TransitionLink } from "@/components/TransitionProvider";
import { EventsStorm } from "@/components/events/EventsStorm";
import LiquidDrag, { type LiquidDragItem } from "@/components/events/LiquidDrag";
import { registerFor } from "@/components/summit/register-link";

interface SummitEvent {
  id: number;
  kindLabel: string;
  title: string;
  day: string;
  time: string;
  venue: string;
  page?: string;
  photo: string;
  modelUrl?: string;
  brief: string;
  background: string;
  color: string;
}

const SUMMIT_EVENTS: SummitEvent[] = [
  {
    id: 1,
    kindLabel: "Flagship",
    title: "Build-a-thon",
    day: "Day 1–3",
    time: "5 Mar, 8:00 PM – 7 Mar, 8:00 AM",
    venue: "Venue TBA",
    page: "/buildathon",
    photo: "/assets/images/events/objects/1-hourglass.webp",
    brief: "36-hour product hackathon. Design, build, and demo live.",
    background: "#f7dbe4",
    color: "#240612",
  },
  {
    id: 2,
    kindLabel: "Flagship",
    title: "Investor’s Summit",
    day: "Day 2",
    time: "6 Mar, 10:00 AM",
    venue: "Seminar Hall 1",
    page: "/investor-summit",
    photo: "/assets/images/events/objects/2-fountain-pen.webp",
    brief: "Pitch vetted startups to angels and VCs for seed funding.",
    background: "#f5e2c4",
    color: "#261808",
  },
  {
    id: 3,
    kindLabel: "Formal",
    title: "Intelligent Investor",
    day: "Day 3",
    time: "7 Mar, 2:00 PM",
    venue: "LH1",
    photo: "/assets/images/events/objects/3-bull.webp",
    brief: "Virtual trading simulation testing market insight and strategy.",
    background: "#e85d88",
    color: "#1f040e",
  },
  {
    id: 4,
    kindLabel: "Formal",
    title: "B-Plan",
    day: "Day 3",
    time: "7 Mar, 10:00 AM",
    venue: "Seminar Hall 1",
    photo: "/assets/images/events/objects/4-building-crane.webp",
    brief: "Turn bold ideas into sustainable, mentor-vetted business models.",
    background: "#f2b8c9",
    color: "#290714",
  },
  {
    id: 5,
    kindLabel: "Formal",
    title: "Reverse Shark Tank",
    day: "Day 3",
    time: "7 Mar, 10:00 AM",
    venue: "LH1",
    photo: "/assets/images/events/objects/5-shark.webp",
    brief: "High-intensity bidding where teams invest virtual capital.",
    background: "#e00948",
    color: "#fff7f9",
  },
  {
    id: 6,
    kindLabel: "Informal",
    title: "UI/UX Arena",
    day: "Day 3",
    time: "7 Mar, 2:00 PM",
    venue: "Classroom",
    photo: "/assets/images/events/objects/6-computer.webp",
    brief: "Design challenge with GDG Ranchi to craft intuitive experiences.",
    background: "#f0c4dc",
    color: "#27091b",
  },
  {
    id: 7,
    kindLabel: "Informal",
    title: "Ad-Venture",
    day: "Day 2",
    time: "6 Mar, 3:00 PM",
    venue: "LH2",
    photo: "/assets/images/events/objects/7-film-camera.webp",
    brief: "Build a brand identity and bring it to life in a video ad.",
    background: "#ff5c8a",
    color: "#1f030d",
  },
  {
    id: 8,
    kindLabel: "Informal",
    title: "IPL Auction",
    day: "Day 2",
    time: "6 Mar, 2:00 PM",
    venue: "LH1",
    photo: "/assets/images/events/objects/8-cricket-stumps.webp",
    brief: "Build the most balanced squad on a tight auction budget.",
    background: "#d9487b",
    color: "#fff5f8",
  },
];

const LIQUID_ITEMS: LiquidDragItem[] = SUMMIT_EVENTS.map((ev) => ({
  title: ev.title,
  image: ev.photo,
  modelUrl: ev.modelUrl,
  background: ev.background,
  color: ev.color,
  imageScale: 1.12,
  alt: `${ev.kindLabel} event — ${ev.day}, ${ev.time} at ${ev.venue}`,
  brief: ev.brief,
  kickerRight: ev.day,
  schedule: ev.time,
  venue: ev.venue,
  ctaLabel: ev.page ? `Explore ${ev.title} →` : "COMING SOON!",
}));

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export function EventsExperience() {
  const rootRef = useRef<HTMLElement>(null);
  const runwayRef = useRef<HTMLElement>(null);
  const progressRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);

  const openPage = useCallback(() => {
    const rootEl = rootRef.current;
    if (!rootEl || rootEl.classList.contains("is-open")) return;
    rootEl.classList.add("is-open");
  }, []);

  const scrollToEvent = useCallback((targetIndex: number) => {
    const runway = runwayRef.current;
    if (!runway) return;
    const clamped = Math.max(0, Math.min(SUMMIT_EVENTS.length - 1, targetIndex));
    const scrollable = runway.offsetHeight - window.innerHeight;
    const runwayTop = runway.getBoundingClientRect().top + window.scrollY;
    const ratio = SUMMIT_EVENTS.length > 1 ? clamped / (SUMMIT_EVENTS.length - 1) : 0;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({
      top: runwayTop + scrollable * ratio,
      behavior: calm ? "auto" : "smooth",
    });
  }, []);

  const backToLineUp = useCallback(() => {
    scrollToEvent(0);
  }, [scrollToEvent]);

  useEffect(() => {
    const runway = runwayRef.current;
    if (!runway) return;

    const update = () => {
      const rect = runway.getBoundingClientRect();
      const scrollable = runway.offsetHeight - window.innerHeight;
      if (scrollable <= 0) {
        progressRef.current = 0;
        return;
      }
      const raw = -rect.top / scrollable;
      const clamped = Math.max(0, Math.min(1, raw));
      progressRef.current = clamped * (SUMMIT_EVENTS.length - 1);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    const rootEl = rootRef.current;
    return () => {
      rootEl?.classList.remove("is-open");
    };
  }, []);

  const currentEvent = SUMMIT_EVENTS[activeIndex] ?? SUMMIT_EVENTS[0];

  return (
    <main id="evx-root" ref={rootRef} className="evx">
      <EventsStorm onOpen={openPage} />
      <div id="evx-glow" className="evx-glow" aria-hidden="true" />

      <section id="evx-top" className="evx-hero">
        <div className="evx-hero-inner">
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
              <strong id="evx-hero-count">8</strong> events &middot; <strong>2</strong> flagship
            </span>
          </div>
        </div>
      </section>

      <section
        id="evx-events"
        ref={runwayRef}
        className="evx-liquid-runway"
        aria-label="Events showcase"
        style={{ "--evx-slides": SUMMIT_EVENTS.length } as React.CSSProperties}
      >
        <div className="evx-liquid-stage">
          <LiquidDrag
            items={LIQUID_ITEMS}
            progressRef={progressRef}
            onIndexChange={setActiveIndex}
            onStepRequest={(step) => scrollToEvent(activeIndex + step)}
            draggable={false}
            keyboard
            showArrows
            loop={false}
            distortion={1}
            dispersion={1}
            shine={1}
            titleSize={0.95}
            imageSize={0.92}
            rotateImages={false}
            fontFamily="Clash Display, Arial, sans-serif"
            fontWeight={700}
            maxDpr={2}
            ariaLabel="E-Summit 2027 events"
          />

          {currentEvent.page && (
            <div className="evx-liquid-hud">
              <div className="evx-liquid-hud-center">
                <TransitionLink href={currentEvent.page} className="evx-cta evx-cta--hitbox">
                  Explore {currentEvent.title} &rarr;
                </TransitionLink>
              </div>
            </div>
          )}

          <nav className="evx-liquid-dots" aria-label="Jump to event">
            {SUMMIT_EVENTS.map((ev, i) => (
              <button
                key={ev.id}
                type="button"
                className={`evx-liquid-dot${i === activeIndex ? " is-active" : ""}`}
                aria-label={`${pad(i + 1)} ${ev.title}`}
                aria-current={i === activeIndex ? "step" : undefined}
                onClick={() => scrollToEvent(i)}
              />
            ))}
          </nav>
        </div>
      </section>

      <section className="evx-close" aria-labelledby="evx-close-line">
        <div className="evx-close-in">
          {/* The grains build this line right over the real one. */}
          <h2 id="evx-close-line" className="evx-close-line">
            <span>Eight events.</span> <span>One weekend.</span>
          </h2>
          <div className="evx-close-row">
            <a href={registerFor()} className="evx-cta evx-cta--main">
              Register
            </a>
            <button type="button" className="evx-cta" onClick={backToLineUp}>
              Back to the line-up
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
