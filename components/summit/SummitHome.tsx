"use client";

import { afterPageReveal } from "@/lib/curved-wipe";
import { useLayoutEffect, useState } from "react";
import { Masthead } from "@/components/summit/Masthead";
import { Hero } from "@/components/summit/Hero";
import { Concert } from "@/components/summit/Concert";
import { Lineup } from "@/components/summit/Lineup";
import { EventMap } from "@/components/summit/EventMap";
import { Speakers } from "@/components/summit/Speakers";
import { Venue } from "@/components/summit/Venue";
import { Sponsors } from "@/components/summit/Sponsors";
import { Faqs } from "@/components/summit/Faqs";
import { Footer } from "@/components/summit/Footer";

// The controllers lengthen the page after the browser has jumped to the hash.
// Hold the target section in place until the layout settles or the visitor acts.
function holdHashTarget() {
  const target = document.getElementById(location.hash.slice(1));
  if (!target || target.id === "home") return;
  const observer = new ResizeObserver(() =>
    target.scrollIntoView({ block: "start", behavior: "instant" })
  );
  const inputs = ["wheel", "touchstart", "pointerdown", "keydown", "hashchange"];
  const release = () => {
    observer.disconnect();
    clearTimeout(timer);
    for (const type of inputs) window.removeEventListener(type, release);
  };
  const timer = setTimeout(release, 5000);
  for (const type of inputs) {
    window.addEventListener(type, release, { passive: true });
  }
  observer.observe(document.body);
  return release;
}

type SummitModule = typeof import("../../public/summit/home.js");

export function SummitHome() {
  const [visit, setVisit] = useState(0);
  useLayoutEffect(() => {
    if (location.hash === "#schedule") {
      history.replaceState(history.state, "", "#dates");
    }
    const release = holdHashTarget();
    let cancelled = false;
    let cancelReveal: (() => void) | undefined;
    let dispose: (() => void) | undefined;
    // Load native modules so the inline worker factories keep their function names.
    const url = "/summit/home.js";
    const controllers: Promise<SummitModule> = import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url);
    const onError = (error: unknown) => {
      if (cancelled) return;
      document.documentElement.classList.remove("arriving");
      console.error("Homepage animation setup failed", error);
    };
    controllers.then(({ startHome }) => {
      if (cancelled) return;
      cancelReveal = afterPageReveal(() => {
        try {
          dispose = startHome();
        } catch (error) {
          onError(error);
        }
      });
    }, onError);

    return () => {
      cancelled = true;
      cancelReveal?.();
      release?.();
      if (dispose) {
        dispose();
        // React Activity can retain DOM, including already transferred canvases.
        setVisit((previous) => previous + 1);
      }
    };
  }, []);

  return (
    <div className="summit-home" key={visit}>
      <Masthead />
      <main>
        <Hero />
        <div className="chapters">
          <Concert />
          <Lineup />
          <EventMap />
          <Speakers />
          <Venue />
          <Sponsors />
          <Faqs />
          <div className="earth-turn" aria-hidden="true" />
        </div>
      </main>
      <Footer />
    </div>
  );
}
