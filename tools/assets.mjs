// Builds every image the site serves from the source files.
// Run: node tools/assets.mjs
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const ORIG = path.join(ROOT, '..', 'site-original', 'assets');
const BRAND = path.join(ROOT, 'brand');            // logos supplied by EDC
const OUT = path.join(ROOT, 'src', 'assets');

await fs.mkdir(path.join(OUT, 'img'), { recursive: true });
await fs.mkdir(path.join(OUT, 'photos'), { recursive: true });
await fs.mkdir(path.join(OUT, 'sponsors'), { recursive: true });
await fs.mkdir(path.join(OUT, 'model'), { recursive: true });

/* 1. E-Summit wordmark for dark backgrounds.
   Source is the white-background master. Colour-to-alpha against white,
   then every neutral (black) pixel becomes white while keeping its alpha,
   so the magenta MM, bar and chevrons keep their true colour. */
{
  const { data, info } = await sharp(path.join(BRAND, 'esummit-on-white.webp'))
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.alloc(data.length);
  let minX = info.width, minY = info.height, maxX = 0, maxY = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    const a = Math.max(255 - r, 255 - g, 255 - b) / 255;
    if (a < 0.04) { out[i + 3] = 0; continue; }
    let cr = 255 - (255 - r) / a, cg = 255 - (255 - g) / a, cb = 255 - (255 - b) / a;
    const mx = Math.max(cr, cg, cb), mn = Math.min(cr, cg, cb);
    const sat = mx === 0 ? 0 : (mx - mn) / mx;
    if (sat < 0.28) { cr = cg = cb = 255; }       // black ink -> white ink
    out[i] = cr; out[i + 1] = cg; out[i + 2] = cb; out[i + 3] = Math.round(a * 255);
    const p = i / 4, x = p % info.width, y = (p / info.width) | 0;
    if (a > 0.3) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  }
  const pad = 8;
  const crop = { left: Math.max(0, minX - pad), top: Math.max(0, minY - pad),
    width: Math.min(info.width, maxX + pad) - Math.max(0, minX - pad),
    height: Math.min(info.height, maxY + pad) - Math.max(0, minY - pad) };
  const base = sharp(out, { raw: info }).extract(crop);
  const master = await base.png().toBuffer();
  await sharp(master).resize({ width: 1600 }).png({ compressionLevel: 9 }).toFile(path.join(OUT, 'img', 'esummit-wordmark.png'));
  await sharp(master).resize({ width: 1600 }).webp({ quality: 92, alphaQuality: 100 }).toFile(path.join(OUT, 'img', 'esummit-wordmark.webp'));
  await sharp(master).resize({ width: 640 }).webp({ quality: 90 }).toFile(path.join(OUT, 'img', 'esummit-wordmark-640.webp'));
  // Soft bloom used once when the particles lock into place.
  const meta = await sharp(master).metadata();
  const glowW = 800, glowH = Math.round(meta.height * glowW / meta.width);
  await sharp(master).resize({ width: glowW }).extend({ top: 60, bottom: 60, left: 60, right: 60, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .blur(22).webp({ quality: 80 }).toFile(path.join(OUT, 'img', 'esummit-glow.webp'));
  console.log('wordmark', crop, 'glow', glowW + 120, glowH + 120);
}

/* 2. EDC 3D globe (already transparent). */
{
  const src = path.join(BRAND, 'edc-globe.webp');
  for (const s of [96, 192]) await sharp(src).resize(s, s).webp({ quality: 90 }).toFile(path.join(OUT, 'img', `edc-globe-${s}.webp`));
  await sharp(src).resize(180, 180).flatten({ background: '#000000' }).png().toFile(path.join(OUT, 'img', 'apple-touch-icon.png'));
  await sharp(src).resize(512, 512).png().toFile(path.join(OUT, 'img', 'edc-globe-512.png'));
}

/* 3. Pass card art + coin textures + model straight from the old site. */
for (const f of ['front.webp', 'back.webp', 'silver.webp', 'coin-normal.webp']) {
  await fs.copyFile(path.join(ORIG, 'images', f), path.join(OUT, 'img', f));
}
await fs.copyFile(path.join(ORIG, 'models', 'silver-coin.glb'), path.join(OUT, 'model', 'silver-coin.glb'));

/* 4. Photos: gallery + event photos, two widths each. */
const photos = [
  ...['esummit-1', 'esummit-2', 'esummit-3', 'esummit-4', 'esummit-5', 'esummit-6', 'esummit-7', 'esummit-8',
    'speaker-1', 'speaker-2', 'speaker-3', 'speaker-4'].map((n) => ['gallery', n]),
  ...[1, 2, 3, 4, 5].map((n) => ['events', `event-${n}`]),
];
for (const [dir, name] of photos) {
  const src = path.join(ORIG, 'images', dir, `${name}.webp`);
  await sharp(src).resize({ width: 1080, withoutEnlargement: true }).webp({ quality: 80 }).toFile(path.join(OUT, 'photos', `${name}.webp`));
  await sharp(src).resize({ width: 540 }).webp({ quality: 76 }).toFile(path.join(OUT, 'photos', `${name}-540.webp`));
}

/* 5. Sponsor logos: one consistent 320x160 tile, logo contained on white. */
const sponsorDir = path.join(ORIG, 'sponsors');
for (const f of await fs.readdir(sponsorDir)) {
  const slug = f.replace(/\.[a-z]+$/i, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  await sharp(path.join(sponsorDir, f))
    .flatten({ background: '#ffffff' })
    .trim({ threshold: 12 })
    .resize(260, 110, { fit: 'contain', background: '#ffffff' })
    .extend({ top: 25, bottom: 25, left: 30, right: 30, background: '#ffffff' })
    .webp({ quality: 86 })
    .toFile(path.join(OUT, 'sponsors', `${slug}.webp`));
}
console.log('done');
