// Bakes the stills drawn by tools/bake-page.js. Needs Chrome and Playwright on this machine:
//   PLAYWRIGHT=<path to playwright> node tools/bake.mjs
import path from 'node:path';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import esbuild from 'esbuild';
import sharp from 'sharp';
const ROOT = path.resolve(import.meta.dirname, '..'), { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const js = (await esbuild.build({ entryPoints: [path.join(ROOT, 'tools', 'bake-page.js')], bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const b = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] }), p = await b.newPage();
p.on('pageerror', (e) => console.error(e.message));
await p.setContent('<body></body>'); await p.addScriptTag({ content: js });
for (const j of await p.evaluate(() => jobs())) {
  const png = Buffer.from((await p.evaluate((j) => bake(j.W, j.H, j.list, j.pool, j.clear), j)).split(',')[1], 'base64');
  const f = path.join(ROOT, 'src', 'assets', `${j.name}.webp`);
  await fs.mkdir(path.dirname(f), { recursive: true });
  const r = await sharp(png).resize(j.out || j.W).webp({ quality: j.out ? 84 : 92, alphaQuality: 90, effort: 6 }).toFile(f);
  console.log(j.name, `${r.width}x${r.height}`, `${Math.round(r.size / 1024)} KB`);
}
await b.close();
