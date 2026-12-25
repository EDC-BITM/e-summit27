// Turns a picture's alpha into outlines and triangles. Used by logo-mesh.mjs and days-mesh.mjs.
export const area = (L) => L.reduce((s, p, i) => { const q = L[(i + 1) % L.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

// follow the half-transparent line, to a fraction of a pixel. A(x, y): alpha 0..1
export function trace(W, H, A) {
  const segs = new Map(), key = (x, y, d) => `${x},${y},${d}`, cut = (a, b) => (0.5 - a) / (b - a);
  const pt = (k) => { const [x, y, d] = k.split(','); const X = +x, Y = +y; return d === 'h' ? [X + 0.5 + cut(A(X, Y), A(X + 1, Y)), Y + 0.5] : [X + 0.5, Y + 0.5 + cut(A(X, Y), A(X, Y + 1))]; };
  for (let y = -1; y < H; y++) for (let x = -1; x < W; x++) {
    const c = [A(x, y), A(x + 1, y), A(x + 1, y + 1), A(x, y + 1)].map((v) => v > 0.5);
    if (c[0] === c[1] && c[1] === c[2] && c[2] === c[3]) continue;
    const e = [key(x, y, 'h'), key(x + 1, y, 'v'), key(x, y + 1, 'h'), key(x, y, 'v')];
    for (let i = 0; i < 4; i++) if (!c[i] && c[(i + 1) % 4]) { let j = (i + 1) % 4; while (c[(j + 1) % 4]) j = (j + 1) % 4; segs.set(e[i], e[j]); }
  }
  const loops = [], used = new Set();
  for (const s of segs.keys()) { if (used.has(s)) continue; const L = []; let k = s; while (k && !used.has(k)) { used.add(k); L.push(pt(k)); k = segs.get(k); } loops.push(L); }
  return loops;
}

function rdp(P, tol) {
  const keep = new Uint8Array(P.length); keep[0] = keep[P.length - 1] = 1;
  const go = (a, b) => {
    let m = 0, k = -1; const [ax, ay] = P[a], [bx, by] = P[b], l = Math.hypot(bx - ax, by - ay);
    for (let i = a + 1; i < b; i++) { const d = l < 1e-6 ? Math.hypot(P[i][0] - ax, P[i][1] - ay) : Math.abs((bx - ax) * (ay - P[i][1]) - (ax - P[i][0]) * (by - ay)) / l; if (d > m) { m = d; k = i; } }
    if (m > tol) { keep[k] = 1; go(a, k); go(k, b); }
  };
  go(0, P.length - 1);
  return P.filter((_, i) => keep[i]);
}
// fewer points, same shape; the seam sits on the point farthest from the middle
export function simplify(L, tol) {
  const cx = L.reduce((s, p) => s + p[0], 0) / L.length, cy = L.reduce((s, p) => s + p[1], 0) / L.length;
  let k = 0, m = 0; L.forEach((p, i) => { const d = Math.hypot(p[0] - cx, p[1] - cy); if (d > m) { m = d; k = i; } });
  const S = rdp([...L.slice(k), ...L.slice(0, k + 1)], tol); S.pop(); return S;
}

// triangles for a counter-clockwise outline (indices into it). A hole is joined on by listing its bridge points twice.
export function ears(P) {
  const I = P.map((_, i) => i), T = [], cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const same = (p, q) => p[0] === q[0] && p[1] === q[1];
  while (I.length > 3) {
    let best = -1, q = -1;
    for (let k = 0; k < I.length; k++) {
      const a = P[I[(k + I.length - 1) % I.length]], b = P[I[k]], c = P[I[(k + 1) % I.length]], ar = cr(a, b, c);
      if (ar <= 1e-9) continue;
      if (I.some((j) => { const p = P[j]; return !same(p, a) && !same(p, b) && !same(p, c) && cr(a, b, p) >= -1e-9 && cr(b, c, p) >= -1e-9 && cr(c, a, p) >= -1e-9; })) continue;
      const s = ar / (Math.hypot(c[0] - a[0], c[1] - a[1]) ** 2 + 1e-6); if (s > q) { q = s; best = k; }
    }
    if (best < 0) throw new Error('cannot triangulate');
    T.push(I[(best + I.length - 1) % I.length], I[best], I[(best + 1) % I.length]); I.splice(best, 1);
  }
  return [...T, ...I];
}
