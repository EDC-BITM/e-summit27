"use client";

import { useEffect, useRef } from "react";
import type { Storm } from "./grain/createGrains";
import { textBoxes } from "./grain/textBoxes";

const SEEN_KEY = "evx-storm-seen";
/** If the storm is not ready this long after the page is uncovered, show the page without it. */
const PATIENCE_MS = 2500;
const SKIP_MS = 600;
/** How much of the screen the page-change curtain must have uncovered before the opening starts. */
const UNCOVERED = 0.2;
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

    const sight = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      runOrPause();
    });
    const sizes = new ResizeObserver(() => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => storm?.layout());
    });

    const begin = async () => {
      const uncovered = curtainOpening(() => stopped).then(() => {
        if (!opened && !stopped) patience = window.setTimeout(open, PATIENCE_MS);
      });
      const { createGrains } = await import("./grain/createGrains");
      if (stopped) return;
      const made = await createGrains(host, { textBoxes: () => textBoxes(root), onTitle: open });
      if (stopped) {
        made.dispose();
        return;
      }
      storm = made;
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
    };

    if (reduced || window.location.hash || seenBefore()) open();
    else {
      // The storm's own pink light, until the first grains are ready.
      host.dataset.haze = "";
      SKIP_ON.forEach((type) => window.addEventListener(type, skip, { passive: true }));
    }
    document.addEventListener("visibilitychange", runOrPause);
    begin().catch(() => {
      // No WebGL: the page works without the storm.
      storm = undefined;
      host.replaceChildren();
      open();
    });

    return () => {
      stopped = true;
      window.clearTimeout(patience);
      cancelAnimationFrame(resizeFrame);
      sight.disconnect();
      sizes.disconnect();
      SKIP_ON.forEach((type) => window.removeEventListener(type, skip));
      document.removeEventListener("visibilitychange", runOrPause);
      storm?.dispose();
      delete host.dataset.quality;
      delete host.dataset.ready;
      delete host.dataset.haze;
    };
  }, []);

  return <div ref={ref} className="evx-storm" aria-hidden="true" />;
}
