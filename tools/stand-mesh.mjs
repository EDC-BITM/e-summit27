// Makes the people and the seats of the stand (js/gl/stand.js): someone sitting, holding a card up in front of them.
// node tools/stand-mesh.mjs      writes src/assets/stand/stand.bin.gz and stand.json
import { pack } from './pack.mjs'; import { readFileSync, writeFileSync } from 'node:fs';
const { Mesh, V, skin } = await import('data:text/javascript,' + encodeURIComponent(readFileSync('tools/film/geo.js', 'utf8')));       // the film's own modelling kit
const L2 = (a, r, b, s) => [...a, r, ...b, s];
const un = (n) => { let a = ((n & 0xffff) << 16 >> 16) / 32767, b = (n >> 16) / 32767; const z = 1 - Math.abs(a) - Math.abs(b); if (z < 0) { const q = a; a = (1 - Math.abs(b)) * (q >= 0 ? 1 : -1); b = (1 - Math.abs(q)) * (b >= 0 ? 1 : -1); } const l = Math.hypot(a, b, z); return [a / l, b / l, z / l]; };
// materials: 0 top, 1 legs, 2 shoes, 3 skin, 4 hair, 5 seat cloth, 6 seat wood, 7 floor
// feet on y = 0, facing +z. The card's middle is at CARD, its sides are where the hands are.
const CARD = [0, 1.17, 0.34], HALF = 0.292, HD = [0, 1.225, -0.055];
const hand = (s) => [s * (HALF + 0.012), CARD[1] - 0.045, CARD[2] - 0.012];
function person(m, v, c, fine) {
  const w = v.w || 1, q = (x, y, z) => [HD[0] + x, HD[1] + y, HD[2] + z], arms = [-1, 1].map((s) => { const S = [s * 0.182 * w, 1.000, -0.055], H = hand(s), E = [s * 0.335, 0.835, 0.135]; return { S, E, H, s }; });
  skin(m, [L2([-0.06, 0.50, -0.09], 0.118 * w, [-0.052, 0.72, -0.075], 0.106 * w), L2([0.06, 0.50, -0.09], 0.118 * w, [0.052, 0.72, -0.075], 0.106 * w), L2([-0.052, 0.72, -0.075], 0.108 * w, [-0.088, 0.91, -0.070], 0.112 * w), L2([0.052, 0.72, -0.075], 0.108 * w, [0.088, 0.91, -0.070], 0.112 * w), L2([-0.14 * w, 1.0, -0.065], 0.064, [0, 1.035, -0.075], 0.070), L2([0.14 * w, 1.0, -0.065], 0.064, [0, 1.035, -0.075], 0.070),
    ...arms.flatMap((a) => [L2(a.S, 0.064, a.E, 0.049), L2(a.E, 0.049, V.mix(a.E, a.H, 0.80), 0.037)]), ...(v.hood ? [L2([-0.055, 1.07, -0.125], 0.052, [0.055, 1.07, -0.125], 0.052), L2([-0.070, 1.06, -0.05], 0.034, [-0.03, 1.03, 0.03], 0.030), L2([0.070, 1.06, -0.05], 0.034, [0.03, 1.03, 0.03], 0.030)] : [L2([-0.035, 1.075, -0.070], 0.050, [0.035, 1.075, -0.070], 0.050)])], { k: 0.05, cell: c, mat: 0 });
  skin(m, [L2([-0.06, 0.52, -0.08], 0.112 * w, [0.06, 0.52, -0.08], 0.112 * w), ...[-1, 1].flatMap((s) => [L2([s * 0.09, 0.52, -0.02], 0.086 * w, [s * 0.125, 0.515, 0.36], 0.064), L2([s * 0.125, 0.515, 0.36], 0.064, [s * 0.135, 0.12, 0.33], 0.046)])], { k: 0.05, cell: c * 1.3, mat: 1 });
  for (const s of [-1, 1]) skin(m, [L2([s * 0.137, 0.050, 0.31], 0.043, [s * 0.150, 0.040, 0.47], 0.036)], { k: 0, cell: c * 1.4, mat: 2 });
  skin(m, [L2(q(0, 0.022, -0.016), 0.083, q(0, 0.018, 0.018), 0.077), L2(q(0, -0.020, 0.016), 0.066, q(0, -0.070, 0.046), 0.040), L2([0, 1.03, -0.075], 0.056, q(0, -0.055, -0.024), 0.049), ...[-1, 1].map((s) => L2(q(s * 0.083, 0.002, -0.006), 0.015, q(s * 0.079, -0.032, 0.002), 0.009)), ...(fine ? [L2(q(0, 0.0, 0.094), 0.010, q(0, -0.028, 0.104), 0.013)] : [])], { k: 0.018, cell: c * 0.72, mat: 3 });
  for (const a of arms) {
    const L = [L2(V.mix(a.E, a.H, 0.78), 0.027, V.add(a.H, [a.s * 0.012, -0.05, -0.006]), 0.026)], H = a.H, s = a.s;
    if (!fine) L.push(L2(V.add(H, [0.012 * s, -0.04, 0]), 0.032, V.add(H, [0, 0.045, 0.004]), 0.026));
    else {
      // the palm at the edge, four fingers behind the card, the thumb in front of it
      L.push(L2(V.add(H, [0.018 * s, -0.045, -0.004]), 0.024, V.add(H, [0.016 * s, 0.022, -0.012]), 0.022));
      for (let i = 0; i < 4; i++) { const y = -0.030 + i * 0.0215, k = V.add(H, [0.010 * s, y, -0.024]); L.push(L2(V.add(H, [0.022 * s, y, -0.010]), 0.0112, k, 0.0105), L2(k, 0.0105, V.add(H, [(-0.050 + Math.abs(i - 1.4) * 0.006) * s, y + 0.004, -0.018]), 0.0088)); }
      L.push(L2(V.add(H, [0.018 * s, -0.030, 0.010]), 0.0150, V.add(H, [0.002 * s, -0.004, 0.030]), 0.0125), L2(V.add(H, [0.002 * s, -0.004, 0.030]), 0.0125, V.add(H, [-0.036 * s, 0.014, 0.027]), 0.0100));
    }
    skin(m, L, { k: fine ? 0.010 : 0.02, cell: fine ? 0.0105 : c * 0.75, mat: 3 });
  }
  const H = { short: [L2(q(0, 0.034, -0.026), 0.090, q(0, 0.050, 0.020), 0.080), L2(q(0, -0.022, -0.050), 0.057, q(0, 0.01, -0.045), 0.066)], quiff: [L2(q(0, 0.040, -0.026), 0.088, q(0, 0.058, 0.018), 0.080), L2(q(-0.02, 0.094, 0.020), 0.046, q(0.03, 0.098, 0.044), 0.040), L2(q(0, 0.0, -0.046), 0.060, q(0, 0.02, -0.045), 0.066)], long: [L2(q(0, 0.034, -0.022), 0.093, q(0, 0.050, 0.012), 0.084), L2(q(-0.062, 0.0, -0.034), 0.052, q(-0.090, -0.21, -0.030), 0.040), L2(q(0.062, 0.0, -0.034), 0.052, q(0.090, -0.21, -0.030), 0.040), L2(q(0, -0.02, -0.055), 0.070, q(0, -0.22, -0.070), 0.050)], bun: [L2(q(0, 0.030, -0.022), 0.090, q(0, 0.046, 0.014), 0.081), L2(q(0, 0.118, -0.050), 0.044, q(0.006, 0.128, -0.054), 0.040), L2(q(0, -0.03, -0.045), 0.052, q(0, 0.05, -0.06), 0.060)] }[v.hair];
  skin(m, H, { k: 0.022, cell: c * 0.66, mat: 4 });
}
// from across the hall a person is a dozen tubes
function far(m, v) {
  const T = (a, b, r, s, k, n = 5) => m.tube(a, b, r, s, k, 0, n, false); T([0, 0.46, -0.08], [0, 0.90, -0.07], 0.15, 0.185, 0, 6); T([0, 0.90, -0.07], [0, 1.09, -0.075], 0.185, 0.055, 0, 6);
  for (const s of [-1, 1]) { const H = hand(s); T([s * 0.185, 1.0, -0.06], [s * 0.335, 0.835, 0.135], 0.055, 0.046, 0, 4); T([s * 0.335, 0.835, 0.135], H, 0.046, 0.030, 0, 4); T([H[0] + s * 0.012, H[1] - 0.05, H[2]], [H[0], H[1] + 0.05, H[2] + 0.01], 0.030, 0.026, 3, 4); T([s * 0.09, 0.52, 0.0], [s * 0.125, 0.52, 0.38], 0.085, 0.062, 1, 4); }
  m.ball([0, 1.215, -0.045], 0.090, 3, 0, 6, 1.15); m.ball([0, 1.262, -0.072], 0.104, 4, 0, 6, v.hair === 'long' ? 1.25 : 1.0);
}
// a soft-edged block: every point of a box, pushed out by r from the block inside it
function pad(m, c, h, r, mat, n = 5, tilt = 0) {
  const ct = Math.cos(tilt), st = Math.sin(tilt), at = (p) => { const i = p.map((x, k) => Math.max(-h[k] + r, Math.min(h[k] - r, x * h[k]))), d = V.norm(p.map((x, k) => x * h[k] - i[k])), N = d.some((x) => x) ? d : V.norm(p), q = i.map((x, k) => x + N[k] * r), R = (v) => [v[0], v[1] * ct - v[2] * st, v[1] * st + v[2] * ct]; return [V.add(c, R(q)), R(N)]; };
  const g = (k) => { const t = k / n * 2 - 1; return t; }, ax = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let k = 0; k < 3; k++) for (const s of [1, -1]) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const u = ax[(k + 1) % 3], v = ax[(k + 2) % 3], P = (a, b) => at([0, 1, 2].map((e) => ax[k][e] * s + u[e] * g(a) + v[e] * g(b))), A = P(i, j), B = P(i + 1, j), C = P(i + 1, j + 1), D = P(i, j + 1);
    if (s > 0) { m.tri(A[0], B[0], C[0], mat, 0, A[1], B[1], C[1]); m.tri(A[0], C[0], D[0], mat, 0, A[1], C[1], D[1]); } else { m.tri(A[0], C[0], B[0], mat, 0, A[1], C[1], B[1]); m.tri(A[0], D[0], C[0], mat, 0, A[1], D[1], C[1]); }
  }
}
function seat(m, fine) {
  if (fine) { pad(m, [0, 0.80, -0.285], [0.268, 0.335, 0.040], 0.038, 6, 7, -0.14); pad(m, [0, 0.82, -0.245], [0.236, 0.290, 0.050], 0.046, 5, 9, -0.14); pad(m, [0, 0.415, 0.0], [0.245, 0.070, 0.235], 0.052, 5, 9, -0.05); for (const s of [-1, 1]) { pad(m, [s * 0.306, 0.640, -0.05], [0.028, 0.022, 0.215], 0.018, 6, 5); pad(m, [s * 0.306, 0.31, -0.10], [0.020, 0.32, 0.150], 0.012, 6, 3); } }
  else { m.box(0, 0.80, -0.27, 0.52, 0.66, 0.08, 5); m.box(0, 0.42, 0, 0.49, 0.12, 0.46, 5); for (const s of [-1, 1]) m.box(s * 0.306, 0.33, -0.08, 0.05, 0.66, 0.34, 6); }
}
const out = [], bins = []; let at = 0;
function save(name, m) {
  const map = new Map(), P = [], N = [], K = [], I = [], F = m.F, U = m.I;
  for (let i = 0; i < m.n; i++) { const o = i * 20, a = [F[o], F[o + 1], F[o + 2]], ps = [a, [a[0] + F[o + 4], a[1] + F[o + 5], a[2] + F[o + 6]], [a[0] + F[o + 8], a[1] + F[o + 9], a[2] + F[o + 10]]], ns = [U[o + 7], U[o + 11], U[o + 18]], mt = U[o + 3], id = []; for (let k = 0; k < 3; k++) { const p = ps[k], n = un(ns[k]), hard = mt >= 5 && name !== 's0' ? n.map((x) => Math.round(x * 2)).join() : '', key = p.map((x) => Math.round(x * 4000)).join() + '|' + mt + '|' + hard; let j = map.get(key); if (j === undefined) { j = P.length / 3; map.set(key, j); P.push(...p); N.push(0, 0, 0); K.push(mt); } for (let e = 0; e < 3; e++) N[j * 3 + e] += n[e]; id.push(j); } if (id[0] !== id[1] && id[1] !== id[2] && id[0] !== id[2]) I.push(...id); }
  const nv = K.length, vb = Buffer.alloc(nv * 12), ib = Buffer.alloc(Math.ceil(I.length / 2) * 4); if (nv > 65535) throw new Error(name + ' is too big'); for (let i = 0; i < nv; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) { vb.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(P[i * 3 + k] * 12000))), i * 12 + k * 2); vb.writeInt8(Math.round(N[i * 3 + k] / l * 127), i * 12 + 8 + k); } vb.writeInt16LE(K[i], i * 12 + 6); } I.forEach((x, i) => ib.writeUInt16LE(x, i * 2));
  out.push({ name, v: at, nv, i: at + vb.length, n: I.length }); bins.push(vb, ib); at += vb.length + ib.length; console.log(name, I.length / 3, 'triangles');
}
const WHO = [{ hair: 'short', hood: 1 }, { hair: 'long', w: 0.92 }, { hair: 'quiff', w: 1.03 }, { hair: 'bun', w: 0.92 }];
WHO.forEach((v, k) => { for (const [l, c] of [[0, 0.024], [1, 0.052]]) { const m = new Mesh(16000); person(m, v, c, l === 0); save(`p${k}l${l}`, m); } const m = new Mesh(1000); far(m, v); save(`p${k}l2`, m); });
for (const l of [0, 1]) { const m = new Mesh(8000); seat(m, l === 0); save(`s${l}`, m); }
// each seat brings its own piece of the step it stands on
{ const m = new Mesh(8); const x = 0.36, z0 = -0.50, z1 = 0.46; m.quad([-x, 0, z1], [x, 0, z1], [x, 0, z0], [-x, 0, z0], 7); m.quad([-x, -0.9, z1], [x, -0.9, z1], [x, 0, z1], [-x, 0, z1], 7); save('f', m); }
const gz = await pack(Buffer.concat(bins), out); writeFileSync('src/assets/stand/stand.pack.gz', gz); writeFileSync('src/assets/stand/stand.json', JSON.stringify(out)); console.log('KB', Math.round(gz.length / 1024));
