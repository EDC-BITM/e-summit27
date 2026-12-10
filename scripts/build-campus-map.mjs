#!/usr/bin/env node
/**
 * Builds public/data/campus-geo.json from OpenStreetMap data for BIT Mesra.
 *
 *   node scripts/build-campus-map.mjs              # download fresh data from the OSM API
 *   node scripts/build-campus-map.mjs osm.json     # or use a saved OSM API response
 *
 * Output (all coordinates in metres, x east / y south, origin at ORIGIN):
 *   boundary, buildings, green, water  -> polygon rings (buildings carry an estimated height)
 *   roads, rivers, rail                -> polylines
 *   trees                              -> scattered tree positions (flat [x, y, x, y, ...])
 *   places                             -> named features for labels
 *
 * OSM has almost no height data for the campus, so building heights are
 * estimated from the building's name and footprint (see heightOf).
 *
 * Map data © OpenStreetMap contributors, available under the ODbL.
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const BBOX = { west: 85.43, south: 23.4065, east: 85.4545, north: 23.429 };
const ORIGIN = { lat: 23.417, lon: 85.44 };
const CAMPUS_WAY = 425598192; // "Birla Institute of Technology", amenity=university
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "data", "campus-geo.json");

const KX = Math.cos((ORIGIN.lat * Math.PI) / 180) * 111320;
const KY = 110574;
const project = (lat, lon) => [(lon - ORIGIN.lon) * KX, (ORIGIN.lat - lat) * KY];
const r1 = (n) => Math.round(n * 10) / 10;
const rp = (pts) => pts.map(([x, y]) => [r1(x), r1(y)]);

async function getOsm() {
  const file = process.argv[2];
  if (file) return JSON.parse(await readFile(file, "utf8"));
  const url = `https://api.openstreetmap.org/api/0.6/map.json?bbox=${BBOX.west},${BBOX.south},${BBOX.east},${BBOX.north}`;
  const res = await fetch(url, { headers: { "User-Agent": "esummit-campus-map-build/1.0", Accept: "application/json" } });
  if (!res.ok) throw new Error(`OSM API ${res.status}`);
  return res.json();
}

const osm = await getOsm();
const nodes = new Map();
const ways = new Map();
const rels = [];
for (const e of osm.elements) {
  if (e.type === "node") nodes.set(e.id, e);
  else if (e.type === "way") ways.set(e.id, e);
  else if (e.type === "relation") rels.push(e);
}

const inBox = (n) => n.lat >= BBOX.south && n.lat <= BBOX.north && n.lon >= BBOX.west && n.lon <= BBOX.east;
const wayNodes = (w) => w.nodes.map((id) => nodes.get(id)).filter(Boolean);
const wayPts = (w) => wayNodes(w).map((n) => project(n.lat, n.lon));
const touchesBox = (w) => wayNodes(w).some(inBox);

/** Drop the repeated closing point of a ring. */
const openRing = (pts) => {
  const [a, b] = [pts[0], pts[pts.length - 1]];
  return a[0] === b[0] && a[1] === b[1] ? pts.slice(0, -1) : pts;
};

function joinRings(segments) {
  const segs = segments.filter((s) => s.length).map((s) => [...s]);
  const rings = [];
  while (segs.length) {
    let ring = segs.shift();
    let changed = true;
    while (ring[0] !== ring[ring.length - 1] && changed) {
      changed = false;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i];
        const end = ring[ring.length - 1];
        if (s[0] === end) ring = ring.concat(s.slice(1));
        else if (s[s.length - 1] === end) ring = ring.concat([...s].reverse().slice(1));
        else if (s[s.length - 1] === ring[0]) ring = s.slice(0, -1).concat(ring);
        else if (s[0] === ring[0]) ring = [...s].reverse().slice(0, -1).concat(ring);
        else continue;
        segs.splice(i, 1);
        changed = true;
        break;
      }
    }
    rings.push(ring);
  }
  return rings;
}

const ringPts = (ids) => openRing(ids.map((id) => nodes.get(id)).filter(Boolean).map((n) => project(n.lat, n.lon)));
const area = (pts) => {
  let a = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    a += x1 * y2 - x2 * y1;
  }
  return Math.abs(a / 2);
};
const centroid = (pts) => {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i];
    const [x2, y2] = pts[(i + 1) % pts.length];
    const f = x1 * y2 - x2 * y1;
    a += f; cx += (x1 + x2) * f; cy += (y1 + y2) * f;
  }
  if (Math.abs(a) < 1e-6) {
    const n = pts.length;
    return [pts.reduce((s, p) => s + p[0], 0) / n, pts.reduce((s, p) => s + p[1], 0) / n];
  }
  return [cx / (3 * a), cy / (3 * a)];
};

