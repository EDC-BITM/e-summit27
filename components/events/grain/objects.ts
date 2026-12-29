/* The eight objects of the events: how each one stands, how it is lit, and how it moves.

   The shapes themselves are point files in public/assets/models/events, made from 3D models by
   scripts/build-event-objects.mjs. To swap an object: convert the new model, then change its entry here.
   Nothing else needs to know. A part is named after its mesh in the model, without the colour. */

import { Euler, Matrix4, Quaternion, Vector3, Vector4 } from "three";
import { ease } from "./timeline";

type Triple = [x: number, y: number, z: number];

/** What the shader does with an object besides moving its parts. */
export const BENDS = { none: 0, hourglass: 1, pen: 2, bull: 3, shark: 4, crane: 5 };

export type Moment = {
  /** Seconds since the object was finished. */
  t: number;
  /** For ever-lasting movements: 0 to 1 as they begin, and always 0 with reduced motion. */
  calm: number;
  /** Where a part is to go. Nothing happens to parts that are not named. */
  part: (name: string, matrix: Matrix4) => void;
  /** Four values for the shader's own movements. */
  bend: Vector4;
  /** The middle of every part in the model, and the course of a drawn line. */
  middles: Record<string, Vector3>;
  line: Triple[];
};

export type Stance = {
  /** Where the camera stands: degrees to the right of front, and up. */
  angle: [right: number, up: number];
  /** Where the light comes from, and the way loose grains drift off. */
  light: Triple;
  dust: Triple;
  /** What the pink places of the model are: the one bright key detail, a quiet darker line, or like the body. */
  pink: (part: string, x: number, y: number) => "key" | "line" | "body";
  /** Evens out how bright the objects look next to each other. */
  bright?: number;
  /** How much light its key detail needs before it turns bright: large ones more. */
  spare?: number;
  /** Larger grains, for broad smooth surfaces, so that no gap between them shows as a dark dot. */
  grain?: number;
  hover?: number;
  bends?: number;
  /** Everything has found its final place after this many seconds. */
  rests: number;
  move?: (now: Moment) => void;
  /** The same, slower and smaller, for objects that fade in. It ends in the same place. */
  quiet?: (now: Moment) => void;
  /** Parts that come flying in: they may start outside the free space. */
  flies?: string[];
};

/** One light for all of them. */
const LEFT_ABOVE: Triple = [-0.68, 0.70, 0.22];

/** Turned by `turn` and grown by `size` about `about`, then moved by `by`. */
function moved(about: Vector3, by: Triple = [0, 0, 0], turn?: Quaternion | null, size = 1) {
  return new Matrix4()
    .compose(new Vector3(...by).add(about), turn ?? new Quaternion(), new Vector3(size, size, size))
    .multiply(new Matrix4().makeTranslation(-about.x, -about.y, -about.z));
}
const about = (x: number, y: number, z: number) => new Quaternion().setFromEuler(new Euler(x, y, z));
const HIDDEN = new Matrix4().makeScale(0, 0, 0);
const steady = (from: number, to: number, t: number) => Math.min(1, Math.max(0, (t - from) / (to - from)));
/** Off fast, then slower and slower. */
const thrown = (from: number, to: number, t: number) => 1 - (1 - steady(from, to, t)) ** 3;

/** Starts and stops softly. */
const slowly = (from: number, to: number, t: number) => {
  const x = steady(from, to, t);
  return x * x * (3 - 2 * x);
};
/** Up to full strength, and gone again for good. */
const once = (from: number, to: number, t: number) => Math.sin(Math.PI * steady(from, to, t)) ** 2;

const hourglass: Stance = {
  grain: 1.2,
  bright: 1.5,
  angle: [20, 12],
  pink: (part) => (part === "product" ? "body" : "key"),
  light: LEFT_ABOVE,
  dust: [0.75, 0.42, -0.2],
  bends: BENDS.hourglass,
  rests: 6.5,
  move({ t, part, bend }) {
    const run = steady(0.2, 6.4, t);
    // The sand sinks towards the neck it runs through.
    part("sand_top", moved(new Vector3(0, 0.08, 0), [0, 0, 0], null, 1 - 0.2 * run));
    // How high the product has grown.
    bend.set(-0.83 + 0.51 * run * (1.15 - 0.15 * run), 0, 0, 0);
  },
  quiet({ t, part, bend }) {
    // The last part of the hour. Then the sand stands still.
    const run = 0.55 + 0.45 * slowly(0, 9, t);
    part("sand_top", moved(new Vector3(0, 0.08, 0), [0, 0, 0], null, 1 - 0.2 * run));
    const x = steady(0, 9, t);
    bend.set(-0.83 + 0.51 * run * (1.15 - 0.15 * run), 5 * (x - x ** 4 / 4), 1, 0);
  },
};

