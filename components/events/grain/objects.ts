/* The objects of the pinned panel, one for each event. Units: an object is about 2 high. */

/** How far the gavel is turned up at the top of its swing. */
export const LIFT = 0.5;

import { ball, box, BRIGHT, disc, edging, lathe, part, PINK, placed, plate, rod, SHINE, slab, WHITE, WINE, type Put, type Shape } from "./solids";

const hull = (y: number) => {
  if (y > 0.2) return 0.285 * Math.pow(Math.max(0, 1 - ((y - 0.2) / 0.8) ** 2), 0.78);
  return 0.285 - 0.115 * Math.pow((0.2 - y) / 0.75, 1.7);
};

export const rocket: Shape = {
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

export const key: Shape = {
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

/** Five candlesticks going up, under one price line. The last one grows: part 1, with the line's end as parts 2 and 3. */
export const candles: Shape = {
  fire: 0,
  *cover(put, step, random) {
    const bodies = [[-0.86, -0.4], [-0.72, -0.12], [-0.5, 0.1], [-0.3, 0.34], [-0.02, 0.84]];
    const wick = 0.11;
    const apart = 0.5;
    for (const [i, [low, high]] of bodies.entries()) {
      const x = (i - 2) * apart;
      const to = i === 4 ? part(put, 1) : put;
      const tone = i % 2 ? BRIGHT : PINK;
      box(to, step, random, [x, (low + high) / 2, 0], [0.205, (high - low) / 2, 0.19], 0.04, () => tone);
      rod(to, step, random, [[x, high - 0.02, 0], [x, high + wick, 0]], 0.04, tone);
      rod(to, step, random, [[x, low - wick, 0], [x, low + 0.02, 0]], 0.04, tone);
      yield;
    }
    const over = bodies.map(([, high], i): [number, number, number] => [(i - 2) * apart, high + wick + 0.15, 0]);
    const line = part(put, 2);
    rod(line, step, random, [[-1.22, over[0][1] - 0.1, 0], ...over], 0.02, WHITE);
    ball(part(put, 3), step, ...over[4], 0.055, WHITE);
  },
};

/** A blueprint with one rolled edge, and the building that rises out of it: part 1. */
export const plan: Shape = {
  fire: 0,
  *cover(put, step, random) {
    const ground = -0.55;
    const [wide, deep, thick] = [1.02, 0.78, 0.022];
    // White lines on pink: a frame, a wide grid, and the outline the building stands on.
    const near = (v: number, at: number, w: number) => Math.abs(v - at) < w;
    const drawn = (x: number, z: number) => {
      const frame = Math.max(Math.abs(x) / (wide - 0.09), Math.abs(z) / (deep - 0.09));
      if (frame > 1) return false;
      if (Math.abs(x) > wide - 0.115 || Math.abs(z) > deep - 0.115) return true;
      // Even squares that end exactly at the frame.
      const line = (v: number, half: number, count: number) => near((((v / half + 1) / 2) * count + 0.5) % 1, 0.5, (0.009 * count) / (half * 2));
      return line(x, wide - 0.1, 6) || line(z, deep - 0.1, 4);
    };
    box(put, step, random, [0, ground, 0], [wide, thick, deep], 0.018, ([x, , z], [, up]) => (up > 0.7 && drawn(x, z) ? WHITE : PINK));
    yield;
    // The rolled edge on the left.
    const r = 0.085;
    const around = Math.round((Math.PI * 2 * r) / step);
    const rows = Math.round((deep * 2) / step);
    for (let i = 0; i < around; i++) {
      const a = (i / around) * Math.PI * 2;
      for (let k = 0; k < rows; k++) {
        const z = ((k + random()) / rows) * deep * 2 - deep;
        put(-wide + Math.cos(a) * r, ground + r - thick + Math.sin(a) * r, z, Math.cos(a), Math.sin(a), 0, PINK);
      }
    }
    for (const side of [1, -1]) {
      for (let q = step / 2; q < r; q += step) {
        const count = Math.max(1, Math.round((Math.PI * 2 * q) / step));
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2;
          const winding = ((q / r) * 2.4 + a / (Math.PI * 2)) % 1;
          put(-wide + Math.cos(a) * q, ground + r - thick + Math.sin(a) * q, side * deep, 0, 0, side, winding < 0.3 ? WINE : PINK);
        }
      }
    }
    yield;
    const rising = part(put, 1);
    // Wide bands of windows, one to a floor.
    const floors = (height: number, count: number, w: number, d: number) => ([x, y, z]: number[], [nx, ny, nz]: number[]) => {
      if (ny > 0.5 || Math.max(Math.abs(nx), Math.abs(nz)) < 0.95) return BRIGHT;
      if ((Math.abs(nx) > 0.5 ? d - Math.abs(z) : w - Math.abs(x)) < 0.05) return BRIGHT;
      const f = ((y / height + 0.5) * count) % 1;
      return f > 0.34 && f < 0.82 ? WINE : BRIGHT;
    };
    const tower = 1.42;
    box(rising, step, random, [-0.12, ground + tower / 2, -0.1], [0.29, tower / 2, 0.29], 0.022, floors(tower, 6, 0.29, 0.29));
    yield;
    const wing = 0.62;
    box(rising, step, random, [0.42, ground + wing / 2, 0.02], [0.27, wing / 2, 0.36], 0.022, floors(wing, 3, 0.27, 0.36));
    yield;
    box(rising, step, random, [-0.12, ground + tower + 0.035, -0.1], [0.32, 0.035, 0.32], 0.02, () => PINK);
  },
};

const curve = (a: number[], b: number[], c: number[], d: number[]) => (t: number) => {
  const s = 1 - t;
  return [0, 1].map((k) => s * s * s * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t * t * t * d[k]);
};

/** A shark's fin (part 1) through a round patch of water (part 2). It swims to the left. */
export const fin: Shape = {
  fire: 0,
  *cover(put, step, random) {
    const level = -0.5;
    // Front edge and back edge, both from the water to the tip: the back one is hollow, the tip leans back.
    const front = curve([-0.72, 0], [-0.5, 0.42], [-0.12, 1.1], [0.56, 1.2]);
    const back = curve([0.5, 0], [0.26, 0.3], [0.24, 0.86], [0.56, 1.2]);
    const at = (t: number, s: number): [number, number, number] => {
      const under = Math.min(0, t);
      const [ax, ay] = front(Math.max(0, t));
      const [bx, by] = back(Math.max(0, t));
      const chord = Math.hypot(bx - ax, by - ay);
      const swell = 1.48 * Math.sqrt(s) - 0.63 * s - 1.76 * s * s + 1.42 * s ** 3 - 0.51 * s ** 4;
      return [ax + (bx - ax) * s, level + ay + (by - ay) * s + under, chord * 0.24 * swell];
    };
    const swim = part(put, 1);
    for (let t = -0.12; t < 1; ) {
      const [ax, ay] = at(t, 0);
      const [bx, by] = at(t, 1);
      const count = Math.max(2, Math.round((Math.hypot(bx - ax, by - ay) * 1.4) / step));
      for (let i = 0; i < count; i++) {
        const s = Math.min(0.999, Math.max(0.0004, ((i + 0.5 + (random() - 0.5) * 0.5) / count) ** 1.6));
        const h = t + (random() - 0.5) * step * 0.3;
        const p = at(h, s);
        const ds = at(h, s + 1e-4).map((v, k) => v - p[k]);
        const dt = at(h + 1e-4, s).map((v, k) => v - p[k]);
        const n = [ds[1] * dt[2] - ds[2] * dt[1], ds[2] * dt[0] - ds[0] * dt[2], ds[0] * dt[1] - ds[1] * dt[0]];
        const l = Math.hypot(...n) || 1;
        for (const side of [1, -1]) swim(p[0], p[1], p[2] * side, n[0] / l, n[1] / l, (n[2] / l) * side, WHITE);
      }
      const [cx, cy] = at(t + 0.001, 0);
      const [dx, dy] = at(t + 0.001, 1);
      t += (step * 0.001) / Math.max(Math.hypot(cx - ax, cy - ay), Math.hypot(dx - bx, dy - by));
    }
    yield;
    // The water has no edge: towards the outside it gets thinner and thinner, more in some places than in others.
    const water = part(put, 2);
    const wide = 1.2;
    for (let x = -wide; x < wide; x += step) {
      for (let z = -wide; z < wide; z += step) {
        const px = x + (random() - 0.5) * step * 0.5;
        const pz = z + (random() - 0.5) * step * 0.5;
        if (random() < 1.25 - shore(px, pz) * 1.35) water(px, level, pz, 0, 1, 0, PINK, 0);
      }
    }
  },
};

/** 0 on open water, 1 where the last loose grains are. */
function shore(x: number, z: number) {
  const a = Math.atan2(z, x);
  const reach = 1.05 + 0.07 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 7 + 2.3) + 0.03 * Math.sin(a * 13);
  const t = Math.min(1, Math.max(0, (Math.hypot(x, z) / reach - 0.6) / 0.5));
  return t * t * (3 - 2 * t);
}

