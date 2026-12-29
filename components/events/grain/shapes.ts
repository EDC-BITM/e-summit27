/* The 3D objects of the pinned panel, as places for the grains. An object is about 2 high. */

import { DataTexture, DataUtils, Euler, FloatType, HalfFloatType, Matrix4, NearestFilter, RGBAFormat, Vector3, Vector4 } from "three";
import { stanceOf, type ShapeName, type Stance } from "./objects";
import { readPoints, type Points } from "./points";

export type { ShapeName };
export const SHAPE_TEXTURE_WIDTH = 400;
/** The most parts the shader can move. */
export const MOST_PARTS = 10;

/** The most an object leans towards the mouse. */
export const LEAN = { x: 0.13, y: 0.1 };
/** About one over the distance to the eye, for an object of the usual size. */
const NEAR = 0.105;
export const turned = ({ angle: [right, up] }: Stance, y = 0, x = 0) =>
  new Matrix4().makeRotationFromEuler(new Euler((up * Math.PI) / 180 + x, (-right * Math.PI) / 180 + y, 0, "ZXY"));

/** Indices from the lowest value (0..1) to the highest. */
export function sorted(count: number, value: (i: number) => number) {
  // One number carries both value and index, so the fast built-in sort can be used.
  const packed = new Float64Array(count).map((_, i) => Math.round(Math.min(1, Math.max(0, value(i))) * 1e6) * 262144 + i);
  packed.sort();
  return new Uint32Array(count).map((_, i) => packed[i] % 262144);
}

/** `step` is the distance between neighbouring grains. */
export type Cloud = {
  at: DataTexture;
  normal: DataTexture;
  step: number;
  bounds: Bounds;
  parts: string[];
  middles: Record<string, Vector3>;
  line: [number, number, number][];
};
/** How far the standing object reaches, whatever the mouse does. */
export type Bounds = { left: number; right: number; top: number; bottom: number };

/** The two textures the shader reads a grain's seat from. `fill` puts every grain i somewhere. */
export function seatTextures(
  total: number,
  fill: (i: number, put: (grain: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, tone: number, edge: number) => void) => void
) {
  const height = Math.ceil(total / SHAPE_TEXTURE_WIDTH);
  const at = new Float32Array(SHAPE_TEXTURE_WIDTH * height * 4);
  const normal = new Uint16Array(SHAPE_TEXTURE_WIDTH * height * 4);
  const half = DataUtils.toHalfFloat;
  const put = (grain: number, x: number, y: number, z: number, nx: number, ny: number, nz: number, tone: number, edge: number) => {
    const o = grain * 4;
    at[o] = x;
    at[o + 1] = y;
    at[o + 2] = z;
    at[o + 3] = tone;
    normal[o] = half(nx);
    normal[o + 1] = half(ny);
    normal[o + 2] = half(nz);
    normal[o + 3] = half(edge);
  };
  /** Fills the next few; false once all are in. */
  let next = 0;
  const more = (count = total) => {
    for (const to = Math.min(total, next + count); next < to; next++) fill(next, put);
    return next < total;
  };
  return { more, maps: () => ({ at: seatMap(at, FloatType), normal: seatMap(normal, HalfFloatType) }) };
}
const seatMap = (data: Float32Array | Uint16Array, type: typeof FloatType | typeof HalfFloatType) => {
  const map = new DataTexture(data, SHAPE_TEXTURE_WIDTH, data.length / 4 / SHAPE_TEXTURE_WIDTH, RGBAFormat, type, undefined, undefined, undefined, NearestFilter, NearestFilter);
  map.needsUpdate = true;
  return map;
};

/** As the shader reads it. */
const ROLE = { body: 0, line: 2, key: 3 };

/** Lets the page draw a frame in between. */
const breathe = () => new Promise((next) => setTimeout(next, 12));

/** Neighbours that face about the same way. */
type Patch = { all: number; open: number; dark: number; at: Vector3; normal: Vector3; cell: { all: number; main: Patch | null } };
/** Some grains in the files are wrong about themselves, and would show as dark dots in the middle of an open
    surface: they take it for the bottom of a crease, or face another way than everything around them.
    These lone ones do as their neighbours do. */
