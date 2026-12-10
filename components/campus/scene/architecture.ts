import * as THREE from "three";
import type { CampusGeo, Pt } from "@/lib/campus/types";
import { extruded, flat, rand01 } from "./geometry";

/*
 * Procedural architecture: turns an OpenStreetMap footprint + estimated
 * height into a building with real geometry, in the way city-builder games
 * assemble facades from modules. Each wall is split into floors and bays;
 * every bay gets a framed window with a sill, a grille and a concrete
 * chajja (sunshade) above it, like most Indian institutional buildings.
 * Floor bands, pilasters, a plinth, roof parapets, stair rooms and black
 * water tanks finish it off.
 *
 * Coordinates: map x = world X, map y = world Z, height = world Y.
 */

export const FLOOR_H = 3.6;
const PLINTH = 0.6;

type V3 = [number, number, number];
type Building = CampusGeo["buildings"][number];

export type BuildingKind = "landmark" | "academic" | "hostel" | "auditorium" | "guest" | "small" | "shed";

export type BuildingInfo = {
  index: number;
  id: string;
  name?: string;
  kind: BuildingKind;
  floors: number;
  /** Roof height in metres (without parapet). */
  height: number;
  area: number;
  center: THREE.Vector3;
  radius: number;
};

export type BuiltBuilding = {
  info: BuildingInfo;
  /** Opaque parts, vertex coloured. */
  body: THREE.BufferGeometry;
  /** Window panes, with an `aLit` attribute for night lighting. */
  glass: THREE.BufferGeometry;
  /** Simple hull used for picking. */
  proxy: THREE.BufferGeometry;
};

const C = (hex: string) => new THREE.Color(hex);

type Style = {
  wall: THREE.Color;
  trim: THREE.Color;
  accent: THREE.Color;
  plinth: THREE.Color;
  roof: THREE.Color;
  frame: THREE.Color;
  bay: number;
  winW: number;
  winH: number;
  pilasterEvery: number;
  ac: number;
};

function pick<T>(list: T[], r: number) {
  return list[Math.floor(r * list.length) % list.length];
}

function kindOf(b: Building): BuildingKind {
  const n = b.name ?? "";
  if (b.id === "r5373892") return "landmark";
  if (/hostel/i.test(n)) return "hostel";
  if (/auditorium|theatre/i.test(n)) return "auditorium";
  if (/guest house/i.test(n)) return "guest";
  if (/shed|range|bay|garage|transport|workshop|coy|ncc/i.test(n) || b.h <= 5) return "shed";
  if (b.h <= 7) return "small";
  return "academic";
}

function styleOf(kind: BuildingKind, seed: number): Style {
  const r = (k: number) => rand01(seed * 31 + k);
  const frames = [C("#efebe2"), C("#3d4246"), C("#5e7c69")];
  const roofs = [C("#87827a"), C("#7b766e"), C("#7a4c3e"), C("#918b80")];
  const base: Style = {
    wall: C("#e6dcc6"),
    trim: C("#f3efe6"),
    accent: C("#b05d3e"),
    plinth: C("#7e6a5c"),
    roof: pick(roofs, r(1)),
    frame: pick(frames, r(2)),
    bay: 3.6,
    winW: 2.0,
    winH: 1.7,
    pilasterEvery: 2,
    ac: 0.08,
  };
  switch (kind) {
    case "landmark":
      return { ...base, wall: C("#e5cb98"), trim: C("#a9532f"), accent: C("#b4603f"), frame: C("#efebe2"), bay: 3.8, winW: 2.3, winH: 1.9, pilasterEvery: 1, ac: 0.05 };
    case "academic":
      return { ...base, wall: pick([C("#e2cb9f"), C("#dbbd8e"), C("#d3c6ad"), C("#e3c59c")], r(3)), accent: pick([C("#b05d3e"), C("#c9b48c"), C("#8f877d")], r(4)) };
    case "hostel":
      return {
        ...base,
        wall: pick([C("#e4c584"), C("#e6cc97"), C("#ecd39a"), C("#d8bb84")], r(3)),
        accent: C("#d0bd92"),
        bay: 3.1,
        winW: 1.3,
        winH: 1.45,
        pilasterEvery: 3,
        ac: 0.02,
      };
    case "guest":
      return { ...base, wall: C("#ebe5d8"), trim: C("#8f7f6c"), accent: C("#8a7b6c"), frame: C("#3d4246"), winW: 1.8, winH: 1.6 };
    case "auditorium":
      return { ...base, wall: C("#c9bba6"), trim: C("#ece6da"), accent: C("#9c4c32"), bay: 4.2, pilasterEvery: 1 };
    case "small":
      return {
        ...base,
        wall: pick([C("#e2cfae"), C("#e2b897"), C("#c7d1b3"), C("#e6cc85"), C("#d2c8b8")], r(3)),
        bay: 3.4,
        winW: 1.2,
        winH: 1.3,
        pilasterEvery: 0,
        ac: 0.12,
      };
    case "shed":
      return { ...base, wall: pick([C("#a2604a"), C("#b7a58c"), C("#c9c1b2")], r(3)), roof: pick([C("#7d8a93"), C("#8c4b38"), C("#6f7f73")], r(5)), bay: 4, winW: 1.2, winH: 0.9, pilasterEvery: 0, ac: 0 };
  }
}