const pen: Stance = {
  grain: 1.3,
  bright: 1.3,
  angle: [12, 24],
  pink: (part) => (part === "signature" ? "key" : "line"),
  light: LEFT_ABOVE,
  dust: [0.8, 0.35, -0.2],
  bends: BENDS.pen,
  rests: 4,
  move({ t, part, bend, line }) {
    const drawn = steady(0.25, 3.3, t);
    // Its tip goes where the line is.
    const last = line.length - 1;
    const x = drawn * last;
    const i = Math.min(last - 1, Math.floor(x));
    const at = new Vector3(...line[i]).lerp(new Vector3(...line[i + 1]), x - i);
    const end = new Vector3(...line[last]);
    const lean = 1 - ease(3.1, 3.9, t);
    part("body", moved(end, at.sub(end).toArray(), about(0.05 * lean, 0, 0.1 * lean + 0.035 * Math.sin(drawn * 38) * lean)));
    bend.set(drawn, 0, 0, 0);
  },
  quiet({ t, part, bend, line }) {
    // Most of the name is there already; the pen writes its end.
    const drawn = 0.5 + 0.5 * slowly(0, 3.8, t);
    const last = line.length - 1;
    const x = drawn * last;
    const i = Math.min(last - 1, Math.floor(x));
    const at = new Vector3(...line[i]).lerp(new Vector3(...line[i + 1]), x - i);
    const end = new Vector3(...line[last]);
    const lean = 1 - slowly(2.6, 4.2, t);
    part("body", moved(end, at.sub(end).toArray(), about(0.02 * lean, 0, 0.04 * lean)));
    bend.set(drawn, 0, 0, 0);
  },
};

const bull: Stance = {
  grain: 1.5,
  bright: 1.35,
  angle: [30, 7],
  pink: (part, _x, y) => (part === "body" && y > 0.2 ? "key" : "line"),
  light: LEFT_ABOVE,
  dust: [-0.75, 0.3, -0.2],
  bends: BENDS.bull,
  rests: 3.2,
  move({ t, calm, bend }) {
    const low = ease(0.2, 1.1, t) * (1 - 0.45 * ease(2.2, 3.2, t));
    const paw = steady(0.8, 2.2, t);
    bend.set(0.2 * low, Math.sin(paw * Math.PI * 2) * Math.sin(paw * Math.PI), calm * Math.sin(t * 1.7), calm * Math.sin(t * 1.15));
  },
  quiet({ t, calm, bend }) {
    // The head goes down, the hoof scrapes once, and the tail swings once.
    const paw = steady(1.6, 4, t);
    const still = calm * (1 - slowly(4, 6.5, t));
    bend.set(0.11 * slowly(0, 2.4, t), 0.5 * Math.sin(paw * Math.PI * 2) * Math.sin(paw * Math.PI), still * 0.7 * Math.sin(t * 1.1), still * 0.6 * Math.sin(t * 0.8));
  },
};

/** The mast stands here. */
const MAST = new Vector3(0.484, 0, -0.04);
const crane: Stance = {
  bright: 1.5,
  angle: [-32, 20],
  pink: (part) => (part.startsWith("crane") ? "key" : "line"),
  light: LEFT_ABOVE,
  dust: [0.75, 0.35, -0.2],
  bends: BENDS.crane,
  rests: 3.4,
  move({ t, part, bend }) {
    const turn = moved(MAST, [0, 0, 0], about(0, 0.16 * (1 - ease(0.1, 1.9, t)), 0));
    part("crane", turn);
    part("crane_load", turn);
    // How far the load hangs below its place in the model: from right under the jib down to the columns.
    bend.set(-0.2 + 0.305 * ease(0.9, 3.3, t), 0, 0, 0);
  },
  quiet({ t, part, bend }) {
    const turn = moved(MAST, [0, 0, 0], about(0, 0.07 * (1 - slowly(0, 3, t)), 0));
    part("crane", turn);
    part("crane_load", turn);
    bend.set(-0.02 + 0.125 * slowly(1.8, 4.8, t), 0, 0, 0);
  },
};

