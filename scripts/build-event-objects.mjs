#!/usr/bin/env node
/**
 * Turns the eight 3D models of the events page into small point files for the grain storm.
 *
 *   node scripts/build-event-objects.mjs <folder with the .glb files> [name ...]
 *
 * Writes public/assets/models/events/<name>.first.bin and <name>.rest.bin. Phones load only the
 * first file; computers load both, and the second fills the gaps of the first.
 *
 * What it does for each model:
 *   - keeps only the surfaces the visitor can see from the object's own angle (or a little beside it),
 *   - spreads the grains evenly, smaller and closer together on thin parts and on the parts named in `fine`,
 *   - measures how closed in every place is, for soft shade in corners and folds,
 *   - orders neighbours one after another, so that the differences are small and pack well.
 *
 * To swap an object: put its .glb in the folder, change its line in OBJECTS, run this, and give the
 * object its stance and movement in components/events/grain/objects.ts.
 * Mesh names: "<part>_white" or "<part>_pink". Models are 2 units long, centred, Y up, front to +Z.
 */
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from "three";
import { MeshBVH } from "three-mesh-bvh";

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "assets", "models", "events");

/** Seats per object: all grains of a phone, and of a computer, but for the few that drift off. */
const FIRST = 29_200;
const ALL = 116_800;

/**
 * `angle`: degrees to the right of front, and up. `fine`: places that need smaller grains, by mesh name
 * and, if only a part of it, a test. `moves`: parts that move, so nothing may count as hidden behind them.
 */
const OBJECTS = {
  hourglass: { angle: [20, 12], fine: [["glass", 0.72], ["sand_stream", 0.7], ["product", 0.85]], moves: ["sand_top", "sand_stream", "product"] },
  "fountain-pen": { angle: [12, 24], fine: [["signature", 0.7], ["body_pink", 0.72]], moves: ["signature"], line: "signature" },
  bull: { angle: [30, 7], fine: [["body_white", 0.78, (p) => p[0] > 0.5 && p[1] > -0.15], ["tail", 0.75], ["body_pink", 0.8]], moves: ["tail"], spins: 0.16 },
  "building-crane": { angle: [-32, 20], fine: [["crane", 0.72], ["body_pink", 0.8], ["body_white", 0.8, (p) => p[1] > -0.93]], moves: ["crane", "crane_load"] },
  shark: { angle: [42, 3], fine: [["pilot_fish", 0.62], ["body_pink", 0.72], ["body_white", 0.72, (p) => p[0] > 0.45]], moves: ["pilot_fish"] },
  computer: { angle: [30, 14], fine: [["window", 0.75], ["body_pink", 0.8], ["body_white", 0.78, (p) => p[1] < -0.45 && p[2] > 0.15], ["pointer", 0.8]], moves: ["window_1", "window_2", "window_3", "pointer"] },
  "film-camera": { angle: [30, 8], fine: [["reel", 0.8], ["body_white", 0.78, (p) => p[1] < -0.25], ["body_pink", 0.75], ["crank", 0.75]], moves: ["reel_back", "reel_front", "crank"], spins: 0.3 },
  "cricket-stumps": { angle: [18, 8], fine: [["ball_white", 0.6], ["stump_left_pink", 0.65], ["stump_middle_pink", 0.65], ["stump_right_pink", 0.65], ["bail", 0.85]], moves: ["bail", "ball", "stump"], spins: 0.3 },
};

const PIECES = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array };

/** The meshes of a .glb: name, places, normals and corners. Only what these files use. */
async function readModel(file) {
  const bytes = await readFile(file);
  const long = bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.subarray(20, 20 + long).toString("utf8"));
  const data = bytes.subarray(28 + long);
  const read = (index) => {
    const { bufferView, byteOffset = 0, componentType, count, type } = doc.accessors[index];
    const view = doc.bufferViews[bufferView];
    const size = type === "VEC3" ? 3 : 1;
    const Kind = PIECES[componentType];
    if (view.byteStride && view.byteStride !== size * Kind.BYTES_PER_ELEMENT) throw new Error("Interleaved models are not supported");
    const from = data.byteOffset + (view.byteOffset ?? 0) + byteOffset;
    return new Kind(data.buffer.slice(from, from + count * size * Kind.BYTES_PER_ELEMENT));
  };
  return doc.nodes.filter((node) => node.mesh !== undefined).flatMap(({ name, mesh, translation = [0, 0, 0] }) =>
    doc.meshes[mesh].primitives.map(({ attributes, indices }) => ({
      name,
      at: read(attributes.POSITION).map((v, i) => v + translation[i % 3]),
      normal: read(attributes.NORMAL),
      corners: Uint32Array.from(read(indices)),
    }))
  ).map(outwards);
}

