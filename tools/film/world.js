// The city of founders: one garage, then a street of them, then the towers their ideas turned into.
// Metres. The hero camera stands at (0, 4, 0) and looks along -z; the logo stands 130 m away.
import { Mesh, M, V, TAU, rng, clamp, mix, lin, smooth, smoother, pose, person, hands } from './geo.js';
import { KIND } from './pt.js';
import { stonePlanes } from '/site/js/gl/crystal.js';

/* ---------- materials ---------- */
const list = [], id = {};
const mat = (name, m) => { id[name] = list.length; list.push(m); };
mat('board', { base: [0.150, 0.016, 0.052], rough: 0.42 }); mat('trim', { base: [0.62, 0.47, 0.52], rough: 0.38 }); mat('roof', { base: [0.030, 0.010, 0.018], rough: 0.34 }); mat('ridge', { base: [0.022, 0.007, 0.013], rough: 0.95 });
mat('door', { base: [0.50, 0.33, 0.39], rough: 0.36 }); mat('wall', { base: [0.56, 0.36, 0.42], rough: 0.8 }); mat('peg', { base: [0.30, 0.10, 0.15], rough: 0.7 }); mat('floor', { base: [0.17, 0.115, 0.135], rough: 0.30 });
mat('wood', { base: [0.30, 0.095, 0.095], rough: 0.36 }); mat('dark', { base: [0.022, 0.012, 0.016], rough: 0.34 }); mat('chrome', { kind: KIND.METAL, base: [0.72, 0.62, 0.66], rough: 0.16 }); mat('steel', { kind: KIND.METAL, base: [0.30, 0.22, 0.25], rough: 0.32 });
mat('card', { base: [0.40, 0.20, 0.20], rough: 0.8 }); mat('white', { base: [0.78, 0.68, 0.72], rough: 0.5 }); mat('mag', { base: [0.70, 0.022, 0.250], rough: 0.5 }); mat('ruby', { base: [0.46, 0.014, 0.105], rough: 0.5 }); mat('maroon', { base: [0.190, 0.014, 0.060], rough: 0.6 }); mat('wine', { base: [0.060, 0.008, 0.026], rough: 0.6 }); mat('pink', { base: [0.78, 0.26, 0.46], rough: 0.5 });
mat('skinA', { base: [0.66, 0.36, 0.30], rough: 0.42 }); mat('skinB', { base: [0.38, 0.175, 0.130], rough: 0.42 }); mat('skinC', { base: [0.52, 0.27, 0.205], rough: 0.42 }); mat('hair', { base: [0.020, 0.009, 0.011], rough: 0.36 }); mat('hairB', { base: [0.085, 0.022, 0.024], rough: 0.36 }); mat('shoe', { base: [0.80, 0.72, 0.75], rough: 0.4 });
mat('stone', { kind: KIND.GLASS, abs: [0.45, 6.0, 2.1], ior: 1.5, emit: [0.17, 0.008, 0.064] }); mat('idea', { kind: KIND.GLASS, abs: [0.12, 0.95, 7.5], ior: 1.5, emit: [0.30, 0.205, 0.012] }); mat('stoneBig', { kind: KIND.GLASS, abs: [0.10, 1.05, 0.40], ior: 1.52 }); mat('pane', { base: [0.03, 0.01, 0.018], rough: 0.05 });
mat('lampA', { kind: KIND.LIGHT, emit: [0, 0, 0] }); // the lamps' own colours are filled in by lamps()
mat('facade', { kind: KIND.FACADE, base: [0.020, 0.004, 0.011], rough: 0.10 }); mat('top', { kind: KIND.CROWN, base: [0.050, 0.006, 0.022], rough: 0.08, emit: [1, 1, 1] }); mat('edge', { kind: KIND.CROWN, base: [0.02, 0.004, 0.01], rough: 0.5, emit: [1.9, 1.15, 1.45] }); mat('sign', { kind: KIND.SIGN, emit: [2.3, 1.55, 1.9] }); mat('gemBig', { kind: KIND.EMIT, base: [0.04, 0.004, 0.02], emit: [0.62, 0.05, 0.27] }); mat('gem', { kind: KIND.EMIT, base: [0.1, 0.01, 0.05], emit: [2.6, 0.30, 1.15] }); mat('beacon', { kind: KIND.EMIT, emit: [9, 0.5, 3.2] });
mat('ground', { kind: KIND.GROUND, base: [0.026, 0.013, 0.019], rough: 0.3 }); mat('plan', { kind: KIND.BOARD, base: [0.80, 0.72, 0.76], rough: 0.3 }); mat('screen', { kind: KIND.SCREEN, emit: [2.1, 1.35, 1.7] }); mat('glowW', { kind: KIND.EMIT, emit: [1.7, 0.62, 1.0] }); mat('lens', { base: [0.02, 0.01, 0.015], rough: 0.04 }); mat('glowM', { kind: KIND.EMIT, emit: [3.2, 0.16, 1.15] }); mat('bulb', { kind: KIND.EMIT, emit: [14, 8.2, 10.5] });
const LAMP0 = list.length; export const materials = list, mats = id;

