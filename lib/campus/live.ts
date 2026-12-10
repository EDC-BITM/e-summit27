"use client";

import { useSyncExternalStore } from "react";
import { site } from "@/lib/content";
import type { Venue } from "./types";

/*
 * The live layer of the map during the fest: which events are running right
 * now (from each event's `slots`) and whether it is dark in Ranchi.
 *
 * To preview it outside the fest, add ?now=2027-02-13T10:00 to the URL
 * (read as IST unless it has its own offset).
 */

const IST = 5.5 * 3_600_000;
const DAY = 86_400_000;

/** Midnight IST on day 1 of the summit, from `site.startsAt`. */
const day1 = Date.parse(`${site.startsAt.slice(0, 10)}T00:00:00+05:30`);

function override() {
  const raw = new URLSearchParams(window.location.search).get("now");
  if (!raw) return null;
  const t = Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(raw) ? raw : `${raw}+05:30`);
  return Number.isNaN(t) ? null : t;
}

const minute = () => Math.floor((override() ?? Date.now()) / 60_000);

function subscribe(fn: () => void) {
  const id = setInterval(fn, 20_000);
  return () => clearInterval(id);
}

/** Current time in whole minutes (epoch), re-read every 20 s. null while prerendering. */
export function useMinute() {
  return useSyncExternalStore(subscribe, minute, () => null);
}

const hhmm = (s: string) => {
  const [h, m] = s.split(":").map(Number);
  return h * 3_600_000 + m * 60_000;
};

export type LiveEvent = { venue: Venue; name: string; ends: number };

/** Events whose slot contains `min`, earliest-ending first. */
export function liveEvents(venues: Venue[], min: number | null): LiveEvent[] {
  if (min === null) return [];
  const now = min * 60_000;
  const out: LiveEvent[] = [];
  for (const venue of venues)
    for (const e of venue.events)
      for (const [day, start, end] of e.slots ?? []) {
        const base = day1 + (day - 1) * DAY;
        if (now >= base + hhmm(start) && now < base + hhmm(end)) out.push({ venue, name: e.name, ends: base + hhmm(end) });
      }
  return out.sort((a, b) => a.ends - b.ends);
}

/** After sunset / before sunrise in Ranchi (roughly 18:00–06:00 IST all year). */
export function isRanchiNight(min: number) {
  const h = (((min * 60_000 + IST) % DAY) + DAY) % DAY / 3_600_000;
  return h >= 18 || h < 6;
}

/** "17:30"-style IST clock for a timestamp. */
export function istClock(ms: number) {
  const d = new Date(ms + IST);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}

/*
 * Night-mode requests from outside the map (the NIGHTSHIFT cheat). Kept here
 * rather than as a DOM event so a request made before the map has loaded
 * still applies when it does.
 */
const nightListeners = new Set<() => void>();
export const nightCheat = {
  on: false,
  request() {
    this.on = true;
    nightListeners.forEach((fn) => fn());
  },
  subscribe(fn: () => void) {
    nightListeners.add(fn);
    return () => void nightListeners.delete(fn);
  },
};
