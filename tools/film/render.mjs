// node tools/film/render.mjs look  <kind> <shot> <w> <h> <spp> <t,t,...>        one sheet of stills
// node tools/film/render.mjs film  <kind> <shot> <w> <h> <spp> <fps> [from] [to]   numbered frames, skips the ones it has
// Needs PLAYWRIGHT (path to playwright), FILM_LIB (folder with node_modules and weights) and OUT (where frames go).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url';
const here = import.meta.dirname, site = path.resolve(here, '../../src'), lib = process.env.FILM_LIB, OUT = process.env.OUT, [mode, kind, shot, w, h, spp, ...rest] = process.argv.slice(2);
const TYPES = { '.js': 'text/javascript', '.html': 'text/html' }, roots = { film: here, site, weights: path.join(lib, 'weights'), out: OUT };
const server = http.createServer((q, s) => {
  const [, top, ...more] = decodeURIComponent(new URL(q.url, 'http://x').pathname).split('/');
  if (q.method === 'PUT' && top === 'out') { const f = path.join(OUT, path.basename(more.join('/'))), b = []; q.on('data', (d) => b.push(d)); q.on('end', () => { fs.writeFileSync(f + '.part', Buffer.concat(b)); fs.renameSync(f + '.part', f); s.end('ok'); }); return; }
  const f = top === 'lib' ? path.join(lib, 'node_modules', { 'oidn.js': 'oidn-web/dist/oidn.js' }[more[0]] || 'none') : roots[top] && path.join(roots[top], ...more);
  if (!f || !fs.existsSync(f)) { s.writeHead(top === 'favicon.ico' ? 204 : 404); return s.end(); } s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r)); const base = `http://127.0.0.1:${server.address().port}`; fs.mkdirSync(OUT, { recursive: true });
const { chromium } = await import(pathToFileURL(path.join(process.env.PLAYWRIGHT, 'index.mjs')).href), b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu', '--enable-unsafe-webgpu', '--force_high_performance_gpu'] }), p = await b.newPage(); let bad = 0;
// Windows restarts a graphics card that is kept busy too long: stop at once, the next run carries on from the last good frame
p.on('console', (m) => { if (m.text().startsWith('GPU lost')) { console.log('GPU lost'); process.exit(3); } if (m.type() === 'error' && bad++ < 14) console.log(m.text().slice(0, 300)); }); p.on('pageerror', (e) => console.log('PAGE', e.stack.slice(0, 500)));
await p.goto(base + '/film/stage.html'); await p.waitForFunction(() => window.ready, null, { timeout: 20000 }); await p.evaluate(([w, h]) => film.open(w, h), [+w, +h]);
if (mode === 'look') {
  const sharp = createRequire(path.resolve(here, '../../package.json'))('sharp'), ts = rest[0].split(',').map(Number), o = JSON.parse(rest[1] || '{}'), name = o.name || 'look', files = [];
  for (const t of ts) { const f = `${name}-${files.length}.webp`; const r = await p.evaluate((o) => film.save(o.f, o), { f, kind, shot, t, spp: +spp, ...o }); await p.evaluate(() => film.flush()); files.push(f); console.log(t, JSON.stringify(r)); }
  const cols = o.cols || Math.ceil(Math.sqrt(ts.length)), cw = o.cell || Math.floor(1900 / cols), ch = Math.round(cw * h / w);
  await sharp({ create: { width: cols * cw, height: Math.ceil(ts.length / cols) * ch, channels: 3, background: '#445' } }).composite(await Promise.all(files.map(async (f, i) => ({ input: await sharp(path.join(OUT, f)).resize(cw, ch).toBuffer(), left: (i % cols) * cw, top: Math.floor(i / cols) * ch })))).jpeg({ quality: 90 }).toFile(path.join(OUT, name + '.jpg'));
} else {
  const fps = +rest[0], dur = await p.evaluate(([k, s]) => film.dur(k, s), [kind, shot]), n = Math.round(dur * fps), a = +(rest[1] ?? 0), z = Math.min(n, +(rest[2] ?? n)), T = Date.now(); let done = 0;
  for (let i = a; i < z; i++) { const f = `${kind}-${shot}-${String(i).padStart(4, '0')}.webp`; if (fs.existsSync(path.join(OUT, f))) continue; const r = await p.evaluate((o) => film.save(o.f, o), { f, kind, shot, t: i / fps, spp: +spp, blur: +(process.env.BLUR || 4), plate: +(process.env.PLATE || 256), fps, grade: { lift: +(process.env.LIFT || 0.65) } }); done++; if (done % 5 === 1) console.log(`${i}/${z}`, JSON.stringify(r), ((Date.now() - T) / done / 1000).toFixed(1) + ' s a frame'); }
  await p.evaluate(() => film.flush()); console.log('done', done);
}
await b.close(); server.close(); process.exit(0);
