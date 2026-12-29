/* The 3D objects of the pinned panel, as places for the grains: every surface is covered by an even
   bed, and every cut edge gets its own crisp line. Units: an object is about 2 high. */

import { DataTexture, DataUtils, Euler, FloatType, HalfFloatType, Matrix4, NearestFilter, RGBAFormat } from "three";
import { billboard, candles, fin, gavel, key, plan, rocket, screens } from "./objects";
import { FIRE, type Put } from "./solids";

export const SHAPE_TEXTURE_WIDTH = 400;

type Turn = [x: number, y: number, z: number];

/** How each object stands: turned about y, then x, then z. Its size follows from the free space.
    `arrive` is how far it is turned while it is built; it then turns to its place, once.
    `moves` names the way its parts move in the shader. */
export const POSES: Record<ShapeName, { turn: Turn; arrive: number; hover: number; moves: number }> = {
  rocket: { turn: [0.16, -0.34, -0.42], arrive: 0, hover: 0.028, moves: 0 },
  key: { turn: [0.12, -0.5, -0.5], arrive: Math.PI / 2, hover: 0, moves: 0 },
  candles: { turn: [0.16, -0.5, 0], arrive: 0, hover: 0, moves: 1 },
  plan: { turn: [0.5, -0.7, -0.05], arrive: 0, hover: 0, moves: 2 },
  fin: { turn: [0.4, -0.2, 0], arrive: 0, hover: 0, moves: 3 },
  screens: { turn: [0.12, -0.42, -0.08], arrive: 0, hover: 0.02, moves: 4 },
  billboard: { turn: [0.08, -0.55, 0], arrive: 0, hover: 0, moves: 5 },
  gavel: { turn: [0.34, -0.32, 0], arrive: 0, hover: 0, moves: 6 },
};
/** The most an object leans towards the mouse. */
export const LEAN = { x: 0.13, y: 0.1 };
/** About one over the distance to the eye, for an object of the usual size. */
const NEAR = 0.105;
export const turned = (name: ShapeName, y = 0, x = 0) => {
  const [tx, ty, tz] = POSES[name].turn;
  return new Matrix4().makeRotationFromEuler(new Euler(tx + x, ty + y, tz, "ZXY"));
};

/** Indices from the lowest value (0..1) to the highest. */
export function sorted(count: number, value: (i: number) => number) {
  // One number carries both value and index, so the fast built-in sort can be used.
  const packed = new Float64Array(count).map((_, i) => Math.round(Math.min(1, Math.max(0, value(i))) * 1e6) * 262144 + i);
  packed.sort();
  return new Uint32Array(count).map((_, i) => packed[i] % 262144);
}

/** Some grains drift off the edges. They are extra, so they leave no holes behind. */
const DRIFTING = 0.026;
const DRIFTER = 2;
/** The engine's trail, for the size of the rocket. */
const TRAIL_END = -1.2;

const SHAPES = { rocket, key, candles, plan, fin, screens, billboard, gavel };
export type ShapeName = keyof typeof SHAPES;

/** `step` is the distance between neighbouring grains. */
export type Cloud = { at: DataTexture; normal: DataTexture; step: number; bounds: Bounds };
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
  for (let i = 0; i < total; i++) {
    fill(i, (grain, x, y, z, nx, ny, nz, tone, edge) => {
      at.set([x, y, z, tone], grain * 4);
      normal.set([half(nx), half(ny), half(nz), half(edge)], grain * 4);
    });
  }
  return { at: seatMap(at, FloatType), normal: seatMap(normal, HalfFloatType) };
}
const seatMap = (data: Float32Array | Uint16Array, type: typeof FloatType | typeof HalfFloatType) => {
  const map = new DataTexture(data, SHAPE_TEXTURE_WIDTH, data.length / 4 / SHAPE_TEXTURE_WIDTH, RGBAFormat, type, undefined, undefined, undefined, NearestFilter, NearestFilter);
  map.needsUpdate = true;
  return map;
};