// ---------------------------------------------------------------- mesh builder

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Accumulates flat-shaded, vertex-coloured triangles. */
export class Builder {
  pos: number[] = [];
  nrm: number[] = [];
  col: number[] = [];
  lit: number[] = [];

  /** Triangle facing roughly `hint` (it is flipped if needed). */
  tri(a: V3, b: V3, c: V3, hint: V3, color: THREE.Color, lit = 0) {
    let n = cross(sub(b, a), sub(c, a));
    if (dot(n, hint) < 0) {
      [b, c] = [c, b];
      n = [-n[0], -n[1], -n[2]];
    }
    n = unit(n);
    for (const p of [a, b, c]) {
      this.pos.push(p[0], p[1], p[2]);
      this.nrm.push(n[0], n[1], n[2]);
      this.col.push(color.r, color.g, color.b);
      this.lit.push(lit);
    }
  }

  quad(a: V3, b: V3, c: V3, d: V3, hint: V3, color: THREE.Color, lit = 0) {
    this.tri(a, b, c, hint, color, lit);
    this.tri(a, c, d, hint, color, lit);
  }

  /** Vertical cylinder (tanks, columns) with a top cap. */
  cylinder(x: number, z: number, y0: number, h: number, r: number, segs: number, color: THREE.Color, top = color) {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0: V3 = [x + Math.cos(a0) * r, y0, z + Math.sin(a0) * r];
      const p1: V3 = [x + Math.cos(a1) * r, y0, z + Math.sin(a1) * r];
      const mid = (a0 + a1) / 2;
      const out: V3 = [Math.cos(mid), 0, Math.sin(mid)];
      this.quad(p0, p1, [p1[0], y0 + h, p1[2]], [p0[0], y0 + h, p0[2]], out, color);
      this.tri([x, y0 + h, z], [p0[0], y0 + h, p0[2]], [p1[0], y0 + h, p1[2]], [0, 1, 0], top);
    }
  }

  append(g: THREE.BufferGeometry, color: THREE.Color, hint: V3) {
    const src = g.index ? g.toNonIndexed() : g;
    const p = src.getAttribute("position");
    for (let i = 0; i < p.count; i += 3) {
      const v = (k: number): V3 => [p.getX(k), p.getY(k), p.getZ(k)];
      this.tri(v(i), v(i + 1), v(i + 2), hint, color);
    }
  }

  geometry(withLit = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nrm, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    if (withLit) g.setAttribute("aLit", new THREE.Float32BufferAttribute(this.lit, 1));
    return g;
  }
}

/** Local frame on a wall: u along the wall, y up, d out of the wall. */
export class WallFrame {
  constructor(
    private ox: number,
    private oz: number,
    readonly t: [number, number],
    readonly n: [number, number],
  ) {}

  P(u: number, y: number, d: number): V3 {
    return [this.ox + this.t[0] * u + this.n[0] * d, y, this.oz + this.t[1] * u + this.n[1] * d];
  }

