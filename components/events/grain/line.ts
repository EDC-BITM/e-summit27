/* The closing line, as places for the grains. It lies exactly over the page's own heading. */

import type { DataTexture } from "three";
import { leftBehind } from "./leaving";
import { LINES, placeLetters } from "./letters";
import { seatTextures, sorted } from "./shapes";

/** One letter size, in the line's own units: the same proportions as the opening word. */
export const LETTER = 2.3;

/** Small letters get a little less depth than the opening word, or they would hide each other. */
const DEPTH = 0.75;

export type Line = { key: string; at: DataTexture; normal: DataTexture; step: number; reach: number };

/** Where the heading is, or null if the page has none. */
export type Closing = {
  lines: string[];
  letter: number;
  /** The middle of the text in the window, right now. */
  middle: () => { x: number; y: number };
  /** The buttons below it, right now. */
  buttons: () => DOMRect;
  /** 0 to 1 as the last event is scrolled away: its object breaks up and is gone at 1. */
  leave: () => number;
  /** With fades: the visitor has scrolled on from the last event, and the panel's text is going. */
  gone: () => boolean;
  /** How far the closing section has come up: at 1 the grains spell the whole line. */
  goal: () => number;
  /** The visitor has scrolled on from the line of grains: the page's own text takes its place. */
  said: () => boolean;
  /** The footer is coming up. */
  ending: () => boolean;
};

/** Places of the section's top in the window, in shares of its height: the line starts, is whole, and is read. */
const [STARTS, WHOLE, READ, UNREAD] = [0.74, 0.14, -0.56, -0.48];

export function readClosing(root: HTMLElement, height: number): Closing | null {
  const section = root.querySelector<HTMLElement>(".evx-close");
  const heading = section?.querySelector<HTMLElement>(".evx-close-line");
  const row = section?.querySelector<HTMLElement>(".evx-close-row");
  const last = root.querySelector<HTMLElement>("#evx-chapters > :last-child");
  if (!section || !heading || !row || !last) return null;
  const spans = [...heading.querySelectorAll("span")];
  const words = spans.map((span) => span.textContent ?? "");
  const broken = spans.length > 1 && spans[1].offsetTop > spans[0].offsetTop + 4;
  let read = false;
  return {
    lines: broken ? words : [words.join(" ")],
    letter: parseFloat(getComputedStyle(heading).fontSize),
    middle() {
      const box = heading.getBoundingClientRect();
      return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
    },
    buttons: () => row.getBoundingClientRect(),
    leave: () => leftBehind(last),
    gone: () => root.hasAttribute("data-left"),
    goal: () => Math.min(1, Math.max(0, (STARTS - section.getBoundingClientRect().top / height) / (STARTS - WHOLE))),
    said() {
      const top = section.getBoundingClientRect().top / height;
      if (top < READ) read = true;
      else if (top > UNREAD) read = false;
      return read;
    },
    ending: () => section.getBoundingClientRect().bottom < height,
  };
}

/** Seats every grain on the line. The first to leave the last object go furthest out. Pauses at every `yield`. */
export function* buildLine(lines: string[], family: string, total: number, order: Uint32Array, random: () => number): Generator<void, Line> {
  const pen = document.createElement("canvas").getContext("2d");
  if (pen) pen.font = `900 100px ${family}`;
  const width = Math.max(...lines.map((line) => [...line].reduce((sum, c) => sum + (pen?.measureText(c).width ?? 60), 0) / 100)) * LETTER;
  const letters = placeLetters(lines, family, width, total, random, LINES);
  yield;
  const far = sorted(total, (i) => 1 - Math.abs(letters.at[i * 3]) / width - 0.4 + 0.08 * (random() - 0.5));
  yield;
  const seating = seatTextures(total, (i, put) => {
    const k = far[i];
    const [x, y, deep] = letters.at.subarray(k * 3, k * 3 + 3);
    const [nx, ny, nz] = letters.normal.subarray(k * 3, k * 3 + 3);
    const face = letters.face[k];
    put(order[i], x, y, deep * DEPTH, nx, ny, nz, face > 1.5 ? 1 : 0, face === 1 ? 1 : 0);
  });
  while (seating.more(20_000)) yield;
  return { key: lines.join("|"), ...seating.maps(), step: letters.step, reach: width / 2 };
}