const shark: Stance = {
  grain: 1.3,
  bright: 0.98,
  angle: [42, 3],
  pink: (part, x) => (part === "body" && x > 0.42 && x < 0.86 ? "key" : "line"),
  light: LEFT_ABOVE,
  dust: [-0.75, 0.2, -0.2],
  hover: 0.02,
  bends: BENDS.shark,
  rests: 1.5,
  move({ t, calm, bend }) {
    bend.set(t * 1.9, calm, 0, 0);
  },
  quiet({ t, calm, bend }) {
    bend.set(t * 1.05, calm * 0.6, 0, 0);
  },
};

/** The middle of the screen, a little inside. */
const SCREEN = new Vector3(-0.1, 0.22, 0.02);
const computer: Stance = {
  grain: 1.2,
  bright: 1.7,
  angle: [30, 14],
  pink: (part) => (part === "pointer" ? "key" : "line"),
  light: LEFT_ABOVE,
  dust: [0.7, 0.45, -0.25],
  rests: 3.9,
  move({ t, part, middles }) {
    ["window_1", "window_2", "window_3"].forEach((name, i) => {
      const out = thrown(0.1 + i * 0.7, 1.1 + i * 0.7, t);
      const by = SCREEN.clone().sub(middles[name]).multiplyScalar(1 - out).toArray();
      part(name, out > 0 ? moved(middles[name], by, null, 0.12 + 0.88 * out) : HIDDEN);
    });
    const come = ease(2.3, 3.2, t);
    // One click: down, and up again.
    const press = Math.sin(steady(3.35, 3.7, t) * Math.PI);
    const tip = new Vector3(0.2, 0.26, 0.97);
    part("pointer", come > 0 ? moved(tip, [0.45 * (1 - come), -0.5 * (1 - come), 0.1 * (1 - come) - 0.05 * press], null, (0.4 + 0.6 * come) * (1 - 0.16 * press)) : HIDDEN);
  },
  quiet({ t, part, middles }) {
    // The windows are there from the start and come a little closer, one after the other.
    ["window_1", "window_2", "window_3"].forEach((name, i) => {
      const back = 0.13 * (1 - slowly(0.35 * i, 1.6 + 0.35 * i, t));
      part(name, moved(middles[name], SCREEN.clone().sub(middles[name]).multiplyScalar(back).toArray()));
    });
    const away = 1 - slowly(1.2, 3, t);
    part("pointer", moved(new Vector3(0.2, 0.26, 0.97), [0.17 * away, -0.19 * away, 0.03 * away - 0.03 * once(3.2, 3.9, t)]));
  },
};

/** Middle of each reel in the model, and where the film wound round it begins. */
const REELS: Record<string, Triple> = { reel_back: [-0.4056, 0.6971, 0.137], reel_front: [0.1091, 0.6468, 0.112] };
const camera: Stance = {
  grain: 1.2,
  bright: 1.45,
  spare: 0.27,
  angle: [30, 8],
  pink: (part, x, y) => (part in REELS && Math.hypot(x - REELS[part][0], y - REELS[part][1]) > REELS[part][2] ? "key" : "line"),
  light: LEFT_ABOVE,
  dust: [-0.7, 0.4, -0.25],
  rests: 0,
  move({ t, calm, part, middles }) {
    // A slow start; then for as long as it is there.
    const turned = -0.55 * (t - 0.6 * (1 - Math.exp(-t / 0.6))) * Math.min(1, calm * 9);
    for (const name of ["reel_back", "reel_front", "crank"]) part(name, moved(middles[name], [0, 0, 0], about(0, 0, name === "crank" ? turned * 1.6 : turned)));
  },
  quiet({ t, calm, part, middles }) {
    const turned = -0.28 * (t - 1.2 * (1 - Math.exp(-t / 1.2))) * Math.min(1, calm * 9);
    for (const name of ["reel_back", "reel_front", "crank"]) part(name, moved(middles[name], [0, 0, 0], about(0, 0, turned)));
  },
};

