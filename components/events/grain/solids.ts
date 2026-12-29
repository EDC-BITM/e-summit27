/* The modelling tools: each one covers a solid with an even bed of grains, `step` apart. */

import { readCutout } from "./cutout";

/** What a grain is made of. FIRE plus 0..1 is its place along the flame. */
export const WHITE = 0;
/** Flat walls that must look as bright as a round white object. */
export const BRIGHT = 0.25;
export const PINK = 1;
export const WINE = 2;
export const SHINE = 2.5;
export const FIRE = 3;

/** `edge` is 1 on polished edges, the only places that sparkle. */
export type Put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, tone: number, edge?: number) => void;
/** Covers the whole object with grains `step` apart. */
export type Shape = { fire: number; cover: (put: Put, step: number, random: () => number) => Generator<void> };
export type Tone = (y: number) => number;

/** Grains of a moving part carry its number on top of their material; the shader moves them. */
export const PART = 8;

/** A turned solid, from its radius at every height. */
export function lathe(put: Put, step: number, random: () => number, from: number, to: number, radius: (y: number) => number, tone: Tone, z = 0) {
  let turn = 0;
  for (let y = from; y < to; ) {
    const r = Math.max(0, radius(y));
    const slope = (radius(Math.min(to, y + 1e-3)) - radius(Math.max(from, y - 1e-3))) / 2e-3;
    const l = Math.hypot(1, slope);
    const count = Math.max(1, Math.round((Math.PI * 2 * r) / step));
    turn += 2.4;
    for (let i = 0; i < count; i++) {
      const a = turn + ((i + 0.6 * (random() - 0.5)) / count) * Math.PI * 2;
      const up = y + ((random() - 0.5) * step * 0.4) / l;
      put(Math.sin(a) * r, up, Math.cos(a) * r + z, Math.sin(a) / l, -slope / l, Math.cos(a) / l, tone(y));
    }
    y += step / l;
  }
}

export function disc(put: Put, step: number, y: number, r0: number, r1: number, up: number, tone: number) {
  for (let r = r0 + step / 2; r < r1; r += step) {
    const count = Math.max(1, Math.round((Math.PI * 2 * r) / step));
    for (let i = 0; i < count; i++) {
      const a = ((i + (r * 7.3) % 1) / count) * Math.PI * 2;
      put(Math.sin(a) * r, y, Math.cos(a) * r, 0, up, 0, tone);
    }
  }
}

