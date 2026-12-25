// The logo, from its vector artwork (assets-src/logo, made 23 December 2026) to what the page uses:
//   src/assets/hero/logo.svg             the logo itself, trimmed to a 1600 x 364 frame
//   src/assets/hero/logo-2400.webp       the same picture as pixels, for the canvas
//   assets-src/logo/logo-1600.webp       and for tools/film
//   src/js/gl/logo-outline.js            its letters as solids, straight from the vector outlines
// node tools/logo-mesh.mjs [--svg check.png]
import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'node:fs';
import { area, ears } from './trace.mjs';

const src = readFileSync('assets-src/logo/esummit27-logo-white-text-transparent.svg', 'utf8');
// the frame: the artwork fills it as the earlier 1600 x 364 picture did, so everything set around the logo stays put
const X = 178.4, Y = 126.9, K = 1.0093, W = 1600, H = 364, r = (v) => +v.toFixed(2);
const svg = src.replace(/<svg [^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${X} ${Y} ${r(W * K)} ${r(H * K)}" fill="none">`).replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><').trim();
if (!svg.includes(`width="${W}"`)) throw new Error('no <svg> tag');
writeFileSync('src/assets/hero/logo.svg', svg);
for (const [w, f] of [[2400, 'src/assets/hero/logo-2400.webp'], [W, 'assets-src/logo/logo-1600.webp']]) await sharp(Buffer.from(svg), { density: 288 }).resize(w, Math.round(w * H / W), { fit: 'fill' }).webp({ quality: 92, alphaQuality: 100, effort: 6 }).toFile(f);

/* ---------- the letters ---------- */
// M L H V C Q Z, absolute, as the artwork is written. A curve becomes as many straight steps as it bends.
function outlines(d) {
  const T = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g), out = []; let i = 0, p = [0, 0], cmd = '', L = null; const n = () => +T[i++], pt = () => [n(), n()];
  const steps = (...q) => { let a = 0; for (let j = 2; j < q.length; j++) { const u = [q[j - 1][0] - q[j - 2][0], q[j - 1][1] - q[j - 2][1]], v = [q[j][0] - q[j - 1][0], q[j][1] - q[j - 1][1]]; a += Math.abs(Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1])); } const len = Math.hypot(q.at(-1)[0] - q[0][0], q.at(-1)[1] - q[0][1]); return a < 0.02 ? 1 : Math.max(2, Math.min(Math.ceil(a / 0.16), Math.ceil(len / 3.2))); };
  while (i < T.length) {
    if (/[a-zA-Z]/.test(T[i])) cmd = T[i++];
    if (cmd === 'M') { p = pt(); L = [p]; out.push(L); cmd = 'L'; }
    else if (cmd === 'L') { p = pt(); L.push(p); }
    else if (cmd === 'H') { p = [n(), p[1]]; L.push(p); }
    else if (cmd === 'V') { p = [p[0], n()]; L.push(p); }
    else if (cmd === 'C') { const a = p, b = pt(), c = pt(), e = pt(), m = steps(a, b, c, e); for (let j = 1; j <= m; j++) { const t = j / m, s = 1 - t; L.push([0, 1].map((q) => s * s * s * a[q] + 3 * s * s * t * b[q] + 3 * s * t * t * c[q] + t * t * t * e[q])); } p = e; }
    else if (cmd === 'Q') { const a = p, b = pt(), e = pt(), m = steps(a, b, e); for (let j = 1; j <= m; j++) { const t = j / m, s = 1 - t; L.push([0, 1].map((q) => s * s * a[q] + 2 * s * t * b[q] + t * t * e[q])); } p = e; }
    else if (cmd === 'Z') p = L[0]; else throw new Error('path command ' + cmd);
  }
  // no doubled points, and none that only sit on a straight line
  return out.map((P) => { P = P.filter((q, k) => { const o = P[(k + 1) % P.length]; return Math.hypot(q[0] - o[0], q[1] - o[1]) > 0.35; }); return P.filter((q, k) => { const a = P[(k + P.length - 1) % P.length], b = P[(k + 1) % P.length]; return Math.abs((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) / Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.02; }); });
}
const d = (re, name) => { const m = src.match(re); if (!m) throw new Error('not in the artwork: ' + name); return outlines(m[1]); };
const clip = (id) => d(new RegExp(`<clipPath id="${id}"><path d="([^"]+)"`), id), path = (id) => d(new RegExp(`<path id="${id}" d="([^"]+)"`), id);
// left to right, as js/gl/logo3d.js names them
const LETTERS = [...clip('bar'), ...path('E'), ...path('S'), ...path('U'), ...clip('L'), ...clip('R'), ...path('I'), ...path('T'), ...path('Apostrophe'), ...path('2'), ...path('7')];
if (LETTERS.length !== 13) throw new Error(`${LETTERS.length} pieces, not 13`);
// letter units: a capital is about 1 tall, 0,0 is the middle of the artwork, y runs up
const unit = LETTERS.map((L) => { let P = L.map(([x, y]) => [((x - X) / K - 800) / 180, (182 - (y - Y) / K) / 180]); if (area(P) < 0) P = P.reverse(); return P; });
const parts = unit.map((P) => ({ p: P.flat().map((v) => +v.toFixed(4)), t: ears(P) }));
writeFileSync('src/js/gl/logo-outline.js', `// Written by tools/logo-mesh.mjs from the logo's vector artwork. p: outline points, t: the triangles of its face.\nexport const PARTS = ${JSON.stringify(parts)};\n`);
console.log(parts.map((q) => q.p.length / 2).join(' '), 'points');
const mid = (k) => parts[k].p.filter((_, i) => i % 2 === 0), low = (k) => { let b = 9, x = 0; const p = parts[k].p; for (let i = 0; i < p.length; i += 2) if (p[i + 1] > -0.4 && p[i] > Math.min(...mid(k)) + 0.2 && p[i] < Math.max(...mid(k)) - 0.2 && p[i + 1] < b) { b = p[i + 1]; x = p[i]; } return x; };
console.log('valleys', low(4), low(6), 'summit', Math.max(...mid(6)));
if (process.argv.includes('--svg')) {
  const pic = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-800 / 180} ${-182 / 180} ${W / 180} ${H / 180}" width="${W}" height="${H}">${parts.map((q, k) => { let s = ''; for (let i = 0; i < q.t.length; i += 3) s += `<path d="M${[0, 1, 2].map((j) => { const v = q.t[i + j]; return `${q.p[v * 2]},${-q.p[v * 2 + 1]}`; }).join('L')}Z" fill="hsl(${(k * 47) % 360} 60% ${40 + (i % 5) * 5}%)" fill-opacity=".8"/>`; return s; }).join('')}</svg>`;
  const art = await sharp('assets-src/logo/logo-1600.webp').png().toBuffer(), top = await sharp({ create: { width: W, height: H, channels: 3, background: '#14060e' } }).composite([{ input: art }]).png().toBuffer(), low = await sharp(top).composite([{ input: Buffer.from(pic) }]).png().toBuffer();
  await sharp({ create: { width: W, height: H * 2, channels: 3, background: '#000' } }).composite([{ input: top, top: 0, left: 0 }, { input: low, top: H, left: 0 }]).png().toFile(process.argv[process.argv.indexOf('--svg') + 1]);
}
