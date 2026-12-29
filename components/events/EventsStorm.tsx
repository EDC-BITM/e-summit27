"use client";

import { useEffect, useRef } from "react";
import type { Storm } from "./grain/createGrains";
import { readClosing } from "./grain/line";
import { readPanel } from "./grain/panel";
import type { ShapeName } from "./grain/objects";
import { textBoxes } from "./grain/textBoxes";

const SEEN_KEY = "evx-storm-seen";
/** If the storm is not ready this long after the page is uncovered, show the page without it. */
const PATIENCE_MS = 2500;
const SKIP_MS = 600;
/** How much of the screen the page-change curtain must have uncovered before the opening starts. */
const UNCOVERED = 0.2;
/** The object of each event, by its number. An event without one gets a calm ribbon. */
const OBJECTS: Partial<Record<number, ShapeName>> = {
  1: "hourglass",
  2: "fountain-pen",
  3: "bull",
  4: "building-crane",
  5: "shark",
  6: "computer",
  7: "film-camera",
  8: "cricket-stumps",
};
const SKIP_ON = ["wheel", "touchmove", "pointerdown", "keydown"] as const;

function seenBefore() {
  try {
    return sessionStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    sessionStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Private windows may refuse. The opening simply plays again next time.
  }
}

/** Resolves as soon as the site's page-change curtain is opening, or if there is none. */
function curtainOpening(isStopped: () => boolean) {
  return new Promise<void>((done) => {
    let clear = 0;
    const look = () => {
      const { classList } = document.documentElement;
      const entering = classList.contains("pt-enter");
      clear = entering || classList.contains("pt-leave") ? 0 : clear + 1;
      const edge = entering ? (document.querySelector(".pt-curtain")?.getBoundingClientRect().left ?? 0) : 0;
      if (clear > 2 || edge > window.innerWidth * UNCOVERED || isStopped()) done();
      else requestAnimationFrame(look);
    };
    look();
  });
}

/**
 * The grain storm behind the hero. Plays its opening once per session, then drifts quietly.
 * Scrolling, tapping or pressing a key skips the opening.
 */
