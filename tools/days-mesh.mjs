// The numerals 5, 6 and 7, cut from the site's own display face, as outlines the page can build in 3D.
//   PLAYWRIGHT=<path to playwright> node tools/days-mesh.mjs [--svg out.png]    writes src/js/gl/days-outline.js
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { area, trace, simplify, ears } from './trace.mjs';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const font = readFileSync('src/assets/fonts/stack-notch.woff2').toString('base64'), S = 1000;
const b = await chromium.launch({ channel: 'chrome' }), page = await b.newPage();
await page.setContent(`<style>@font-face{font-family:U;src:url(data:font/woff2;base64,${font});font-weight:400 700}</style><p style="font:700 40px U">567</p>`);
const pics = await page.evaluate(async (S) => {
  await document.fonts.load('700 40px U');
  return ['5', '6', '7'].map((c) => {
    const k = document.createElement('canvas'); k.width = S * 1.4; k.height = S * 1.2; const x = k.getContext('2d');
    x.font = `700 ${S}px U`; x.textAlign = 'center'; x.fillText(c, S * 0.7, S * 1.0);
    const d = x.getImageData(0, 0, k.width, k.height).data, a = []; for (let i = 3; i < d.length; i += 4) a.push(d[i]);
    return { w: k.width, h: k.height, a };
  });
}, S);
await b.close();
const parts = pics.map(({ w, h, a }) => {
  const loops = trace(w, h, (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : a[y * w + x] / 255)).filter((L) => Math.abs(area(L)) > 60).map((L) => simplify(L, 0.55));
  const all = loops.flat(), x0 = Math.min(...all.map((p) => p[0])), x1 = Math.max(...all.map((p) => p[0])), y0 = Math.min(...all.map((p) => p[1])), y1 = Math.max(...all.map((p) => p[1])), k = 1 / (y1 - y0);
  // one tall, (0, 0) in the middle, y up; the outline runs counter-clockwise and a hole the other way
  const U = loops.map((L) => L.map(([x, y]) => [+((x - (x0 + x1) / 2) * k).toFixed(4), +(((y0 + y1) / 2 - y) * k).toFixed(4)])).sort((p, q) => Math.abs(area(q)) - Math.abs(area(p)));
  const out = area(U[0]) < 0 ? U[0].reverse() : U[0], hole = U[1] && (area(U[1]) > 0 ? U[1].reverse() : U[1]);
  let ring = out, at = out.map((_, i) => i);
  if (hole) {
    // a cut from the hole to the nearest point of the outline makes one ring of the two
    let m = 9, i0 = 0, j0 = 0; out.forEach((p, i) => hole.forEach((q, j) => { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < m) { m = d; i0 = i; j0 = j; } }));
    const o = [...at.slice(i0), ...at.slice(0, i0 + 1)], hh = hole.map((_, j) => out.length + ((j0 + j) % hole.length)); at = [...o, ...hh, hh[0]];
    ring = at.map((i) => (i < out.length ? out[i] : hole[i - out.length]));
  }
  const t = ears(ring).map((i) => at[i]);
  return { p: [...out, ...(hole || [])].flat(), n: hole ? [out.length, hole.length] : [out.length], t };
});
writeFileSync('src/js/gl/days-outline.js', `// Written by tools/days-mesh.mjs. p: outline points, n: how many in each ring (a hole comes second), t: the triangles of its face.\nexport const DAYS = ${JSON.stringify(parts)};\n`);
console.log(parts.map((q) => q.n.join('+')).join('  '), 'points');
for (const q of parts) { const H = q.n[1] ? q.p.slice(q.n[0] * 2) : null; const xs = q.p.filter((_, i) => i % 2 === 0); console.log('wide', (Math.max(...xs) * 2).toFixed(3), H ? 'hole x ' + Math.min(...H.filter((_, i) => i % 2 === 0)) + ' ' + Math.max(...H.filter((_, i) => i % 2 === 0)) + ' y ' + Math.min(...H.filter((_, i) => i % 2)) + ' ' + Math.max(...H.filter((_, i) => i % 2)) : ''); }
if (process.argv.includes('--svg')) {
  const g = parts.map((q, k) => { let s = ''; for (let i = 0; i < q.t.length; i += 3) s += `<path d="M${[0, 1, 2].map((j) => `${q.p[q.t[i + j] * 2] + k * 1.5},${-q.p[q.t[i + j] * 2 + 1]}`).join('L')}Z" fill="hsl(${(i * 13) % 360} 50% 50%)"/>`; for (let x = -7; x <= 7; x++) s += `<path d="M${k * 1.5 + x / 10},-.55V.55" stroke="#fff" stroke-width="${x ? 0.001 : 0.004}"/>`; for (let y = -5; y <= 5; y++) s += `<path d="M${k * 1.5 - 0.7},${y / 10}h1.4" stroke="#fff" stroke-width="${y ? 0.001 : 0.004}"/>`; return s; }).join('');
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-.8 -.6 4.6 1.2" width="1500" height="391"><rect x="-1" y="-1" width="6" height="3" fill="#222"/>${g}</svg>`)).png().toFile(process.argv[process.argv.indexOf('--svg') + 1]);
}
