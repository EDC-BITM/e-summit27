import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { CampusGeo, Pt } from "@/lib/campus/types";
import type { PlacedGate } from "../useCampus";
import { Builder, inRing, WallFrame } from "./architecture";
import { rand01, sample, track, type Track } from "./geometry";
import { glowSprite } from "./textures";

/*
 * Set dressing: trees, street lamps, traffic and the campus wall. Everything
 * repeated is GPU-instanced (one draw call per kind), the standard way games
 * render thousands of trees and props.
 */

// ---------------------------------------------------------------- trees

type Blob = [x: number, y: number, z: number, r: number, sy?: number];
type Species = { trunk: [h: number, r: number, color: string]; blobs: Blob[]; leaf: string[] };

const SPECIES: Record<"broad" | "ashoka" | "gulmohar" | "eucalyptus", Species> = {
  // mango / sal / neem: big round canopy
  broad: {
    trunk: [3.4, 0.3, "#5a4636"],
    blobs: [
      [0, 6.2, 0, 2.9],
      [1.7, 5.6, 0.6, 2.1],
      [-1.6, 5.8, -0.7, 2.1],
      [0.3, 7.7, -0.4, 1.9],
      [-0.4, 5.3, 1.7, 1.8],
    ],
    leaf: ["#3d6a28", "#4c7a2c", "#355f26", "#58832f"],
  },
  // Polyalthia (false ashoka): the tall columns that line Indian campus roads
  ashoka: {
    trunk: [2, 0.18, "#4b3b2f"],
    blobs: [
      [0, 3.4, 0, 1.35, 1.5],
      [0, 5.6, 0, 1.15, 1.5],
      [0, 7.6, 0, 0.95, 1.5],
      [0, 9.3, 0, 0.7, 1.4],
      [0, 10.5, 0, 0.42, 1.4],
    ],
    leaf: ["#2b5522", "#2f5d25", "#27501f"],
  },
  // gulmohar: wide umbrella canopy, flame-red in season
  gulmohar: {
    trunk: [3.6, 0.32, "#5d4a3a"],
    blobs: [
      [0, 5.5, 0, 3.7, 0.45],
      [2.3, 5.1, 1, 2.3, 0.5],
      [-2.4, 5.2, -0.8, 2.4, 0.5],
      [0.5, 6.2, -1.7, 2.1, 0.5],
    ],
    leaf: ["#b5492e", "#4f7a2e", "#5a8031", "#a8452c"],
  },
  eucalyptus: {
    trunk: [8.5, 0.22, "#a39a88"],
    blobs: [
      [0.4, 9.6, 0, 1.7, 1.3],
      [-0.6, 11.3, 0.3, 1.35],
      [0.3, 12.7, -0.2, 1.0],
    ],
    leaf: ["#6d8a5a", "#78935f", "#647f52"],
  },
};

function crownGeometry(blobs: Blob[]) {
  const parts: THREE.BufferGeometry[] = [];
  const top = Math.max(...blobs.map((b) => b[1] + b[3] * (b[4] ?? 1)));
  const bottom = Math.min(...blobs.map((b) => b[1] - b[3] * (b[4] ?? 1)));
  const cy = (top + bottom) / 2;
  blobs.forEach(([x, y, z, r, sy = 1], bi) => {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const p = g.getAttribute("position");
    const nrm = new Float32Array(p.count * 3);
    const col = new Float32Array(p.count * 3);
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      // lumpy, but shared vertices move together
      const k = 1 + (rand01(Math.round(v.x * 97) * 7 + Math.round(v.y * 89) * 13 + Math.round(v.z * 83) * 17 + bi * 3) - 0.5) * 0.36;
      v.multiplyScalar(k);
      v.set(x + v.x * r, y + v.y * r * sy, z + v.z * r);
      p.setXYZ(i, v.x, v.y, v.z);
      // "fluffy" normals point away from the crown's centre, a common foliage trick
      n.set(v.x, (v.y - cy) * 0.8, v.z).normalize();
      n.toArray(nrm, i * 3);
      const shade = 0.55 + 0.45 * THREE.MathUtils.smoothstep(v.y, bottom, top);
      col.fill(shade, i * 3, i * 3 + 3);
    }
    g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.deleteAttribute("uv");
    parts.push(g);
  });
  return mergeGeometries(parts);
}