  get out(): V3 {
    return [this.n[0], 0, this.n[1]];
  }

  /**
   * Box in wall space. `faces`: F front (out), B back, T top, D down,
   * L start end, R far end. Hidden faces are skipped to save triangles.
   */
  box(b: Builder, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, color: THREE.Color, faces = "FTDLR") {
    const P = (u: number, y: number, d: number) => this.P(u, y, d);
    const t: V3 = [this.t[0], 0, this.t[1]];
    const n = this.out;
    if (faces.includes("F")) b.quad(P(u0, y0, d1), P(u1, y0, d1), P(u1, y1, d1), P(u0, y1, d1), n, color);
    if (faces.includes("B")) b.quad(P(u0, y0, d0), P(u1, y0, d0), P(u1, y1, d0), P(u0, y1, d0), [-n[0], 0, -n[2]], color);
    if (faces.includes("T")) b.quad(P(u0, y1, d0), P(u1, y1, d0), P(u1, y1, d1), P(u0, y1, d1), [0, 1, 0], color);
    if (faces.includes("D")) b.quad(P(u0, y0, d0), P(u1, y0, d0), P(u1, y0, d1), P(u0, y0, d1), [0, -1, 0], color);
    if (faces.includes("L")) b.quad(P(u0, y0, d0), P(u0, y0, d1), P(u0, y1, d1), P(u0, y1, d0), [-t[0], 0, -t[2]], color);
    if (faces.includes("R")) b.quad(P(u1, y0, d0), P(u1, y0, d1), P(u1, y1, d1), P(u1, y1, d0), t, color);
  }
}

// ---------------------------------------------------------------- footprint helpers

export function inRing(x: number, y: number, ring: Pt[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const inFootprint = (x: number, y: number, rings: Pt[][]) => inRing(x, y, rings[0]) && !rings.slice(1).some((h) => inRing(x, y, h));

function distToEdges(x: number, y: number, rings: Pt[][]) {
  let best = Infinity;
  for (const ring of rings)
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const k = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      best = Math.min(best, Math.hypot(x - a[0] - dx * k, y - a[1] - dy * k));
    }
  return best;
}

function areaOf(ring: Pt[]) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const p = ring[i];
    const q = ring[(i + 1) % ring.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a) / 2;
}

type Edge = { ring: number; a: Pt; L: number; f: WallFrame };

function edgesOf(rings: Pt[][]) {
  const out: Edge[] = [];
  rings.forEach((ring, ri) => {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 0.4) continue;
      const t: [number, number] = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      let n: [number, number] = [t[1], -t[0]];
      const mx = (a[0] + b[0]) / 2;
      const my = (a[1] + b[1]) / 2;
      if (inFootprint(mx + n[0] * 0.3, my + n[1] * 0.3, rings)) n = [-n[0], -n[1]];
      out.push({ ring: ri, a, L, f: new WallFrame(a[0], a[1], t, n) });
    }
  });
  return out;
}

// ---------------------------------------------------------------- the building

