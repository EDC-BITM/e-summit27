// node ffx.mjs <frames folder> <out folder> '<[{name, files:{as: from}, frames:[prefix, first, count], args:[...], out:[...]}]>' : runs ffmpeg (WebAssembly) inside headless Chrome
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const [IN, OUT, jobs] = process.argv.slice(2), here = import.meta.dirname, core = path.join(here, 'ff/node_modules/@ffmpeg/core-mt/dist/umd'); fs.mkdirSync(OUT, { recursive: true });
const page = `<!doctype html><script>
const src = \`importScripts(location.origin.replace('null','')||'');\`;
window.run = (job) => new Promise((done, fail) => { const w = new Worker('/w.js'); const log = []; w.onmessage = (e) => { if (e.data.log) { log.push(e.data.log); if (log.length > 400) log.shift(); } else { w.terminate(); done({ ...e.data, log: log.slice(-14) }); } }; w.onerror = (e) => fail(new Error(e.message)); w.postMessage(job); });
window.ready = true;</script>`;
const worker = `importScripts('/core/ffmpeg-core.js');
onmessage = async ({ data: j }) => { const o = location.origin, t0 = performance.now();
  const f = await createFFmpegCore({ mainScriptUrlOrBlob: o + '/core/ffmpeg-core.js#' + btoa(JSON.stringify({ wasmURL: o + '/core/ffmpeg-core.wasm', workerURL: o + '/core/ffmpeg-core.worker.js' })) });
  f.setLogger(({ message }) => postMessage({ log: message })); f.setTimeout(-1);
  let n = 0; for (const [p, a, c] of j.frames || []) for (let i = a; i < a + c; i++) { const r = await fetch('/in/' + p + '-' + String(i).padStart(4, '0') + '.webp'); if (!r.ok) { postMessage({ ret: 'missing ' + p + ' ' + i }); return; } f.FS.writeFile('in-' + String(n++).padStart(4, '0') + '.webp', new Uint8Array(await r.arrayBuffer())); }
  for (const as in j.files || {}) f.FS.writeFile(as, new Uint8Array(await (await fetch('/any?' + encodeURIComponent(j.files[as]))).arrayBuffer()));
  let ret = 0; for (const a of j.args) { f.exec(...a); ret = f.ret; f.reset(); if (ret) break; }
  const sizes = {}; if (!ret) for (const x of j.out || []) { const b = f.FS.readFile(x); sizes[x] = b.length; await fetch('/out/' + x, { method: 'PUT', body: b }); }
  postMessage({ ret, sizes, s: Math.round((performance.now() - t0) / 100) / 10 }); };`;
const T = { '.js': 'text/javascript', '.wasm': 'application/wasm', '.webp': 'image/webp' }, H = { 'cross-origin-opener-policy': 'same-origin', 'cross-origin-embedder-policy': 'require-corp', 'cross-origin-resource-policy': 'same-origin' };
const server = http.createServer((q, s) => { const u = new URL(q.url, 'http://x'), [, top, name = ''] = decodeURIComponent(u.pathname).split('/');
  if (q.method === 'PUT') { const b = []; q.on('data', (d) => b.push(d)); q.on('end', () => { fs.writeFileSync(path.join(OUT, path.basename(name)), Buffer.concat(b)); s.writeHead(200, H); s.end('ok'); }); return; }
  if (top === '') { s.writeHead(200, { ...H, 'content-type': 'text/html' }); return s.end(page); } if (top === 'w.js') { s.writeHead(200, { ...H, 'content-type': 'text/javascript' }); return s.end(worker); }
  const f = top === 'core' ? path.join(core, path.basename(name)) : top === 'in' ? path.join(IN, path.basename(name)) : top === 'any' ? decodeURIComponent(u.search.slice(1)) : ''; if (!f || !fs.existsSync(f)) { s.writeHead(404, H); return s.end(); }
  s.writeHead(200, { ...H, 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const { chromium } = await import(pathToFileURL(path.join(process.env.PLAYWRIGHT, 'index.mjs')).href), b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage(); p.setDefaultTimeout(0); p.on('pageerror', (e) => console.log('PAGE', e.message));
await p.goto(`http://127.0.0.1:${server.address().port}/`); await p.waitForFunction(() => window.ready);
await Promise.all(JSON.parse(jobs).map(async (j) => { const r = await p.evaluate((x) => window.run(x), j).catch((e) => ({ ret: e.message })); console.log(j.name, r.ret, JSON.stringify(r.sizes || {}), r.s, 's', r.ret || j.show ? '\n' + (r.log || []).join('\n') : ''); }));
await b.close(); server.close(); process.exit(0);
