// Modelling without a modeller: boxes with soft edges, cut stones, tubes, and people.
// People are described as limbs with a thickness, blended into one skin, then turned into a mesh.
export const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, lin = (x, a, b) => clamp((x - a) / (b - a)), smooth = (x, a = 0, b = 1) => { const t = lin(x, a, b); return t * t * (3 - 2 * t); }, smoother = (x, a = 0, b = 1) => { const t = lin(x, a, b); return t * t * t * (t * (t * 6 - 15) + 10); };
export const rng = (seed) => { let a = seed * 0x9e3779b9 | 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
export const V = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm: (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => a.map((v, i) => v + (b[i] - v) * t) };
const packOct = (x, y, z) => { const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; let a = x / l, b = y / l; if (z < 0) { const q = a; a = (1 - Math.abs(b)) * (q >= 0 ? 1 : -1); b = (1 - Math.abs(q)) * (b >= 0 ? 1 : -1); } const u = Math.round(a * 32767) & 0xffff, v = Math.round(b * 32767) & 0xffff; return (u | (v << 16)) >>> 0; };
const unOct = (n) => { let a = ((n & 0xffff) << 16 >> 16) / 32767, b = (n >> 16) / 32767; const z = 1 - Math.abs(a) - Math.abs(b); if (z < 0) { const q = a; a = (1 - Math.abs(b)) * (q >= 0 ? 1 : -1); b = (1 - Math.abs(q)) * (b >= 0 ? 1 : -1); } return V.norm([a, b, z]); };

export const M = {
  id: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0],                                 // three columns, then the place
  move: (x, y, z) => [1, 0, 0, 0, 1, 0, 0, 0, 1, x, y, z],
  rotY: (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 1, 0, s, 0, c, 0, 0, 0]; },
  rotX: (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, s, 0, -s, c, 0, 0, 0]; },
  rotZ: (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, -s, c, 0, 0, 0, 1, 0, 0, 0]; },
  scale: (x, y = x, z = x) => [x, 0, 0, 0, y, 0, 0, 0, z, 0, 0, 0],
  mul: (...ms) => ms.reduce((a, b) => { const o = []; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) o.push(a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2] + (c === 3 ? a[9 + r] : 0)); return o; }),
  p: (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2] + m[9], m[1] * v[0] + m[4] * v[1] + m[7] * v[2] + m[10], m[2] * v[0] + m[5] * v[1] + m[8] * v[2] + m[11]],
  d: (m, v) => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]],
};

