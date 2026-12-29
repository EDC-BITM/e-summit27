/* Places every grain of the word: an even bed over the rounded fronts, a crisp line along every
   outline, and the walls behind. */

import { readCutout } from "./cutout";

export const LETTER_DEPTH = 0.9;
const FONT_PX = 420;
const PAD = 16;
/** Width of the flat, polished cut along the edge of every front. */
const CUT = 0.085;

export type Letters = {
  at: Float32Array;
  normal: Float32Array;
  /** 0 front, 1 outline, 2 wall */
  face: Float32Array;
};

export function placeLetters(word: string, family: string, width: number, total: number, random: () => number): Letters {
  const at = new Float32Array(total * 3);
  const normal = new Float32Array(total * 3);
  const face = new Float32Array(total);
  const canvas = document.createElement("canvas");
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) return { at, normal, face };
  const font = `900 ${FONT_PX}px ${family}`;
  pen.font = font;
  const gap = FONT_PX * 0.06;
  const widths = [...word].map((c) => pen.measureText(c).width);
  const w = Math.ceil(widths.reduce((a, b) => a + b, 0) + gap * (word.length - 1)) + PAD * 2;
  const h = Math.ceil(FONT_PX * 0.76) + PAD * 2;
  canvas.width = w;
  canvas.height = h;
  pen.font = font;
  let pos = PAD;
  [...word].forEach((c, i) => {
    pen.fillText(c, pos, h - PAD - FONT_PX * 0.015);
    pos += widths[i] + gap;
  });
  const unit = width / (w - PAD * 2);
  const { depth, inward, rim, area } = readCutout(pen, w, h, unit);

  let n = 0;
  const put = (px: number, py: number, z: number, nx: number, ny: number, nz: number, kind: number) => {
    if (n >= total) return;
    at.set([(px - w / 2) * unit, (h / 2 - py) * unit, z], n * 3);
    normal.set([nx, ny, nz], n * 3);
    face[n++] = kind;
  };
  const front = LETTER_DEPTH / 2;

  // The outline: grains exactly on the edge, evenly spaced, so the letters stay sharp.
  const line = Math.round(total * 0.09);
  for (let i = 0; i < line; i++) {
    const cell = rim[Math.floor(((i + random()) / line) * rim.length)];
    let px = (cell % w) + random() - 0.5;
    let py = Math.floor(cell / w) + random() - 0.5;
    const [ix, iy] = inward(px, py);
    const slide = (0.007 - depth(px, py)) / unit;
    px += ix * slide;
    py += iy * slide;
    put(px, py, front - CUT * (0.9 + 0.2 * random()), -ix * 0.72, iy * 0.72, 0.69, 1);
  }

  // The walls.
  const walls = Math.round(total * 0.19);
  for (let i = 0; i < walls; i++) {
    const cell = rim[Math.floor(random() * rim.length)];
    let px = (cell % w) + random() - 0.5;
    let py = Math.floor(cell / w) + random() - 0.5;
    const [ix, iy] = inward(px, py);
    const slide = (0.015 + 0.02 * random() - depth(px, py)) / unit;
    px += ix * slide;
    py += iy * slide;
    put(px, py, front - CUT - 0.02 - ((i + random()) / walls) * (LETTER_DEPTH - CUT - 0.02), -ix, iy, 0, 2);
  }

  // The fronts: one grain per cell of a fine grid, so nothing shows through.
  const beds = total - n;
  const step = Math.sqrt(area / beds) * 0.99;
  for (let gy = PAD - step; gy < h - PAD + step; gy += step) {
    for (let gx = PAD - step; gx < w - PAD + step; gx += step) {
      const px = gx + (random() - 0.5) * step * 0.9;
      const py = gy + (random() - 0.5) * step * 0.9;
      const d = depth(px, py);
      if (d < 0.007) continue;
      const cut = d < CUT;
      const [ix, iy] = cut ? inward(px, py) : [0, 0];
      put(px, py, front - Math.max(0, CUT - d) + random() * 0.004, -ix * 0.72, iy * 0.72, cut ? 0.69 : 1, 0);
    }
  }
  while (n < total) {
    const k = Math.floor(random() * n);
    at.copyWithin(n * 3, k * 3, k * 3 + 3);
    normal.copyWithin(n * 3, k * 3, k * 3 + 3);
    face[n] = face[k];
    n++;
  }
  return { at, normal, face };
}