export function EventsStorm({ onOpen }: { onOpen: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const onOpenRef = useRef(onOpen);

  useEffect(() => {
    const host = ref.current;
    const root = host?.parentElement;
    if (!host || !root) return;

    let storm: Storm | undefined;
    let stopped = false;
    let opened = false;
    let playing = false;
    let onScreen = true;
    let patience = 0;
    let resizeFrame = 0;
    let active = 1;
    let atStory = false;
    const idle: number[] = [];
    const strip = document.createElement("canvas");
    strip.className = "evx-strip";
    strip.hidden = true;
    root.querySelector(".evx-pin")?.prepend(strip);
    const heading = root.querySelector<HTMLElement>(".evx-close-line");

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const open = () => {
      if (stopped || opened) return;
      opened = true;
      if (!playing) delete host.dataset.haze;
      window.clearTimeout(patience);
      SKIP_ON.forEach((type) => window.removeEventListener(type, skip));
      onOpenRef.current();
    };
    const skip = () => {
      markSeen();
      SKIP_ON.forEach((type) => window.removeEventListener(type, skip));
      if (playing) {
        // The title still waits for the grains to clear its place; the timer is only a safety net.
        storm?.skip();
        patience = window.setTimeout(open, SKIP_MS);
      } else open();
    };
    const runOrPause = () => {
      if (!storm || reduced) return;
      if (onScreen && !document.hidden) storm.run();
      else storm.pause();
    };

    const show = () => storm?.show(OBJECTS[active] ?? "ribbon");
    const onActive = (event: Event) => {
      active = (event as CustomEvent<number>).detail;
      show();
    };
    const onMouse = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      storm?.leanTowards((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    };
    // Reduced motion only: the finished picture is either the hero's or the panel's.
    const story = new IntersectionObserver(
      ([entry]) => {
        atStory = entry.isIntersecting || entry.boundingClientRect.top < 0;
        storm?.hold(atStory ? 1 : 0);
      },
      { rootMargin: "0px 0px -50% 0px" }
    );

    const sight = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      runOrPause();
    });
    const measure = () => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => storm?.layout());
    };
    const sizes = new ResizeObserver(measure);
    // A phone's browser bar comes and goes all the time; neither the canvas nor the strip change with it.
    let width = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === width && !strip.hidden) return;
      width = window.innerWidth;
      measure();
    };

    const begin = async () => {
      const uncovered = curtainOpening(() => stopped).then(() => {
        if (!opened && !stopped) patience = window.setTimeout(open, PATIENCE_MS);
      });
      const { createGrains } = await import("./grain/createGrains");
      if (stopped) return;
      const made = await createGrains(host, {
        textBoxes: (withPin) => textBoxes(root, withPin),
        panel: () => readPanel(root),
        closing: (height) => readClosing(root, height),
        strip,
        mark: () => document.querySelector(".site-mast__brand")?.getBoundingClientRect() ?? null,
        onLine: (seen, grains) => {
          if (heading) heading.style.opacity = String(seen);
          heading?.closest("section")?.toggleAttribute("data-said", seen > 0.4);
          host.toggleAttribute("data-line", grains);
        },
        onTitle: open,
      });
      if (stopped) {
        made.dispose();
        return;
      }
      storm = made;
      show();
      if (!opened) {
        // Already at full speed under the curtain, so there is nothing to wait for when it opens.
        storm.wait(true);
        storm.run();
      }
      await uncovered;
      if (stopped) return;
      window.clearTimeout(patience);
      if (opened) {
        storm.rest(reduced);
      } else {
        playing = true;
        storm.wait(false);
        markSeen();
      }
      host.dataset.ready = "";
      runOrPause();
      sight.observe(host);
      sizes.observe(host);
      // The window can get lower without the page changing, when the browser shows a toolbar.
      window.addEventListener("resize", onResize);
      const pin = root.querySelector(".evx-pin");
      if (pin) sizes.observe(pin);
      const line = root.querySelector(".evx-story");
      if (line && reduced) story.observe(line);
      if (!reduced) window.addEventListener("pointermove", onMouse, { passive: true });
      // Only once the text is there: the first object right away, the others after it, in the background.
      idle.push(window.setTimeout(() => storm?.prepare(Object.values(OBJECTS) as ShapeName[]), playing ? 2500 : 200));
      idle.push(window.setTimeout(() => storm?.prepareLine(), playing ? 5200 : 2800));
    };

    if (reduced || window.location.hash || seenBefore()) open();
    else {
      // The storm's own pink light, until the first grains are ready.
      host.dataset.haze = "";
      SKIP_ON.forEach((type) => window.addEventListener(type, skip, { passive: true }));
    }
    document.addEventListener("visibilitychange", runOrPause);
    root.addEventListener("evx:active", onActive);
    begin().catch(() => {
      // No WebGL: the page works without the storm.
      storm = undefined;
      host.replaceChildren();
      host.dataset.plain = "";
      host.removeAttribute("data-line");
      strip.hidden = true;
      if (heading) heading.style.opacity = "";
      open();
    });

    return () => {
      stopped = true;
      window.clearTimeout(patience);
      cancelAnimationFrame(resizeFrame);
      sight.disconnect();
      sizes.disconnect();
      story.disconnect();
      window.removeEventListener("pointermove", onMouse);
      window.removeEventListener("resize", onResize);
      strip.remove();
      if (heading) heading.style.opacity = "";
      idle.forEach((id) => window.clearTimeout(id));
      SKIP_ON.forEach((type) => window.removeEventListener(type, skip));
      document.removeEventListener("visibilitychange", runOrPause);
      root.removeEventListener("evx:active", onActive);
      storm?.dispose();
      delete host.dataset.quality;
      delete host.dataset.ready;
      delete host.dataset.haze;
      delete host.dataset.plain;
      delete host.dataset.line;
      delete host.dataset.at;
    };
  }, []);

  return <div ref={ref} className="evx-storm" aria-hidden="true" />;
}