export function buildBuilding(b: Building, index: number): BuiltBuilding | null {
  if (b.rings[0].length < 3) return null;
  const kind = kindOf(b);
  const seed = index + 1;
  const r = (k: number) => rand01(seed * 131 + k);
  const s = styleOf(kind, seed);
  const area = areaOf(b.rings[0]) - b.rings.slice(1).reduce((t, h) => t + areaOf(h), 0);

  const floors = kind === "auditorium" ? 3 : kind === "shed" ? 1 : Math.max(1, Math.round(b.h / FLOOR_H - 0.15));
  const FH = kind === "auditorium" ? b.h / 3 : kind === "shed" ? 4.2 : FLOOR_H;
  const H = PLINTH + floors * FH;
  const gable = kind === "shed" && b.rings.length === 1 && b.rings[0].length <= 6;

  const body = new Builder();
  const glass = new Builder();
  const edges = edgesOf(b.rings);
  const wallTint = s.wall.clone().multiplyScalar(0.92 + r(7) * 0.12);

  // entrance on the longest outside wall
  const main = edges.filter((e) => e.ring === 0).reduce((m, e) => (e.L > m.L ? e : m), edges[0]);

  edges.forEach((e, ei) => {
    const { f, L } = e;
    // wall, plinth and cornice
    body.quad(f.P(0, 0, 0), f.P(L, 0, 0), f.P(L, H, 0), f.P(0, H, 0), f.out, wallTint);
    f.box(body, 0, L, 0, PLINTH, 0, 0.12, s.plinth, "FT");
    if (!gable) {
      f.box(body, -0.1, L + 0.1, H - 0.45, H, 0, 0.22, s.trim, "FDT");
      // parapet + coping
      f.box(body, 0, L, H, H + 1.0, -0.22, 0.02, wallTint, "FBT");
      f.box(body, -0.05, L + 0.05, H + 1.0, H + 1.12, -0.28, 0.08, s.trim, "FTDB");
    }

    // floor bands
    for (let k = 1; k < floors; k++) {
      const y = PLINTH + k * FH;
      f.box(body, 0, L, y - 0.14, y + 0.1, 0, 0.1, s.trim, "FTD");
    }

    // corner pilasters
    if (s.pilasterEvery) {
      f.box(body, 0, Math.min(0.45, L / 2), 0, H - 0.45, 0, 0.14, s.accent, "FR");
      f.box(body, Math.max(L - 0.45, L / 2), L, 0, H - 0.45, 0, 0.14, s.accent, "FL");
    }

    const bays = Math.floor((L - 0.9) / s.bay);
    if (bays < 1) return;
    const bay = (L - 0.9) / bays;
    const m0 = 0.45;

    // pilasters between bays
    if (s.pilasterEvery)
      for (let j = s.pilasterEvery; j < bays; j += s.pilasterEvery) {
        const u = m0 + j * bay;
        f.box(body, u - 0.22, u + 0.22, PLINTH, H - 0.45, 0, 0.16, s.accent, "FLR");
      }

    const doorBay = e === main && kind !== "shed" ? Math.floor(bays / 2) : -1;

    for (let fl = 0; fl < floors; fl++) {
      const yBase = PLINTH + fl * FH;
      for (let j = 0; j < bays; j++) {
        const c = m0 + (j + 0.5) * bay;
        const wr = rand01(seed * 977 + ei * 61 + fl * 17 + j);

        if (fl === 0 && j === doorBay) {
          entrance(body, glass, f, c, yBase, FH, s, kind);
          continue;
        }
        if (kind === "auditorium" && fl > 0) {
          // tall blank panels with fins instead of windows
          f.box(body, c - bay / 2 + 0.3, c + bay / 2 - 0.3, yBase + 0.3, yBase + FH - 0.3, 0, 0.05, s.accent, "F");
          continue;
        }

        const w = Math.min(s.winW, bay - 0.7);
        const hgt = s.winH;
        const sill = kind === "shed" ? yBase + FH - 1.6 : yBase + 0.95;
        const top = sill + hgt;
        const u0 = c - w / 2;
        const u1 = c + w / 2;

        // glass, set just in front of the wall
        const curtain = wr < 0.18 ? C(pick(["#8fa3b3", "#c9b99a", "#9a8f7e", "#6f8a99"], wr * 40)) : C(pick(["#25313a", "#2c3a42", "#1f2a31", "#33424a"], wr * 50));
        glass.quad(f.P(u0, sill, 0.03), f.P(u1, sill, 0.03), f.P(u1, top, 0.03), f.P(u0, top, 0.03), f.out, curtain, wr < 0.42 ? 1 : 0);

        // frame, grille, sill
        f.box(body, u0 - 0.08, u0, sill, top, 0, 0.1, s.frame, "FR");
        f.box(body, u1, u1 + 0.08, sill, top, 0, 0.1, s.frame, "FL");
        f.box(body, u0 - 0.08, u1 + 0.08, top, top + 0.08, 0, 0.1, s.frame, "FD");
        f.box(body, u0 - 0.16, u1 + 0.16, sill - 0.09, sill, 0, 0.17, s.trim, "FTLR");
        f.box(body, c - 0.025, c + 0.025, sill, top, 0.03, 0.07, s.frame, "F");
        f.box(body, u0, u1, sill + hgt * 0.66 - 0.025, sill + hgt * 0.66 + 0.025, 0.03, 0.07, s.frame, "F");

        // chajja (sunshade slab)
        if (kind !== "shed") f.box(body, u0 - 0.35, u1 + 0.35, top + 0.14, top + 0.24, 0, 0.6, s.trim, "FTDLR");

        // the odd split AC unit hanging under a window
        if (wr > 1 - s.ac) {
          const au = wr > 1 - s.ac / 2 ? u1 + 0.25 : u0 - 1.05;
          f.box(body, au, au + 0.8, sill - 0.8, sill - 0.2, 0, 0.3, C("#e9e9e4"), "FTLRD");
        }
      }
    }
  });

  // roof
  if (gable) gableRoof(body, b.rings[0], H, s, r(9));
  else {
    body.append(flat(b.rings, H + 0.02), s.roof.clone().multiplyScalar(0.9 + r(8) * 0.15), [0, 1, 0]);
    rooftop(body, b.rings, H, area, floors, s, seed, kind);
  }

  const bodyGeo = body.geometry();
  const glassGeo = glass.geometry(true);
  bodyGeo.computeBoundingSphere();
  const sphere = bodyGeo.boundingSphere ?? new THREE.Sphere();
  let proxy: THREE.BufferGeometry;
  try {
    proxy = extruded(b.rings, H + 1.1);
  } catch {
    proxy = bodyGeo;
  }

  return {
    info: {
      index,
      id: b.id,
      name: b.name,
      kind,
      floors,
      height: H,
      area,
      center: new THREE.Vector3(b.c[0], H / 2, b.c[1]),
      radius: sphere.radius,
    },
    body: bodyGeo,
    glass: glassGeo,
    proxy,
  };

  function entrance(bd: Builder, gl: Builder, f: WallFrame, c: number, y: number, fh: number, st: Style, k: BuildingKind) {
    const w = k === "landmark" || k === "auditorium" ? 3.2 : 1.8;
    const top = y + Math.min(2.7, fh - 0.4);
    gl.quad(f.P(c - w / 2, y, 0.03), f.P(c + w / 2, y, 0.03), f.P(c + w / 2, top, 0.03), f.P(c - w / 2, top, 0.03), f.out, C("#3a2c22"), 1);
    f.box(bd, c - w / 2 - 0.12, c - w / 2, y, top, 0, 0.12, st.frame, "FR");
    f.box(bd, c + w / 2, c + w / 2 + 0.12, y, top, 0, 0.12, st.frame, "FL");
    // steps
    f.box(bd, c - w / 2 - 1, c + w / 2 + 1, 0, PLINTH * 0.5, 0, 1.6, C("#b9b3a8"), "FTLR");
    f.box(bd, c - w / 2 - 1, c + w / 2 + 1, PLINTH * 0.5, PLINTH, 0, 0.8, C("#b9b3a8"), "FTLR");
    // porch canopy on columns
    const pw = w / 2 + 1.6;
    const depth = k === "landmark" ? 5 : 3.2;
    const cy = y + fh - 0.2;
    f.box(bd, c - pw, c + pw, cy - 0.3, cy, 0, depth, st.trim, "FTDLR");
    for (const side of [-1, 1]) {
      const u = c + side * (pw - 0.35);
      f.box(bd, u - 0.2, u + 0.2, 0, cy - 0.3, depth - 0.6, depth - 0.2, st.accent, "FLRB");
    }
  }
}