const isGreen = (t) =>
  ["park", "pitch", "garden", "golf_course", "sports_centre"].includes(t.leisure) && !t.building ||
  ["recreation_ground", "grass", "forest", "meadow", "village_green"].includes(t.landuse) ||
  ["wood", "scrub", "grassland"].includes(t.natural);
const greenKind = (t) =>
  t.natural === "wood" || t.natural === "scrub" || t.landuse === "forest"
    ? "wood"
    : t.leisure === "pitch" || t.leisure === "sports_centre"
      ? "pitch"
      : t.landuse === "recreation_ground"
        ? "ground"
        : "lawn";
const isWater = (t) => t.natural === "water" || t.landuse === "reservoir" || t.water;

/** Estimated height in metres. OSM only tags a couple of campus buildings with levels. */
const HEIGHT_OVERRIDES = {
  r5373892: 20, // Main Building — the campus landmark
  w317325970: 16, // G.P. Birla Auditorium
};
function heightOf(id, t, a) {
  if (HEIGHT_OVERRIDES[id]) return HEIGHT_OVERRIDES[id];
  if (t.height && !Number.isNaN(parseFloat(t.height))) return parseFloat(t.height);
  if (t["building:levels"]) return Math.max(+t["building:levels"] * 3.6 + 1, 5);
  const name = t.name || "";
  if (/hostel/i.test(name)) return 15;
  if (/guest house/i.test(name)) return 10;
  if (/lecture hall|department|engineering|management|research|pharma/i.test(name)) return 13;
  if (/dhaba|canteen|xerox|mandir|shed|pahan|rasoi|bank|music|arts|club|range|transport|fabrication|manufacturing|coy/i.test(name)) return 5;
  if (a < 120) return 4;
  if (a < 400) return 7;
  const seed = Number(String(id).replace(/\D/g, "")) % 3;
  return 9 + seed * 3;
}

const out = {
  attribution: "© OpenStreetMap contributors (ODbL)",
  origin: ORIGIN,
  bounds: [0, 0, 0, 0],
  boundary: [],
  buildings: [],
  green: [],
  water: [],
  rivers: [],
  roads: [],
  rail: [],
  places: [],
  trees: [],
};

// Areas from relations (multipolygons)
const relWays = new Set();
for (const r of rels) {
  const t = r.tags || {};
  const kind = t.building ? "building" : isWater(t) ? "water" : isGreen(t) ? "green" : null;
  if (!kind) continue;
  const outer = [], inner = [];
  for (const m of r.members) {
    if (m.type !== "way" || !ways.has(m.ref)) continue;
    relWays.add(m.ref);
    (m.role === "inner" ? inner : outer).push(ways.get(m.ref).nodes);
  }
  const outerRings = joinRings(outer).map(ringPts).filter((p) => p.length > 2);
  if (!outerRings.length) continue;
  const innerRings = joinRings(inner).map(ringPts).filter((p) => p.length > 2);
  // Keep it simple: one outer ring (the largest) with its holes.
  const main = outerRings.sort((a, b) => area(b) - area(a))[0];
  const rings = [main, ...innerRings].map(rp);
  const [cx, cy] = centroid(main);
  const id = `r${r.id}`;
  if (kind === "building") out.buildings.push({ id, name: t.name, c: [r1(cx), r1(cy)], h: heightOf(id, t, area(main)), rings });
  else if (kind === "green") out.green.push({ id, name: t.name, c: [r1(cx), r1(cy)], kind: greenKind(t), rings });
  else out.water.push({ id, name: t.name, rings });
}

// Ways
for (const w of ways.values()) {
  const t = w.tags || {};
  if (!touchesBox(w)) continue;
  const pts = wayPts(w);
  if (pts.length < 2) continue;
  const closed = w.nodes[0] === w.nodes[w.nodes.length - 1];
  const id = `w${w.id}`;

  if (w.id === CAMPUS_WAY) {
    out.boundary = rp(openRing(pts));
    continue;
  }
  if (relWays.has(w.id) && !t.highway) continue;

  if (t.building && closed) {
    const ring = openRing(pts);
    const [cx, cy] = centroid(ring);
    out.buildings.push({ id, name: t.name, c: [r1(cx), r1(cy)], h: heightOf(id, t, area(ring)), rings: [rp(ring)] });
  } else if (closed && isWater(t)) {
    out.water.push({ id, name: t.name, rings: [rp(openRing(pts))] });
  } else if (t.waterway) {
    out.rivers.push(rp(pts));
  } else if (closed && isGreen(t)) {
    const ring = openRing(pts);
    const [cx, cy] = centroid(ring);
    out.green.push({ id, name: t.name, c: [r1(cx), r1(cy)], kind: greenKind(t), rings: [rp(ring)] });
  } else if (t.railway === "rail") {
    out.rail.push(rp(pts));
  } else if (t.highway) {
    const hw = t.highway;
    const cls = ["trunk", "primary", "secondary", "motorway"].includes(hw)
      ? "major"
      : ["track", "footway", "path", "steps", "pedestrian", "cycleway"].includes(hw)
        ? "path"
        : "street";
    out.roads.push({ id, cls, pts: rp(pts), name: t.name });
  }

  if (t.name && !t.highway && !t.waterway && !t.railway && t.name !== "Birla Institute of Technology") {
    const [cx, cy] = centroid(openRing(pts));
    out.places.push({ name: t.name, c: [r1(cx), r1(cy)] });
  }
}
for (const r of rels) {
  const t = r.tags || {};
  if (t.building && t.name && t.name !== "Birla Institute of Technology") {
    const b = out.buildings.find((x) => x.id === `r${r.id}`);
    if (b) out.places.push({ name: t.name, c: b.c });
  }
}