export class Mesh {
  constructor(cap = 4096) { this.F = new Float32Array(cap * 20); this.I = new Uint32Array(this.F.buffer); this.n = 0; this.m = M.id; this.cap = cap; }
  grow(k) { if (this.n + k <= this.cap) return; while (this.n + k > this.cap) this.cap *= 2; const F = new Float32Array(this.cap * 20); new Uint32Array(F.buffer).set(this.I); this.F = F; this.I = new Uint32Array(F.buffer); }
  clear() { this.n = 0; this.m = M.id; return this; }
  with(m, fn) { const o = this.m; this.m = M.mul(o, m); fn(this); this.m = o; return this; }
  tri(a, b, c, mat, obj = 0, na, nb, nc, ua, ub, uc) {
    this.grow(1); const m = this.m, A = M.p(m, a), B = M.p(m, b), C = M.p(m, c), o = this.n++ * 20, F = this.F, I = this.I, e1 = V.sub(B, A), e2 = V.sub(C, A);
    F.set(A, o); F.set(e1, o + 4); F.set(e2, o + 8); I[o + 3] = mat;
    if (na) { const q = (v) => packOct(...V.norm(M.d(m, v))); I[o + 7] = q(na); I[o + 11] = q(nb); I[o + 18] = q(nc); } else { const g = packOct(...V.norm(V.cross(e1, e2))); I[o + 7] = I[o + 11] = I[o + 18] = g; }
    if (ua) { F.set(ua, o + 12); F.set(ub, o + 14); F.set(uc, o + 16); } else F.fill(0, o + 12, o + 18);
    I[o + 19] = obj;
  }
  quad(a, b, c, d, mat, obj = 0, uv) { const [p, q, r, s] = uv || [[0, 0], [1, 0], [1, 1], [0, 1]]; this.tri(a, b, c, mat, obj, null, null, null, p, q, r); this.tri(a, c, d, mat, obj, null, null, null, p, r, s); }
  // a copy of another mesh, placed
  add(o, mat = null, obj = null) {
    this.grow(o.n); const m = this.m, F = this.F, I = this.I; let last = -1, lastN = 0;
    const turn = (n) => { if (n === last) return lastN; last = n; return (lastN = packOct(...V.norm(M.d(m, unOct(n))))); };
    for (let i = 0; i < o.n; i++) {
      const s = i * 20, t = this.n++ * 20, G = o.F, J = o.I; const a = M.p(m, [G[s], G[s + 1], G[s + 2]]), b = M.d(m, [G[s + 4], G[s + 5], G[s + 6]]), c = M.d(m, [G[s + 8], G[s + 9], G[s + 10]]);
      F.set(a, t); F.set(b, t + 4); F.set(c, t + 8); I[t + 3] = mat ?? J[s + 3]; I[t + 7] = turn(J[s + 7]); I[t + 11] = turn(J[s + 11]); I[t + 18] = turn(J[s + 18]);
      for (let k = 12; k < 18; k++) F[t + k] = G[s + k]; I[t + 19] = obj ?? J[s + 19];
    }
    return this;
  }
  // centre, size, and how much of each edge is cut off
  box(x, y, z, w, h, d, mat, obj = 0, bev = 0) {
    const X = w / 2, Y = h / 2, Z = d / 2, b = Math.min(bev, X * 0.9, Y * 0.9, Z * 0.9), P = (a, c, e) => [x + a, y + c, z + e];
    const f = (n, u, v, N, UU, VV) => { const p = (i, j) => P(...[0, 1, 2].map((k) => n[k] * N + u[k] * i * (UU - b) + v[k] * j * (VV - b))); this.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), mat, obj, [[0, 0], [2 * UU, 0], [2 * UU, 2 * VV], [0, 2 * VV]]); };
    const ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], S = [X, Y, Z];
    for (let k = 0; k < 3; k++) for (const s of [1, -1]) f(V.mul(ax[k], s), s > 0 ? ax[(k + 1) % 3] : ax[(k + 2) % 3], s > 0 ? ax[(k + 2) % 3] : ax[(k + 1) % 3], S[k], s > 0 ? S[(k + 1) % 3] : S[(k + 2) % 3], s > 0 ? S[(k + 2) % 3] : S[(k + 1) % 3]);
    if (b <= 0) return this;
    for (let k = 0; k < 3; k++) for (const s of [1, -1]) for (const t of [1, -1]) {
      const i = (k + 1) % 3, j = (k + 2) % 3, q = (e, inI) => { const v = [0, 0, 0]; v[k] = e * (S[k] - b); v[i] = s * (S[i] - (inI ? b : 0)); v[j] = t * (S[j] - (inI ? 0 : b)); return P(...v); };
      const A = q(-1, false), B = q(1, false), C = q(1, true), D = q(-1, true); if (s * t > 0) this.quad(A, B, C, D, mat, obj); else this.quad(D, C, B, A, mat, obj);
    }
    for (const a of [1, -1]) for (const c of [1, -1]) for (const e of [1, -1]) { const A = P(a * X, c * (Y - b), e * (Z - b)), B = P(a * (X - b), c * Y, e * (Z - b)), C = P(a * (X - b), c * (Y - b), e * Z); if (a * c * e > 0) this.tri(A, B, C, mat, obj); else this.tri(A, C, B, mat, obj); }
    return this;
  }
  tube(a, b, r0, r1, mat, obj = 0, seg = 10, caps = true) {
    const d = V.norm(V.sub(b, a)), u = V.norm(V.cross(Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], d)), v = V.cross(d, u);
    for (let i = 0; i < seg; i++) {
      const p = (k) => { const t = (k / seg) * TAU; return V.add(V.mul(u, Math.cos(t)), V.mul(v, Math.sin(t))); }, n0 = p(i), n1 = p(i + 1), A = V.add(a, V.mul(n0, r0)), B = V.add(a, V.mul(n1, r0)), C = V.add(b, V.mul(n1, r1)), D = V.add(b, V.mul(n0, r1));
      this.tri(A, B, C, mat, obj, n0, n1, n1); this.tri(A, C, D, mat, obj, n0, n1, n0);
      if (caps) { this.tri(a, B, A, mat, obj); this.tri(b, D, C, mat, obj); }
    }
    return this;
  }
  ball(c, r, mat, obj = 0, seg = 16, sy = 1) {
    const p = (i, j) => { const a = (i / seg) * TAU, b = (j / (seg / 2)) * Math.PI; return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; }, q = (n) => [c[0] + n[0] * r, c[1] + n[1] * r * sy, c[2] + n[2] * r];
    for (let j = 0; j < seg / 2; j++) for (let i = 0; i < seg; i++) { const A = p(i, j), B = p(i + 1, j), C = p(i + 1, j + 1), D = p(i, j + 1); if (j) this.tri(q(A), q(B), q(C), mat, obj, A, B, C); if (j < seg / 2 - 1) this.tri(q(A), q(C), q(D), mat, obj, A, C, D); }
    return this;
  }
  ring(c, R, r, mat, obj = 0, seg = 28, sides = 8) {            // standing in the x, y plane
    const p = (i, j) => { const a = (i / seg) * TAU, b = (j / sides) * TAU, n = [Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b)]; return [[c[0] + Math.cos(a) * R + n[0] * r, c[1] + Math.sin(a) * R + n[1] * r, c[2] + n[2] * r], n]; };
    for (let i = 0; i < seg; i++) for (let j = 0; j < sides; j++) { const A = p(i, j), B = p(i + 1, j), C = p(i + 1, j + 1), D = p(i, j + 1); this.tri(A[0], B[0], C[0], mat, obj, A[1], B[1], C[1]); this.tri(A[0], C[0], D[0], mat, obj, A[1], C[1], D[1]); }
    return this;
  }
  // a convex solid from its faces [nx, ny, nz, d]. onFace(i, normal) picks the material; uv runs along the face and up, in metres.
  cut(planes, mat, obj = 0, onFace, edge) {
    const { VV, on } = solid(planes), done = new Set();
    planes.forEach((p, i) => {
      const ids = on[i]; if (ids.length < 3) return; const n = V.norm(p), m = V.mul(ids.reduce((a, k) => V.add(a, VV[k]), [0, 0, 0]), 1 / ids.length), u = V.norm(V.sub(VV[ids[0]], m)), w = V.cross(n, u);
      const ring = [...ids].sort((a, b) => { const f = (k) => { const d = V.sub(VV[k], m); return Math.atan2(V.dot(d, w), V.dot(d, u)); }; return f(a) - f(b); });
      const side = V.norm(Math.abs(n[1]) > 0.95 ? [1, 0, 0] : V.cross([0, 1, 0], n)), uv = (k) => [V.dot(VV[k], side), VV[k][1]], mt = onFace ? onFace(i, n, p) : mat;
      for (let k = 1; k < ring.length - 1; k++) this.tri(VV[ring[0]], VV[ring[k]], VV[ring[k + 1]], mt, obj, null, null, null, uv(ring[0]), uv(ring[k]), uv(ring[k + 1]));
      if (edge) for (let k = 0; k < ring.length; k++) { const a = ring[k], b = ring[(k + 1) % ring.length], key = a < b ? a * 999 + b : b * 999 + a; if (!done.has(key)) { done.add(key); const n = Math.max(1, Math.round(Math.hypot(...V.sub(VV[b], VV[a])) / (edge.piece || 1e9))); for (let q = 0; q < n; q++) this.tube(V.mix(VV[a], VV[b], q / n), V.mix(VV[a], VV[b], (q + 1) / n), edge.r, edge.r, edge.mat, obj, 3, false); } }
    });
    return VV;
  }
}

