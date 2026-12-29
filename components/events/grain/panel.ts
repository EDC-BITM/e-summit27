import type { Box } from "./createGrains";

/** Room an object needs under the panel's text, in pixels. */
const LEAST = 190;
/** Clear space around an object, more of it above the window's edge, and the most it may be high. */
const CLEAR = 34;
const CLEAR_BELOW = 46;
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
  /** From the bottom of the page's main part up to where a canvas must end, so that it lets go exactly when the panel does. */
  end?: number;
  /** Phones: the panel is a strip across the window, this high. Undefined where it is a column. */
  strip?: number;
  /** How far the panel is from where it sticks, in the window. */
  offset: () => number;
};

/** Phones: the strip needs this much window, and the object gets this much of its width. */
const LEAST_WINDOW = 480;
const SHARE = 0.4;
/** Clear space around an object there, and where the longest line of text beside it ends. */
const STRIP_CLEAR = 27;
const TEXT_END = 200;

/** The strip under the site's header, with the object on its right. */
function readStrip(root: HTMLElement, pin: HTMLElement, list: DOMRect): Panel | null {
  const { left, width, height, top } = pin.getBoundingClientRect();
  const header = parseFloat(getComputedStyle(pin).paddingTop) || 0;
  if (window.innerHeight < LEAST_WINDOW || getComputedStyle(pin).display !== "grid") return null;
  const page = root.getBoundingClientRect().top;
  const story = pin.parentElement!.getBoundingClientRect().top - page;
  const from = left + width * (1 - SHARE) - 8;
  const free = { left: Math.max(from, left + TEXT_END + STRIP_CLEAR), right: left + width - STRIP_CLEAR, top: header + 7, bottom: height - STRIP_CLEAR };
  const x = (free.left + free.right) / 2;
  return {
    top: story,
    x,
    y: (free.top + free.bottom) / 2,
    width: free.right - free.left,
    height: free.bottom - free.top,
    free,
    pin: { left: 0, right: from - 4, top: 0, bottom: height - 2 },
    chapters: { left: 0, right: window.innerWidth, top: list.top - page, bottom: list.bottom - page - 44 },
    gutter: { x, width: 90, top: story - 90, bottom: story + header * 0.6 },
    strip: height,
    offset: () => (pin.isConnected ? pin.getBoundingClientRect().top : top),
  };
}

/** The space for an object in the pinned panel, or null where there is none (low windows). */
export function readPanel(root: HTMLElement): Panel | null {
  const pin = root.querySelector<HTMLElement>(".evx-pin");
  const story = pin?.parentElement;
  const chapters = root.querySelector<HTMLElement>("#evx-chapters");
  if (!pin || !story || !chapters) return null;
  const list = chapters.getBoundingClientRect();
  const { left, width } = pin.getBoundingClientRect();
  if (list.left < left + width) return readStrip(root, pin, list);
  const stuck = parseFloat(getComputedStyle(pin).top) || 0;
  const from = stuck + pin.offsetHeight + GAP;
  const room = window.innerHeight - from - GAP;
  if (room < LEAST) return null;
  const height = Math.min(room, MOST);
  const page = root.getBoundingClientRect().top;
  const under = stuck + pin.offsetHeight + CLEAR;
  const foot = window.innerHeight - CLEAR_BELOW;
  const spare = Math.max(0, foot - under - TALLEST) / 2;
  const start = story.getBoundingClientRect().top - page;
  return {
    top: start - stuck,
    end: root.getBoundingClientRect().bottom - story.getBoundingClientRect().bottom - (window.innerHeight - stuck - pin.offsetHeight),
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
