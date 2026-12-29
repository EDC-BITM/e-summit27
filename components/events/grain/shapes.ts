/* The 3D objects of the pinned panel, as places for the grains: every surface is covered by an even
   bed, and every cut edge gets its own crisp line. Units: an object is about 2 high. */

import { DataTexture, DataUtils, Euler, FloatType, HalfFloatType, Matrix4, NearestFilter, RGBAFormat } from "three";
import { readCutout } from "./cutout";

export const SHAPE_TEXTURE_WIDTH = 400;

/** What a grain is made of. FIRE plus 0..1 is its place along the flame. */
const WHITE = 0;
const PINK = 1;
const WINE = 2;
const SHINE = 2.5;
const FIRE = 3;

/** `edge` is 1 on polished edges, the only places that sparkle. */
type Put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, tone: number, edge?: number) => void;
/** Covers the whole object with grains `step` apart. */
type Shape = { fire: number; cover: (put: Put, step: number, random: () => number) => Generator<void> };
type Tone = (y: number) => number;
type Turn = [x: number, y: number, z: number];

/** How each object stands: turned about y, then x, then z. Its size follows from the free space.
    `arrive` is how far it is turned while it is built; it then turns to its place, once. */
export const POSES: Record<ShapeName, { turn: Turn; arrive: number; hover: number }> = {
  rocket: { turn: [0.16, -0.34, -0.42], arrive: 0, hover: 0.028 },
  key: { turn: [0.12, -0.5, -0.5], arrive: Math.PI / 2, hover: 0 },
};
/** The most an object leans towards the mouse. */
export const LEAN = { x: 0.13, y: 0.1 };
/** About one over the distance to the eye, for an object of the usual size. */
const NEAR = 0.105;
export const turned = (name: ShapeName, y = 0, x = 0) => {
  const [tx, ty, tz] = POSES[name].turn;
  return new Matrix4().makeRotationFromEuler(new Euler(tx + x, ty + y, tz, "ZXY"));
};

/** A turned solid, from its radius at every height. */
function lathe(put: Put, step: number, random: () => number, from: number, to: number, radius: (y: number) => number, tone: Tone, z = 0) {
  let turn = 0;
  for (let y = from; y < to; ) {
    const r = Math.max(0, radius(y));
    const slope = (radius(Math.min(to, y + 1e-3)) - radius(Math.max(from, y - 1e-3))) / 2e-3;
    const l = Math.hypot(1, slope);
    const count = Math.max(1, Math.round((Math.PI * 2 * r) / step));
    turn += 2.4;
    for (let i = 0; i < count; i++) {
      const a = turn + ((i + 0.6 * (random() - 0.5)) / count) * Math.PI * 2;
      const up = y + ((random() - 0.5) * step * 0.6) / l;
      put(Math.sin(a) * r, up, Math.cos(a) * r + z, Math.sin(a) / l, -slope / l, Math.cos(a) / l, tone(up));
    }
    y += step / l;
  }
}

function disc(put: Put, step: number, y: number, r0: number, r1: number, up: number, tone: number) {
  for (let r = r0 + step / 2; r < r1; r += step) {
    const count = Math.max(1, Math.round((Math.PI * 2 * r) / step));
    for (let i = 0; i < count; i++) {
      const a = ((i + (r * 7.3) % 1) / count) * Math.PI * 2;
      put(Math.sin(a) * r, y, Math.cos(a) * r, 0, up, 0, tone);
    }
  }
}