/** Some meshes come inside out: their volume is less than nothing. */
function outwards(mesh) {
  const { at, corners, normal } = mesh;
  let volume = 0;
  for (let i = 0; i < corners.length; i += 3) {
    const [a, b, c] = [corners[i] * 3, corners[i + 1] * 3, corners[i + 2] * 3];
    volume += at[a] * (at[b + 1] * at[c + 2] - at[b + 2] * at[c + 1]) + at[a + 1] * (at[b + 2] * at[c] - at[b] * at[c + 2]) + at[a + 2] * (at[b] * at[c + 1] - at[b + 1] * at[c]);
  }
  return volume < 0 ? { ...mesh, normal: normal.map((v) => -v) } : mesh;
}

function randomFrom(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function solid(meshes) {
  const total = meshes.reduce((sum, m) => sum + m.at.length, 0);
  if (!total) return null;
  const at = new Float32Array(total);
  const corners = [];
  let n = 0;
  for (const m of meshes) {
    at.set(m.at, n);
    for (const i of m.corners) corners.push(i + n / 3);
    n += m.at.length;
  }
  const shape = new BufferGeometry();
  shape.setAttribute("position", new BufferAttribute(at, 3));
  shape.setIndex(corners);
  return new MeshBVH(shape);
}
const ray = new Ray();
const away = new Vector3();
const hit = (body, p, n, dir, far, lift = 0.003) => {
  if (!body) return Infinity;
  ray.origin.set(p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift);
  ray.direction.copy(away.set(...dir));
  return body.raycastFirst(ray, DoubleSide, 0, far)?.distance ?? Infinity;
};

/** Towards the visitor, for an object standing at this angle and leaning a little either way. Parts that
    turn on their own (`spins`, in radians) show more of themselves. */
function views([right, up], spins = 0) {
  const list = [];
  const wide = [-1, -0.5, 0, 0.5, 1];
  for (const a of wide.map((k) => k * (0.19 + spins))) for (const b of wide.map((k) => k * (0.16 + spins))) {
    const x = (right * Math.PI) / 180 + a;
    const y = (up * Math.PI) / 180 + b;
    list.push([Math.sin(x) * Math.cos(y), Math.sin(y), Math.cos(x) * Math.cos(y)]);
  }
  // The straight view first: it settles most cases at once.
  const straight = list[(list.length - 1) / 2];
  const off = (d) => Math.hypot(...d.map((v, i) => v - straight[i]));
  return [...list].sort((a, b) => off(a) - off(b));
}

/** Even spreading: a place is taken unless a neighbour of its own kind is closer than `radius` times its fineness. */
function spread(places, order, radius, taken, most) {
  const cell = radius * 1.36;
  const grid = new Map();
  const key = (x, y, z) => (x + 512) * 1048576 + (y + 512) * 1024 + (z + 512);
  const add = (i) => {
    const p = places[i];
    const k = key(Math.floor(p.at[0] / cell), Math.floor(p.at[1] / cell), Math.floor(p.at[2] / cell));
    const list = grid.get(k);
    if (list) list.push(i);
    else grid.set(k, [i]);
  };
  taken.forEach(add);
  const found = [];
  next: for (const i of order) {
    const p = places[i];
    const near = radius * p.fine;
    const [cx, cy, cz] = p.at.map((v) => Math.floor(v / cell));
    for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (let z = cz - 1; z <= cz + 1; z++) {
      for (const k of grid.get(key(x, y, z)) ?? []) {
        const q = places[k];
        if (q.mesh !== p.mesh || p.n[0] * q.n[0] + p.n[1] * q.n[1] + p.n[2] * q.n[2] < 0.1) continue;
        const d = (p.at[0] - q.at[0]) ** 2 + (p.at[1] - q.at[1]) ** 2 + (p.at[2] - q.at[2]) ** 2;
        if (d < near * near) continue next;
      }
    }
    found.push(i);
    add(i);
    if (found.length > most * 1.25) break;
  }
  return found;
}

/** The widest even spreading that still gives `count` places. */
function fill(places, order, count, taken, from) {
  let [low, high] = [from * 0.4, from * 2.5];
  let best = [];
  let radius = low;
  for (let i = 0; i < 11; i++) {
    const mid = (low + high) / 2;
    const found = spread(places, order, mid, taken, count);
    if (found.length >= count) {
      [low, best, radius] = [mid, found, mid];
      if (found.length < count * 1.004) break;
    } else high = mid;
  }
  return { found: best.slice(0, count), radius };
}

/** Neighbours one after another. */
function walk(ids, places, cell) {
  const grid = new Map();
  const key = (c) => (c[0] + 512) * 1048576 + (c[1] + 512) * 1024 + (c[2] + 512);
  const home = (p) => p.map((v) => Math.floor(v / cell));
  for (const i of ids) {
    const k = key(home(places[i].at));
    if (!grid.has(k)) grid.set(k, new Set());
    grid.get(k).add(i);
  }
  const left = new Set(ids);
  const out = [];
  let at = ids[0];
  while (at !== undefined) {
    out.push(at);
    left.delete(at);
    const p = places[at];
    const c = home(p.at);
    grid.get(key(c)).delete(at);
    let best;
    let near = Infinity;
    for (let reach = 1; reach <= 3 && best === undefined; reach++) {
      for (let x = -reach; x <= reach; x++) for (let y = -reach; y <= reach; y++) for (let z = -reach; z <= reach; z++) {
        for (const i of grid.get(key([c[0] + x, c[1] + y, c[2] + z])) ?? []) {
          const q = places[i];
          const d = (p.at[0] - q.at[0]) ** 2 + (p.at[1] - q.at[1]) ** 2 + (p.at[2] - q.at[2]) ** 2 + 0.0004 * (1 - p.n[0] * q.n[0] - p.n[1] * q.n[1] - p.n[2] * q.n[2]);
          if (d < near) [near, best] = [d, i];
        }
      }
    }
    at = best ?? left.values().next().value;
  }
  return out;
}

/** A direction as two whole numbers, 0 to `most`. */
function fold([x, y, z], most) {
  const sum = Math.abs(x) + Math.abs(y) + Math.abs(z);
  let [u, v] = [x / sum, y / sum];
  if (z < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)];
  return [u, v].map((w) => Math.round((w * 0.5 + 0.5) * most));
}

