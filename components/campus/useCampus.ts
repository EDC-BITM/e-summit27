"use client";

import { useEffect, useMemo, useState } from "react";
import { project } from "@/lib/campus/project";
import type { CampusGeo, Pt, Venue } from "@/lib/campus/types";
import { gates, MAIN_GATE_ID, venues } from "@/lib/campus/venues";

export type PlacedVenue = Venue & { at: Pt | null; index: number };
export type PlacedGate = { id: string; name: string; at: Pt };

/** Loads the campus geometry once and resolves venue/gate positions on it. */
export function useCampus() {
  const [geo, setGeo] = useState<CampusGeo | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch("/data/campus-geo.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: CampusGeo) => alive && setGeo(d))
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
  }, []);

  const placedVenues = useMemo<PlacedVenue[]>(() => {
    const features = geo ? [...geo.buildings, ...geo.green] : [];
    return venues.map((v, index) => {
      let at: Pt | null = null;
      if (v.osm) at = features.find((f) => f.id === v.osm)?.c ?? null;
      else if (v.latLon) at = project(v.latLon[0], v.latLon[1]);
      return { ...v, at, index };
    });
  }, [geo]);

  const placedGates = useMemo<PlacedGate[]>(
    () =>
      gates.map((g) => ({
        id: g.id,
        name: g.id === MAIN_GATE_ID ? "Main gate" : g.name,
        at: project(g.latLon[0], g.latLon[1]),
      })),
    [],
  );

  return { geo, error, placedVenues, placedGates };
}
