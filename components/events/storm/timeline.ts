/* The opening as one continuous move: every value below is a smooth function of time.
   `time` runs through swirl and word. `gust` starts when the wind takes the word apart, which is
   normally at GUST_AT, or straight away if the visitor skips.
   Swirl to about 0.6s, word built by 1.2s, held to 1.6s, blown away by 2.3s. Each step starts
   before the one ahead of it has finished. */

/** The gust starts here, and the real title with it. */
export const GUST_AT = 1.6;

type Triple = [number, number, number];
type Shot = { at: number; eye: Triple; look: Triple; fov: number };
export type Mood = {
  light: Triple;
  power: number;
  key: Triple;
  keyColour: Triple;
  ambient: Triple;
  /** Core strength, haze strength, core size, haze size. */
  air: [number, number, number, number];
  /** How much wider than tall the light is. */
  wide: number;
  fog: number;
  fly: number;
  /** Half the width of the area that casts shadows. */
  shadow: number;
  focus: number;
  aperture: number;
  shafts: number;
  bloom: number;
  exposure: number;
  edges: number;
};

const SHOTS: Shot[] = [
  { at: 0, eye: [2.2, -5.6, 17], look: [0.5, -0.4, 0], fov: 50 },
  { at: 0.6, eye: [-1.2, -3.1, 12], look: [0.2, 0.35, 0], fov: 43 },
  { at: 1.15, eye: [-2.6, -1.75, 13.3], look: [0.02, 0.24, 0], fov: 31 },
  { at: 1.65, eye: [-2.25, -1.4, 12.9], look: [0.03, 0.26, 0], fov: 30 },
  { at: 2.4, eye: [-1.2, -0.7, 12.5], look: [0.2, 0.05, 0], fov: 30 },
];
const HERO_SHOT: Shot = { at: 0, eye: [0, 0, 13], look: [0, 0, 0], fov: 30 };

const SWIRL: Mood = {
  light: [0.3, 1.4, -4],
  power: 1.5,
  key: [-0.5, 0.75, 0.6],
  keyColour: [1.0, 0.86, 0.84],
  ambient: [0.15, 0.04, 0.09],
  air: [0.4, 0.75, 0.25, 0.62],
  wide: 1.25,
  fog: 0.034,
  fly: 1.3,
  shadow: 12,
  focus: 11,
  aperture: 0.016,
  shafts: 0.3,
  bloom: 0.05,
  exposure: 0.95,
  edges: 0.16,
};
const WORD: Mood = {
  light: [0, 0.05, -2.6],
  power: 1.9,
  key: [-0.42, 0.72, 0.5],
  keyColour: [1.75, 1.5, 1.38],
  ambient: [0.1, 0.034, 0.055],
  air: [0.56, 0.42, 0.26, 0.48],
  wide: 2.5,
  fog: 0.026,
  fly: 1.1,
  shadow: 6.4,
  focus: 13.2,
  aperture: 0.009,
  shafts: 0.85,
  bloom: 0.05,
  exposure: 0.95,
  edges: 0.1,
};
const HERO: Mood = {
  light: [3.7, 0.5, -3],
  power: 0.5,
  key: [-0.5, 0.7, 0.65],
  keyColour: [1.4, 1.2, 1.1],
  ambient: [0.14, 0.05, 0.08],
  air: [0.24, 0.62, 0.2, 0.48],
  wide: 1.1,
  fog: 0.032,
  fly: 0.9,
  shadow: 6,
  focus: 12.8,
  aperture: 0.016,
  shafts: 0.25,
  bloom: 0.045,
  exposure: 0.95,
  edges: 0.5,
};

export function ease(from: number, to: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export function blend<T extends Record<string, number | number[]>>(a: T, b: T, k: number): T {
  const out: Record<string, number | number[]> = {};
  for (const name in a) {
    const x = a[name];
    const y = b[name];
    out[name] = Array.isArray(x) ? x.map((v, i) => mix(v, (y as number[])[i], k)) : mix(x as number, y as number, k);
  }
  return out as T;
}

/** A smooth path through the shots; the camera never stops at one. */
function shotAt(time: number): Shot {
  const last = SHOTS.length - 1;
  const t = Math.min(SHOTS[last].at, Math.max(0, time));
  let i = 0;
  while (i < last - 1 && t > SHOTS[i + 1].at) i++;
  const span = SHOTS[i + 1].at - SHOTS[i].at;
  const u = (t - SHOTS[i].at) / span;
  const curve = (read: (s: Shot) => number) => {
    const slope = (k: number) => {
      const a = SHOTS[Math.max(0, k - 1)];
      const b = SHOTS[Math.min(last, k + 1)];
      return (read(b) - read(a)) / (b.at - a.at);
    };
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      (2 * u3 - 3 * u2 + 1) * read(SHOTS[i]) +
      (u3 - 2 * u2 + u) * span * slope(i) +
      (3 * u2 - 2 * u3) * read(SHOTS[i + 1]) +
      (u3 - u2) * span * slope(i + 1)
    );
  };
  const triple = (read: (s: Shot) => Triple) => [0, 1, 2].map((k) => curve((s) => read(s)[k])) as Triple;
  return { at: t, eye: triple((s) => s.eye), look: triple((s) => s.look), fov: curve((s) => s.fov) };
}

/** Everything the picture needs at one moment. `gust` is below zero until the gust starts. */
export function momentAt(time: number, gust: number) {
  const word = ease(0.4, 1.15, time);
  const hero = ease(0, 0.85, gust);
  return {
    word,
    hero,
    shot: blend(shotAt(time), HERO_SHOT, hero),
    mood: blend(blend(SWIRL, WORD, word), HERO, ease(0, 0.7, gust)),
    /** Speed of the one wind that carries everything: strong, easing for the word, a gust, then calm. */
    wind: mix(mix(17, 2.4, ease(0.5, 1.25, time)), 1, ease(0.4, 1.3, gust)) + 12 * ease(0, 0.2, gust) * (1 - ease(0.25, 1.2, gust)),
    flutter: mix(mix(4.6, 3, ease(0.7, 1.2, time)), 1, ease(0.5, 1.5, gust)),
  };
}