/* ---------- how special surfaces look ---------- */
export const surfaces = /* wgsl */ `
fn seg(p: vec2f, a: vec2f, b: vec2f) -> f32 { let q = p - a; let r = b - a; return length(q - r * clamp(dot(q, r) / dot(r, r), 0.0, 1.0)); }
fn facet(n: vec3f, seed: f32) -> vec3f { let q = dot(n, normalize(vec3f(-0.72, 0.42, 0.55))) * 0.5 + 0.5; let k = clamp(q * 1.05 - 0.10 + 0.25 * (h3(floor(n * 37.0) + seed * 91.0) - 0.5), 0.0, 1.0); return mix(vec3f(0.030, 0.0030, 0.0150), mix(vec3f(0.52, 0.020, 0.200), vec3f(1.25, 0.50, 0.84), smoothstep(0.74, 1.0, k)), pow(k, 2.0)); }
// the city keeps its voice down right behind the logo: U.p[5] is where that stands on the picture
fn calm(p: vec3f) -> f32 { let q = U.p[5]; if (q.z <= 0.0) { return 1.0; } let z = max(U.eye.z - p.z, 1.0); let s = vec2f(p.x - U.eye.x, p.y - U.eye.y) / z * U.eye.w; let a = (s - q.xy) / q.zw; let b = a * a; return 1.0 - 0.86 * exp(-b.x * b.x * b.x - b.y * b.y); }
fn surface(m: Mat, obj: u32, p: vec3f, uv: vec2f, n: ptr<function, vec3f>, t: f32, d: vec3f) -> Surf {
  var s = Surf(m.base, m.rough, vec3f(0.045), m.emit);
  switch m.kind {
    case 1u: { s.f0 = m.base; s.base = vec3f(0.0); }
    case 4u, 10u: {
      let A = objs[obj * 2u]; let B = objs[obj * 2u + 1u]; let since = U.p[0].y - A.z; let H = max(A.w, 1.0);
      if (m.kind == 10u) {
        // the cut top: each face takes its own shade of the logo's ramp, as if the light were inside the stone
        if (m.rough > 0.4) { let up = clamp(p.y / H, 0.0, 1.0); s.emit = m.emit * (0.02 + 0.62 * pow(up, 7.0)) * B.z * smoothstep(0.0, 0.5, since - 0.35) * calm(p); s.f0 = vec3f(0.02); return s; }   // the cut edges carry a thread of light to the top
        s.emit = m.emit * facet(*n, A.x) * B.z * smoothstep(0.0, 0.5, since - 0.35) * calm(p); s.f0 = vec3f(0.09); return s;
      }
      let cs = vec2f(0.52 + 0.30 * fract(A.x * 7.31), 1.0) * B.x; let c = floor(uv / cs); let f = fract(uv / cs);
      let r = h3(vec3f(c, A.x)); let r2 = h3(vec3f(c.yx + 17.0, A.x)); let fl = h1(vec2f(c.y, A.x * 3.0 + 3.0)); let bay = h1(vec2f(floor(c.x / 3.0), A.x * 5.0 + 1.0));
      // three kinds of front: rooms in a grid, long floors of glass, and light running up between fins
      let kind = fract(A.x * 3.77); let win = select(select(step(0.22, f.x) * step(f.x, 0.80) * step(0.07, f.y), step(0.34, f.y) * step(f.y, 0.72) * step(0.05, f.x), kind < 0.72), step(0.14, f.x) * step(f.x, 0.86) * step(0.26, f.y) * step(f.y, 0.78), kind < 0.42);
      let run = h1(vec2f(floor(c.x / 7.0) + c.y * 3.0, A.x * 11.0)); // people work in runs of rooms, and now and then a whole floor is lit
      var on = step(r, clamp(A.y * (0.10 + 1.5 * fl * fl * fl + 0.45 * bay * bay) + 0.75 * step(0.92, run), 0.0, 1.0)) * step(kind, 0.42)
        + step(h1(vec2f(floor(c.x / 5.0) + c.y * 7.0, A.x * 13.0)), A.y * (0.30 + 1.1 * fl)) * step(0.42, kind) * step(kind, 0.72) * (0.55 + 0.45 * r)
        + step(h1(vec2f(c.x, floor((c.y + 9.0 * h1(vec2f(c.x, A.x))) / 11.0) + A.x * 5.0)), A.y * 0.85) * step(0.72, kind) * 0.75;
      on = clamp(on, 0.0, 1.0) * smoothstep(0.0, 0.10, since - uv.y * 0.0045 - r2 * 0.45);
      if (r2 > 0.92) { on *= 0.25 + 0.75 * smoothstep(-0.05, 0.05, sin(6.2831853 * (U.p[0].x + r * 5.0)) + 0.55); }
      let tint = mix(vec3f(1.0, 0.70, 0.80), vec3f(1.0, 0.20, 0.48), step(0.80, h1(vec2f(floor(c.x / 7.0), c.y) + A.x)));
      s.emit = tint * (on * win * (0.35 + 1.5 * r2 * r2) * B.w * calm(p));
      // the stone's own light, fading down from the top
      let up = clamp(uv.y / H, 0.0, 1.0); s.emit += facet(*n, A.x) * B.z * (0.05 + 0.75 * up * up * up) * smoothstep(0.0, 0.5, since - 0.3 - 0.3 * up) * mix(1.0, 0.72, step(0.90, f.x)) * calm(p);
      s.f0 = vec3f(0.17, 0.045, 0.095); s.base = m.base * (0.5 + win * 0.5);
    }
    case 5u: {
      let q = p.xz; let far = 1.0 - smoothstep(60.0, 260.0, t);
      let pud = smoothstep(0.43, 0.60, fbm(q * vec2f(0.17, 0.12) + 2.7)); let fine = fbm(q * 2.6);
      s.rough = mix(0.27 + 0.15 * fine, 0.085, pud * U.p[3].x); s.base = mix(m.base * (0.6 + 0.8 * fine), m.base * 0.35, pud);
      let j = abs(fract(q / vec2f(3.0, 3.0) + vec2f(0.0, 0.0)) - 0.5) * 3.0; let jo = (1.0 - smoothstep(0.010, 0.030, min(j.x, j.y))) * far; s.rough = mix(s.rough, 0.6, jo * (1.0 - pud)); s.base *= 1.0 - 0.6 * jo;
      s.f0 = vec3f(0.040);
      let rp = vec2f(vnoise(q * vec2f(2.3, 1.1)) - 0.5, vnoise(q * vec2f(1.9, 1.3) + 31.0) - 0.5); let e2 = vec2f(vnoise(q * 9.0 + 5.0) - 0.5, vnoise(q * 9.0 + 77.0) - 0.5); *n = normalize(vec3f(rp.x * 0.020 + e2.x * 0.012, 1.0, rp.y * 0.034 + e2.y * 0.020));
      // ideas on their way to the city: light running along lines set in the street
      var e = 0.0; var w = 0.0;
      for (var i = 0; i < 5; i++) {
        let x0 = array<f32, 5>(7.4, 13.0, 21.0, 33.0, 52.0)[i];
        for (var k = -1.0; k < 2.0; k += 2.0) {
          let dx = abs(q.x - x0 * k); let l = 1.0 - smoothstep(0.035, 0.055, dx); let P = 26.0 + 9.0 * f32(i); let h = h1(vec2f(f32(i) * 3.1, k));
          let u = fract(-q.y / P - U.p[2].x * (1.0 + f32(i % 2)) + h); let nr = 1.0 - smoothstep(26.0, 60.0, -q.y); e += l * (0.10 + 3.0 * pow(u, 14.0) * U.p[2].z) * nr; w += l * pow(u, 40.0) * nr;
        }
      }
      let lit = smoothstep(0.0, 1.0, (U.p[1].z - length(q - U.p[1].xy)) / 6.0);
      s.emit = (vec3f(1.0, 0.045, 0.36) * e + vec3f(1.6, 1.1, 1.35) * w * U.p[2].z) * U.p[2].y * lit;
      let rg = (length(q - U.p[1].xy) - U.p[1].z) / (0.5 + 0.03 * U.p[1].z); s.emit += vec3f(1.0, 0.12, 0.45) * exp(-rg * rg) * U.p[1].w;
    }
    case 6u: {
      // the plan on the wall: a line that stays flat for a long time, then does not
      let a = uv; var ink = 1e9; ink = min(ink, seg(a, vec2f(0.10, 0.16), vec2f(0.10, 0.86))); ink = min(ink, seg(a, vec2f(0.10, 0.16), vec2f(0.60, 0.16)));
      var c = s.base * (0.93 + 0.07 * vnoise(a * 9.0)); c = mix(c, vec3f(0.05, 0.012, 0.025), 1.0 - smoothstep(0.004, 0.009, ink));
      let x = clamp((a.x - 0.12) / 0.44, 0.0, 1.0); let y = 0.22 + 0.06 * x + 0.52 * pow(x, 5.0); let sl = (0.06 + 2.6 * pow(x, 4.0)) / 0.44; c = mix(c, vec3f(0.75, 0.012, 0.23), (1.0 - smoothstep(0.009, 0.016, abs(a.y - y) / sqrt(1.0 + sl * sl))) * step(0.12, a.x) * step(a.x, 0.565));
      for (var i = 0; i < 9; i++) { let g = vec2f(0.68 + 0.105 * f32(i % 3), 0.74 - 0.21 * f32(i / 3)); let h = h1(vec2f(f32(i), 4.0)); let q = abs(a - g - (h - 0.5) * 0.02) * vec2f(1.0, 0.62); if (max(q.x, q.y) < 0.040) { c = select(select(vec3f(0.72, 0.22, 0.42), vec3f(0.70, 0.03, 0.24), h > 0.4), vec3f(0.80, 0.62, 0.68), h > 0.75); if (abs(fract((a.y - g.y) * 34.0) - 0.5) < 0.16 && q.x < 0.028) { c *= 0.35; } } }
      s.base = c;
    }
    case 7u: { let q = uv; let r = h1(floor(q * vec2f(3.0, 7.0))); let b = step(0.12, fract(q.x * 3.0)) * step(0.35, fract(q.y * 7.0)); s.emit = m.emit * mix(0.35, 1.0, b * step(0.35, r)) * mix(vec3f(1.0), vec3f(1.0, 0.25, 0.6), step(0.75, r)); s.base = vec3f(0.01); }
    default: { }
  }
  return s;
}`;