export function buildTrees(geo: CampusGeo, opts: { low: boolean }) {
  const t = geo.trees;
  const n = t.length / 2;
  const groups: Record<keyof typeof SPECIES, number[]> = { broad: [], ashoka: [], gulmohar: [], eucalyptus: [] };
  for (let i = 0; i < n; i++) {
    if (opts.low && i % 2) continue;
    const x = t[i * 2];
    const y = t[i * 2 + 1];
    const inside = geo.boundary.length > 2 && inRing(x, y, geo.boundary);
    const r = rand01(i * 3 + 1);
    const sp = !inside ? (r < 0.85 ? "broad" : "eucalyptus") : r < 0.58 ? "broad" : r < 0.8 ? "ashoka" : r < 0.86 ? "gulmohar" : "eucalyptus";
    groups[sp].push(i);
  }

  const out = new THREE.Group();
  const leafMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const c = new THREE.Color();

  for (const [name, ids] of Object.entries(groups)) {
    if (!ids.length) continue;
    const sp = SPECIES[name as keyof typeof SPECIES];
    const [th, tr, tc] = sp.trunk;
    const trunk = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(tr * 0.7, tr, th + 1, 6, 1, true).translate(0, (th + 1) / 2, 0),
      new THREE.MeshStandardMaterial({ color: tc, roughness: 0.95 }),
      ids.length,
    );
    const crown = new THREE.InstancedMesh(crownGeometry(sp.blobs), leafMat, ids.length);
    ids.forEach((i, k) => {
      const sc = 0.75 + rand01(i + 31) * 0.6;
      p.set(t[i * 2], 0, t[i * 2 + 1]);
      q.setFromAxisAngle(up, rand01(i) * Math.PI * 2);
      s.set(sc, sc * (0.85 + rand01(i + 77) * 0.35), sc);
      m.compose(p, q, s);
      trunk.setMatrixAt(k, m);
      crown.setMatrixAt(k, m);
      c.set(sp.leaf[Math.floor(rand01(i + 5) * sp.leaf.length)]);
      c.offsetHSL((rand01(i + 9) - 0.5) * 0.03, 0, (rand01(i + 11) - 0.5) * 0.06);
      crown.setColorAt(k, c);
    });
    for (const mesh of [trunk, crown]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      out.add(mesh);
    }
  }
  return out;
}

// ---------------------------------------------------------------- street lamps

export function buildLamps(geo: CampusGeo, widths: Record<string, number>) {
  const spots: { x: number; z: number; ang: number }[] = [];
  let n = 0;
  for (const r of geo.roads) {
    if (r.cls === "path") continue;
    const tr = track(r.pts);
    const off = widths[r.cls] / 2 + 0.9;
    const o = { x: 0, y: 0, dx: 0, dy: 0 };
    for (let d = 10; d < tr.length - 5; d += 32) {
      sample(tr, d, o);
      const side = n++ % 2 ? 1 : -1;
      // facing the road
      spots.push({ x: o.x - o.dy * off * side, z: o.y + o.dx * off * side, ang: Math.atan2(o.dy * side, -o.dx * side) });
    }
  }
  const group = new THREE.Group();
  if (!spots.length) return { group, heads: [] as THREE.Vector3[] };

  const pole = mergeGeometries([
    new THREE.CylinderGeometry(0.07, 0.12, 7.5, 6).translate(0, 3.75, 0),
    new THREE.BoxGeometry(0.08, 0.08, 1.5).translate(0, 7.4, 0.7),
    new THREE.BoxGeometry(0.3, 0.14, 0.6).translate(0, 7.35, 1.45),
  ]);
  const mesh = new THREE.InstancedMesh(pole, new THREE.MeshStandardMaterial({ color: "#6f7478", roughness: 0.45, metalness: 0.6 }), spots.length);
  const m = new THREE.Matrix4();
  const heads: THREE.Vector3[] = [];
  spots.forEach((sp, i) => {
    m.makeRotationY(sp.ang).setPosition(sp.x, 0, sp.z);
    mesh.setMatrixAt(i, m);
    heads.push(new THREE.Vector3(0, 7.2, 1.45).applyMatrix4(m));
  });
  mesh.castShadow = true;
  mesh.computeBoundingSphere();
  group.add(mesh);
  return { group, heads };
}