export function solid(planes) {
  const VV = [], on = planes.map(() => []), N = planes.length;
  for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) for (let c = b + 1; c < N; c++) {
    const A = planes[a], B = planes[b], C = planes[c], bc = V.cross(B, C), det = V.dot(A, bc); if (Math.abs(det) < 1e-6) continue;
    const ca = V.cross(C, A), ab = V.cross(A, B), p = [0, 1, 2].map((k) => (A[3] * bc[k] + B[3] * ca[k] + C[3] * ab[k]) / det);
    if (planes.some((q) => V.dot(q, p) > q[3] + 1e-4)) continue;
    let id = VV.findIndex((v) => Math.hypot(...V.sub(v, p)) < 2e-3); if (id < 0) { id = VV.length; VV.push(p); }
    for (const k of [a, b, c]) if (!on[k].includes(id)) on[k].push(id);
  }
  return { VV, on };
}

/* ---------- people ---------- */
// limbs: [ax, ay, az, ar, bx, by, bz, br]; k: how softly they join. Returns a mesh of the blended skin.
function field(L, k) {
  const n = L.length, C = L.map(([ax, ay, az, r1, bx, by, bz, r2]) => { const b = [bx - ax, by - ay, bz - az], l2 = b[0] * b[0] + b[1] * b[1] + b[2] * b[2], rr = r1 - r2, a2 = l2 - rr * rr; return { ax, ay, az, r1, r2, bx: b[0], by: b[1], bz: b[2], l2, rr, a2, il2: 1 / Math.max(l2, 1e-9), ball: l2 < 1e-8 || a2 <= 0 }; });
  return (x, y, z) => {
    let d = 1e9;
    for (let i = 0; i < n; i++) {
      const c = C[i], px = x - c.ax, py = y - c.ay, pz = z - c.az; let q;
      if (c.ball) q = Math.sqrt(px * px + py * py + pz * pz) - Math.max(c.r1, c.r2); else {
        const yy = px * c.bx + py * c.by + pz * c.bz, zz = yy - c.l2, vx = px * c.l2 - c.bx * yy, vy = py * c.l2 - c.by * yy, vz = pz * c.l2 - c.bz * yy, x2 = vx * vx + vy * vy + vz * vz, y2 = yy * yy * c.l2, z2 = zz * zz * c.l2, kk = Math.sign(c.rr) * c.rr * c.rr * x2;
        if (Math.sign(zz) * c.a2 * z2 > kk) q = Math.sqrt(x2 + z2) * c.il2 - c.r2; else if (Math.sign(yy) * c.a2 * y2 < kk) q = Math.sqrt(x2 + y2) * c.il2 - c.r1; else q = (Math.sqrt(x2 * c.a2 * c.il2) + yy * c.rr) * c.il2 - c.r1;
      }
      if (k > 0) { const h = Math.max(k - Math.abs(d - q), 0) / k; d = Math.min(d, q) - h * h * k * 0.25; } else if (q < d) d = q;
    }
    return d;
  };
}
export function skin(out, L, { k = 0.05, cell = 0.03, mat = 0, obj = 0 }) {
  if (!L.length) return; const f = field(L, k); let lo = [9, 9, 9], hi = [-9, -9, -9];
  for (const l of L) for (const o of [0, 4]) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], l[o + c] - l[o + 3]); hi[c] = Math.max(hi[c], l[o + c] + l[o + 3]); }
  lo = lo.map((v) => v - cell * 1.6 - k * 0.3); const N = hi.map((v, c) => Math.ceil((v + cell * 1.6 + k * 0.3 - lo[c]) / cell) + 1), [nx, ny, nz] = N, G = new Float32Array(nx * ny * nz);
  for (let z = 0, i = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) G[i] = f(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
  const at = new Int32Array(nx * ny * nz).fill(-1), P = [], Nn = [], st = [1, nx, nx * ny], cs = [0, 1, nx, nx + 1, st[2], st[2] + 1, st[2] + nx, st[2] + nx + 1], ed = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const i = x + y * nx + z * st[2]; let m = 0; for (let c = 0; c < 8; c++) if (G[i + cs[c]] < 0) m |= 1 << c; if (m === 0 || m === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const [a, b] of ed) { const A = m >> a & 1, B = m >> b & 1; if (A === B) continue; const ga = G[i + cs[a]], gb = G[i + cs[b]], t = ga / (ga - gb); sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    const p = [lo[0] + (x + sx / n) * cell, lo[1] + (y + sy / n) * cell, lo[2] + (z + sz / n) * cell], e = cell * 0.4, q = f(...p);
    at[i] = P.length; P.push(p); Nn.push([f(p[0] + e, p[1], p[2]) - q, f(p[0], p[1] + e, p[2]) - q, f(p[0], p[1], p[2] + e) - q]);
  }
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const i = x + y * nx + z * st[2], s = G[i] < 0;
    for (let a = 0; a < 3; a++) { if (G[i + st[a]] < 0 === s) continue; const u = st[(a + 1) % 3], v = st[(a + 2) % 3], q = [at[i], at[i - u], at[i - u - v], at[i - v]]; if (q.some((k) => k < 0)) continue; const [A, B, C, D] = s ? q : [q[3], q[2], q[1], q[0]]; out.tri(P[A], P[B], P[C], mat, obj, Nn[A], Nn[B], Nn[C]); out.tri(P[A], P[C], P[D], mat, obj, Nn[A], Nn[C], Nn[D]); }
  }
}