/* ---------- a garage ---------- */
// Its front stands on z = 0 and faces +z. 5 m wide, 6 deep.
export const GW = 5.0, GH = 2.72, GD = 6.0, DW = 3.7, DH = 2.36, RIDGE = 3.46;
export function garageBody(m, { paint = id.board, detail = 1, lamp = true } = {}) {
  const T = 0.14, x = GW / 2, course = detail ? 0.19 : 0.60;
  const boards = (x0, x1, y0, y1, z, face) => { for (let y = y0; y < y1 - 1e-3; y += course) { const h = Math.min(course, y1 - y); if (face === 'z') m.with(M.mul(M.move((x0 + x1) / 2, y + h / 2, z), M.rotX(-0.10)), () => m.box(0, 0, 0, x1 - x0, h * 1.08, 0.035, paint, 0, 0.006)); else m.with(M.mul(M.move(z, y + h / 2, (x0 + x1) / 2), M.rotZ(-0.10 * Math.sign(z))), () => m.box(0, 0, 0, 0.035, h * 1.08, x1 - x0, paint, 0, 0.006)); } };
  const pier = (GW - DW) / 2;
  for (const s of [-1, 1]) { m.box(s * (x - pier / 2), GH / 2, -T / 2, pier, GH, T, id.wall); boards(s > 0 ? DW / 2 + 0.08 : -x, s > 0 ? x : -DW / 2 - 0.08, 0.04, GH, 0.02, 'z'); m.box(s * (x - T / 2), GH / 2, -GD / 2, T, GH, GD, id.wall); boards(-GD, 0, 0.04, GH, s * (x + 0.02), 'x'); m.box(s * (DW / 2 + 0.05), (DH + 0.06) / 2, 0.03, 0.12, DH + 0.06, 0.10, id.trim, 0, 0.012); m.box(s * (x + 0.012), GH / 2, 0.03, 0.10, GH, 0.10, id.trim, 0, 0.012); }
  m.box(0, (GH + DH) / 2, -T / 2, DW, GH - DH, T, id.wall); boards(-DW / 2 - 0.1, DW / 2 + 0.1, DH + 0.12, GH, 0.02, 'z'); m.box(0, DH + 0.06, 0.035, DW + 0.24, 0.13, 0.11, id.trim, 0, 0.012);
  m.box(0, GH / 2, -GD + T / 2, GW, GH, T, id.wall);
  // the gable, course by course
  for (let y = GH; y < RIDGE - 0.02; y += course) { const w = (1 - (y + course * 0.5 - GH) / (RIDGE - GH)) * GW; if (w > 0.1) { m.with(M.mul(M.move(0, y + course / 2, 0.02), M.rotX(-0.10)), () => m.box(0, 0, 0, w, course * 1.08, 0.035, paint, 0, 0.006)); m.box(0, y + course / 2, -T / 2 - 0.02, w, course, 0.1, id.wall); m.box(0, y + course / 2, -GD + T / 2, w, course, 0.1, id.wall); } }
  m.box(0, GH + 0.34, 0.05, 0.40, 0.40, 0.05, id.trim, 0, 0.012); for (let k = 0; k < 5; k++) m.with(M.mul(M.move(0, GH + 0.21 + k * 0.065, 0.085), M.rotX(-0.5)), () => m.box(0, 0, 0, 0.30, 0.055, 0.012, id.trim));
  const a = Math.atan2(RIDGE - GH, x), L = Math.hypot(RIDGE - GH, x) + 0.42;
  for (const s of [-1, 1]) m.with(M.mul(M.move(0, RIDGE + 0.05, -GD / 2), M.rotZ(-s * a)), () => { m.box(s * L / 2, 0.03, 0, L, 0.10, GD + 0.8, id.roof, 0, 0.015); if (detail) for (let k = 0; k <= 13; k++) m.box(s * L / 2, 0.105, -GD / 2 - 0.35 + k * (GD + 0.7) / 13, L, 0.05, 0.035, id.roof); m.box(s * L / 2, -0.03, GD / 2 + 0.41, L, 0.17, 0.05, id.trim, 0, 0.01); });
  // the two boards leave a V where they meet: close it, along the whole ridge
  for (const [z0, z1, up, mat] of [[-GD - 0.4, 0.37, 0.13, id.ridge], [0.386, 0.434, 0.055, id.trim]]) {
    const y = RIDGE + 0.05, X = Math.sin(a) * up, Y = y + Math.cos(a) * up, F = [[0, y - 0.03], [X, Y], [0, Y + X * Math.tan(a)], [-X, Y]], f = F.map(([p, q]) => [p, q, z1]), b = F.map(([p, q]) => [p, q, z0]);
    m.quad(f[0], f[1], f[2], f[3], mat); m.quad(b[3], b[2], b[1], b[0], mat); m.quad(f[3], f[2], b[2], b[3], mat); m.quad(f[2], f[1], b[1], b[2], mat);
  }
  m.box(0, 0.015, -GD / 2, GW - 0.1, 0.03, GD, id.floor); m.box(0, 0.03, 1.3, DW + 0.5, 0.06, 2.6, id.floor, 0, 0.02);                           // the slab, and the way in
  m.box(0, GH + 0.02, -GD / 2, GW - 0.2, 0.05, GD - 0.2, id.wall);
  if (lamp) for (const s of [-1, 1]) { m.box(s * (DW / 2 + 0.38), 2.02, 0.10, 0.12, 0.22, 0.10, id.dark, 0, 0.015); m.box(s * (DW / 2 + 0.38), 1.905, 0.10, 0.085, 0.012, 0.075, id.bulb); }
}
// the door comes up in five leaves along a curved rail
export function garageDoor(m, open, lit = true) {
  const R = 0.30, bend = DH - 0.01, arc = R * Math.PI / 2, at = (s) => { if (s < bend) return [s, 0]; const q = s - bend; if (q < arc) { const a = q / R; return [bend + R * Math.sin(a), -R * (1 - Math.cos(a))]; } return [bend + R, -R - (q - arc)]; }, leaf = DH / 5;
  for (let i = 0; i < 5; i++) {
    const s0 = i * leaf + open * (DH + 0.05), a = at(s0 + 0.008), b = at(s0 + leaf - 0.008), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], h = Math.hypot(b[0] - a[0], b[1] - a[1]), t = Math.atan2(b[1] - a[1], b[0] - a[0]);
    m.with(M.mul(M.move(0, c[0], c[1] - 0.05), M.rotX(t)), () => { m.box(0, 0, 0, DW - 0.004, h + 0.022, 0.045, id.door, 0, 0.004); for (let k = 0; k < 4; k++) { const x = (k - 1.5) * (DW / 4); if (i === 3) { m.box(x, 0, 0.022, DW / 4 - 0.16, h - 0.16, 0.012, lit ? id.glowW : id.pane); m.box(x, 0, 0.030, 0.02, h - 0.16, 0.012, id.trim); } else m.box(x, 0, 0.026, DW / 4 - 0.14, h - 0.13, 0.014, id.door, 0, 0.006); } });
  }
}
function laptop(m, x, y, z, turn = 0, open = 1.9) { m.with(M.mul(M.move(x, y, z), M.rotY(turn)), () => { m.box(0, 0.010, 0, 0.36, 0.018, 0.25, id.steel, 0, 0.005); m.with(M.mul(M.move(0, 0.018, -0.125), M.rotX(-(open - Math.PI / 2))), () => { m.box(0, 0.12, 0, 0.36, 0.24, 0.012, id.steel, 0, 0.004); m.quad([-0.165, 0.015, 0.0075], [0.165, 0.015, 0.0075], [0.165, 0.225, 0.0075], [-0.165, 0.225, 0.0075], id.screen); }); }); }
function bike(m, x, z, turn, lean) { m.with(M.mul(M.move(x, 0, z), M.rotY(turn), M.rotX(lean)), () => { const T = (a, b, r = 0.017, k = id.mag) => m.tube(a, b, r, r, k, 0, 7, false); for (const s of [-0.52, 0.52]) { m.ring([s, 0.35, 0], 0.33, 0.020, id.dark, 0, 26, 6); m.ring([s, 0.35, 0], 0.305, 0.010, id.chrome, 0, 26, 5); for (let k = 0; k < 7; k++) { const a = k * TAU / 7; m.tube([s, 0.35, 0], [s + Math.cos(a) * 0.3, 0.35 + Math.sin(a) * 0.3, 0], 0.003, 0.003, id.chrome, 0, 3, false); } } T([-0.52, 0.35, 0], [-0.08, 0.32, 0]); T([-0.52, 0.35, 0], [-0.17, 0.76, 0], 0.012); T([-0.08, 0.32, 0], [-0.20, 0.86, 0]); T([-0.08, 0.32, 0], [0.38, 0.78, 0], 0.021); T([-0.18, 0.78, 0], [0.36, 0.86, 0]); T([0.52, 0.35, 0], [0.36, 0.95, 0]); m.tube([0.36, 0.98, -0.24], [0.36, 0.98, 0.24], 0.013, 0.013, id.chrome, 0, 7); m.box(-0.21, 0.90, 0, 0.24, 0.045, 0.12, id.dark, 0, 0.02); m.ring([-0.08, 0.32, 0.03], 0.085, 0.009, id.chrome, 0, 16, 5); }); }
// what a company needs on its first day
export function garageInside(m, seed = 1) {
  const r = rng(seed), back = -GD + 0.16;
  m.box(-0.95, 1.55, back + 0.02, 2.36, 1.24, 0.04, id.trim, 0, 0.01); m.quad([-2.07, 0.98, back + 0.045], [0.17, 0.98, back + 0.045], [0.17, 2.12, back + 0.045], [-2.07, 2.12, back + 0.045], id.plan);
  m.box(1.38, 1.62, back + 0.015, 1.75, 1.25, 0.03, id.peg); for (let i = 0; i < 9; i++) { const x = 0.68 + (i % 5) * 0.34, y = 1.92 - Math.floor(i / 5) * 0.55, l = 0.18 + r() * 0.2; m.box(x, y - l / 2, back + 0.05, 0.03, l, 0.02, id.wood, 0, 0.005); m.box(x, y, back + 0.055, 0.10 + r() * 0.07, 0.045, 0.03, i % 3 ? id.steel : id.mag, 0, 0.008); }
  for (const y of [0.42, 0.95]) m.box(1.42, y, back + 0.27, 1.7, 0.035, 0.46, id.wood, 0, 0.006);
  for (let i = 0; i < 5; i++) { const w = 0.24 + r() * 0.10, h = 0.20 + r() * 0.16; m.box(0.74 + i * 0.34, 0.44 + h / 2, back + 0.27, w, h, 0.32, [id.card, id.maroon, id.card, id.white, id.ruby][i], 0, 0.008); }
  m.box(1.95, 0.24, -4.0, 0.52, 0.48, 0.46, id.card, 0, 0.01); m.box(1.98, 0.66, -4.02, 0.40, 0.34, 0.36, id.card, 0, 0.01); m.box(1.52, 0.17, -3.6, 0.36, 0.34, 0.34, id.white, 0, 0.01);
  // bulbs on a wire, front to back
  for (const s of [-1, 1]) { let p = null; for (let i = 0; i <= 26; i++) { const u = i / 26, q = [s * (1.7 - 0.25 * Math.sin(u * Math.PI)), 2.52 - 0.20 * Math.abs(Math.sin(u * Math.PI * 3)), -0.45 - u * 5.2]; if (p) m.tube(p, q, 0.006, 0.006, id.dark, 0, 4, false); if (i % 2) { m.tube(q, [q[0], q[1] - 0.05, q[2]], 0.012, 0.012, id.dark, 0, 5); m.ball([q[0], q[1] - 0.085, q[2]], 0.034, id.bulb, 0, 10); } p = q; } }
  m.box(0, 2.60, -2.6, 1.9, 0.05, 0.36, id.dark, 0, 0.01);
}
export function bench(m, x, z, w = 2.1) { m.box(x, 0.90, z, w, 0.07, 0.82, id.wood, 0, 0.012); for (const s of [-1, 1]) for (const t of [-1, 1]) m.box(x + s * (w / 2 - 0.10), 0.43, z + t * 0.32, 0.075, 0.87, 0.075, id.dark, 0, 0.008); m.box(x, 0.22, z, w - 0.2, 0.04, 0.60, id.wood, 0, 0.008); }
export { laptop, bike };