const [x0, y0] = project(BBOX.north, BBOX.west);
const [x1, y1] = project(BBOX.south, BBOX.east);
out.bounds = [r1(x0), r1(y0), r1(x1 - x0), r1(y1 - y0)];

// ------------------------------------------------------------------ trees
// The campus is heavily wooded but OSM maps very little of it, so scatter
// trees over open ground: dense in woods, lighter across campus, sparse outside.
function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = rng(2027);

const inRing = ([x, y], ring) => {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
};
const bboxOf = (ring, pad = 0) => {
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
};
const inBbox = ([x, y], b) => x >= b[0] && y >= b[1] && x <= b[2] && y <= b[3];
const segDist = ([px, py], [ax, ay], [bx, by]) => {
  const dx = bx - ax, dy = by - ay;
  const l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
};

// Spatial hash of road / river segments with the clearance each needs.
const CELL = 40;
const segGrid = new Map();
const addLine = (pts, clear) => {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const [minX, minY, maxX, maxY] = bboxOf([a, b], clear);
    for (let gx = Math.floor(minX / CELL); gx <= Math.floor(maxX / CELL); gx++)
      for (let gy = Math.floor(minY / CELL); gy <= Math.floor(maxY / CELL); gy++) {
        const k = `${gx},${gy}`;
        if (!segGrid.has(k)) segGrid.set(k, []);
        segGrid.get(k).push([a, b, clear]);
      }
  }
};
for (const r of out.roads) addLine(r.pts, r.cls === "major" ? 9 : r.cls === "street" ? 6.5 : 3);
for (const r of out.rivers) addLine(r, 12);
for (const r of out.rail) addLine(r, 6);
const nearLine = (p) =>
  (segGrid.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`) ?? []).some(([a, b, clear]) => segDist(p, a, b) < clear);

const blockers = [
  ...out.buildings.map((b) => ({ ring: b.rings[0], bb: bboxOf(b.rings[0], 4), pad: 4 })),
  ...out.water.map((w) => ({ ring: w.rings[0], bb: bboxOf(w.rings[0], 3), pad: 3 })),
  ...out.green.filter((g) => g.kind !== "wood").map((g) => ({ ring: g.rings[0], bb: bboxOf(g.rings[0], 0), pad: 0 })),
];
const blocked = (p) =>
  blockers.some(({ ring, bb, pad }) => {
    if (!inBbox(p, bb)) return false;
    if (inRing(p, ring)) return true;
    for (let i = 0; i < ring.length; i++) if (segDist(p, ring[i], ring[(i + 1) % ring.length]) < pad) return true;
    return false;
  });
const woods = out.green.filter((g) => g.kind === "wood").map((g) => ({ ring: g.rings[0], bb: bboxOf(g.rings[0]) }));
const campusBb = bboxOf(out.boundary);

const STEP = 15;
for (let x = out.bounds[0]; x < out.bounds[0] + out.bounds[2]; x += STEP) {
  for (let y = out.bounds[1]; y < out.bounds[1] + out.bounds[3]; y += STEP) {
    const p = [x + (rand() - 0.5) * STEP * 0.9, y + (rand() - 0.5) * STEP * 0.9];
    const wood = woods.some((w) => inBbox(p, w.bb) && inRing(p, w.ring));
    const campus = inBbox(p, campusBb) && inRing(p, out.boundary);
    const keep = wood ? 0.85 : campus ? 0.3 : 0.07;
    if (rand() > keep) continue;
    if (nearLine(p) || blocked(p)) continue;
    out.trees.push(Math.round(p[0]), Math.round(p[1]));
  }
}

await writeFile(OUT, JSON.stringify(out));
console.log(
  `campus-geo.json: ${out.buildings.length} buildings, ${out.roads.length} roads, ${out.green.length} green, ` +
    `${out.water.length} water, ${out.trees.length / 2} trees`,
);