/** Where the phone's outer layers stand before they slide together. The shader takes the same way back. */
const APART: [number, number, number] = [-0.92, 0.04, -0.3];

/** One phone in three layers: wires (part 1), blocks (part 2), and the finished screen (part 3). */
export const screens: Shape = {
  fire: 0,
  *cover(put, step, random) {
    const [w, h, r] = [0.5, 0.93, 0.14];
    const thick = 0.105;
    const [ax, ay, az] = APART;
    // The wires: an outline and what will be on it. In the end they lie inside the layer before them.
    const wires = placed(part(put, 1), 0, ax, ay, az);
    const wire = 0.026;
    /** A closed wire with round corners, through points that lie evenly along it. */
    const outline = (x: number, y: number, a: number, b: number, c: number) => {
      const line: [number, number, number][] = [];
      const to = (px: number, py: number) => {
        const [fx, fy] = line.length ? line[line.length - 1] : [px, py];
        const parts = Math.max(1, Math.round(Math.hypot(px - fx, py - fy) / 0.04));
        for (let i = 1; i <= parts; i++) line.push([fx + ((px - fx) * i) / parts, fy + ((py - fy) * i) / parts, 0]);
      };
      const turns = Math.max(2, Math.round((c * 1.57) / 0.04));
      for (const [k, [sx, sy]] of [[1, 1], [-1, 1], [-1, -1], [1, -1]].entries()) {
        for (let i = 0; i <= turns; i++) {
          const t = (k + i / turns) * (Math.PI / 2);
          to(x + sx * (a - c) + Math.cos(t) * c, y + sy * (b - c) + Math.sin(t) * c);
        }
      }
      to(line[0][0], line[0][1]);
      rod(wires, step, random, line, wire, WHITE);
    };
    outline(0, 0, w - 0.02, h - 0.02, r);
    outline(0, 0.42, 0.33, 0.3, 0.05);
    rod(wires, step, random, [[-0.31, 0.14, 0], [0.31, 0.7, 0]], wire * 0.8, WHITE);
    rod(wires, step, random, [[-0.31, 0.7, 0], [0.31, 0.14, 0]], wire * 0.8, WHITE);
    outline(0, -0.12, 0.33, 0.1, 0.05);
    outline(0, -0.58, 0.33, 0.13, 0.05);
    yield;
    // The blocks: a pink sheet with plain raised shapes on it.
    const blocks = part(put, 2);
    slab(blocks, step, w, h, r, thick, 0.022, 0.05, PINK);
    const inside = (x: number, y: number, a: number, b: number, c: number) =>
      Math.hypot(Math.max(Math.abs(x) - a + c, 0), Math.max(Math.abs(y) - b + c, 0)) < c;
    const sheet = (to: Put, tone: (x: number, y: number) => number) => {
      for (let x = -w; x < w; x += step) {
        for (let y = -h; y < h; y += step) {
          if (inside(x, y, w - 0.045, h - 0.045, r - 0.045)) to(x + (random() - 0.5) * step * 0.14, y + (random() - 0.5) * step * 0.14, thick / 2 - 0.01, 0, 0, 1, tone(x, y));
        }
      }
    };
    sheet(blocks, () => PINK);
    yield;
    const raise = thick / 2 + 0.012;
    box(blocks, step, random, [0, 0.42, raise], [0.33, 0.3, 0.03], 0.02, () => BRIGHT);
    box(blocks, step, random, [-0.175, -0.13, raise], [0.155, 0.13, 0.03], 0.02, () => WINE);
    box(blocks, step, random, [0.175, -0.13, raise], [0.155, 0.13, 0.03], 0.02, () => BRIGHT);
    box(blocks, step, random, [0, -0.58, raise], [0.33, 0.13, 0.03], 0.02, () => WINE);
    yield;
    // The finished phone: a white body and a dark screen with one picture, two lines and a button.
    const front = placed(part(put, 3), 0, -ax, -ay, -az);
    // What is on the screen: place, half its size, corner, and colour.
    const drawn: [x: number, y: number, a: number, b: number, c: number, tone: number][] = [
      [0, 0.4, 0.17, 0.17, 0.169, BRIGHT],
      [0, 0.4, 0.34, 0.34, 0.07, PINK],
      [-0.04, -0.12, 0.3, 0.05, 0.049, BRIGHT],
      [-0.12, -0.29, 0.22, 0.05, 0.049, BRIGHT],
      [0, -0.6, 0.34, 0.13, 0.129, PINK],
    ];
    slab(front, step, w, h, r, thick, 0.026, 0.058, BRIGHT);
    sheet(front, (x, y) => drawn.find(([px, py, a, b, c]) => inside(x - px, y - py, a - step * 0.6, b - step * 0.6, c - step * 0.6))?.[5] ?? WINE);
    for (const [x, y, a, b, c, tone] of drawn) edging(front, step, x, y, a - step * 0.3, b - step * 0.3, c, thick / 2 + 0.001, tone);
  },
};