/** A flat shape cut from a thick sheet, with polished edges on both sides. Drawn in object units. */
function plate(
  put: Put,
  step: number,
  random: () => number,
  box: [left: number, bottom: number, right: number, top: number],
  thick: number,
  cut: number,
  /** Rounded over like a ring, or a flat cut. */
  round: boolean,
  draw: (pen: CanvasRenderingContext2D) => void,
  tones: { front: number; edge: number; wall: number }
) {
  const [left, bottom, right, top] = box;
  const pad = 6;
  const unit = Math.max(right - left, top - bottom) / 420;
  const w = Math.ceil((right - left) / unit) + pad * 2;
  const h = Math.ceil((top - bottom) / unit) + pad * 2;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) return;
  pen.setTransform(1 / unit, 0, 0, -1 / unit, pad - left / unit, pad + top / unit);
  draw(pen);
  const { depth, inward, rim } = readCutout(pen, w, h, unit);
  const X = (px: number) => left + (px - pad) * unit;
  const Y = (py: number) => top - (py - pad) * unit;
  const face = thick / 2;
  const cell = step / unit;
  let again = false;

  for (let gy = 0; gy < h; gy += cell) {
    for (let gx = 0; gx < w; gx += cell) {
      for (const side of [1, -1]) {
        // Where the surface turns away it is longer than it looks from the front, so it needs more grains.
        for (let left = 1; left > 0; left--) {
          const px = gx + (random() - 0.5) * cell * 0.5;
          const py = gy + (random() - 0.5) * cell * 0.5;
          const d = depth(px, py);
          if (d < (round ? step * 0.05 : step * 0.25)) continue;
          const onCut = d < cut;
          const [ix, iy] = onCut ? inward(px, py) : [0, 0];
          const lean = onCut ? (round ? (1 - d / cut) * 0.995 : 0.72) : 0;
          const up = Math.sqrt(1 - lean * lean);
          if (round && left === 1 && up < 0.8 && !again) {
            left += Math.min(5, Math.round(1.3 / up));
            again = true;
          }
          const z = face - (round ? cut * (1 - up) : Math.max(0, cut - d));
          put(X(px), Y(py), z * side, -ix * lean, iy * lean, up * side, onCut ? tones.edge : tones.front, onCut && !round ? 1 : 0);
        }
        again = false;
      }
    }
  }
  // Along the edge, in order and evenly spaced: tight lines on each side, and the wall between them.
  const wall = thick - cut * 2;
  const rows: { z: number; tone: number; lean: number }[] = [];
  for (const side of [1, -1]) {
    for (const k of [0.9, 1.05]) rows.push({ z: side * (face - cut * k), tone: k < 1 ? tones.edge : tones.wall, lean: k < 1 ? (round ? 0.2 : 0.69) * side : 0 });
  }
  const walls = Math.max(1, Math.round((wall / step) * 1.1));
  for (let i = 0; i < walls; i++) rows.push({ z: ((i + 0.5) / walls - 0.5) * wall, tone: tones.wall, lean: 0 });
  for (const line of outlines(rim, w)) {
    const count = Math.max(3, Math.round((line.length * unit) / (step * 0.88)));
    rows.forEach(({ z, tone, lean }, row) => {
      const flat = Math.sqrt(1 - lean * lean);
      for (let i = 0; i < count; i++) {
        const t = ((i + (row % 2) / 2 + 0.3 * random()) / count) * line.length;
        const [ax, ay] = line[Math.floor(t) % line.length];
        const [bx, by] = line[(Math.floor(t) + 1) % line.length];
        let px = ax + (bx - ax) * (t % 1);
        let py = ay + (by - ay) * (t % 1);
        const [ix, iy] = inward(px, py);
        const slide = (step * 0.3 - depth(px, py)) / unit;
        px += ix * slide;
        py += iy * slide;
        put(X(px), Y(py), z, -ix * flat, iy * flat, lean, tone, lean ? 1 : 0);
      }
    });
  }
}

