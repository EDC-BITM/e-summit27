"use client";

import { afterPageReveal } from "@/lib/curved-wipe";
import { useEffect, useRef } from "react";
import type { Storm } from "./grain/createGrains";
import { readClosing } from "./grain/line";
import { readPanel } from "./grain/panel";
import { textBoxes } from "./grain/textBoxes";
import { createPictures } from "./pictures";

const SEEN_KEY = "evx-storm-seen";
/** If the storm is not ready this long after the page is uncovered, show the page without it. */
const PATIENCE_MS = 2500;
const SKIP_MS = 600;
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
    const idle: number[] = [];
    const strip = document.createElement("canvas");
    strip.className = "evx-strip";
    strip.hidden = true;
    root.querySelector(".evx-pin")?.prepend(strip);
    const heading = root.querySelector<HTMLElement>(".evx-close-line");

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // The objects of the events do not need the storm, nor WebGL.
    const pictures = createPictures(root, reduced);

    const open = () => {
      if (stopped || opened) return;
      opened = true;
      delete host.dataset.haze;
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

    /** The grains rest while the events are on screen; the scroll wakes them for the hero and the closing line. */
    const wake = () => {
      if (storm && !reduced && onScreen && !document.hidden) storm.wake();
    };
    const leaving = new MutationObserver(wake);
    const onMouse = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      storm?.leanTowards((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1);
    };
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

    let cancelReveal: () => void;
    const uncovered = new Promise<void>(resolve => {
      cancelReveal = afterPageReveal(() => {
        resolve();
        if (!opened && !stopped) patience = window.setTimeout(open, PATIENCE_MS);
      });
    });
    const begin = async () => {
      const { createGrains } = await import("./grain/createGrains");
      if (stopped) return;
      const made = await createGrains(host, {
        textBoxes: (withPin) => textBoxes(root, withPin),
        panel: () => readPanel(root),
        closing: (height) => readClosing(root, height),
        strip: reduced ? undefined : strip,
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
      if (!reduced) {
        window.addEventListener("scroll", wake, { passive: true });
        leaving.observe(root, { attributes: true, attributeFilter: ["data-left"] });
      }
      if (!reduced) window.addEventListener("pointermove", onMouse, { passive: true });
      // Only once the text is there, in the background.
      idle.push(window.setTimeout(() => storm?.prepareLine(), playing ? 5200 : 2800));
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
      host.dataset.plain = "";
      host.removeAttribute("data-line");
      strip.hidden = true;
      if (heading) heading.style.opacity = "";
      open();
    });

    return () => {
      stopped = true;
      cancelReveal();
      window.clearTimeout(patience);
      cancelAnimationFrame(resizeFrame);
      sight.disconnect();
      sizes.disconnect();
      window.removeEventListener("pointermove", onMouse);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", wake);
      leaving.disconnect();
      pictures?.dispose();
      strip.remove();
      if (heading) heading.style.opacity = "";
      idle.forEach((id) => window.clearTimeout(id));
      SKIP_ON.forEach((type) => window.removeEventListener(type, skip));
      document.removeEventListener("visibilitychange", runOrPause);
      storm?.dispose();
      delete host.dataset.quality;
      delete host.dataset.ready;
      delete host.dataset.haze;
      delete host.dataset.plain;
      delete host.dataset.line;
      delete host.dataset.at;
      delete host.dataset.asleep;
    };
  }, []);

  return <div ref={ref} className="evx-storm" aria-hidden="true" />;
}
