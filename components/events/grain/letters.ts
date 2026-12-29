/* Places every grain of the word: an even bed over the rounded fronts, a crisp line along every
   outline, and the walls behind. */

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

/** Distance in pixels to the nearest cell where `solid` differs, by two sweeps over the grid. */
function distanceTo(solid: Uint8Array, w: number, h: number, value: number) {
  const nearX = new Int16Array(w * h);
  const nearY = new Int16Array(w * h);
  const far = 1e4;
  for (let i = 0; i < solid.length; i++) nearX[i] = nearY[i] = solid[i] === value ? 0 : far;
  const length = (i: number) => nearX[i] * nearX[i] + nearY[i] * nearY[i];
  const pull = (i: number, from: number, dx: number, dy: number) => {
    const x = nearX[from] + dx;
    const y = nearY[from] + dy;
    if (x * x + y * y < length(i)) {
      nearX[i] = x;
      nearY[i] = y;
    }
  };
  for (let y = 1; y < h; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      pull(i, i - w, 0, 1);
      pull(i, i - 1, 1, 0);
      pull(i, i - w - 1, 1, 1);
      pull(i, i - w + 1, -1, 1);
    }
    for (let x = w - 2; x >= 0; x--) pull(y * w + x, y * w + x + 1, -1, 0);
  }
  for (let y = h - 2; y >= 0; y--) {
    for (let x = w - 2; x > 0; x--) {
      const i = y * w + x;
      pull(i, i + w, 0, -1);
      pull(i, i + 1, -1, 0);
      pull(i, i + w + 1, -1, -1);
      pull(i, i + w - 1, 1, -1);
    }
    for (let x = 1; x < w; x++) pull(y * w + x, y * w + x - 1, 1, 0);
  }
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = Math.sqrt(length(i));
  return out;
}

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
  const pixels = pen.getImageData(0, 0, w, h).data;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < solid.length; i++) solid[i] = pixels[i * 4 + 3] > 127 ? 1 : 0;
  const inner = distanceTo(solid, w, h, 0);
  const outer = distanceTo(solid, w, h, 1);
  const unit = width / (w - PAD * 2);

  /** Depth inside the letter, smoothly between pixels. Negative outside. */
  const depth = (px: number, py: number) => {
    const x = Math.min(w - 2.001, Math.max(1, px));
    const y = Math.min(h - 2.001, Math.max(1, py));
    const i = Math.floor(y) * w + Math.floor(x);
    const fx = x - Math.floor(x);
    const fy = y - Math.floor(y);
    const d = (k: number) => (solid[k] ? inner[k] - 0.5 : 0.5 - outer[k]);
    return ((d(i) * (1 - fx) + d(i + 1) * fx) * (1 - fy) + (d(i + w) * (1 - fx) + d(i + w + 1) * fx) * fy) * unit;
  };
  const inward = (px: number, py: number) => {
    const s = 4;
    const gx = depth(px + s, py) - depth(px - s, py);
    const gy = depth(px, py + s) - depth(px, py - s);
    const l = Math.hypot(gx, gy) || 1;
    return [gx / l, gy / l];
  };

  let area = 0;
  const rim: number[] = [];
  for (let y = 1; y < h - 1; y++) {
    for (let i = y * w + 1; i < y * w + w - 1; i++) {
      if (!solid[i]) continue;
      area++;
      if (!solid[i - 1] || !solid[i + 1] || !solid[i - w] || !solid[i + w]) rim.push(i);
    }
  }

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
