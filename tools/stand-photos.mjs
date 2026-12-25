// The pictures the stand holds up (js/gl/stand.js), one wide and one upright cut of each.
import sharp from 'sharp';
// name, and where the eye should land in the upright cut (0..1 across)
const PICS = [['d2326', 0.60], ['d0181', 0.50], ['d0196', 0.47], ['d1255', 0.50]], SRC = process.env.PHOTOS || 'assets-src/photos';
await Promise.all(PICS.flatMap(([n, x]) => [
  sharp(`${SRC}/${n}.jpg`).resize(1536, 1024, { fit: 'cover' }).sharpen({ sigma: 0.7 }).webp({ quality: 76, effort: 6 }).toFile(`src/assets/stand/${n}.webp`),
  (async () => { const h = 1120, w = 640, W = Math.round(h * 1.5); await sharp(await sharp(`${SRC}/${n}.jpg`).resize(W, h, { fit: 'fill' }).toBuffer()).extract({ left: Math.max(0, Math.min(W - w, Math.round(W * x - w / 2))), top: 0, width: w, height: h }).sharpen({ sigma: 0.7 }).webp({ quality: 74, effort: 6 }).toFile(`src/assets/stand/${n}-tall.webp`); })(),
]));
