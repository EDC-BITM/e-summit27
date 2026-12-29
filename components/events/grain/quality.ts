/* Watches the frame rate. When frames stay slow for about a second, it gives something up:
   first pixel ratio, then glow, then grains. After five smooth seconds it takes one step back up,
   once at most, so the picture can never go back and forth. */

export type Quality = { ratio: number; glow: number; grains: number };

/** Slower than 50 frames a second is slow; close to 60 is smooth. */
const SLOW_MS = 1000 / 50;
const SMOOTH_MS = 1000 / 55;
const SLOW_FOR_MS = 1000;
const SMOOTH_FOR_MS = 5000;
/** Frames are judged by their average over about this long. */
const MEMORY_MS = 200;
/** Time to let a change take effect before judging again. */
const GRACE_MS = 350;

export function createQuality(top: number, apply: (quality: Quality) => void) {
  const steps: Quality[] = [
    { ratio: top, glow: 1, grains: 1 },
    ...[
      { ratio: 1.25, glow: 1, grains: 1 },
      { ratio: 1, glow: 1, grains: 1 },
      { ratio: 1, glow: 0, grains: 1 },
      { ratio: 1, glow: 0, grains: 0.65 },
      { ratio: 0.8, glow: 0, grains: 0.4 },
    ].filter((s) => s.ratio < top || s.glow < 1),
  ];
  let level = 0;
  let climbed = false;
  let average = 1000 / 60;
  let slowFor = 0;
  let smoothFor = 0;
  let wait = GRACE_MS;

  const afresh = () => {
    average = 1000 / 60;
    slowFor = 0;
    wait = GRACE_MS;
  };
  const go = (to: number) => {
    level = to;
    smoothFor = 0;
    afresh();
    apply(steps[level]);
  };

  return {
    get level() {
      return level;
    },
    /** Our own one-off work is not a slow picture: start judging afresh. */
    settle: afresh,
    /** `seen` is false while the window is hidden or in the background: browsers slow it down on purpose. */
    frame(ms: number, seen: boolean) {
      // A long gap is a hidden tab or a page load, not a slow picture.
      if (!seen || ms > 250) return afresh();
      if (wait > 0) {
        wait -= ms;
        return;
      }
      // One long frame counts as one slow frame, not as many.
      average += (Math.min(ms, 50) - average) * (1 - Math.exp(-ms / MEMORY_MS));
      slowFor = average > SLOW_MS ? slowFor + ms : 0;
      smoothFor = average < SMOOTH_MS ? smoothFor + ms : 0;
      if (slowFor >= SLOW_FOR_MS && level < steps.length - 1) go(level + 1);
      else if (smoothFor >= SMOOTH_FOR_MS && level > 0 && !climbed) {
        climbed = true;
        go(level - 1);
      }
    },
  };
}
