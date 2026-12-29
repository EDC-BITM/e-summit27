/* Works out where each note sits when the notes spell a word: rows on the front face,
   lined up with the edges of the letters, and more notes down the sides for thickness. */

import { Matrix4, Quaternion, Euler, Vector3 } from "three";

export type Place = { matrix: Matrix4; /** 0 deep inside a letter, 1 on its edge */ edge: number; face: "front" | "side" };

export const WORD_DEPTH = 0.95;
const FONT_PX = 340;
const PAD = 24;

/** Exact distance to the nearest zero, one row or column at a time (Felzenszwalb). */
function transform(f: Float64Array, n: number, stride: number, offset: number, v: Int32Array, z: Float64Array, d: Float64Array) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  const at = (q: number) => f[offset + q * stride];
  for (let q = 1; q < n; q++) {
    let s: number;
    do {
      const r = v[k];
      s = (at(q) + q * q - at(r) - r * r) / (2 * q - 2 * r);
    } while (s <= z[k] && --k > -1);
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) ** 2 + at(v[k]);
  }
  for (let q = 0; q < n; q++) f[offset + q * stride] = d[q];
}

function distances(inside: Uint8Array, w: number, h: number, of: number) {
  const f = new Float64Array(w * h);
  for (let i = 0; i < f.length; i++) f[i] = inside[i] === of ? 1e12 : 0;
  const n = Math.max(w, h);
  const v = new Int32Array(n + 1);
  const z = new Float64Array(n + 2);
  const d = new Float64Array(n);
  for (let x = 0; x < w; x++) transform(f, h, w, x, v, z, d);
  for (let y = 0; y < h; y++) transform(f, w, 1, y * w, v, z, d);
  return f;
}

export function placeWord(
  word: string,
  family: string,
  width: number,
  counts: { front: number; sides: number },
  note: { w: number; h: number },
  random: () => number
): Place[] {
  const canvas = document.createElement("canvas");
  const pen = canvas.getContext("2d", { willReadFrequently: true });
  if (!pen) return [];
  const font = `900 ${FONT_PX}px ${family}`;
  pen.font = font;
  const gap = FONT_PX * 0.06;
  const widths = [...word].map((c) => pen.measureText(c).width);
  const w = Math.ceil(widths.reduce((a, b) => a + b, 0) + gap * (word.length - 1)) + PAD * 2;
  const h = Math.ceil(FONT_PX * 0.76) + PAD * 2;
  canvas.width = w;
  canvas.height = h;
  pen.font = font;
  let x = PAD;
  [...word].forEach((c, i) => {
    pen.fillText(c, x, h - PAD - FONT_PX * 0.015);
    x += widths[i] + gap;
  });

  const pixels = pen.getImageData(0, 0, w, h).data;
  const inside = new Uint8Array(w * h);
  for (let i = 0; i < inside.length; i++) inside[i] = pixels[i * 4 + 3] > 127 ? 1 : 0;
  const inner = distances(inside, w, h, 1);
  const outer = distances(inside, w, h, 0);
  const unit = width / (w - PAD * 2);
  const signed = (px: number, py: number) => {
    const i = Math.min(h - 2, Math.max(1, Math.round(py))) * w + Math.min(w - 2, Math.max(1, Math.round(px)));
    return (Math.sqrt(inner[i]) - Math.sqrt(outer[i])) * unit;
  };
  /** Direction from the edge into the letter. */
  const inward = (px: number, py: number) => {
    const s = 3;
    const gx = signed(px + s, py) - signed(px - s, py);
    const gy = signed(px, py + s) - signed(px, py - s);
    const l = Math.hypot(gx, gy) || 1;
    return [gx / l, gy / l];
  };
  const toWorld = (px: number, py: number, z: number) => new Vector3((px - w / 2) * unit, (h / 2 - py) * unit, z);

  let area = 0;
  const rim: number[] = [];
  for (let y = 1; y < h - 1; y++) {
    for (let i = y * w + 1; i < y * w + w - 1; i++) {
      if (!inside[i]) continue;
      area++;
      if (!inside[i - 1] || !inside[i + 1] || !inside[i - w] || !inside[i + w]) rim.push(i);
    }
  }

  const places: Place[] = [];
  const one = new Vector3(1, 1, 1);
  const push = (at: Vector3, q: Quaternion, edge: number, face: Place["face"]) =>
    places.push({ matrix: new Matrix4().compose(at, q, one), edge, face });

  // Front: sheets overlap like shingles. Each lifts a little at its lower edge and lies at its own
  // slight angle, and is slid in until it stays inside the letter, so the outline is clean.
  const step = Math.sqrt(area / counts.front);
  for (let gy = PAD - step; gy < h - PAD + step; gy += step) {
    for (let gx = PAD - step; gx < w - PAD + step; gx += step) {
      let px = gx + (random() - 0.5) * step;
      let py = gy + (random() - 0.5) * step;
      if (signed(px, py) <= 0) continue;
      // Turn as little as possible to line up one side of the sheet with the nearest edge.
      let turn = 0;
      let half = 0;
      for (let pass = 0; pass < 2; pass++) {
        const [ix, iy] = inward(px, py);
        const angle = Math.atan2(-iy, ix);
        const quarter = Math.round(angle / (Math.PI / 2));
        turn = angle - quarter * (Math.PI / 2);
        half = (Math.abs(quarter) % 2 ? note.h : note.w) * 0.52;
        const short = half - signed(px, py);
        if (short > 0) {
          px += (ix * short) / unit;
          py += (iy * short) / unit;
        }
      }
      const depth = signed(px, py);
      turn += (random() - 0.5) * 0.24;
      const tilt = 0.13 + random() * 0.16;
      const q = new Quaternion()
        .setFromEuler(new Euler(0, 0, turn))
        .multiply(new Quaternion().setFromEuler(new Euler(-tilt, (random() - 0.5) * 0.2, 0)));
      push(toWorld(px, py, WORD_DEPTH / 2 + random() * 0.045), q, Math.exp(-Math.max(0, depth - half) / 0.06), "front");
    }
  }

  // Sides: notes stand on the outline, facing out.
  const basis = new Matrix4();
  for (let i = 0; i < counts.sides; i++) {
    const at = rim[Math.floor(random() * rim.length)];
    const px = at % w;
    const py = Math.floor(at / w);
    const [ix, iy] = inward(px, py);
    const out = new Vector3(-ix, iy, 0);
    const along = new Vector3(-out.y, out.x, 0);
    basis.makeBasis(along, new Vector3(0, 0, 1), out);
    const q = new Quaternion()
      .setFromRotationMatrix(basis)
      .multiply(new Quaternion().setFromEuler(new Euler((random() - 0.5) * 0.5, (random() - 0.5) * 0.4, (random() - 0.5) * 0.5)));
    const z = ((i + random()) / counts.sides - 0.5) * (WORD_DEPTH - note.h);
    push(toWorld(px, py, z).addScaledVector(out, random() * 0.03 - 0.02), q, 1, "side");
  }

  // Any subset should still cover the whole word.
  for (let i = places.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [places[i], places[j]] = [places[j], places[i]];
  }
  return places;
}
