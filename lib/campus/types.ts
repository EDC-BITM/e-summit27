export type Pt = [number, number];

/** Shape of public/data/campus-geo.json (built by scripts/build-campus-map.mjs). */
export type CampusGeo = {
  attribution: string;
  origin: { lat: number; lon: number };
  bounds: [number, number, number, number];
  /** Campus edge, one ring. */
  boundary: Pt[];
  /** rings[0] is the outline, the rest are holes. h = estimated height in metres. */
  buildings: { id: string; name?: string; c: Pt; h: number; rings: Pt[][] }[];
  green: { id: string; name?: string; c: Pt; kind: "lawn" | "pitch" | "ground" | "wood"; rings: Pt[][] }[];
  water: { id: string; name?: string; rings: Pt[][] }[];
  rivers: Pt[][];
  roads: { id: string; cls: "major" | "street" | "path"; pts: Pt[]; name?: string }[];
  rail: Pt[][];
  places: { name: string; c: Pt }[];
  /** Flat [x, y, x, y, ...]. */
  trees: number[];
};

export type CategoryId = "keynote" | "competition" | "workshop" | "networking" | "expo" | "info";

/** [day of the summit (1-3), start "HH:MM", end "HH:MM"] in IST. */
export type Slot = [day: number, start: string, end: string];

/** `slots` drive the live "happening now" marker on the map during the fest. */
export type VenueEvent = { name: string; when: string; category: CategoryId; slots?: Slot[] };

export type Venue = {
  id: string;
  name: string;
  short: string;
  /** OSM feature to highlight and take the pin position from, e.g. "w317325970". */
  osm?: string;
  /** Explicit position (lat, lon) when there is no OSM feature. null = not confirmed yet. */
  latLon?: [number, number] | null;
  categories: CategoryId[];
  blurb: string;
  events: VenueEvent[];
};

export type Gate = { id: string; name: string; latLon: [number, number] };
