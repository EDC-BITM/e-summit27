import type { Pt } from "./types";

// Must match ORIGIN in scripts/build-campus-map.mjs.
const ORIGIN = { lat: 23.417, lon: 85.44 };
const KX = Math.cos((ORIGIN.lat * Math.PI) / 180) * 111320;
const KY = 110574;

/** Latitude/longitude to map metres (x east, y south). */
export function project(lat: number, lon: number): Pt {
  return [(lon - ORIGIN.lon) * KX, (ORIGIN.lat - lat) * KY];
}