const rot = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0], v[1] * c + v[2] * s, v[2] * c - v[1] * s]; };   // swings a hanging limb forward by a
// An arm whose hand has to be somewhere: the elbow finds its own place, down and a little out.
function onKeys(S, H, s) {
  const D = V.sub(H, S), d = Math.min(Math.hypot(...D), 0.518), n = V.norm(D), a = 0.275, b = 0.25, c = (a * a + d * d - b * b) / (2 * a * d), w = [s * 0.55, -1, -0.35], k = w[0] * n[0] + w[1] * n[1] + w[2] * n[2], bend = V.norm(V.sub(w, V.mul(n, k)));
  return { S, E: V.add(S, V.add(V.mul(n, a * c), V.mul(bend, a * Math.sqrt(1 - c * c)))), H: V.add(S, V.mul(n, d)) };
}
// Where every joint is. Facing +z, feet on y = 0. Angles in radians, forward is positive.
export function pose(o = {}) {
  const { walk = null, keys = null, taps = [0, 0], stride = 0.46, lean = 0.05, arms = 'swing', gesture = 0, crouch = 0, look = 0, nod = 0, sway = 0, spread = 0.10 } = o, legs = [];
  const swing = (ph) => [stride * Math.sin(ph), 0.12 + 0.95 * Math.pow(Math.max(0, Math.cos(ph - 0.35)), 1.6) * (stride / 0.46)];
  for (const s of [1, -1]) { const [h, k] = walk === null ? [0.04 + crouch * 0.7, 0.06 + crouch * 1.4] : swing(walk + (s > 0 ? 0 : Math.PI)); legs.push({ s, h, k }); }
  const leg = ({ h, k }) => { const t = rot([0, -0.43, 0], h), c = rot([0, -0.42, 0], h - k); return [t, V.add(t, c)]; };
  const down = Math.max(...legs.map((l) => -leg(l)[1][1])), hipY = down + 0.085, hx = sway * 0.03, J = { hip: [hx, hipY, 0] };
  J.legs = legs.map((l) => { const [t, c] = leg(l), H = [hx + l.s * 0.088, hipY - 0.02, 0], K = V.add(H, t), A = V.add(H, c); K[0] += l.s * spread * 0.18; A[0] += l.s * spread * 0.4; const up = walk === null ? 0 : clamp((A[1] - 0.085) * 2.2, 0, 0.7); return { H, K, A, T: [A[0] + l.s * 0.02, Math.max(0.045, A[1] - 0.045 - up * 0.10), A[2] + 0.155], heel: [A[0], A[1] - 0.04, A[2] - 0.035] }; });
  const up = (y, z = 0) => V.add(J.hip, rot([0, y, z], -lean)), tw = walk === null ? gesture * 0.10 : Math.sin(walk) * 0.10;
  J.chest = up(0.40); J.neck = up(0.545, 0.0); J.head = V.add(up(0.70, 0.02), [0, 0, 0]); J.belly = up(0.16, 0.012);
  J.face = V.norm([Math.sin(look), -nod, Math.cos(look)]);
  J.arms = [1, -1].map((s) => {
    const S = up(0.475), c = Math.cos(tw), d = Math.sin(tw); S[0] += s * 0.175 * c; S[2] -= s * 0.175 * d; let a = 0.02, b = 0.25, out = 0.10;
    if (arms === 'swing' && walk !== null) { a = -Math.sin(walk + (s > 0 ? 0 : Math.PI)) * 0.55; b = 0.45 + 0.25 * Math.max(0, a); }
    if (arms === 'carry') { a = 0.42; b = 1.32; out = 0.02; } if (arms === 'work') { a = 0.62 + (s > 0 ? gesture : -gesture) * 0.06; b = 0.78; out = 0.02; } if (arms === 'cup') { a = 0.62; b = 1.02; out = -0.10; }
    if (arms === 'offer') { a = s > 0 ? 0.55 : 0.80; b = s > 0 ? 1.05 : 0.95 + gesture * 0.05; out = s > 0 ? 0.05 : -0.02; } if (arms === 'talk') { a = s > 0 ? 0.35 + gesture * 0.45 : 0.05; b = s > 0 ? 1.35 + gesture * 0.35 : 0.35; } if (arms === 'cheer') { a = 2.55 + gesture * 0.15 * s; b = 0.35; out = 0.28; } if (arms === 'point') { a = s > 0 ? 1.65 : 0.1; b = s > 0 ? 0.12 : 0.4; } if (arms === 'hips') { a = -0.35; b = 1.15; out = 0.42; }
    if (keys) return onKeys(S, [J.hip[0] + s * 0.075, keys[0] + taps[s > 0 ? 0 : 1], keys[1]], s);
    const E = V.add(S, rot([s * out * 0.8, -0.275, 0], a)), Hn = V.add(E, rot([-s * (arms === 'carry' ? 0.05 : arms === 'cup' ? 0.09 : arms === 'work' ? 0.04 : arms === 'hips' ? 0.30 : 0.0), -0.25, 0], a + b)); return { S, E, H: Hn };
  });
  return J;
}
const L2 = (a, r, b, s) => [...a, r, ...b, s];
// Someone the camera gets close to: a real jaw, nose, ears, eyes behind glasses, fingers, a hood that sits on the shoulders.
function closeUp(out, J, kit, id, q, { cell, obj }) {
  const face = [L2(q(0, 0.034, -0.014), 0.103, q(0, 0.030, 0.004), 0.100), L2(q(0, -0.012, 0.014), 0.089, q(0, -0.052, 0.034), 0.060), L2(q(-0.020, -0.076, 0.050), 0.030, q(0.020, -0.076, 0.050), 0.030)], F = field(face, 0.05), front = (x, y) => { let z = 0.2; for (let i = 0; i < 40; i++) { const d = F(...q(x, y, z)); if (d < 5e-4) break; z -= d; } return z; }, on = (x, y, up = 0) => q(x, y, front(x, y) + up);
  skin(out, face, { k: 0.05, cell: 0.013, mat: kit.skin, obj });
  skin(out, [L2(V.add(J.neck, [0, -0.05, -0.004]), 0.050, q(0, -0.05, -0.022), 0.048)], { k: 0, cell: 0.014, mat: kit.skin, obj });
  skin(out, [L2(on(0, -0.002, -0.004), 0.0095, on(0, -0.030, 0.006), 0.0135), L2(on(-0.010, -0.034, -0.003), 0.0085, on(0.010, -0.034, -0.003), 0.0085)], { k: 0.012, cell: 0.0045, mat: kit.skin, obj });
  for (const s of [-1, 1]) {
    skin(out, [L2(q(s * 0.100, 0.012, -0.012), 0.017, q(s * 0.096, -0.022, -0.004), 0.012)], { k: 0, cell: 0.007, mat: kit.skin, obj });
    const e = on(s * 0.036, 0.004, -0.0045); out.ball(e, 0.0125, id.lens, obj, 14, 1.35); out.ball(V.add(e, V.sub(q(s * 0.004 + 0.003, 0.006, 0.0118), q(0, 0, 0))), 0.0026, id.bulb, obj, 6);
    for (let i = 0; i < 6; i++) { const b = (k) => on(s * (0.017 + k * 0.0075), 0.040 + 0.007 * Math.sin(k / 6 * Math.PI * 0.8), 0.001); out.tube(b(i), b(i + 1), 0.0046 - Math.abs(i - 2) * 0.0005, 0.0046 - Math.abs(i - 1) * 0.0005, kit.hair, obj, 6); }
    // the glasses: a round rim that stands just off the face, and an arm back to the ear
    const zf = Math.max(front(s * 0.012, 0), front(s * 0.040, 0.0)) + 0.011, c = q(s * 0.040, 0.003, zf - 0.004), rim = (a) => V.add(c, V.sub(q(Math.cos(a) * 0.031, Math.sin(a) * 0.030, -Math.abs(Math.cos(a) * s > 0 ? Math.cos(a) : 0) * 0.010), q(0, 0, 0)));
    for (let i = 0; i < 26; i++) out.tube(rim(i / 26 * TAU), rim((i + 1) / 26 * TAU), 0.0032, 0.0032, id.dark, obj, 6);
    out.tube(q(s * 0.071, 0.006, zf - 0.014), q(s * 0.106, 0.016, -0.004), 0.0030, 0.0026, id.dark, obj, 6); if (s > 0) out.tube(q(-0.010, 0.008, zf), q(0.010, 0.008, zf), 0.0030, 0.0030, id.dark, obj, 6);
  }
  for (let i = 0; i < 8; i++) { const b = (k) => { const x = (k / 8 - 0.5) * 0.046; return on(x, -0.0585 + 0.0095 * Math.pow(x / 0.023, 2), 0.0004); }; out.tube(b(i), b(i + 1), 0.0024 + 0.0008 * Math.sin((i + 0.5) / 8 * Math.PI), 0.0024 + 0.0008 * Math.sin((i + 0.5) / 8 * Math.PI), id.maroon, obj, 5); }
  // hair pulled back into a bun, swept across the forehead, a lock in front of each ear
  skin(out, [L2(q(0, 0.048, -0.030), 0.108, q(0, 0.064, -0.006), 0.097), L2(q(-0.062, 0.076, 0.048), 0.030, q(0.050, 0.100, 0.046), 0.034), L2(q(0.050, 0.100, 0.046), 0.034, q(0.088, 0.052, 0.020), 0.020), L2(q(-0.066, 0.074, 0.044), 0.028, q(-0.092, 0.036, 0.016), 0.018), L2(q(0.096, 0.030, 0.014), 0.013, q(0.097, -0.026, 0.020), 0.005), L2(q(-0.096, 0.030, 0.014), 0.013, q(-0.097, -0.022, 0.020), 0.005), L2(q(0, 0.02, -0.06), 0.080, q(0, -0.02, -0.055), 0.060)], { k: 0.022, cell: 0.012, mat: kit.hair, obj });
  skin(out, [L2(q(0.004, 0.172, -0.062), 0.048, q(-0.004, 0.166, -0.074), 0.050), L2(q(0, 0.135, -0.05), 0.030, q(0, 0.15, -0.06), 0.030)], { k: 0.014, cell: 0.011, mat: kit.hair, obj });
  // the hood lies round the neck; two cords hang from it
  const n = J.neck, hoop = Array.from({ length: 11 }, (_, i) => { const a = i / 10 * TAU * 0.86 + TAU * 0.07; return [n[0] + Math.sin(a) * 0.088, n[1] + 0.012 - 0.046 * Math.cos(a), n[2] - 0.012 + Math.cos(a) * 0.084]; });
  skin(out, [...hoop.slice(1).map((p, i) => L2(hoop[i], 0.027 + 0.018 * Math.sin(i / 9 * Math.PI), p, 0.027 + 0.018 * Math.sin(Math.min(9, i + 1) / 9 * Math.PI))), L2([n[0] - 0.05, n[1] - 0.03, n[2] - 0.12], 0.060, [n[0] + 0.05, n[1] - 0.03, n[2] - 0.12], 0.060)], { k: 0.03, cell: 0.014, mat: kit.top, obj });
  for (const s of [-1, 1]) { let p = [n[0] + s * 0.036, n[1] - 0.040, n[2] + 0.094]; for (let i = 0; i < 6; i++) { const r = [p[0] + s * 0.002, p[1] - 0.024, p[2] + 0.010 - i * 0.0005]; out.tube(p, r, 0.0036, 0.0036, id.white, obj, 6); p = r; } out.tube(p, [p[0], p[1] - 0.018, p[2] + 0.004], 0.0052, 0.0052, id.chrome, obj, 7); }
  // hands: a palm, four fingers a little curled, a thumb
  J.arms.forEach((a, i) => {
    const s = i ? -1 : 1, d = V.norm(V.sub(a.H, a.E)), up = V.norm(V.sub([0, 1, 0], V.mul(d, d[1]))), sd = V.mul(V.cross(up, d), s), P = (x, y, z) => V.add(a.H, V.add(V.mul(sd, x), V.add(V.mul(up, y), V.mul(d, z)))), L = [L2(P(-0.016, 0, -0.030), 0.021, P(-0.019, 0, 0.034), 0.017), L2(P(0.014, 0, -0.030), 0.021, P(0.019, 0, 0.034), 0.017), L2(P(0, 0, -0.075), 0.026, P(0, 0, -0.03), 0.024)];
    for (let f = 0; f < 4; f++) { const x = (f - 1.5) * 0.0175, l = [0.036, 0.042, 0.040, 0.031][s > 0 ? f : f], b = P(x, 0.001, 0.042), m = P(x * 1.12, 0.006, 0.042 + l * 0.75), t = P(x * 1.16, 0.021, 0.042 + l * 1.32); L.push(L2(b, 0.0100, m, 0.0092), L2(m, 0.0092, t, 0.0080)); }
    const b = P(-0.024, 0.004, -0.012), m = P(-0.050, 0.016, 0.014), t = P(-0.054, 0.026, 0.040); L.push(L2(b, 0.0135, m, 0.0108), L2(m, 0.0108, t, 0.0088)); skin(out, L, { k: 0.007, cell: 0.0062, mat: kit.skin, obj });
    const c0 = V.mix(a.E, a.H, 0.76), c1 = V.mix(a.E, a.H, 0.86); skin(out, [L2(c0, 0.0485, c1, 0.0470)], { k: 0, cell: 0.012, mat: kit.top, obj });
  });
}
// kit: { top, legs, shoe, skin, hair } materials; style: hood, hair ('short' | 'bun' | 'long' | 'cap'), pack
export function person(out, J, kit, { cell = 0.03, hair = 'short', hood = true, pack = false, build = 1, obj = 0, fine = null } = {}) {
  const w = build, a = J.arms, g = J.legs;
  skin(out, [L2([J.belly[0] - 0.055, J.belly[1] - 0.02, J.belly[2]], 0.118 * w, [J.chest[0] - 0.075, J.chest[1], J.chest[2]], 0.122 * w), L2([J.belly[0] + 0.055, J.belly[1] - 0.02, J.belly[2]], 0.118 * w, [J.chest[0] + 0.075, J.chest[1], J.chest[2]], 0.122 * w), ...a.flatMap((q) => [L2(q.S, 0.075 * w, q.E, 0.056 * w), L2(q.E, 0.056 * w, V.mix(q.E, q.H, 0.86), 0.044 * w)]), ...(hood ? [L2([J.neck[0] - 0.05, J.neck[1] + 0.005, J.neck[2] - 0.075], 0.062, [J.neck[0] + 0.05, J.neck[1] + 0.005, J.neck[2] - 0.075], 0.062)] : [])], { k: 0.075, cell, mat: kit.top, obj });
  skin(out, [L2([J.hip[0] - 0.05, J.hip[1] + 0.03, J.hip[2]], 0.112 * w, [J.hip[0] + 0.05, J.hip[1] + 0.03, J.hip[2]], 0.112 * w), ...g.flatMap((l) => [L2(l.H, 0.088 * w, l.K, 0.062 * w), L2(l.K, 0.062 * w, [l.A[0], l.A[1] + 0.03, l.A[2]], 0.047 * w)])], { k: 0.05, cell, mat: kit.legs, obj });
  for (const l of g) skin(out, [L2(l.heel, 0.046, l.T, 0.040), L2([l.A[0], l.A[1] + 0.02, l.A[2]], 0.048, l.heel, 0.046)], { k: 0.03, cell: cell * 0.9, mat: kit.shoe, obj });
  const h = J.head, f = J.face, side = V.norm(V.cross([0, 1, 0], f)), q = (x, y, z) => V.add(h, V.add(V.mul(side, x), V.add([0, y, 0], V.mul(f, z))));
  if (fine) { closeUp(out, J, kit, fine, q, { cell, obj }); return; }
  skin(out, [L2(q(0, 0.012, 0), 0.108, q(0, -0.045, 0.022), 0.086), L2(V.add(J.neck, [0, -0.03, 0]), 0.050, q(0, -0.06, -0.005), 0.050)], { k: 0.03, cell: cell * 0.85, mat: kit.skin, obj });
  for (const s of a) skin(out, [L2(V.mix(s.E, s.H, 0.84), 0.036, V.add(s.H, V.mul(V.norm(V.sub(s.H, s.E)), 0.035)), 0.036)], { k: 0, cell: cell * 0.7, mat: kit.skin, obj });
  const H = { short: [L2(q(0, 0.045, -0.022), 0.112, q(0, 0.055, 0.018), 0.100)], bun: [L2(q(0, 0.042, -0.024), 0.112, q(0, 0.052, 0.014), 0.099), L2(q(0, 0.135, -0.085), 0.055, q(0, 0.140, -0.09), 0.055)], long: [L2(q(0, 0.042, -0.022), 0.113, q(0, 0.052, 0.014), 0.100), L2(q(0, 0.0, -0.05), 0.098, q(0, -0.17, -0.07), 0.066)], cap: [L2(q(0, 0.050, -0.012), 0.113, q(0, 0.060, 0.016), 0.103), L2(q(-0.03, 0.055, 0.10), 0.022, q(0.03, 0.055, 0.155), 0.020), L2(q(0.03, 0.055, 0.10), 0.022, q(-0.03, 0.055, 0.155), 0.020)] }[hair];
  skin(out, H, { k: 0.03, cell: cell * 0.85, mat: kit.hair, obj });
  if (pack) { const m = V.mix(J.belly, J.chest, 0.62); skin(out, [L2([m[0] - 0.06, m[1] - 0.12, m[2] - 0.17], 0.075, [m[0] - 0.05, m[1] + 0.13, m[2] - 0.16], 0.070), L2([m[0] + 0.06, m[1] - 0.12, m[2] - 0.17], 0.075, [m[0] + 0.05, m[1] + 0.13, m[2] - 0.16], 0.070)], { k: 0.05, cell, mat: kit.pack ?? kit.legs, obj }); }
}
export const hands = (J) => V.mul(V.add(J.arms[0].H, J.arms[1].H), 0.5);