/** Night glow for lamp heads plus the warm pool of light they throw on the road. */
export function lampGlow(heads: THREE.Vector3[]) {
  const group = new THREE.Group();
  if (!heads.length) return { group, materials: [] as THREE.Material[] };
  const sprite = glowSprite();
  const pts = new THREE.BufferGeometry().setFromPoints(heads);
  const glow = new THREE.PointsMaterial({
    size: 9,
    map: sprite,
    color: new THREE.Color(2.2, 1.5, 0.8),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0,
  });
  group.add(new THREE.Points(pts, glow));

  const pool = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(16, 16).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: sprite, color: "#ffb46a", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }),
    heads.length,
  );
  const m = new THREE.Matrix4();
  heads.forEach((h, i) => pool.setMatrixAt(i, m.makeTranslation(h.x, 0.25, h.z)));
  pool.computeBoundingSphere();
  pool.renderOrder = 2;
  group.add(pool);
  group.visible = false;
  return { group, materials: [glow, pool.material] };
}

// ---------------------------------------------------------------- traffic

type Car = { t: number; s: number; dir: 1 | -1; speed: number };

export class Traffic {
  readonly group = new THREE.Group();
  private tracks: Track[];
  private links: { start: number[]; end: number[] }[] = [];
  private cars: Car[] = [];
  private body?: THREE.InstancedMesh;
  private cabin?: THREE.InstancedMesh;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private p = new THREE.Vector3();
  private one = new THREE.Vector3(1, 1, 1);
  private up = new THREE.Vector3(0, 1, 0);
  private o = { x: 0, y: 0, dx: 0, dy: 0 };

