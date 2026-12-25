// node tools/film/encode.mjs <folder of frames> <out folder> '<json: [{name, shots:[prefix, ...], w, h, rate, codec?, hw?}]>' [fps]
// Joins numbered frames (prefix-0000.webp ...) into web video, in the order the shots are given.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [IN, OUT, jobs, fps = 24] = process.argv.slice(2), here = import.meta.dirname, lib = process.env.FILM_LIB; fs.mkdirSync(OUT, { recursive: true });
const server = http.createServer((q, s) => {
  const [, top, name = ''] = decodeURIComponent(new URL(q.url, 'http://x').pathname).split('/');
  if (q.method === 'PUT' && top === 'out') { const b = []; q.on('data', (d) => b.push(d)); q.on('end', () => { fs.writeFileSync(path.join(OUT, path.basename(name)), Buffer.concat(b)); s.end('ok'); }); return; }
  const f = top === 'lib' ? path.join(lib, 'node_modules/mp4-muxer/build/mp4-muxer.mjs') : top === 'in' ? path.join(IN, path.basename(name)) : top === '' ? path.join(here, 'encode.html') : '';
  if (!f || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': top === 'lib' ? 'text/javascript' : top === '' ? 'text/html' : 'image/webp' }); fs.createReadStream(f).pipe(s);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { chromium } = await import(pathToFileURL(path.join(process.env.PLAYWRIGHT, 'index.mjs')).href), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu'] }), p = await b.newPage();
p.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 300))); p.on('pageerror', (e) => console.log('PAGE', e.message));
await p.goto(`http://127.0.0.1:${server.address().port}/`); await p.waitForFunction(() => window.ready, null, { timeout: 15000 });
const all = fs.readdirSync(IN).filter((f) => f.endsWith('.webp')).sort();
for (const j of JSON.parse(jobs)) { const frames = j.shots.flatMap((s) => all.filter((f) => f.startsWith(s + '-') && /^\d{4}\.webp$/.test(f.slice(s.length + 1)))); console.log(j.name, JSON.stringify(await p.evaluate((o) => encode(o), { fps: +fps, codec: 'avc1.640028', ...j, frames }))); }
await b.close(); server.close(); process.exit(0);
