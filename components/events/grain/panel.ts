import { placeArt, type Art } from "../art";
import type { Box } from "./createGrains";

/** Room an object needs under the panel's text, and the distances around that room, in pixels. */
const LEAST = 190;
const GAP = 14;

export type Panel = {
  /** Where the canvas must start in the page, so that it sticks exactly when the panel does. */
  top: number;
  /** Where the object stands and how large it is, with the panel stuck. */
  art: Art;
  /** The panel's own text, with the panel stuck. */
  pin: Box;
  /** The right column, with the page at the top. */
  chapters: Box;
  /** Phones: the panel is a strip across the window, this high. Undefined where it is a column. */
  strip?: number;
  /** How far the panel is from where it sticks, in the window. */
  offset: () => number;
};

/** Phones: the strip needs this much window, and the grains keep out of the rest of its width. */
const LEAST_WINDOW = 480;
const SHARE = 0.4;

/** The strip under the site's header, with the object on its right. */
function readStrip(root: HTMLElement, pin: HTMLElement, list: DOMRect): Panel | null {
  const { left, width, height, top } = pin.getBoundingClientRect();
  if (window.innerHeight < LEAST_WINDOW || getComputedStyle(pin).display !== "grid") return null;
  const page = root.getBoundingClientRect().top;
  const story = pin.parentElement!.getBoundingClientRect().top - page;
  const from = left + width * (1 - SHARE) - 8;
  return {
    top: story,
    art: placeArt({ width, height, foot: height, strip: true }),
    pin: { left: 0, right: from - 4, top: 0, bottom: height - 2 },
    chapters: { left: 0, right: window.innerWidth, top: list.top - page, bottom: list.bottom - page - 44 },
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
  const page = root.getBoundingClientRect().top;
  const start = story.getBoundingClientRect().top - page;
  const art = placeArt({ width, height: pin.getBoundingClientRect().height, foot: window.innerHeight - stuck, strip: false });
  return {
    top: start - stuck,
    art: { ...art, x: art.x + left, y: art.y + stuck },
    pin: { left: 0, right: left + width, top: stuck - GAP, bottom: from - GAP },
    chapters: { left: list.left, right: window.innerWidth, top: list.top - page, bottom: list.bottom - page },
    offset: () => pin.getBoundingClientRect().top - stuck,
  };
}
