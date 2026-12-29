/* Reads a flat drawing as a solid: how deep every point lies inside it, and where its edge runs. */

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

/** `unit` is the size of one pixel of the drawing in the scene. */
export function readCutout(pen: CanvasRenderingContext2D, w: number, h: number, unit: number) {
  const pixels = pen.getImageData(0, 0, w, h).data;
  const solid = new Uint8Array(w * h);
  for (let i = 0; i < solid.length; i++) solid[i] = pixels[i * 4 + 3] > 127 ? 1 : 0;
  const inner = distanceTo(solid, w, h, 0);
  const outer = distanceTo(solid, w, h, 1);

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
  return { depth, inward, rim, area };
}
