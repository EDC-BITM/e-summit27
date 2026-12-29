/* Shared by the page and the grains: when the last event is left behind. */

/** The last event is gone after this much of the window. */
const LEAVES_IN = 0.23;
/** Scrolled less than this many pixels, an event still counts as standing in its place. */
const STILL = 8;

/** How far the last event is scrolled away from the place where it snaps, 0 to 1. */
export function leftBehind(last: HTMLElement) {
  const height = window.innerHeight;
  const { scrollMarginTop, scrollSnapAlign } = getComputedStyle(last);
  const margin = parseFloat(scrollMarginTop) || 0;
  const { top, height: tall } = last.getBoundingClientRect();
  const rest = scrollSnapAlign === "start" ? margin : (height + margin - tall) / 2;
  return Math.min(1, Math.max(0, (rest - top - STILL) / (height * LEAVES_IN)));
}