const STEPS = 2047;
const REACH = 1.02;
const TURNS = 63;
const SHADES = 15;

function pack(groups, places, extra) {
  const streams = Array.from({ length: 6 }, () => []);
  /** Differences that do not fit into one byte. */
  const wide = Array.from({ length: 6 }, () => []);
  const before = new Array(6).fill(0);
  const write = (which, value) => {
    const d = value - before[which];
    before[which] = value;
    const z = d < 0 ? -d * 2 - 1 : d * 2;
    if (z < 255) streams[which].push(z);
    else {
      streams[which].push(255);
      wide[which].push(z & 255, z >> 8);
    }
  };
  for (const { ids } of groups) {
    for (const i of ids) {
      const { at, n, open } = places[i];
      at.forEach((v, k) => write(k, Math.round(((v / REACH) * 0.5 + 0.5) * STEPS)));
      fold(n, TURNS).forEach((v, k) => write(3 + k, v));
      write(5, Math.round(open * SHADES));
    }
  }
  const head = Buffer.from(JSON.stringify({ ...extra, steps: STEPS, reach: REACH, turns: TURNS, shades: SHADES, groups: groups.map(({ ids, ...g }) => ({ ...g, count: ids.length })) }));
  const size = Buffer.alloc(4);
  size.writeUInt32LE(head.length);
  return gzipSync(Buffer.concat([size, head, ...streams.map((s) => Buffer.from(s)), Buffer.from(wide.flat())]), { level: 9 });
}