function clearDots({ at, normal, open, count }: Points) {
  const CELL = 0.035;
  const cells = new Map<number, Patch["cell"]>();
  const patches = new Map<number, Patch>();
  const mine = new Array<Patch>(count);
  const p = new Vector3();
  const n = new Vector3();
  for (let i = 0; i < count; i++) {
    p.fromArray(at, i * 3);
    n.fromArray(normal, i * 3);
    const place = ((Math.floor(p.x / CELL) + 64) * 128 + Math.floor(p.y / CELL) + 64) * 128 + Math.floor(p.z / CELL) + 64;
    const key = place * 8 + (n.x > 0 ? 4 : 0) + (n.y > 0 ? 2 : 0) + (n.z > 0 ? 1 : 0);
    let patch = patches.get(key);
    if (!patch) {
      let cell = cells.get(place);
      if (!cell) cells.set(place, (cell = { all: 0, main: null }));
      patches.set(key, (patch = { all: 0, open: 0, dark: 0, at: new Vector3(), normal: new Vector3(), cell }));
    }
    patch.all++;
    patch.open += open[i];
    patch.at.add(p);
    patch.normal.add(n);
    patch.cell.all++;
    mine[i] = patch;
  }
  patches.forEach((patch) => {
    patch.open /= patch.all;
    patch.at.divideScalar(patch.all);
    patch.normal.normalize();
    if (patch.all > (patch.cell.main?.all ?? 0)) patch.cell.main = patch;
  });
  const lone = (i: number) => open[i] < mine[i].open - 0.12;
  for (let i = 0; i < count; i++) if (lone(i)) mine[i].dark++;
  for (let i = 0; i < count; i++) {
    const { cell, all, dark, open: usual } = mine[i];
    const { main } = cell;
    if (main && all < 0.2 * cell.all && n.fromArray(normal, i * 3).dot(main.normal) < 0.6 && Math.abs(p.fromArray(at, i * 3).sub(main.at).dot(main.normal)) < 0.007) {
      main.normal.toArray(normal, i * 3);
      open[i] = main.open;
    } else if (lone(i) && dark < 0.25 * all) open[i] = usual;
  }
}

/** Loads an object and seats every grain of the pool on it, `order` by order from its base up.
    Works in short pieces. `most` is false on phones, which need the first file only. */
