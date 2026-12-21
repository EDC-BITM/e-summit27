"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { INTRO_PANELS } from "@/lib/events-story";

/** Longest wait for the photos before the opening starts anyway. */
const LOAD_LIMIT_MS = 1500;
/** Panels slide in and each event is shown in turn. */
const SHOW_MS = 2150;
/** Panels slide away. */
const LEAVE_MS = 1300;

/**
 * Opening sequence: one panel per event slides in, each opens in turn, then they part to
 * reveal the page. Scrolling, tapping or pressing a key skips it.
 */
export function EventsIntro({ onOpen }: { onOpen: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const onOpenRef = useRef(onOpen);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const timers: number[] = [];
    let stopped = false;
    let opened = false;

    const finish = () => {
      el.classList.add("is-done");
    };

    const open = () => {
      if (stopped || opened) return;
      opened = true;
      el.classList.add("is-go", "is-out");
      onOpenRef.current();
      timers.push(window.setTimeout(finish, LEAVE_MS));
    };

    const start = () => {
      if (stopped || opened || el.classList.contains("is-go")) return;
      el.classList.add("is-go");
      timers.push(window.setTimeout(open, SHOW_MS));
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced || window.location.hash) {
      opened = true;
      finish();
      onOpenRef.current();
    } else {
      const photos = INTRO_PANELS.map(({ photo }) => {
        const img = new Image();
        img.src = photo;
        return img.decode().catch(() => undefined);
      });
      Promise.all(photos).then(start);
      timers.push(window.setTimeout(start, LOAD_LIMIT_MS));
    }

    const skipOn = ["wheel", "touchmove", "pointerdown", "keydown"] as const;
    skipOn.forEach((type) => window.addEventListener(type, open, { passive: true }));

    return () => {
      stopped = true;
      timers.forEach((id) => window.clearTimeout(id));
      skipOn.forEach((type) => window.removeEventListener(type, open));
      el.classList.remove("is-go", "is-out", "is-done");
    };
  }, []);

  return (
    <div ref={ref} className="evx-intro" aria-hidden="true">
      <div className="evx-intro-track">
        {INTRO_PANELS.map(({ id, title, photo, photoPosition }, i) => (
          <div key={id} className="evx-intro-panel" style={{ "--i": i } as CSSProperties}>
            <div className="evx-intro-slide">
              <div
                className="evx-intro-photo"
                style={{ backgroundImage: `url("${photo}")`, backgroundPosition: photoPosition }}
              />
              <div className="evx-intro-label">
                <span className="evx-intro-num">{String(id).padStart(2, "0")}</span>
                <span className="evx-intro-name">{title}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