async function build(name, file) {
  const plan = OBJECTS[name];
  const random = randomFrom(name.length * 97 + 5);
  const meshes = await readModel(file);
  const partOf = (mesh) => mesh.name.replace(/_(white|pink)$/, "");
  const moving = (mesh) => plan.moves.some((m) => partOf(mesh) === m || (partOf(mesh).startsWith(m + "_") && !plan.moves.includes(partOf(mesh))));
  const still = solid(meshes.filter((m) => !moving(m)));
  const whole = solid(meshes);
  const own = new Map();
  meshes.filter(moving).forEach((m) => own.has(partOf(m)) || own.set(partOf(m), solid(meshes.filter((o) => partOf(o) === partOf(m)))));
  const towards = views(plan.angle, plan.spins);
  const straight = towards[0];

  // Many random places on every surface that can be seen; more where the grains will be finer.
  const fineOf = (mesh, p) => {
    const rule = plan.fine.find(([start, , test]) => mesh.name.startsWith(start) && (!test || test(p)));
    return rule ? rule[1] : 1;
  };
  /** A surface seen at a slant looks smaller, so it needs fewer and larger grains. */
  const slant = (mesh, n) => {
    if (moving(mesh) && plan.spins) return 1;
    const seen = n[0] * straight[0] + n[1] * straight[1] + n[2] * straight[2];
    return seen > 0.62 ? 1 : seen > 0.34 ? 1.16 : 1.36;
  };
  const places = [];
  const faces = meshes.map((mesh) => {
    const sums = [];
    let sum = 0;
    for (let i = 0; i < mesh.corners.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => mesh.corners[i + k] * 3);
      const u = [0, 1, 2].map((k) => mesh.at[b + k] - mesh.at[a + k]);
      const v = [0, 1, 2].map((k) => mesh.at[c + k] - mesh.at[a + k]);
      const area = Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
      const middle = [0, 1, 2].map((k) => (mesh.at[a + k] + mesh.at[b + k] + mesh.at[c + k]) / 3);
      sum += area / fineOf(mesh, middle) ** 2;
      sums.push(sum);
    }
    return { sums, sum };
  });
  const surface = faces.reduce((s, f) => s + f.sum, 0);
  // About half of all surface is turned away. Aim for plenty to choose from.
  const tries = 2_600_000;
  meshes.forEach((mesh, m) => {
    const { sums, sum } = faces[m];
    const count = Math.round((tries * sum) / surface);
    const body = moving(mesh) ? own.get(partOf(mesh)) : still;
    for (let t = 0; t < count; t++) {
      const want = ((t + random()) / count) * sum;
      let [low, high] = [0, sums.length - 1];
      while (low < high) {
        const mid = (low + high) >> 1;
        if (sums[mid] < want) low = mid + 1;
        else high = mid;
      }
      let [r, s] = [random(), random()];
      if (r + s > 1) [r, s] = [1 - r, 1 - s];
      const [a, b, c] = [0, 1, 2].map((k) => mesh.corners[low * 3 + k] * 3);
      const n = [0, 1, 2].map((k) => mesh.normal[a + k] * (1 - r - s) + mesh.normal[b + k] * r + mesh.normal[c + k] * s);
      const l = Math.hypot(...n) || 1;
      n.forEach((v, k) => (n[k] = v / l));
      const at = [0, 1, 2].map((k) => mesh.at[a + k] * (1 - r - s) + mesh.at[b + k] * r + mesh.at[c + k] * s);
      const seen = () => towards.some((d) => d[0] * n[0] + d[1] * n[1] + d[2] * n[2] > 0.02 && hit(body, at, n, d, 4) === Infinity);
      if (!seen()) {
        // Thin sheets may face the wrong way. On a solid body the other side only looks into the body itself.
        n.forEach((v, k) => (n[k] = -v));
        if (!seen()) continue;
      }
      places.push({ at, n, mesh: m, fine: +(fineOf(mesh, at) * slant(mesh, n)).toFixed(3), open: 1, along: mesh.corners[low * 3] / (mesh.at.length / 3) });
    }
  });
  // Chance order, so that no direction is preferred.
  const order = places.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const k = Math.floor(random() * (i + 1));
    [order[i], order[k]] = [order[k], order[i]];
  }
  const guess = Math.sqrt(surface / 2 / FIRST);
  const first = fill(places, order, FIRST, [], guess);
  const rest = fill(places, order, ALL - FIRST, first.found, guess / 2);

  // How much of the sky each place sees.
  for (const i of [...first.found, ...rest.found]) {
    const p = places[i];
    const body = moving(meshes[p.mesh]) ? whole : still;
    const side = Math.abs(p.n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const u = cross(side, p.n);
    const l = Math.hypot(...u);
    u.forEach((v, k) => (u[k] = v / l));
    const v = cross(p.n, u);
    let closed = 0;
    const RAYS = 36;
    const twist = random() * 6.283;
    for (let k = 0; k < RAYS; k++) {
      const flat = Math.sqrt((k + random()) / RAYS);
      const a = k * 2.39996 + twist;
      const up = Math.sqrt(1 - flat * flat);
      const dir = [0, 1, 2].map((j) => u[j] * Math.cos(a) * flat + v[j] * Math.sin(a) * flat + p.n[j] * up);
      const d = hit(body, p.at, p.n, dir, 0.42, 0.002);
      if (d < 0.42) closed += 1 - (d / 0.42) ** 1.5;
    }
    p.open = 1 - closed / RAYS;
  }

  const groupsOf = (ids) => {
    const groups = new Map();
    for (const i of ids) {
      const { mesh, fine } = places[i];
      const k = `${meshes[mesh].name}/${fine}`;
      if (!groups.has(k)) groups.set(k, { part: partOf(meshes[mesh]), mesh: meshes[mesh].name, fine, ids: [] });
      groups.get(k).ids.push(i);
    }
    return [...groups.values()].map((g) => {
      const line = partOf({ name: g.mesh }) === plan.line;
      // A drawn line is kept in the order it is drawn in.
      const ids = line ? g.ids.sort((a, b) => places[a].along - places[b].along) : walk(g.ids, places, line ? 1 : 0.02);
      return { part: g.part, pink: g.mesh.endsWith("_pink"), fine: g.fine, ids };
    });
  };
  const parts = [...new Set(meshes.map(partOf))];
  const extra = { parts };
  if (plan.line) {
    // The middle of the line, from its start to its end.
    const { at } = meshes.find((m) => partOf(m) === plan.line);
    const N = at.length / 3;
    const COUNT = 64;
    extra.drawn = plan.line;
    extra.line = Array.from({ length: COUNT }, (_, k) => {
      const from = Math.max(0, Math.round((k / (COUNT - 1)) * N - N / COUNT / 2));
      const to = Math.min(N, from + Math.round(N / COUNT));
      return [0, 1, 2].map((j) => {
        let sum = 0;
        for (let i = from; i < to; i++) sum += at[i * 3 + j];
        return +(sum / (to - from)).toFixed(4);
      });
    });
  }
  const a = pack(groupsOf(first.found), places, { ...extra, step: first.radius });
  const b = pack(groupsOf(rest.found), places, { parts, step: rest.radius });
  await mkdir(OUT, { recursive: true });
  await writeFile(path.join(OUT, `${name}.first.bin`), a);
  await writeFile(path.join(OUT, `${name}.rest.bin`), b);
  console.log(name, `${(a.length / 1024).toFixed(0)} + ${(b.length / 1024).toFixed(0)} KB`, "seen places", places.length, "step", first.radius.toFixed(4), rest.radius.toFixed(4), "grains", first.found.length, rest.found.length);
}

const [folder, ...only] = process.argv.slice(2);
if (!folder) throw new Error("Usage: node scripts/build-event-objects.mjs <folder with the .glb files> [name ...]");
const files = await readdir(folder);
for (const name of only.length ? only : Object.keys(OBJECTS)) {
  const file = files.find((f) => f.replace(/^\d+-/, "") === `${name}.glb`);
  if (!file) throw new Error(`No model for ${name} in ${folder}`);
  await build(name, path.join(folder, file));
}