/** Seats every grain of the pool on the object, `order` by order from its base up. Pauses at every `yield`, so it can be spread over frames. */
export function* buildShape(name: ShapeName, total: number, order: Uint32Array, random: () => number): Generator<void, Cloud> {
  const shape = SHAPES[name];
  const burning = Math.round(total * shape.fire);
  const drifting = Math.round(total * DRIFTING);
  const seats = total - burning - drifting;
  // The far side is never seen, so its grains go to the near side instead.
  const { arrive } = POSES[name];
  const views = [-0.16, 0, 0.5, 1].map((k) => turned(name, k * (arrive || 0.16)).elements);
  const seen = (put: Put): Put => (x, y, z, nx, ny, nz, tone, edge) => {
    if (views.some((m) => m[2] * nx + m[6] * ny + m[10] * nz > -0.22)) put(x, y, z, nx, ny, nz, tone, edge);
  };
  // A coarse pass tells how fine the bed can be.
  const coarse = 0.02;
  let count = 0;
  yield* shape.cover(seen(() => count++), coarse, random);
  const places: number[] = [];
  let step = coarse * Math.sqrt(count / (seats * 0.96));
  const PER = 8;
  for (let tries = 0; tries < 3; tries++) {
    places.length = 0;
    yield* shape.cover(seen((x, y, z, nx, ny, nz, tone, edge = 0) => places.push(x, y, z, nx, ny, nz, tone, edge)), step, random);
    if (places.length / PER <= seats) break;
    step *= Math.sqrt(places.length / PER / seats) * 1.01;
  }
  const found = places.length / PER;
  yield;

  const from = new Uint32Array(seats).map((_, i) => (i < found ? i : Math.floor(random() * found)));
  const fromBase = sorted(seats, (i) => (places[from[i] * PER + 1] + 1.1) / 2.3 + (random() - 0.5) * 0.07);
  yield;
  const height = Math.ceil(total / SHAPE_TEXTURE_WIDTH);
  const at = new Float32Array(SHAPE_TEXTURE_WIDTH * height * 4);
  const normal = new Uint16Array(SHAPE_TEXTURE_WIDTH * height * 4);
  const half = DataUtils.toHalfFloat;
  for (let i = 0; i < total; i++) {
    const o = order[i] * 4;
    if (i < seats) {
      const k = from[fromBase[i]] * PER;
      at.set([places[k], places[k + 1], places[k + 2], places[k + 6]], o);
      normal.set([half(places[k + 3]), half(places[k + 4]), half(places[k + 5]), half(places[k + 7])], o);
    } else if (i < seats + drifting) {
      const k = from[Math.floor(random() * seats)] * PER;
      at.set([places[k], places[k + 1], places[k + 2], places[k + 6]], o);
      normal.set([half(places[k + 3]), half(places[k + 4]), half(places[k + 5]), half(DRIFTER)], o);
    } else {
      // The flame: angle and distance from its middle; the shader lets it stream.
      const a = random() * Math.PI * 2;
      const r = Math.sqrt(random());
      at.set([Math.sin(a) * r, 0, Math.cos(a) * r, FIRE + random() * 0.99], o);
      normal.set([half(Math.sin(a)), 0, half(Math.cos(a)), 0], o);
    }
  }
  yield;
  const bounds: Bounds = { left: 9, right: -9, top: -9, bottom: 9 };
  const { hover } = POSES[name];
  const leans = [[0, 0], [LEAN.x, LEAN.y], [LEAN.x, -LEAN.y], [-LEAN.x, LEAN.y], [-LEAN.x, -LEAN.y], [arrive, 0]];
  for (const [y, x] of leans) {
    const m = turned(name, y, x).elements;
    const reach = (px: number, py: number, pz: number) => {
      // What is nearer looks bigger.
      const near = 1 / (1 - NEAR * (m[2] * px + m[6] * py + m[10] * pz));
      const sx = (m[0] * px + m[4] * py + m[8] * pz) * near;
      const sy = (m[1] * px + m[5] * py + m[9] * pz) * near;
      bounds.left = Math.min(bounds.left, sx);
      bounds.right = Math.max(bounds.right, sx);
      bounds.top = Math.max(bounds.top, sy + hover);
      bounds.bottom = Math.min(bounds.bottom, sy - hover);
    };
    for (let k = 0; k < places.length; k += PER * 3) reach(places[k], places[k + 1], places[k + 2]);
    if (burning) reach(0, TRAIL_END, 0);
    yield;
  }
  return { at: seatMap(at, FloatType), normal: seatMap(normal, HalfFloatType), step, bounds };
}
