// Tiny static server for dist/ with clean URLs (mirrors Vercel's cleanUrls).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const DIST = path.resolve(import.meta.dirname, '..', process.argv[3] || 'dist');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary', '.json': 'application/json', '.mp4': 'video/mp4', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml' };
const port = Number(process.argv[2] || 5180);
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/') p = '/index.html';
  let f = path.join(DIST, p);
  if (!path.extname(f) && fs.existsSync(f + '.html')) f += '.html';
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) {
    const lost = path.join(DIST, '404.html');
    res.writeHead(404, { 'content-type': TYPES['.html'] }); return res.end(fs.existsSync(lost) ? fs.readFileSync(lost) : 'not found');
  }
  const head = { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store', 'accept-ranges': 'bytes' }, size = fs.statSync(f).size;
  // browsers ask for video in pieces
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (m && (m[1] || m[2])) {
    const a = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])), z = m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
    if (a > z) { res.writeHead(416, { 'content-range': `bytes */${size}` }); return res.end(); }
    res.writeHead(206, { ...head, 'content-range': `bytes ${a}-${z}/${size}`, 'content-length': z - a + 1 }); return fs.createReadStream(f, { start: a, end: z }).pipe(res);
  }
  res.writeHead(200, { ...head, 'content-length': size });
  fs.createReadStream(f).pipe(res);
}).listen(port, () => console.log('http://localhost:' + port));