/** A flat shape cut from a thick sheet, with polished edges on both sides. Drawn in object units. */
export function plate(
  put: Put,
  step: number,
  random: () => number,
  box: [left: number, bottom: number, right: number, top: number],
  thick: number,
  cut: number,
  /** Rounded over like a ring, or a flat cut. */
  round: boolean,
  draw: (pen: CanvasRenderingContext2D) => void,
  tones: { front: number | ((x: number, y: number) => number); edge: number; wall: number }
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
  const front = tones.front;
  // A drawing on the front needs straight rows.
  const stray = typeof front === "number" ? 0.5 : 0.14;
  let again = false;

  for (let gy = 0; gy < h; gy += cell) {
    for (let gx = 0; gx < w; gx += cell) {
      for (const side of [1, -1]) {
        // Where the surface turns away it is longer than it looks from the front, so it needs more grains.
        for (let left = 1; left > 0; left--) {
          const px = gx + (random() - 0.5) * cell * stray;
          const py = gy + (random() - 0.5) * cell * stray;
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
          put(X(px), Y(py), z * side, -ix * lean, iy * lean, up * side, onCut ? tones.edge : typeof front === "number" ? front : front(X(gx), Y(gy)), onCut && !round ? 1 : 0);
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
export function placed(put: Put, angle: number, dx = 0, dy = 0, dz = 0): Put {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return (x, y, z, nx, ny, nz, tone, edge) =>
    put(x * c + z * s + dx, y + dy, -x * s + z * c + dz, nx * c + nz * s, ny, -nx * s + nz * c, tone, edge);
}

/** The same grains as a moving part. */
export function part(put: Put, which: number): Put {
  return (x, y, z, nx, ny, nz, tone, edge) => put(x, y, z, nx, ny, nz, tone + PART * which, edge);
}

type Point = [x: number, y: number, z: number];

/** A box with rounded edges. `tone` may depend on the place and on which way the face looks. */
export function box(put: Put, step: number, random: () => number, middle: Point, half: Point, r: number, tone: (p: Point, n: Point) => number) {
  const core = half.map((h) => h - r);
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;
    const nu = Math.max(1, Math.round((half[u] * 2) / step));
    const nv = Math.max(1, Math.round((half[v] * 2) / step));
    for (const side of [1, -1]) {
      for (let i = 0; i < nu; i++) {
        for (let j = 0; j < nv; j++) {
          const p: Point = [0, 0, 0];
          p[axis] = half[axis] * side;
          p[u] = ((i + 0.5 + (random() - 0.5) * 0.16) / nu) * 2 * half[u] - half[u];
          p[v] = ((j + 0.5 + (random() - 0.5) * 0.16) / nv) * 2 * half[v] - half[v];
          // Materials change along whole rows of grains, so their borders are straight.
          const row = [...p] as Point;
          row[u] = ((i + 0.5) / nu) * 2 * half[u] - half[u];
          row[v] = ((j + 0.5) / nv) * 2 * half[v] - half[v];
          const q = p.map((x, k) => Math.min(core[k], Math.max(-core[k], x)));
          const n = p.map((x, k) => x - q[k]) as Point;
          const l = Math.hypot(...n);
          for (let k = 0; k < 3; k++) {
            n[k] /= l;
            p[k] = q[k] + n[k] * r;
          }
          const bend = Math.max(...n.map(Math.abs));
          put(p[0] + middle[0], p[1] + middle[1], p[2] + middle[2], n[0], n[1], n[2], tone(row, n), bend < 0.8 ? 1 : 0);
        }
      }
    }
  }
}

/** A round rod along a line through all the points, with round ends. */
export function rod(put: Put, step: number, random: () => number, points: Point[], r: number, tone: number) {
  const at = (t: number): Point => {
    const x = Math.min(points.length - 1.0001, Math.max(0, t));
    const i = Math.floor(x);
    const f = x - i;
    const p = (k: number) => points[Math.min(points.length - 1, Math.max(0, k))];
    return [0, 1, 2].map((k) => {
      const [a, b, c, d] = [p(i - 1)[k], p(i)[k], p(i + 1)[k], p(i + 2)[k]];
      return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f);
    }) as Point;
  };
  const round = Math.max(5, Math.round((Math.PI * 2 * r) / step));
  for (let t = 0; t < points.length - 1; ) {
    const [x, y, z] = at(t);
    const [ax, ay] = at(t + 0.01);
    const long = Math.hypot(ax - x, ay - y) || 1;
    const sx = -(ay - y) / long;
    const sy = (ax - x) / long;
    for (let i = 0; i < round; i++) {
      const a = ((i + random() * 0.4) / round) * Math.PI * 2;
      put(x + sx * Math.cos(a) * r, y + sy * Math.cos(a) * r, z + Math.sin(a) * r, sx * Math.cos(a), sy * Math.cos(a), Math.sin(a), tone);
    }
    t += (step * 0.01) / long;
  }
  for (const [x, y, z] of [points[0], points[points.length - 1]]) ball(put, step, x, y, z, r, tone);
}

export function ball(put: Put, step: number, x: number, y: number, z: number, r: number, tone: number) {
  const count = Math.max(12, Math.round((Math.PI * 4 * r * r) / (step * step)));
  for (let i = 0; i < count; i++) {
    const up = 1 - ((i + 0.5) / count) * 2;
    const flat = Math.sqrt(1 - up * up);
    const a = i * 2.3999632;
    put(x + Math.cos(a) * flat * r, y + up * r, z + Math.sin(a) * flat * r, Math.cos(a) * flat, up, Math.sin(a) * flat, tone);
  }
}

/** Walks once round a rectangle with round corners, in even steps, with the way out at every place. */
function around(a: number, b: number, c: number, step: number, shift: number, at: (x: number, y: number, nx: number, ny: number) => void) {
  const [flat, tall, bend] = [2 * (a - c), 2 * (b - c), (Math.PI / 2) * c];
  const whole = 2 * flat + 2 * tall + 4 * bend;
  const count = Math.max(8, Math.round(whole / step));
  // From the right side's foot upwards: side, corner, side, corner.
  const sides: [number, number, number, number, number][] = [
    [a, -(b - c), 0, 1, tall],
    [a - c, b, -1, 0, flat],
    [-a, b - c, 0, -1, tall],
    [-(a - c), -b, 1, 0, flat],
  ];
  for (let i = 0; i < count; i++) {
    let s = ((i + shift) / count) * whole;
    for (const [x, y, dx, dy, long] of sides) {
      if (s < long) {
        at(x + dx * s, y + dy * s, dy, -dx);
        break;
      }
      s -= long;
      if (s < bend) {
        const t = s / c;
        const [nx, ny] = [dy * Math.cos(t) + dx * Math.sin(t), -dx * Math.cos(t) + dy * Math.sin(t)];
        const [mx, my] = [x + dx * long - dy * c, y + dy * long + dx * c];
        at(mx + nx * c, my + ny * c, nx, ny);
        break;
      }
      s -= bend;
    }
  }
}

/** A line that follows a rounded rectangle on a flat front, so that its edge is smooth. */
export function edging(put: Put, step: number, x: number, y: number, a: number, b: number, c: number, z: number, tone: number) {
  around(a, b, c, step * 0.85, 0, (px, py) => put(x + px, y + py, z, 0, 0, 1, tone));
}

/** A flat rounded body whose edge and frame are laid line by line along its outline, never in a grid.
    `frame` is how wide the front's border is; the rest of the front is up to the caller. */
export function slab(put: Put, step: number, w: number, h: number, c: number, thick: number, round: number, frame: number, tone: number) {
  const line = step * 0.88;
  let turn = 0;
  const loop = (inset: number, z: number, lean: number, edge: number) => {
    turn = (turn + 0.5) % 1;
    const flat = Math.sqrt(1 - lean * lean);
    around(w - inset, h - inset, Math.max(0.01, c - inset), line, turn, (x, y, nx, ny) => put(x, y, z, nx * flat, ny * flat, lean, tone, edge));
  };
  const walls = Math.max(1, Math.round((thick - round * 2) / line));
  for (let i = 0; i < walls; i++) loop(0, ((i + 0.5) / walls - 0.5) * (thick - round * 2), 0, 0);
  for (const side of [1, -1]) {
    const rows = Math.max(2, Math.round((round * Math.PI) / 2 / line));
    for (let i = 0; i < rows; i++) {
      const t = ((i + 0.5) / rows) * (Math.PI / 2);
      loop(round * (1 - Math.cos(t)), side * (thick / 2 - round + round * Math.sin(t)), side * Math.sin(t), 0.6);
    }
  }
  for (let inset = round + line / 2; inset < frame; inset += line) loop(inset, thick / 2, 1, 0);
}