/** The edge pixels of a drawing as closed lines, with the pixel steps smoothed away. Evenly long steps. */
function outlines(rim: number[], w: number) {
  const left = new Set(rim);
  const lines: [number, number][][] = [];
  const around = [1, w, -1, -w, w + 1, w - 1, -w + 1, -w - 1];
  for (const start of rim) {
    if (!left.delete(start)) continue;
    const walk = [start];
    for (let at: number | undefined = start; at !== undefined; ) {
      const here: number = at;
      const next = around.find((d) => left.has(here + d));
      at = next === undefined ? undefined : here + next;
      if (at !== undefined) {
        left.delete(at);
        walk.push(at);
      }
    }
    if (walk.length < 12) continue;
    const soft = walk.map((_, i): [number, number] => {
      let x = 0;
      let y = 0;
      for (let k = -3; k <= 3; k++) {
        const p = walk[(i + k + walk.length) % walk.length];
        x += p % w;
        y += Math.floor(p / w);
      }
      return [x / 7, y / 7];
    });
    // Slanted steps are longer than straight ones: measure, then cut into steps of one pixel.
    const even: [number, number][] = [];
    let rest = 0;
    soft.forEach(([x, y], i) => {
      const [nx, ny] = soft[(i + 1) % soft.length];
      const long = Math.hypot(nx - x, ny - y);
      for (; rest < long; rest++) even.push([x + ((nx - x) * rest) / long, y + ((ny - y) * rest) / long]);
      rest -= long;
    });
    lines.push(even);
  }
  return lines;
}

/** The same grains, turned about the upright axis and moved. */
function placed(put: Put, angle: number, dx = 0, dy = 0, dz = 0): Put {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return (x, y, z, nx, ny, nz, tone, edge) =>
    put(x * c + z * s + dx, y + dy, -x * s + z * c + dz, nx * c + nz * s, ny, -nx * s + nz * c, tone, edge);
}

const hull = (y: number) => {
  if (y > 0.2) return 0.285 * Math.pow(Math.max(0, 1 - ((y - 0.2) / 0.8) ** 2), 0.78);
  return 0.285 - 0.115 * Math.pow((0.2 - y) / 0.75, 1.7);
};

const rocket: Shape = {
  fire: 0.09,
  *cover(put, step, random) {
    // The hull leaves the window open, so nothing shows through the glass.
    const skin: Put = (x, y, z, ...rest) => {
      if (z < 0 || Math.hypot(x, y - 0.27) > 0.112) put(x, y, z, ...rest);
    };
    lathe(skin, step, random, -0.55, 0.999, hull, (y) => (y > 0.63 ? PINK : y > 0.6 ? WINE : y < -0.43 && y > -0.46 ? WINE : WHITE));
    yield;
    // The engine bell, with a dark mouth.
    lathe(put, step, random, -0.7, -0.55, (y) => 0.12 + 0.075 * ((-0.55 - y) / 0.15) ** 0.8, () => WINE);
    disc(put, step, -0.55, 0.11, 0.17, -1, WINE);
    disc(put, step, -0.685, 0, 0.185, -1, WINE);
    yield;
    // The window: a raised ring round dark glass.
    const out = hull(0.27) - 0.012;
    const ring = 0.118;
    const tube = 0.034;
    const turns = Math.round((Math.PI * 2 * tube) / step);
    for (let j = 0; j < turns; j++) {
      const b = (j / turns) * Math.PI * 2;
      const r = ring + tube * Math.cos(b);
      const count = Math.round((Math.PI * 2 * r) / step);
      for (let i = 0; i < count; i++) {
        const a = ((i + (j % 2) / 2 + 0.4 * random()) / count) * Math.PI * 2;
        put(Math.cos(a) * r, 0.27 + Math.sin(a) * r, out + tube * Math.sin(b), Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b), PINK, j % 4 ? 0 : 1);
      }
    }
    // Dark glass with one curved reflection, up on the side of the light.
    const glass = (x: number, y: number) => {
      const r = Math.hypot(x, y) / ring;
      const along = Math.abs(((Math.atan2(y, x) * 180) / Math.PI - 135) / 48);
      return along < 1 && Math.abs(r - 0.52) < 0.105 * Math.sqrt(1 - along * along) ? SHINE : WINE;
    };
    disc((x, _, z) => put(x, z + 0.27, out + 0.014, x * 2.2, z * 2.2, 0.95, glass(x, z)), step * 0.8, 0, 0, ring - tube * 0.5, 1, WINE);
    // Three fins, one of them towards us.
    for (let k = 0; k < 3; k++) {
      yield;
      const fin = placed(put, (k * Math.PI * 2) / 3 - Math.PI / 2 - 0.24);
      plate(fin, step, random, [0.1, -0.86, 0.62, 0.02], 0.075, 0.02, false, (pen) => {
        pen.beginPath();
        pen.moveTo(0.2, 0.0);
        pen.bezierCurveTo(0.42, -0.1, 0.58, -0.34, 0.585, -0.82);
        pen.bezierCurveTo(0.5, -0.64, 0.36, -0.55, 0.13, -0.52);
        pen.closePath();
        pen.fill();
      }, { front: PINK, edge: PINK, wall: PINK });
    }
  },
};