  constructor(geo: CampusGeo) {
    this.tracks = geo.roads
      .filter((r) => r.cls !== "path")
      .map((r) => track(r.pts))
      .filter((t) => t.length > 40);
    if (!this.tracks.length) return;
    const close = (a: Pt, b: Pt) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 6;
    const ends = this.tracks.map((t) => [t.pts[0], t.pts[t.pts.length - 1]] as const);
    // links[i].start / .end: 2*j = "enter road j at its start", 2*j+1 = "at its end"
    this.links = this.tracks.map((_, i) => {
      const at = (p: Pt) => {
        const out: number[] = [];
        ends.forEach(([s, e], j) => {
          if (j === i) return;
          if (close(p, s)) out.push(j * 2);
          if (close(p, e)) out.push(j * 2 + 1);
        });
        return out;
      };
      return { start: at(ends[i][0]), end: at(ends[i][1]) };
    });

    const total = this.tracks.reduce((s, t) => s + t.length, 0);
    const count = Math.min(90, Math.round(total / 140));
    this.cars = Array.from({ length: count }, (_, i) => {
      const t = Math.floor(rand01(i + 500) * this.tracks.length);
      return { t, s: rand01(i + 900) * this.tracks[t].length, dir: rand01(i + 1300) > 0.5 ? 1 : -1, speed: 7 + rand01(i + 1700) * 6 };
    });

    const body = mergeGeometries([
      new THREE.BoxGeometry(1.75, 0.7, 4.2).translate(0, 0.62, 0),
      new THREE.BoxGeometry(1.7, 0.12, 1.1).translate(0, 1.02, 1.45),
    ]);
    const cabin = mergeGeometries([
      new THREE.BoxGeometry(1.55, 0.62, 2.1).translate(0, 1.28, -0.25),
      ...[-1, 1].flatMap((sx) => [-1, 1].map((sz) => new THREE.CylinderGeometry(0.33, 0.33, 0.22, 10).rotateZ(Math.PI / 2).translate(sx * 0.82, 0.33, sz * 1.35))),
    ]);
    this.body = new THREE.InstancedMesh(body, new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.5 }), count);
    this.cabin = new THREE.InstancedMesh(cabin, new THREE.MeshStandardMaterial({ color: "#1a2027", roughness: 0.15, metalness: 0.6 }), count);
    const palette = ["#f1f1ee", "#f1f1ee", "#c9ccd0", "#8e9398", "#2a2d31", "#a3262a", "#2a4f8a", "#e9e4d6"];
    const col = new THREE.Color();
    this.cars.forEach((_, i) => this.body!.setColorAt(i, col.set(palette[Math.floor(rand01(i + 2100) * palette.length)])));
    for (const mesh of [this.body, this.cabin]) {
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
    this.update(0);
  }

  update(dt: number) {
    const { body, cabin, m, q, p, o } = this;
    if (!body || !cabin) return;
    this.cars.forEach((c, i) => {
      c.s += c.speed * dt * c.dir;
      const tr = this.tracks[c.t];
      if (c.s > tr.length || c.s < 0) {
        const opts = c.s > tr.length ? this.links[c.t].end : this.links[c.t].start;
        if (opts.length) {
          const next = opts[Math.floor(Math.random() * opts.length)];
          c.t = next >> 1;
          const atEnd = next & 1;
          c.dir = atEnd ? -1 : 1;
          c.s = atEnd ? this.tracks[c.t].length : 0;
        } else {
          c.dir = c.dir === 1 ? -1 : 1;
          c.s = Math.min(Math.max(c.s, 0), tr.length);
        }
      }
      sample(this.tracks[c.t], c.s, o);
      const dx = o.dx * c.dir;
      const dy = o.dy * c.dir;
      // keep left, as in India
      p.set(o.x + dy * 1.6, 0.12, o.y - dx * 1.6);
      q.setFromAxisAngle(this.up, Math.atan2(dx, dy));
      m.compose(p, q, this.one);
      body.setMatrixAt(i, m);
      cabin.setMatrixAt(i, m);
    });
    body.instanceMatrix.needsUpdate = true;
    cabin.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- campus wall

export function buildBoundaryWall(ring: Pt[], gates: PlacedGate[]) {
  if (ring.length < 3) return null;
  const b = new Builder();
  const tr = track([...ring, ring[0]]);
  const wall = new THREE.Color("#d8c8a2");
  const cap = new THREE.Color("#eee8da");
  const pier = new THREE.Color("#b3633f");
  const step = 3.2;
  const o0 = { x: 0, y: 0, dx: 0, dy: 0 };
  const o1 = { x: 0, y: 0, dx: 0, dy: 0 };
  const nearGate = (x: number, y: number) => gates.some((g) => Math.hypot(g.at[0] - x, g.at[1] - y) < 9);
  let open = false;
  for (let s = 0; s < tr.length; s += step) {
    sample(tr, s, o0);
    sample(tr, Math.min(s + step, tr.length), o1);
    const L = Math.hypot(o1.x - o0.x, o1.y - o0.y);
    if (L < 0.2) continue;
    const t: [number, number] = [(o1.x - o0.x) / L, (o1.y - o0.y) / L];
    const f = new WallFrame(o0.x, o0.y, t, [-t[1], t[0]]);
    const gap = nearGate((o0.x + o1.x) / 2, (o0.y + o1.y) / 2);
    if (gap !== open) {
      // big gate piers where the wall opens for a road
      f.box(b, -0.6, 0.6, 0, 4.2, -0.6, 0.6, pier, "FBLRT");
      f.box(b, -0.75, 0.75, 4.2, 4.45, -0.75, 0.75, cap, "FBLRTD");
      open = gap;
    }
    if (gap) continue;
    f.box(b, 0, L, 0, 2.1, -0.13, 0.13, wall, "FBT");
    f.box(b, -0.26, 0.26, 0, 2.45, -0.26, 0.26, wall, "FBLR");
    f.box(b, -0.32, 0.32, 2.45, 2.55, -0.32, 0.32, cap, "FBLRT");
  }
  return b.geometry();
}
