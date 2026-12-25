// Packs a file of shapes for src/js/gl/unpack.js, and checks that it comes out again exactly as it went in.
// Run: node tools/pack.mjs shapes.bin.gz shapes.json out.pack.gz     (or import pack from another tool)
import fs from 'node:fs';
import zlib from 'node:zlib';
// a browser module in a package without "type": "module", so its text is loaded as one
const { unpack } = await import('data:text/javascript;base64,' + fs.readFileSync(new URL('../src/js/gl/unpack.js', import.meta.url)).toString('base64'));

const z16 = (d) => { const s = d << 16 >> 16; return (s << 1 ^ s >> 31) & 65535; }, z8 = (d) => { const s = d << 24 >> 24; return (s << 1 ^ s >> 31) & 255; };
export async function pack(raw, table) {
  const dv = new DataView(raw.buffer, raw.byteOffset, raw.length), V = table.reduce((a, m) => a + m.nv, 0), N = table.reduce((a, m) => a + m.n, 0), b = Buffer.alloc(V * 11 + N * 2);
  let v = 0, n = 0;
  for (const m of table) {
    for (let k = 0; k < 4; k++) for (let i = 0, p = 0; i < m.nv; i++) { const x = dv.getInt16(m.v + i * 12 + k * 2, true), z = z16(x - p); p = x; b[V * k * 2 + v + i] = z & 255; b[V * k * 2 + V + v + i] = z >> 8; }
    for (let k = 0; k < 3; k++) for (let i = 0, p = 0; i < m.nv; i++) { const x = dv.getInt8(m.v + i * 12 + 8 + k); b[V * (8 + k) + v + i] = z8(x - p); p = x; }
    for (let i = 0, top = 0; i < m.n; i++) { const x = dv.getUint16(m.i + i * 2, true), z = z16(top - x); b[V * 11 + n + i] = z & 255; b[V * 11 + N + n + i] = z >> 8; if (x === top) top++; }
    v += m.nv; n += m.n;
  }
  const out = zlib.gzipSync(b, { level: 9, memLevel: 9 }), back = Buffer.from(await unpack(new Response(out), table));
  if (!back.equals(raw)) throw new Error('it does not come out the way it went in');
  return out;
}

if (process.argv[1]?.endsWith('pack.mjs')) {
  const [, , bin, json, to] = process.argv, raw = zlib.gunzipSync(fs.readFileSync(bin)), out = await pack(raw, JSON.parse(fs.readFileSync(json)));
  fs.writeFileSync(to, out); console.log(`${to}: ${fs.statSync(bin).size} -> ${out.length} bytes, the same ${raw.length} bytes inside`);
}
