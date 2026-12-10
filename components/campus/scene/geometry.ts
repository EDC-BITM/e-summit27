import * as THREE from "three";
import type { Pt } from "@/lib/campus/types";

/*
 * Map data is in metres with x east and y south. The scene uses three.js's
 * Y-up convention: world X = x, world Z = y, world Y = height.
 */

/** Shape in the XY plane that lands on the ground after `rotateX(-π/2)`. */
function shape(rings: Pt[][]) {
  const v = (p: Pt) => new THREE.Vector2(p[0], -p[1]);
  const s = new THREE.Shape(rings[0].map(v));
  for (const hole of rings.slice(1)) s.holes.push(new THREE.Path(hole.map(v)));
  return s;
}

export function extruded(rings: Pt[][], height: number) {
  const g = new THREE.ExtrudeGeometry(shape(rings), { depth: height, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(-Math.PI / 2);
  return g;
}

export function flat(rings: Pt[][], y: number) {
  const g = new THREE.ShapeGeometry(shape(rings), 1);
  g.rotateX(-Math.PI / 2);
  g.translate(0, y, 0);
  return g;
}

/**
 * Flat strip along a polyline. uv.x = metres along the line, uv.y = 0..1
 * across. Corners are mitred (and capped so sharp turns don't spike).
 */
export function ribbon(pts: Pt[], width: number, y: number, closed = false) {
  const line = dedupe(closed ? [...pts, pts[0]] : pts);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  if (line.length < 2) return new THREE.BufferGeometry();
  const half = width / 2;
  let dist = 0;
  for (let i = 0; i < line.length; i++) {
    const p = line[i];
    const prev = line[Math.max(i - 1, 0)];
    const next = line[Math.min(i + 1, line.length - 1)];
    const d0 = norm([p[0] - prev[0], p[1] - prev[1]]);
    const d1 = norm([next[0] - p[0], next[1] - p[1]]);
    const t = norm(i === 0 ? d1 : i === line.length - 1 ? d0 : [d0[0] + d1[0], d0[1] + d1[1]]);
    const nrm: Pt = [-t[1], t[0]];
    const ref = i === 0 ? d1 : d0;
    const miter = half / Math.max(Math.abs(nrm[0] * -ref[1] + nrm[1] * ref[0]), 0.4);
    if (i > 0) dist += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
    pos.push(p[0] + nrm[0] * miter, y, p[1] + nrm[1] * miter, p[0] - nrm[0] * miter, y, p[1] - nrm[1] * miter);
    uv.push(dist, 0, dist, 1);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setIndex(idx);
  return g;
}

function norm([x, y]: Pt): Pt {
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
}

function dedupe(pts: Pt[]) {
  return pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.05);
}

/** Polyline with cumulative lengths, for moving things along roads. */
export type Track = { pts: Pt[]; cum: number[]; length: number };

export function track(pts: Pt[]): Track {
  const line = dedupe(pts);
  const cum = [0];
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  return { pts: line, cum, length: cum[cum.length - 1] };
}

/** Position and unit direction at distance s along a track. */
export function sample(t: Track, s: number, out: { x: number; y: number; dx: number; dy: number }) {
  let i = 1;
  while (i < t.cum.length - 1 && t.cum[i] < s) i++;
  const a = t.pts[i - 1];
  const b = t.pts[i];
  const seg = t.cum[i] - t.cum[i - 1] || 1;
  const k = Math.min(Math.max((s - t.cum[i - 1]) / seg, 0), 1);
  out.dx = (b[0] - a[0]) / seg;
  out.dy = (b[1] - a[1]) / seg;
  out.x = a[0] + (b[0] - a[0]) * k;
  out.y = a[1] + (b[1] - a[1]) * k;
  return out;
}

/** Deterministic 0..1 noise from an integer. */
export function rand01(i: number) {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}
