/* The closing line, as places for the grains. It lies exactly over the page's own heading. */

import type { DataTexture } from "three";
import { LINES, placeLetters } from "./letters";
import { seatTextures, sorted } from "./shapes";
import { BRIGHT } from "./solids";

/** One letter size, in the line's own units: the same proportions as the opening word. */
export const LETTER = 2.3;

/** Small letters get less depth than the opening word, or they would hide each other. */
const DEPTH = 0.55;

export type Line = { key: string; at: DataTexture; normal: DataTexture; step: number; reach: number };

/** Where the heading is, or null if the page has none. */
export type Closing = {
  lines: string[];
  letter: number;
  /** The middle of the text in the window, right now. */
  middle: () => { x: number; y: number };
  /** The buttons below it, right now. */
  buttons: () => DOMRect;
  /** How far the last event has made room for the line: 0 not at all, 1 completely. */
  goal: () => number;
  /** 0 to 1 as the footer comes up. */
  leaving: () => number;
};

export function readClosing(root: HTMLElement, height: number): Closing | null {
  const section = root.querySelector<HTMLElement>(".evx-close");
  const heading = section?.querySelector<HTMLElement>(".evx-close-line");
  const row = section?.querySelector<HTMLElement>(".evx-close-row");
  const last = root.querySelector<HTMLElement>("#evx-chapters > :last-child");
  if (!section || !heading || !row || !last) return null;
  const spans = [...heading.querySelectorAll("span")];
  const words = spans.map((span) => span.textContent ?? "");
  const broken = spans.length > 1 && spans[1].offsetTop > spans[0].offsetTop + 4;
  // The line may only begin once the last event is scrolled on from the place where it snaps.
  const { scrollMarginTop, scrollSnapAlign } = getComputedStyle(last);
  const margin = parseFloat(scrollMarginTop) || 0;
  const rest = scrollSnapAlign === "start" ? margin : (height + margin - last.offsetHeight) / 2;
  const below = section.getBoundingClientRect().top - last.getBoundingClientRect().top;
  const from = Math.min(rest + below - height * 0.07, height * 0.86);
  const to = Math.min(height * 0.16, from * 0.4);
  return {
    lines: broken ? words : [words.join(" ")],
    letter: parseFloat(getComputedStyle(heading).fontSize),
    middle() {
      const box = heading.getBoundingClientRect();
      return { x: (box.left + box.right) / 2, y: (box.top + box.bottom) / 2 };
    },
    buttons: () => row.getBoundingClientRect(),
    goal: () => Math.min(1, Math.max(0, (from - section.getBoundingClientRect().top) / (from - to))),
    leaving: () => {
      const { bottom } = section.getBoundingClientRect();
      return Math.min(1, Math.max(0, (height - bottom) / 110));
    },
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
  const { at, normal } = seatTextures(total, (i, put) => {
    const k = far[i];
    const [x, y, deep] = letters.at.subarray(k * 3, k * 3 + 3);
    const [nx, ny, nz] = letters.normal.subarray(k * 3, k * 3 + 3);
    const face = letters.face[k];
    put(order[i], x, y, deep * DEPTH, nx, ny, nz, face > 1.5 ? 1 : BRIGHT, face === 1 ? 1 : 0);
  });
  return { key: lines.join("|"), at, normal, step: letters.step, reach: width / 2 };
}
