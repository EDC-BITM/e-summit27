// Draws the picture a chat shows when somebody shares one event: its crystal, its name and its one line.
// No time or hall on it, since those may still change. Needs Chrome and Playwright on this machine:
//   PLAYWRIGHT=<path to playwright> node tools/share-events.mjs
import path from 'node:path';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import esbuild from 'esbuild';
import sharp from 'sharp';
import { DATA } from './partials.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'), OUT = path.join(ROOT, 'src/assets/share/events'), { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const js = (await esbuild.build({ entryPoints: [path.join(ROOT, 'tools/bake-page.js')], bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
const font = async (f) => `url(data:font/woff2;base64,${(await fs.readFile(path.join(ROOT, 'src/assets/fonts', f))).toString('base64')})`;
const css = (await fs.readFile(path.join(ROOT, 'src/css/site.css'), 'utf8')).match(/@font-face\s*\{[^}]*\}/g).map((r) => r);
const faces = (await Promise.all(css.map(async (r) => { const f = /fonts\/([\w.-]+\.woff2)/.exec(r); return f ? r.replace(/src:[^;]+;/, `src: ${await font(f[1])} format('woff2');`) : ''; }))).join('\n');
await fs.mkdir(OUT, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] }), draw = await b.newPage(), card = await b.newPage({ viewport: { width: 1200, height: 630 } });
draw.on('pageerror', (e) => console.error(e.message));
await draw.setContent('<body></body>'); await draw.addScriptTag({ content: js });
for (const e of DATA.EVENTS) {
  const stone = await draw.evaluate((id) => bake(1100, 1100, [{ id, x: 0.5, y: 0.5, s: 0.92, z: 0 }], { x: 0.5, y: 0.5, r: 0.9, i: 0.12 }, true), e.id);
  const line = e.desc.replace(/ We’ll post .*/, '');
  await card.setContent(`<style>${faces}
    body { margin: 0; width: 1200px; height: 630px; overflow: hidden; position: relative; background: #070405; color: #f6ecf0; font-family: 'Stack Sans Text', sans-serif; }
    .glow { position: absolute; inset: 0; background: radial-gradient(ellipse 620px 560px at 905px 315px, #7d0341 0%, #3f0322 46%, #14060d 100%); }
    img { position: absolute; right: 24px; top: 45px; width: 540px; height: 540px; filter: drop-shadow(0 26px 40px rgb(7 4 5 / 0.6)); }
    main { position: absolute; left: 72px; top: 0; bottom: 0; width: 590px; display: flex; flex-direction: column; justify-content: center; }
    p { margin: 0; } .of { position: absolute; top: 64px; font-size: 30px; font-weight: 600; } h1 { margin: 24px 0 24px; font: 600 92px/1 'Stack Sans Notch', sans-serif; letter-spacing: -0.025em; } .line { font-size: 31px; line-height: 1.36; color: #e6dbe0; text-wrap: balance; }
    </style><div class="glow"></div><img src="${stone}"><main><p class="of">E-Summit ’27, BIT Mesra</p><h1>${e.title}</h1><p class="line">${line}</p></main>`);
  await card.evaluate(() => Promise.all([document.fonts.load('600 92px "Stack Sans Notch"'), document.fonts.load('400 31px "Stack Sans Text"'), document.fonts.load('600 30px "Stack Sans Text"'), document.querySelector('img').decode()]));
  await card.evaluate(() => { const h = document.querySelector('h1'); let s = 92; while (h.scrollWidth > 590 && s > 44) h.style.fontSize = `${s -= 2}px`; });
  const r = await sharp(await card.screenshot()).jpeg({ quality: 84, mozjpeg: true }).toFile(path.join(OUT, `${e.id}.jpg`)); console.log(e.id, `${Math.round(r.size / 1024)} KB`);
}
await b.close();
