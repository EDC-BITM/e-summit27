/* The opening as one continuous move: every value below is a smooth function of time.
   `time` runs through ribbons and word. `gust` starts when the wind takes the word apart, which is
   normally at GUST_AT, or straight away if the visitor skips.
   Ribbons to 0.6s, word built by 1.2s, held to 1.6s, blown away by 2.3s, each step starting before
   the last has finished. */

export const GUST_AT = 1.6;
/** Seconds into the gust when the grains have left the place where the real title goes. */
export const TITLE_AT = 0.24;

export function ease(from: number, to: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

function blend<T extends Record<string, number | number[]>>(a: T, b: T, k: number): T {
  const out: Record<string, number | number[]> = {};
  for (const name in a) {
    const x = a[name];
    const y = b[name];
    out[name] = Array.isArray(x) ? x.map((v, i) => mix(v, (y as number[])[i], k)) : mix(x as number, y as number, k);
  }
  return out as T;
}

type Triple = [number, number, number];
type Shot = { at: number; eye: Triple; look: Triple; fov: number };

const SHOTS: Shot[] = [
  { at: 0, eye: [-3.4, -2.3, 8.6], look: [1.6, 0.2, -2], fov: 48 },
  { at: 0.6, eye: [-3.6, -2.1, 10.4], look: [0.5, 0.25, -0.5], fov: 41 },
  { at: 1.15, eye: [-2.9, -1.9, 13.0], look: [0.04, 0.24, 0], fov: 31 },
  { at: 1.65, eye: [-2.4, -1.5, 12.7], look: [0.03, 0.26, 0], fov: 30 },
  { at: 2.4, eye: [-1.2, -0.7, 12.5], look: [0.2, 0.05, 0], fov: 30 },
];
const HERO_SHOT: Shot = { at: 0, eye: [0, 0, 13], look: [0, 0, 0], fov: 30 };

const SWEEP = {
  light: [2.0, 0.8, -7] as Triple,
  power: 1.3,
  key: [-0.45, 0.85, 0.35] as Triple,
  keyColour: [2.5, 2.15, 2.1] as Triple,
  ambient: [0.11, 0.034, 0.08] as Triple,
  /** Core strength, haze strength, core size, haze size. */
  air: [0.05, 0.42, 0.26, 0.62] as [number, number, number, number],
  wide: 1.7,
  fog: 0.036,
  reach: 11,
  bloom: 0.15,
  exposure: 1.0,
  edges: 0.3,
};
export type GrainMood = typeof SWEEP;
const WORD: GrainMood = {
  ...SWEEP,
  light: [0, 0.2, -3],
  power: 1.6,
  key: [-0.5, 0.80, 0.40],
  keyColour: [1.8, 1.46, 1.46],
  bloom: 0.08,
  ambient: [0.2, 0.08, 0.15],
  air: [0.17, 0.50, 0.30, 0.52],
  wide: 2.4,
  fog: 0.028,
  reach: 6.4,
  edges: 0.2,
};
const HERO: GrainMood = {
  ...SWEEP,
  light: [4.2, 0.4, -3],
  power: 0.9,
  key: [-0.62, 0.7, 0.35],
  keyColour: [2.6, 2.2, 2.16],
  air: [0.08, 0.50, 0.22, 0.44],
  wide: 1.1,
  fog: 0.030,
  reach: 5.5,
  edges: 0.6,
};

function shotAt(time: number): Shot {
  const last = SHOTS.length - 1;
  const t = Math.min(SHOTS[last].at, Math.max(0, time));
  let i = 0;
  while (i < last - 1 && t > SHOTS[i + 1].at) i++;
  const a = SHOTS[i];
  const b = SHOTS[i + 1];
  const span = b.at - a.at;
  const u = (t - a.at) / span;
  const curve = (read: (s: Shot) => number) => {
    const slope = (k: number) => {
      const from = SHOTS[Math.max(0, k - 1)];
      const to = SHOTS[Math.min(last, k + 1)];
      return (read(to) - read(from)) / (to.at - from.at);
    };
    return (
      (2 * u ** 3 - 3 * u ** 2 + 1) * read(a) +
      (u ** 3 - 2 * u ** 2 + u) * span * slope(i) +
      (3 * u ** 2 - 2 * u ** 3) * read(b) +
      (u ** 3 - u ** 2) * span * slope(i + 1)
    );
  };
  const triple = (read: (s: Shot) => Triple) => [0, 1, 2].map((k) => curve((s) => read(s)[k])) as Triple;
  return { at: t, eye: triple((s) => s.eye), look: triple((s) => s.look), fov: curve((s) => s.fov) };
}

export function grainMoment(time: number, gust: number) {
  const word = ease(0.4, 1.15, time);
  const hero = ease(0, 0.85, gust);
  return {
    word,
    hero,
    shot: blend(shotAt(time), HERO_SHOT, hero),
    mood: blend(blend(SWEEP, WORD, word), HERO, ease(0, 0.7, gust)),
    wind: mix(mix(17, 2.4, ease(0.5, 1.25, time)), 1, ease(0.4, 1.3, gust)) + 9 * ease(0, 0.2, gust) * (1 - ease(0.25, 1.2, gust)),
    flutter: mix(mix(3.6, 1.6, ease(0.7, 1.2, time)), 1, ease(0.5, 1.5, gust)),
  };
}