/** The stumps as they lie in the model: their middle and the way they point. */
const STUMPS: Record<string, { at: Triple; up: Triple; x: number }> = {
  stump_left: { at: [-0.616, 0.027, -0.116], up: [-0.138, 0.989, -0.053], x: -0.37 },
  stump_middle: { at: [-0.048, -0.002, -0.232], up: [0.15, 0.972, -0.183], x: 0 },
  stump_right: { at: [0.492, 0.063, -0.359], up: [0.385, 0.894, -0.231], x: 0.37 },
};
const BAILS: Record<string, { along: Triple; x: number; spin: number }> = {
  bail_left: { along: [0.83, 0.441, 0.343], x: -0.185, spin: 1 },
  bail_right: { along: [0.548, -0.407, -0.731], x: 0.185, spin: -1 },
};
const HIT = 1.15;
const stumps: Stance = {
  grain: 1.2,
  bright: 1.55,
  spare: 0.5,
  angle: [18, 8],
  pink: (part) => (part === "ball" ? "key" : part.startsWith("bail") ? "body" : "line"),
  light: LEFT_ABOVE,
  dust: [0.75, 0.3, -0.2],
  rests: 2.6,
  flies: ["ball"],
  move({ t, part, middles }) {
    const Y = new Vector3(0, 1, 0);
    // They fly apart at once and swing out softly.
    const fall = thrown(HIT, HIT + 0.95, t);
    const back = 1 - fall;
    for (const [name, { at, up, x }] of Object.entries(STUMPS)) {
      const upright = new Quaternion().setFromUnitVectors(new Vector3(...up).normalize(), Y);
      part(name, moved(new Vector3(...at), [(x - at[0]) * back, (0.045 - at[1]) * back, (-0.16 - at[2]) * back], new Quaternion().slerp(upright, back)));
    }
    const fly = thrown(HIT, HIT + 1.3, t);
    for (const [name, { along, x, spin }] of Object.entries(BAILS)) {
      const middle = middles[name];
      const lying = new Quaternion().setFromUnitVectors(new Vector3(...along).normalize(), new Vector3(1, 0, 0));
      const turn = new Quaternion().slerp(lying, 1 - fly).premultiply(about(0, 0, spin * Math.PI * 2 * fly * (1 - fly) * 1.4));
      const lift = 0.16 * Math.sin(Math.PI * fly) * (1 - fly);
      part(name, moved(middle, [(x - middle.x) * (1 - fly), (0.7 - middle.y) * (1 - fly) + lift, (-0.16 - middle.z) * (1 - fly)], turn));
    }
    const come = steady(HIT - 0.42, HIT, t);
    const spin = about(-5 * (1 - thrown(HIT - 0.42, HIT + 0.9, t)), 0, 0);
    part("ball", come > 0 ? moved(middles.ball, [0.75 * (1 - come), 0.42 * (1 - come) ** 2, 1.7 * (1 - come)], spin, Math.min(1, 0.2 + come * 1.6)) : HIDDEN);
  },
  quiet({ t, part, middles }) {
    // The ball is on its way already. It hits, the stumps tilt, the bails come off.
    const hit = 0.6;
    const back = 1 - thrown(hit, hit + 1.7, t);
    for (const [name, { at, up, x }] of Object.entries(STUMPS)) {
      const upright = new Quaternion().setFromUnitVectors(new Vector3(...up).normalize(), new Vector3(0, 1, 0));
      part(name, moved(new Vector3(...at), [(x - at[0]) * back, (0.045 - at[1]) * back, (-0.16 - at[2]) * back], new Quaternion().slerp(upright, back)));
    }
    const on = 1 - thrown(hit, hit + 2, t);
    for (const [name, { along, x }] of Object.entries(BAILS)) {
      const middle = middles[name];
      const lying = new Quaternion().setFromUnitVectors(new Vector3(...along).normalize(), new Vector3(1, 0, 0));
      part(name, moved(middle, [(x - middle.x) * on, (0.7 - middle.y) * on, (-0.16 - middle.z) * on], new Quaternion().slerp(lying, on)));
    }
    const far = 1 - steady(0, hit, t);
    part("ball", moved(middles.ball, [0.34 * far, 0.12 * far, 0.7 * far], about(-1.2 * (1 - thrown(0, hit + 1.6, t)), 0, 0)));
  },
};

export const OBJECTS = {
  hourglass,
  "fountain-pen": pen,
  bull,
  "building-crane": crane,
  shark,
  computer,
  "film-camera": camera,
  "cricket-stumps": stumps,
} satisfies Record<string, Stance>;
export type ShapeName = keyof typeof OBJECTS;
export const stanceOf = (name: ShapeName): Stance => OBJECTS[name];