/* ---------- stones and towers ---------- */
const cache = {};
export function stone(m, name, at, size, turn = M.id, material = id.stone, obj = 0) {
  if (!cache[name]) { const q = new Mesh(128); q.cut(stonePlanes(name), 0); cache[name] = q; }
  m.with(M.mul(M.move(...at), turn, M.scale(size)), () => m.add(cache[name], material, obj));
}
// Towers cut like stone, four ways: a slanted roof, set back floor by floor, a long taper with a mast, and a plain
// quartz point now and then. Upright faces take windows, the cut tops stay clear, and the crown edges catch light.
export function tower(m, { x, z, h, r, seed, obj, d = 300, lift = 0, tilt = 0, tip = 0 }) {
  if (lift <= -h) return; const q = rng(seed * 91 + 7), wire = Math.max(0.025, d * 0.00021), pick = q();
  const cutOne = (P, H) => m.cut(P, id.top, obj, (i, nn) => (Math.abs(nn[1]) < 0.24 ? id.facade : id.top), { r: wire, mat: id.edge, piece: Math.max(9, H / 5) });
  const sides = (n, R, H, lean, turn) => { const P = [[0, -1, 0, 0]]; for (let i = 0; i < n; i++) { const a = turn + ((i + (q() - 0.5) * 0.26) / n) * TAU, C = Math.cos(a), S = Math.sin(a), t = lean * (0.85 + 0.3 * q()); P.push([C * Math.cos(t), Math.sin(t), S * Math.cos(t), R * (0.90 + q() * 0.20) * Math.cos(t)]); } return P; };
  // a roof plane that leans: it tips by e from flat, towards a, and is H high at its middle
  const roof = (H, e, a) => [Math.sin(e) * Math.cos(a), Math.cos(e), Math.sin(e) * Math.sin(a), H * Math.cos(e)];
  const mast = (y, l, w = 1) => m.tube([0, y, 0], [0, y + l, 0], wire * 1.7 * w, wire * 0.8 * w, id.edge, obj, 5);
  const slant = (H, R, dx, dz) => { const a = q() * TAU, e = 0.42 + q() * 0.42; m.with(M.move(dx, 0, dz), () => { const P = sides(4 + Math.floor(q() * 2.4), R, H, 0.004, q() * TAU); P.push(roof(H - R * 0.55, e, a)); if (q() < 0.5) P.push(roof(H - R * 0.35, e * 0.9, a + Math.PI * (0.55 + 0.4 * q()))); cutOne(P, H); }); };
  m.with(M.mul(M.move(x, lift, z), M.rotZ(tilt * 0.35), M.rotX(tip * 0.35)), () => {
    if (pick < 0.36) { slant(h, r, 0, 0); if (q() < 0.65) slant(h * (0.50 + 0.30 * q()), r * (0.65 + 0.3 * q()), (q() < 0.5 ? -1 : 1) * r * 1.45, r * 0.5); }
    else if (pick < 0.62) { // set back
      const turn = q() * TAU, n = q() < 0.6 ? 4 : 6, k = 3; let y = h * (0.42 + 0.14 * q()), R = r * 1.12;
      for (let i = 0; i < k; i++) { const P = sides(n, R, y, 0.002, turn); P.push(roof(y, 0.0, 0)); for (let c = 0; c < 2; c++) P.push(roof(y + R * 0.15, 0.7, turn + c * Math.PI + 0.6)); cutOne(P, y); R *= 0.76; y += (h - y) * (i ? 0.92 : 0.55); }
      if (q() < 0.55) mast(h * 0.95, h * (0.07 + 0.07 * q()));
    } else if (pick < 0.80) { const R = r * 1.22, P = sides(4 + Math.floor(q() * 3), R, h, Math.atan(R * 0.80 / h), q() * TAU); P.push(roof(h * 0.93, 0.5, q() * TAU)); cutOne(P, h); mast(h * 0.88, h * (0.12 + 0.05 * q())); }
    else { const n = 5 + Math.floor(q() * 2.4), p0 = q() * TAU, P = sides(n, r, h, 0.012, p0); for (let i = 0; i < n; i++) { const a = p0 + (i / n) * TAU, e = 0.42 + q() * 0.24; P.push([Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), Math.sin(e) * h * (0.99 - 0.04 * q()) + Math.cos(e) * r * (0.24 * q() - 0.08)]); } cutOne(P, h); }
  });
}
export function skyline(kind, seed = 11) {
  const q = rng(seed), out = [];
  // heights are set by how high the tower should stand on the screen (top), so the city frames the logo
  const ring = (n, d0, d1, spread, lo, hi, edge, r0, r1) => { for (let i = 0; i < n; i++) { const u = ((i + 0.2 + q() * 0.6) / n) * 2 - 1, d = mix(d0, d1, q()), side = smooth(Math.abs(u), 0.30, 0.95), top = mix(lo, hi, Math.pow(q(), 1.3)) + edge * side * (0.6 + 0.4 * q()), h = top * d / 1.866; out.push({ x: u * spread * d, z: -d, h, r: Math.min(mix(r0, r1, q()), h / 4.6), seed: out.length + 1, d, tilt: -u * (0.015 + 0.045 * q()) + (q() - 0.5) * 0.03, tip: (q() - 0.5) * 0.05 }); } };
  if (kind === 'wide') { ring(20, 175, 235, 0.60, 0.060, 0.110, 0.15, 1.9, 3.1); ring(36, 270, 390, 0.60, 0.085, 0.215, 0.12, 3.2, 5.2); ring(40, 460, 700, 0.58, 0.150, 0.325, 0.03, 5.5, 9.5); ring(54, 780, 980, 0.56, 0.150, 0.225, 0.02, 11, 18); }
  if (kind === 'tall') { ring(12, 170, 235, 0.22, 0.05, 0.10, 0.04, 1.7, 2.8); ring(17, 270, 390, 0.23, 0.09, 0.20, 0.05, 2.8, 4.6); ring(20, 460, 700, 0.23, 0.15, 0.30, 0.03, 5, 8); ring(26, 780, 980, 0.22, 0.14, 0.215, 0.02, 9, 14); }
  if (kind === 'dawn') { ring(22, 120, 200, 0.60, 0.06, 0.13, 0.30, 1.8, 3.4); ring(30, 230, 380, 0.60, 0.07, 0.20, 0.32, 3, 5.4); ring(28, 460, 700, 0.58, 0.06, 0.22, 0.24, 5.5, 9.5); ring(44, 780, 980, 0.56, 0.05, 0.13, 0.14, 10, 17); }
  return out;
}
// a small carrier with four rotors; the idea hangs under it
export function drone(m, at, tilt, spin, size = 1) {
  m.with(M.mul(M.move(...at), M.rotZ(tilt), M.scale(size)), () => { m.box(0, 0, 0, 0.34, 0.10, 0.22, id.dark, 0, 0.04); m.box(0, 0.055, 0, 0.16, 0.03, 0.12, id.glowM); for (const a of [-1, 1]) for (const b of [-1, 1]) { m.tube([a * 0.1, 0.02, b * 0.08], [a * 0.42, 0.07, b * 0.36], 0.018, 0.014, id.dark, 0, 6); m.tube([a * 0.42, 0.05, b * 0.36], [a * 0.42, 0.12, b * 0.36], 0.026, 0.026, id.dark, 0, 7); m.with(M.mul(M.move(a * 0.42, 0.13, b * 0.36), M.rotY(spin * (a * b))), () => m.box(0, 0, 0, 0.46, 0.008, 0.035, id.steel)); } m.tube([0, -0.05, 0], [0, -0.34, 0], 0.006, 0.006, id.dark, 0, 4); });
}
// a crane at work: mast, jib, counterweight, and a cut stone on the hook
export function crane(m, x, z, h, turn, L = 34, hang = 0.4) {
  const bar = (a, b, r = 0.16) => m.tube(a, b, r, r, id.top, 18, 4, false);
  m.with(M.move(x, 0, z), () => { const w = 0.9, n = Math.round(h / 4); for (const a of [-w, w]) for (const b of [-w, w]) bar([a, 0, b], [a, h, b]); for (let i = 0; i < n; i++) { const y0 = i * h / n, y1 = (i + 1) * h / n, s = i % 2 ? 1 : -1; bar([-w * s, y0, w], [w * s, y1, w], 0.09); bar([w, y0, -w * s], [w, y1, w * s], 0.09); }
    m.with(M.mul(M.move(0, h, 0), M.rotY(turn)), () => { bar([-L * 0.32, 0.4, 0], [L, 0.4, 0], 0.18); bar([0, 6, 0], [L * 0.7, 0.6, 0], 0.07); bar([0, 6, 0], [-L * 0.3, 0.6, 0], 0.07); bar([0, 0, 0], [0, 6, 0], 0.2); bar([0, 2.0, 0], [L * 0.92, 1.7, 0], 0.13); for (let i = 0; i < 12; i++) { const a = i / 12 * L * 0.92, b = (i + 0.5) / 12 * L * 0.92, c = (i + 1) / 12 * L * 0.92; bar([a, 0.4, 0], [b, 1.9, 0], 0.07); bar([b, 1.9, 0], [c, 0.4, 0], 0.07); } m.box(-L * 0.29, -0.6, 0, 3.4, 2.2, 1.6, id.maroon, 0, 0.1); m.box(0, 7, 0, 0.5, 0.5, 0.5, id.beacon); const hx = L * 0.74, y = -h * hang; bar([hx, 0.4, 0], [hx, y, 0], 0.05); stone(m, 'capital-eleven', [hx, y - 4.4, 0], 8.5, M.rotZ(0.12), id.top, 18); }); });
}
/* ---------- lamps ---------- */
// every lamp is something you can see: it gets a surface in the scene and an entry in the list the light is sampled from
export class Lamps {
  constructor(E) { this.E = E; this.list = []; }
  clear() { this.list.length = 0; return this; }
  panel(m, c, u, v, col) { const w = m.m, i = this.list.length; const C = M.p(w, c), Uu = M.d(w, u), Vv = M.d(w, v); this.list.push({ pos: C, u: Uu, v: Vv, col }); const p = (a, b) => V.add(c, V.add(V.mul(u, a), V.mul(v, b))); m.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), LAMP0 + i, i); }
  ball(m, c, r, col, seg = 10) { const i = this.list.length; this.list.push({ pos: M.p(m.m, c), r, col }); m.ball(c, r, LAMP0 + i, i, seg); }
  send() { this.E.lights(this.list); this.E.materials([...list, ...this.list.map((l) => ({ kind: KIND.LIGHT, emit: l.col }))]); }
}

