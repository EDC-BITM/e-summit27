/* Where the object of an event stands, and the glow behind it. */

export type Art = {
  /** The middle of the square an object's image fills, and the length of its sides. */
  x: number;
  y: number;
  size: number;
  /** How far the glow reaches from there. */
  glow: { rx: number; ry: number };
};

/** Every image is this many pixels wide, and its object reaches this far across it. */
export const FILE = 1200;
const REACH = 1100 / FILE;

/** Clear space around an object, and room for its float and its tilt. */
const CLEAR = 25;
const FLOAT = 4;
const LEANS = 4;
/** Where the longest line of text beside it ends in the phone strip. */
const TEXT_END = 202;
/** The menu button above the phone strip ends here. */
const MENU_END = 48;

/** Seen from the panel's own corner. `foot` is the window's lower edge, or the strip's. */
export function placeArt({ width, height, foot, strip }: { width: number; height: number; foot: number; strip: boolean }): Art {
  const free = strip ? { left: TEXT_END, right: width, top: MENU_END } : { left: -CLEAR, right: width + CLEAR, top: height };
  const spare = CLEAR + (strip ? 1 : LEANS);
  const top = free.top + spare + FLOAT;
  const reach = Math.min(free.right - free.left - 2 * spare, foot - spare - top);
  const size = Math.floor(Math.min(reach / REACH, FILE / 2));
  const x = Math.round((free.left + free.right) / 2);
  const y = Math.round((top + foot - spare) / 2);
  // The glow ends before the window or the strip does, and before the events' own column.
  const glow = strip ? { rx: size * 1.2, ry: Math.min(size, foot - 2 - y) } : { rx: Math.min(width / 2 + 60, size), ry: Math.min(size, foot - y + 40) };
  return { x, y, size, glow };
}