/** A billboard on two posts. The lamps are part 1, the board's face is part 2, the posts are part 3. */
export const billboard: Shape = {
  fire: 0,
  *cover(put, step, random) {
    const [w, h, y] = [1.16, 0.52, 0.24];
    const posts = part(put, 3);
    for (const x of [-0.62, 0.62]) {
      box(posts, step, random, [x, -0.62, -0.06], [0.085, 0.38, 0.085], 0.02, () => BRIGHT);
      box(put, step, random, [x, -0.97, -0.06], [0.2, 0.045, 0.17], 0.02, () => PINK);
    }
    yield;
    // The frame stands a little before the face.
    const rim = 0.07;
    box(put, step, random, [0, y, -0.02], [w - 0.02, h - 0.02, 0.05], 0.015, () => WINE);
    for (const side of [1, -1]) {
      box(put, step, random, [0, y + side * (h - rim / 2), 0], [w, rim / 2 + 0.01, 0.1], 0.025, () => BRIGHT);
      box(put, step, random, [side * (w - rim / 2), y, 0], [rim / 2 + 0.01, h, 0.1], 0.025, () => BRIGHT);
    }
    yield;
    const face = part(put, 2);
    const [fw, fh] = [w - rim, h - rim];
    for (let px = -fw; px < fw; px += step) for (let py = -fh; py < fh; py += step) face(px, y + py, 0.036, 0, 0, 1, PINK);
    yield;
    const lamps = part(put, 1);
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.46;
      rod(put, step, random, [[x, y + h, 0], [x, y + h + 0.13, 0.04], [x, y + h + 0.16, 0.16]], 0.022, WHITE);
      ball(lamps, step, x, y + h + 0.13, 0.2, 0.088, PINK);
    }
  },
};