/* ---------- who is who ---------- */
export const KITS = [
  { top: id.mag, legs: id.wine, shoe: id.shoe, skin: id.skinC, hair: id.hair }, { top: id.white, legs: id.maroon, shoe: id.dark, skin: id.skinB, hair: id.hair }, { top: id.maroon, legs: id.dark, shoe: id.shoe, skin: id.skinA, hair: id.hairB }, { top: id.pink, legs: id.wine, shoe: id.shoe, skin: id.skinB, hair: id.hair }, { top: id.ruby, legs: id.dark, shoe: id.white, skin: id.skinC, hair: id.hair }, { top: id.wine, legs: id.white, shoe: id.mag, skin: id.skinA, hair: id.hair }, { top: id.white, legs: id.dark, shoe: id.mag, skin: id.skinC, hair: id.hairB }, { top: id.mag, legs: id.white, shoe: id.dark, skin: id.skinA, hair: id.hair },
];
export const HAIR = ['short', 'bun', 'cap', 'long', 'short', 'long', 'bun', 'cap'];
// Someone at a laptop, hands on the keys. (x, z): the middle of the laptop, y: the table top, turn: where its screen looks, and so where they stand.
export function typist(m, k, [x, y, z], turn, beat, o = {}, opt = {}) {
  const FROM = 0.37, size = 1 + ((k * 0.37) % 1 - 0.5) * 0.09, busy = smooth(Math.sin(beat(2)), -0.75, -0.25), tap = (n, a) => 0.013 * busy * Math.sin(beat(n, a));
  laptop(m, x, y, z, turn, 1.95);
  return someone(m, k, x + Math.sin(turn) * FROM, z + Math.cos(turn) * FROM, turn + Math.PI, { lean: 0.25, nod: 0.42 + 0.05 * Math.sin(beat(1)), look: 0.05 * Math.sin(beat(1, 0.3)), keys: [(y + 0.082) / size, (FROM + 0.012) / size], taps: [tap(13), tap(11, 0.35)], ...o }, opt);
}
// k: which person; o: a pose
const cast = new Map(); let castAt = null;
export const newMoment = () => cast.clear();
export function someone(m, k, x, z, face, o = {}, opt = {}) {
  const J = pose(o), size = 1 + ((k * 0.37) % 1 - 0.5) * 0.09;
  const key = opt.share && k + opt.share + (opt.cell || 0); let body = key && cast.get(key);
  if (!body) { body = new Mesh(6000); person(body, J, KITS[k % KITS.length], { hair: HAIR[(k * 3 + 1) % HAIR.length], hood: k % 3 !== 1, pack: k % 4 === 2, cell: 0.03, ...opt, fine: opt.specs ? id : null }); if (key) cast.set(key, body); }
  m.with(M.mul(M.move(x, opt.y || 0, z), M.rotY(face), M.scale(size)), () => m.add(body));
  const w = M.mul(M.move(x, opt.y || 0, z), M.rotY(face), M.scale(size)); return { hold: M.p(w, V.add(hands(J), [0, 0.10, 0.06])), head: M.p(w, J.head), J, w };
}
export { id };
