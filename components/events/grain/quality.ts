/* Watches the frame rate. If frames stay slow for half a second, it gives something up:
   first pixel ratio, then glow, then grains. It never climbs back, so the picture cannot flicker. */

export type Quality = { ratio: number; glow: number; grains: number };

const SLOW_MS = 1000 / 50;
const WINDOW_MS = 500;
/** Time to let a change take effect before judging again. */
const GRACE_MS = 350;

export function createQuality(top: number, apply: (quality: Quality) => void) {
  const steps: Quality[] = [
    { ratio: 1.25, glow: 1, grains: 1 },
    { ratio: 1, glow: 1, grains: 1 },
    { ratio: 1, glow: 0, grains: 1 },
    { ratio: 1, glow: 0, grains: 0.65 },
    { ratio: 0.8, glow: 0, grains: 0.4 },
  ].filter((s) => s.ratio < top || s.glow < 1);
  let level = 0;
  let sum = 0;
  let count = 0;
  let wait = GRACE_MS;

  return {
    get level() {
      return level;
    },
    /** Our own one-off work is not a slow picture: start judging afresh. */
    settle() {
      wait = GRACE_MS;
      sum = 0;
      count = 0;
    },
    frame(ms: number) {
      // A long gap is a hidden tab or a page load, not a slow picture.
      if (ms > 250) return;
      if (wait > 0) {
        wait -= ms;
        return;
      }
      sum += ms;
      count++;
      if (sum < WINDOW_MS) return;
      if (sum / count > SLOW_MS && level < steps.length) {
        apply(steps[level++]);
        wait = GRACE_MS;
      }
      sum = 0;
      count = 0;
    },
  };
}