function rooftop(b: Builder, rings: Pt[][], H: number, area: number, floors: number, s: Style, seed: number, kind: BuildingKind) {
  const r = (k: number) => rand01(seed * 733 + k);
  const ring = rings[0];
  const xs = ring.map((p) => p[0]);
  const ys = ring.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const spot = (k: number, margin: number): Pt | null => {
    for (let tries = 0; tries < 24; tries++) {
      const x = x0 + r(k * 50 + tries) * (x1 - x0);
      const y = y0 + r(k * 50 + tries + 25) * (y1 - y0);
      if (inFootprint(x, y, rings) && distToEdges(x, y, rings) > margin) return [x, y];
    }
    return null;
  };

  // stair room ("mumty") with a door
  if (floors >= 2 && area > 180) {
    const p = spot(1, 3.2);
    if (p) {
      const [ex] = edgesOf(rings);
      const f = new WallFrame(p[0], p[1], ex.f.t, ex.f.n);
      f.box(b, -1.8, 1.8, H, H + 2.9, -2.4, 2.4, s.wall, "FBLR");
      f.box(b, -2, 2, H + 2.9, H + 3.05, -2.6, 2.6, s.roof, "FBLRT");
      f.box(b, -0.5, 0.5, H, H + 2.1, 2.4, 2.42, C("#4a3b30"), "F");
    }
  }

  // black plastic water tanks, the skyline of every Indian campus
  if (kind === "shed") return;
  const tanks = Math.max(1, Math.min(8, Math.round(area / 450)));
  const black = C("#1c1e20");
  for (let i = 0; i < tanks; i++) {
    const p = spot(10 + i, 1.8);
    if (!p) continue;
    const big = r(200 + i) > 0.5;
    const rad = big ? 0.95 : 0.7;
    b.cylinder(p[0], p[1], H, 0.35, rad + 0.25, 4, C("#8d877d"));
    b.cylinder(p[0], p[1], H + 0.35, big ? 1.7 : 1.3, rad, 12, black, C("#2a2d30"));
  }

  // solar panels on some big roofs
  if (area > 900 && r(300) > 0.4) {
    const [e] = edgesOf(rings);
    for (let i = 0; i < 6; i++) {
      const p = spot(40 + i, 3);
      if (!p) continue;
      const f = new WallFrame(p[0], p[1], e.f.t, e.f.n);
      const panel = C("#1d2d4a");
      b.quad(f.P(-2, H + 0.3, -0.8), f.P(2, H + 0.3, -0.8), f.P(2, H + 1.1, 0.8), f.P(-2, H + 1.1, 0.8), [0, 1, 0], panel);
    }
  }
}