const key: Shape = {
  fire: 0,
  *cover(put, step, random) {
    const tones = { front: WHITE, edge: WHITE, wall: PINK };
    // The bow: three rings grown together.
    plate(put, step, random, [-0.5, 0.2, 0.5, 1.06], 0.17, 0.056, true, (pen) => {
      const lobes = [[0, 0.79], [-0.235, 0.475], [0.235, 0.475]];
      pen.beginPath();
      for (const [x, y] of lobes) {
        pen.moveTo(x + 0.24, y);
        pen.arc(x, y, 0.24, 0, Math.PI * 2);
      }
      pen.moveTo(0.1, 0.58);
      pen.arc(0, 0.58, 0.1, 0, Math.PI * 2);
      pen.fill();
      pen.globalCompositeOperation = "destination-out";
      pen.beginPath();
      for (const [x, y] of lobes) {
        pen.moveTo(x + 0.125, y);
        pen.arc(x, y, 0.125, 0, Math.PI * 2);
      }
      pen.fill();
      pen.globalCompositeOperation = "source-over";
    }, tones);
    yield;
    // The shaft, with two collars and a round tip.
    const bump = (y: number, at: number, half: number, size: number) => size * Math.sqrt(Math.max(0, 1 - ((y - at) / half) ** 2));
    lathe(put, step, random, -1.06, 0.3, (y) => {
      if (y < -1.0) return 0.07 * Math.sqrt(Math.max(0, 1 - ((-1.0 - y) / 0.06) ** 2));
      return 0.07 + bump(y, 0.2, 0.05, 0.075) + bump(y, 0.07, 0.03, 0.045);
    }, (y) => (y > 0.15 && y < 0.25 ? PINK : WHITE));
    yield;
    // The bit.
    plate(put, step, random, [0.0, -0.98, 0.5, -0.42], 0.17, 0.056, true, (pen) => {
      // One solid block with a cross-shaped set of slots, so it never reads as a letter.
      pen.fillRect(0.02, -0.96, 0.46, 0.53);
      pen.clearRect(0.32, -0.735, 0.2, 0.08);
      pen.clearRect(0.205, -1, 0.08, 0.17);
      pen.clearRect(0.205, -0.56, 0.08, 0.2);
    }, tones);
  },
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

const SHAPES = { rocket, key };
export type ShapeName = keyof typeof SHAPES;

/** `step` is the distance between neighbouring grains. */
export type Cloud = { at: DataTexture; normal: DataTexture; step: number; bounds: Bounds };
/** How far the standing object reaches, whatever the mouse does. */
export type Bounds = { left: number; right: number; top: number; bottom: number };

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
  const texture = (data: Float32Array | Uint16Array, type: typeof FloatType | typeof HalfFloatType) => {
    const map = new DataTexture(data, SHAPE_TEXTURE_WIDTH, height, RGBAFormat, type, undefined, undefined, undefined, NearestFilter, NearestFilter);
    map.needsUpdate = true;
    return map;
  };
  return { at: texture(at, FloatType), normal: texture(normal, HalfFloatType), step, bounds };
}
