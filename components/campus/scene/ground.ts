import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { CampusGeo, Pt } from "@/lib/campus/types";
import { flat, ribbon, sample, track } from "./geometry";
import { striped, weathered } from "./materials";
import { asphaltTextures, dirtTextures, grassTextures, kerbTexture, paverTextures, waterNormal } from "./textures";

/*
 * The ground layer: terrain, lawns, playgrounds, water, roads with markings
 * and painted kerbs, footpaths and the railway. Flat geometry is layered a
 * few centimetres apart so nothing z-fights.
 */

export const ROAD_WIDTH = { path: 2.4, street: 6, major: 8 } as const;
const ROAD_Y = { path: 0.06, street: 0.09, major: 0.12 } as const;

const hasVerts = (g: THREE.BufferGeometry) => Boolean(g.getAttribute("position")?.count);

/** Polyline shifted sideways by d metres (left of travel direction is positive). */
function offsetLine(pts: Pt[], d: number): Pt[] {
  return pts.map((p, i) => {
    const a = pts[Math.max(i - 1, 0)];
    const b = pts[Math.min(i + 1, pts.length - 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] - ((b[1] - a[1]) / l) * d, p[1] + ((b[0] - a[0]) / l) * d];
  });
}

/** Dashed centre line as small quads. */
function dashes(pts: Pt[], y: number, dash = 3, gap = 6, width = 0.14) {
  const tr = track(pts);
  const pos: number[] = [];
  const a = { x: 0, y: 0, dx: 0, dy: 0 };
  const b = { x: 0, y: 0, dx: 0, dy: 0 };
  const h = width / 2;
  for (let s = 4; s + dash < tr.length - 4; s += dash + gap) {
    sample(tr, s, a);
    sample(tr, s + dash, b);
    const nx = -a.dy * h;
    const nz = a.dx * h;
    pos.push(a.x + nx, y, a.y + nz, b.x + nx, y, b.y + nz, b.x - nx, y, b.y - nz);
    pos.push(a.x + nx, y, a.y + nz, b.x - nx, y, b.y - nz, a.x - nx, y, a.y - nz);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill([0, 1, 0]).flat(), 3));
  return g;
}

/** Ground plane with UVs in metres so tiling textures share one scale. */
function terrain(size: number, center: THREE.Vector3) {
  const g = new THREE.PlaneGeometry(size, size, 1, 1).rotateX(-Math.PI / 2).translate(center.x, 0, center.z);
  const p = g.getAttribute("position");
  const uv = g.getAttribute("uv");
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), -p.getZ(i));
  return g;
}

const layered = (m: THREE.Material, units: number) => {
  m.polygonOffset = true;
  m.polygonOffsetFactor = -units;
  m.polygonOffsetUnits = -units;
  return m;
};