function gableRoof(b: Builder, ring: Pt[], H: number, s: Style, r: number) {
  // oriented rectangle from the longest edge
  let best = 0;
  let t: Pt = [1, 0];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i];
    const c = ring[(i + 1) % ring.length];
    const L = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (L > best) {
      best = L;
      t = [(c[0] - a[0]) / L, (c[1] - a[1]) / L];
    }
  }
  const n: Pt = [-t[1], t[0]];
  const o = ring[0];
  const us = ring.map((p) => (p[0] - o[0]) * t[0] + (p[1] - o[1]) * t[1]);
  const vs = ring.map((p) => (p[0] - o[0]) * n[0] + (p[1] - o[1]) * n[1]);
  const ov = 0.5;
  const [u0, u1] = [Math.min(...us) - ov, Math.max(...us) + ov];
  const [v0, v1] = [Math.min(...vs) - ov, Math.max(...vs) + ov];
  const vm = (v0 + v1) / 2;
  const rise = Math.min(3, (v1 - v0) * 0.22);
  const P = (u: number, v: number, y: number): V3 => [o[0] + t[0] * u + n[0] * v, y, o[1] + t[1] * u + n[1] * v];
  const roof = s.roof.clone().multiplyScalar(0.9 + r * 0.2);
  const eave = H - 0.25;
  b.quad(P(u0, v0, eave), P(u1, v0, eave), P(u1, vm, H + rise), P(u0, vm, H + rise), [-n[0], 1, -n[1]], roof);
  b.quad(P(u0, v1, eave), P(u1, v1, eave), P(u1, vm, H + rise), P(u0, vm, H + rise), [n[0], 1, n[1]], roof);
  // gable ends
  for (const [u, sgn] of [
    [u0 + ov, -1],
    [u1 - ov, 1],
  ] as const)
    b.tri(P(u, v0 + ov, H), P(u, v1 - ov, H), P(u, vm, H + rise - 0.1), [t[0] * sgn, 0, t[1] * sgn], s.wall);
}
