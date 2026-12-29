import type { Box } from "./createGrains";

/** Room an object needs under the panel's text, in pixels. */
const LEAST = 190;
/** Clear space around an object, and the most it may be high. */
const CLEAR = 29;
const TALLEST = 540;
const MOST = 500;
const GAP = 14;

export type Panel = {
  /** Where the canvas must start in the page, so that it sticks exactly when the panel does. */
  top: number;
  /** The free space under the panel's text once both are stuck. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** What an object must stay inside of: the same space with a clear margin. */
  free: Box;
  /** The panel's own text, with the panel stuck. */
  pin: Box;
  /** The right column, with the page at the top. */
  chapters: Box;
  /** The gap between the two columns, with the page at the top: the way down from the hero. */
  gutter: { x: number; width: number; top: number; bottom: number };
  /** How far the panel is from where it sticks, in the window. */
  offset: () => number;
};

/** The space for an object in the pinned panel, or null where there is none (phones, low windows). */
export function readPanel(root: HTMLElement): Panel | null {
  const pin = root.querySelector<HTMLElement>(".evx-pin");
  const story = pin?.parentElement;
  const chapters = root.querySelector<HTMLElement>("#evx-chapters");
  if (!pin || !story || !chapters) return null;
  const list = chapters.getBoundingClientRect();
  const { left, width } = pin.getBoundingClientRect();
  if (list.left < left + width) return null;
  const stuck = parseFloat(getComputedStyle(pin).top) || 0;
  const from = stuck + pin.offsetHeight + GAP;
  const room = window.innerHeight - from - GAP;
  if (room < LEAST) return null;
  const height = Math.min(room, MOST);
  const page = root.getBoundingClientRect().top;
  const under = stuck + pin.offsetHeight + CLEAR;
  const foot = window.innerHeight - CLEAR;
  const spare = Math.max(0, foot - under - TALLEST) / 2;
  const start = story.getBoundingClientRect().top - page;
  return {
    top: start - stuck,
    x: left + width / 2,
    y: from + height / 2,
    width,
    height,
    free: { left: left + CLEAR, right: left + width - CLEAR, top: under + spare, bottom: foot - spare },
    pin: { left: 0, right: left + width, top: stuck - GAP, bottom: from - GAP },
    chapters: { left: list.left, right: window.innerWidth, top: list.top - page, bottom: list.bottom - page },
    gutter: {
      x: (left + width + list.left) / 2,
      width: list.left - left - width,
      top: start - 40,
      bottom: start - stuck + from + 10,
    },
    offset: () => pin.getBoundingClientRect().top - stuck,
  };
}
