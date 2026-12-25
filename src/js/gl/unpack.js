// The shapes of the crowd and of the audience, unpacked. In the file every number is only how far it is from the one before it,
// and numbers of a kind lie together, which makes it less than half the size (tools/pack.mjs). What comes out is the same to the last bit.
const nap = () => new Promise((r) => setTimeout(r, 0));
export async function unpack(res, table) {
  const b = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  let V = 0, end = 0; for (const m of table) { V += m.nv; end = Math.max(end, m.i + ((m.n + 1) >> 1) * 4); }
  const N = table.reduce((a, m) => a + m.n, 0), raw = new ArrayBuffer(end), S = new Int16Array(raw), C = new Int8Array(raw), I = new Uint16Array(raw), J = V * 11;
  let v = 0, n = 0, t = performance.now();
  for (const m of table) {
    for (let k = 0; k < 4; k++) for (let i = 0, p = 0, lo = V * k * 2 + v, o = m.v / 2 + k; i < m.nv; i++, o += 6) { const z = b[lo + i] | b[lo + V + i] << 8; S[o] = p = p + (z >>> 1 ^ -(z & 1)); }
    for (let k = 0; k < 3; k++) for (let i = 0, p = 0, at = V * (8 + k) + v, o = m.v + 8 + k; i < m.nv; i++, o += 12) { const z = b[at + i]; C[o] = p = p + (z >>> 1 ^ -(z & 1)); }
    // triangles: how far back from the newest corner so far
    for (let i = 0, top = 0, lo = J + n, o = m.i / 2; i < m.n; i++) { const z = b[lo + i] | b[lo + N + i] << 8, x = top - (z >>> 1 ^ -(z & 1)); I[o + i] = x; if (x === top) top++; }
    v += m.nv; n += m.n; if (performance.now() - t > 5) { await nap(); t = performance.now(); }
  }
  return new Uint8Array(raw);
}