export function buildGround(geo: CampusGeo, opts: { noise: THREE.Texture; center: THREE.Vector3; skipGreen: Set<string> }) {
  const group = new THREE.Group();
  const { noise } = opts;
  const add = (g: THREE.BufferGeometry, m: THREE.Material) => {
    const mesh = new THREE.Mesh(g, m);
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };

  // textures tile in metres
  const grass = grassTextures();
  for (const t of [grass.map, grass.normal]) t.repeat.set(1 / 7, 1 / 7);
  const dirt = dirtTextures();
  for (const t of [dirt.map, dirt.normal]) t.repeat.set(1 / 6, 1 / 6);

  // terrain: rough grass broken up by large dry patches
  const field = weathered(
    new THREE.MeshStandardMaterial({ map: grass.map, normalMap: grass.normal, color: "#b5ad86", roughness: 1 }),
    noise,
    { scale: 0.012, amount: 0.9, grime: 0, key: "terrain" },
  );
  add(terrain(16000, opts.center), field);

  // lawns, pitches, playgrounds, woods
  const lawn = layered(striped(new THREE.MeshStandardMaterial({ map: grass.map, normalMap: grass.normal, color: "#d6efb0", roughness: 0.95 }), 5, 0.14), 1);
  const wood = layered(new THREE.MeshStandardMaterial({ map: grass.map, color: "#7f8f5c", roughness: 1 }), 1);
  const earth = layered(
    weathered(new THREE.MeshStandardMaterial({ map: dirt.map, normalMap: dirt.normal, roughness: 1 }), noise, { scale: 0.03, amount: 0.5, grime: 0, key: "earth" }),
    1,
  );
  const byKind: Record<string, THREE.BufferGeometry[]> = { lawn: [], pitch: [], ground: [], wood: [] };
  for (const g of geo.green) if (!opts.skipGreen.has(g.id)) byKind[g.kind].push(flat(g.rings, 0.03));
  if (byKind.lawn.length + byKind.pitch.length) add(mergeGeometries([...byKind.lawn, ...byKind.pitch]), lawn);
  if (byKind.ground.length) add(mergeGeometries(byKind.ground), earth);
  if (byKind.wood.length) add(mergeGeometries(byKind.wood), wood);

  // water
  const ripples = waterNormal();
  ripples.repeat.set(1 / 18, 1 / 18);
  const water = layered(
    new THREE.MeshStandardMaterial({ color: "#36585a", roughness: 0.06, metalness: 0.1, normalMap: ripples, normalScale: new THREE.Vector2(0.35, 0.35), envMapIntensity: 1.3 }),
    2,
  );
  const banks = layered(new THREE.MeshStandardMaterial({ map: dirt.map, color: "#9b8b74", roughness: 1 }), 1);
  const pools = geo.water.map((w) => flat(w.rings, 0.05));
  const shores = geo.water.flatMap((w) => w.rings.map((r) => ribbon(r, 3, 0.04, true))).filter(hasVerts);
  const rivers = geo.rivers.map((r) => ribbon(r, 22, 0.05)).filter(hasVerts);
  const riverBanks = geo.rivers.map((r) => ribbon(r, 30, 0.04)).filter(hasVerts);
  if (shores.length + riverBanks.length) add(mergeGeometries([...shores, ...riverBanks].map((g) => g.toNonIndexed())), banks);
  if (pools.length + rivers.length) add(mergeGeometries([...pools, ...rivers].map((g) => (g.index ? g.toNonIndexed() : g))), water);

  // roads
  const asphalt = asphaltTextures();
  const pavers = paverTextures();
  for (const cls of ["path", "street", "major"] as const) {
    const list = geo.roads
      .filter((r) => r.cls === cls)
      .map((r) => ribbon(r.pts, ROAD_WIDTH[cls], ROAD_Y[cls]))
      .filter(hasVerts);
    if (!list.length) continue;
    const src = cls === "path" ? pavers : asphalt;
    const tile = cls === "path" ? 2 : 8;
    const map = src.map.clone();
    const normalMap = src.normal.clone();
    for (const t of [map, normalMap]) {
      t.repeat.set(1 / tile, ROAD_WIDTH[cls] / tile);
      t.needsUpdate = true;
    }
    const mat = layered(
      new THREE.MeshStandardMaterial({ map, normalMap, roughness: cls === "path" ? 0.9 : 0.85, color: cls === "path" ? "#e4ded2" : "#ffffff" }),
      cls === "path" ? 2 : cls === "street" ? 3 : 4,
    );
    add(mergeGeometries(list), mat);
  }

  // road markings and kerbs
  const paint = layered(new THREE.MeshStandardMaterial({ color: "#efece2", roughness: 0.7 }), 6);
  const lines: THREE.BufferGeometry[] = [];
  const kerbs: THREE.BufferGeometry[] = [];
  for (const r of geo.roads) {
    if (r.cls === "path") continue;
    const w = ROAD_WIDTH[r.cls];
    const y = ROAD_Y[r.cls];
    lines.push(dashes(r.pts, y + 0.015));
    if (r.cls === "major")
      for (const side of [-1, 1]) lines.push(ribbon(offsetLine(r.pts, side * (w / 2 - 0.45)), 0.12, y + 0.015).toNonIndexed());
    for (const side of [-1, 1]) kerbs.push(ribbon(offsetLine(r.pts, side * (w / 2 + 0.15)), 0.32, y + 0.1));
  }
  const lineGeos = lines.filter(hasVerts).map((g) => {
    g.deleteAttribute("uv");
    if (!g.getAttribute("normal")) g.computeVertexNormals();
    return g;
  });
  if (lineGeos.length) add(mergeGeometries(lineGeos), paint);
  const kerbTex = kerbTexture();
  const kerbList = kerbs.filter(hasVerts);
  if (kerbList.length) add(mergeGeometries(kerbList), layered(new THREE.MeshStandardMaterial({ map: kerbTex, roughness: 0.8 }), 6));

  // railway: ballast and two rails
  if (geo.rail.length) {
    const ballast = geo.rail.map((r) => ribbon(r, 3.6, 0.1)).filter(hasVerts);
    const rails = geo.rail.flatMap((r) => [-0.72, 0.72].map((d) => ribbon(offsetLine(r, d), 0.1, 0.28))).filter(hasVerts);
    if (ballast.length) add(mergeGeometries(ballast), layered(new THREE.MeshStandardMaterial({ map: dirt.map, color: "#8a8178", roughness: 1 }), 3));
    if (rails.length) add(mergeGeometries(rails), new THREE.MeshStandardMaterial({ color: "#6a6c6e", roughness: 0.35, metalness: 0.8 }));
  }

  return { group, ripples };
}