export async function loadShape(name: ShapeName, most: boolean, total: number, order: Uint32Array, random: () => number, signal: AbortSignal): Promise<Cloud> {
  const stance = stanceOf(name);
  const files: Points[] = await Promise.all((most ? ["first", "rest"] : ["first"]).map((kind) => readPoints(`${name}.${kind}.bin`, signal)));
  await breathe();
  for (const file of files) {
    clearDots(file);
    await breathe();
  }
  const seats = Math.min(total, files.reduce((sum, file) => sum + file.count, 0));
  const { parts, line = [] } = files[0];
  const at = new Float32Array(seats * 3);
  const normal = new Float32Array(seats * 3);
  /** What a grain is: its part, whether it belongs to the body, a detail or the key detail, and how open its place is (or where it lies on the drawn line). */
  const kind = new Float32Array(seats);
  const fine = new Float32Array(seats);
  let n = 0;
  for (const file of files) {
    at.set(file.at.subarray(0, (seats - n) * 3), n * 3);
    normal.set(file.normal.subarray(0, (seats - n) * 3), n * 3);
    let i = 0;
    for (const group of file.groups) {
      const drawn = group.part === files[0].drawn;
      for (let k = 0; k < group.count && n < seats; k++, i++, n++) {
        kind[n] = parts.indexOf(group.part) * 4 + (group.pink ? ROLE[stance.pink(group.part, at[n * 3], at[n * 3 + 1])] : 0) + 0.998 * (drawn ? k / group.count : file.open[i]);
        fine[n] = group.fine;
      }
    }
  }
  await breathe();
  // The lowest seats go to the grains that land first.
  const fromBase = sorted(seats, (i) => (at[i * 3 + 1] + 1.1) / 2.3 + (random() - 0.5) * 0.07);
  await breathe();
  const [dx, dy, dz] = stance.dust;
  const seating = seatTextures(total, (i, put) => {
    let k = fromBase[i];
    let size = 1;
    if (i >= seats) {
      // These drift off with the wind. Most of them start on the side it blows to.
      let best = -9;
      for (let tries = 0; tries < 5; tries++) {
        const j = Math.floor(random() * seats);
        const far = at[j * 3] * dx + at[j * 3 + 1] * dy + at[j * 3 + 2] * dz;
        if (far > best) [k, best] = [j, far];
      }
      size = -1;
    }
    const o = k * 3;
    put(order[i], at[o], at[o + 1], at[o + 2], normal[o], normal[o + 1], normal[o + 2], kind[k], size * fine[k]);
  });
  while (seating.more(20_000)) await breathe();
  await breathe();

  const middles: Record<string, Vector3> = {};
  const some: { p: Vector3; part: number }[] = [];
  // The ends of every part in many directions.
  const ways = Array.from({ length: 26 }, (_, a) => [Math.sin(a * 2.4) * Math.cos(a), Math.sin(a), Math.cos(a * 2.4) * Math.cos(a)]);
  const found = parts.map(() => ({ low: new Vector3(9, 9, 9), high: new Vector3(-9, -9, -9), ends: ways.map(() => ({ far: -9, i: 0 })) }));
  const p = new Vector3();
  for (let i = 0; i < seats; i += 4) {
    const { low, high, ends } = found[Math.floor(kind[i] / 4)];
    p.fromArray(at, i * 3);
    low.min(p);
    high.max(p);
    for (let a = 0; a < 26; a++) {
      const far = p.x * ways[a][0] + p.y * ways[a][1] + p.z * ways[a][2];
      if (far > ends[a].far) ends[a] = { far, i };
    }
  }
  found.forEach(({ low, high, ends }, part) => {
    middles[parts[part]] = low.clone().add(high).multiplyScalar(0.5);
    ends.forEach(({ far, i }) => far > -9 && some.push({ p: new Vector3().fromArray(at, i * 3), part }));
  });
  await breathe();

  // Everywhere its parts go, and however it leans, it must fit.
  const bounds: Bounds = { left: 9, right: -9, top: -9, bottom: 9 };
  const { hover = 0, rests, move, flies = [] } = stance;
  const leans = [[0, 0], [LEAN.x, LEAN.y], [LEAN.x, -LEAN.y], [-LEAN.x, LEAN.y], [-LEAN.x, -LEAN.y]].map(([y, x]) => turned(stance, y, x));
  const q = new Vector3();
  for (let k = 0; k <= 10; k++) {
    const to = new Map<string, Matrix4>();
    move?.({ t: (rests * k) / 10, calm: 0, part: (part, matrix) => to.set(part, matrix), bend: new Vector4(), middles, line });
    for (const { p, part } of some) {
      if (flies.includes(parts[part]) && k < 10) continue;
      q.copy(p);
      const matrix = to.get(parts[part]);
      if (matrix) q.applyMatrix4(matrix);
      for (const { elements: m } of leans) {
        // What is nearer looks bigger.
        const near = 1 / (1 - NEAR * (m[2] * q.x + m[6] * q.y + m[10] * q.z));
        const x = (m[0] * q.x + m[4] * q.y + m[8] * q.z) * near;
        const y = (m[1] * q.x + m[5] * q.y + m[9] * q.z) * near;
        bounds.left = Math.min(bounds.left, x - 0.012);
        bounds.right = Math.max(bounds.right, x + 0.012);
        bounds.top = Math.max(bounds.top, y + hover + 0.012);
        bounds.bottom = Math.min(bounds.bottom, y - hover - 0.012);
      }
    }
    if (!move) break;
  }
  return { ...seating.maps(), step: files[files.length - 1].step, bounds, parts, middles, line };
}
