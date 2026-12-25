// Makes white-on-transparent versions of the sponsor logos (which ship on white) for the dark homepage grid.
// Alpha comes from how far each pixel sits from the white ground, stretched per logo so faint inks still read.
import sharp from 'sharp';
import { readdir, mkdir } from 'node:fs/promises';
const IN = 'src/assets/sponsors', OUT = 'src/assets/sponsors-mono';
await mkdir(OUT, { recursive: true });
// some files stand on a grey or chequered ground: how strong it is, so it can be taken away
const GROUND = { 'bmw-motorrad.webp': 20, 'starbucks.webp': 24, 'inc42.webp': 34, 'ocean.webp': 68 };
for (const f of await readdir(IN)) {
  const { data, info } = await sharp(`${IN}/${f}`).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const n = info.width * info.height;
  const ink = new Float32Array(n);
  let max = 0;
  for (let i = 0; i < n; i++) {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    // distance from white, so coloured ink counts as much as black ink
    const d = 255 - Math.min(r, g, b) * 0.35 - (0.2126 * r + 0.7152 * g + 0.0722 * b) * 0.65;
    ink[i] = d; if (d > max) max = d;
  }
  const out = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, Math.min(1, (ink[i] - 10) / Math.max(40, max * 0.85 - 10)));
    out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = 255;
    const g = GROUND[f] || 0; out[i * 4 + 3] = Math.max(0, Math.round((a * 255 - g) / (255 - g) * 255));
  }
  await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 90, alphaQuality: 90 }).toFile(`${OUT}/${f}`);
}
console.log('mono logos written to', OUT);