/** The gavel's handle ends here; the shader swings the gavel (part 1) about this point. */
const HAND: [number, number] = [1.12, -0.12];

/** A gavel over its round block, drawn at the top of its swing. The ring of grains is part 2. */
export const gavel: Shape = {
  fire: 0,
  *cover(put, step, random) {
    const foot = -0.92;
    const top = foot + 0.27;
    const x = -0.42;
    const block = placed(put, 0, x, 0, 0);
    lathe(block, step, random, foot, foot + 0.12, (y) => 0.6 - 0.03 * Math.max(0, (y - foot - 0.09) / 0.03) ** 2, () => PINK);
    disc(block, step, foot + 0.12, 0.44, 0.57, 1, PINK);
    lathe(block, step, random, foot + 0.12, top, (y) => 0.46 - 0.03 * Math.max(0, (y - top + 0.03) / 0.03) ** 2, () => BRIGHT);
    disc(block, step, top, 0, 0.43, 1, BRIGHT);
    yield;
    // Drawn as it is when it strikes, then turned up about the hand.
    const c = Math.cos(-LIFT);
    const s = Math.sin(-LIFT);
    const swung = part(put, 1);
    const swing: Put = (px, py, pz, nx, ny, nz, tone, edge) => {
      const [dx, dy] = [px - HAND[0], py - HAND[1]];
      swung(HAND[0] + dx * c - dy * s, HAND[1] + dx * s + dy * c, pz, nx * c - ny * s, nx * s + ny * c, nz, tone, edge);
    };
    const long = 0.47;
    const head = placed(swing, 0, x, top + long, 0);
    const shape = (y: number) => {
      const a = Math.abs(y);
      const end = Math.max(0, (a - long + 0.04) / 0.04);
      if (a > long - 0.17) return 0.37 - 0.04 * end * end;
      return a > long - 0.22 ? 0.3 : 0.325 - 0.02 * (a / long) ** 2;
    };
    lathe(head, step, random, -long, long, shape, (y) => (Math.abs(y) > long - 0.17 ? PINK : Math.abs(y) > long - 0.22 ? WINE : BRIGHT));
    for (const side of [1, -1]) {
      disc(head, step, side * long, 0, 0.33, side, PINK);
      // The ledge where the thick end begins.
      disc(head, step, side * (long - 0.17), 0.29, 0.37, -side, PINK);
    }
    yield;
    const y = HAND[1];
    rod(swing, step, random, [[x + 0.3, y, 0], [0.3, y, 0], [HAND[0], y, 0]], 0.085, BRIGHT);
    rod(swing, step, random, [[HAND[0] - 0.2, y, 0], [HAND[0] + 0.04, y, 0]], 0.12, PINK);
    yield;
    const ring = part(put, 2);
    for (let i = 0; i < 3600; i++) {
      const a = i * 2.3999632;
      ring(x + Math.cos(a) * 0.45, top - 0.02, Math.sin(a) * 0.45, Math.cos(a) * 0.3, 0.9, Math.sin(a) * 0.3, i % 5 < 3 ? PINK : WHITE);
    }
  },
};
