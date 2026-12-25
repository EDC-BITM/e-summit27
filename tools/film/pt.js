// A small path tracer on WebGPU, for rendering the site's films without Blender.
// It follows light the honest way: glass bends it, wet ground mirrors it, fog catches it, lamps
// have a size so shadows are soft, and the lens has an aperture. Runs in Chrome (tools/film/render.mjs).
import { initUNetFromURL } from '/lib/oidn.js';

export const KIND = { PLASTIC: 0, METAL: 1, GLASS: 2, LIGHT: 3, FACADE: 4, GROUND: 5, BOARD: 6, SCREEN: 7, EMIT: 8, SIGN: 9, CROWN: 10 };

const WGSL = /* wgsl */ `
struct Tri { v0: vec3f, mat: u32, e1: vec3f, n0: u32, e2: vec3f, n1: u32, uv0: vec2f, uv1: vec2f, uv2: vec2f, n2: u32, obj: u32 };
struct Node { lo: vec3f, a: u32, hi: vec3f, n: u32 };
struct Mat { base: vec3f, kind: u32, emit: vec3f, rough: f32, abs: vec3f, ior: f32 };
struct Light { pos: vec3f, kind: u32, u: vec3f, area: f32, v: vec3f, pad: f32, col: vec3f, pad2: f32 };
struct Uni {
  eye: vec4f, right: vec4f, up: vec4f, fwd: vec4f, foc: vec4f,
  sky0: vec4f, sky1: vec4f, glow: vec4f, glowDir: vec4f, sunDir: vec4f, sunCol: vec4f, fog: vec4f, fogP: vec4f,
  p: array<vec4f, 6>,
  cfg: vec4u,          // lights, bounces, static root, moving root (0xffffffff: none)
};
struct Job { sample: u32, y0: u32, seed: u32, first: u32 };
@group(0) @binding(0) var<uniform> U: Uni;
@group(0) @binding(1) var<storage, read> tris: array<Tri>;
@group(0) @binding(2) var<storage, read> nodes: array<Node>;
@group(0) @binding(3) var<storage, read> mats: array<Mat>;
@group(0) @binding(4) var<storage, read> lights: array<Light>;
@group(0) @binding(5) var<storage, read> objs: array<vec4f>;
@group(0) @binding(6) var<storage, read_write> sum: array<vec4f>;
@group(0) @binding(7) var<storage, read_write> sumA: array<vec4f>;
@group(0) @binding(8) var<storage, read_write> sumN: array<vec4f>;
@group(0) @binding(9) var<uniform> J: Job;
@group(0) @binding(10) var<storage, read> art: array<u32>;
fn sign(uv: vec2f) -> vec4f { let q = clamp(vec2f(uv.x, 1.0 - uv.y), vec2f(0.0), vec2f(0.9999)) * vec2f(1600.0, 364.0); return unpack4x8unorm(art[u32(q.y) * 1600u + u32(q.x)]); }

const PI = 3.14159265;

/* ---------- random numbers: scrambled Sobol pairs, so the picture settles fast ---------- */
var<private> gSeed: u32; var<private> gDim: u32; var<private> gIdx: u32;
fn hash(a: u32) -> u32 { var x = a; x ^= x >> 16u; x *= 0x21f0aaadu; x ^= x >> 15u; x *= 0xd35a2d97u; x ^= x >> 15u; return x; }
fn lk(a: u32, s: u32) -> u32 { var x = a + s; x ^= x * 0x6c50b47cu; x ^= x * 0xb82f1e52u; x ^= x * 0xc7afe638u; x ^= x * 0x8d22f6e6u; return x; }
fn owen(a: u32, s: u32) -> u32 { return reverseBits(lk(reverseBits(a), s)); }
fn sobol1(i: u32) -> u32 { var r = 0u; var v = 0x80000000u; var k = i; for (; k != 0u; k >>= 1u) { if ((k & 1u) != 0u) { r ^= v; } v ^= v >> 1u; } return r; }
fn rnd2() -> vec2f {
  let s = hash(gSeed + gDim * 0x9e3779b9u); gDim += 1u;
  let i = owen(gIdx, s);
  let x = owen(reverseBits(i), hash(s ^ 0xa511e9b3u)); let y = owen(sobol1(i), hash(s ^ 0x63d83595u));
  return vec2f(f32(x >> 8u), f32(y >> 8u)) / 16777216.0;
}

/* ---------- small helpers ---------- */
fn oct(n: u32) -> vec3f { let e = unpack2x16snorm(n); var v = vec3f(e, 1.0 - abs(e.x) - abs(e.y)); if (v.z < 0.0) { v = vec3f((1.0 - abs(v.yx)) * select(vec2f(-1.0), vec2f(1.0), v.xy >= vec2f(0.0)), v.z); } return normalize(v); }
fn basis(n: vec3f) -> mat3x3f { let s = select(-1.0, 1.0, n.z >= 0.0); let a = -1.0 / (s + n.z); let b = n.x * n.y * a; return mat3x3f(vec3f(1.0 + s * n.x * n.x * a, s * b, -s * n.x), vec3f(b, s + n.y * n.y * a, -n.y), n); }
fn h1(p: vec2f) -> f32 { var q = fract(vec3f(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
fn h3(p: vec3f) -> f32 { var q = fract(p * 0.1031); q += dot(q, q.zyx + 31.32); return fract((q.x + q.y) * q.z); }
fn vnoise(p: vec2f) -> f32 { let i = floor(p); let f = fract(p); let w = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2f(1, 0)), w.x), mix(h1(i + vec2f(0, 1)), h1(i + vec2f(1, 1)), w.x), w.y); }
fn fbm(p: vec2f) -> f32 { return vnoise(p) * 0.5 + vnoise(p * 2.03 + 7.1) * 0.27 + vnoise(p * 4.1 + 3.7) * 0.15 + vnoise(p * 8.3 + 1.3) * 0.08; }
fn lum(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
fn cap(c: vec3f, m: f32) -> vec3f { let k = max(c.x, max(c.y, c.z)); return select(c, c * (m / k), k > m); }

/* ---------- the sky ---------- */
fn sky(d: vec3f) -> vec3f {
  let e = max(d.y, 0.0);
  var c = mix(U.sky1.rgb, U.sky0.rgb, 1.0 - exp(-e * U.sky1.w));
  let g = max(dot(d, U.glowDir.xyz), 0.0);
  let gl = U.glow.rgb * (pow(g, U.glow.w) * 0.65 + pow(g, U.glow.w * 6.0) * 0.6) * exp(-e * U.glowDir.w); c += gl;
  if (U.sky0.w > 0.0 && d.y > 0.002) {
    // a broken roof of cloud, seen from under it: long streaks far off, open sky between, and the city's light on its belly
    let q = d.xz / (d.y + 0.085) * vec2f(0.62, 0.95) + vec2f(4.3, 1.7); let w = vec2f(fbm(q * 0.8 + 3.1), fbm(q * 0.8 + 19.7)) - 0.5; let u = q + w * 1.9;
    let f = fbm(u * 1.35); let low = fbm(u * 1.35 + vec2f(0.05, 0.22)); let dens = smoothstep(0.40, 0.70, f) * smoothstep(0.004, 0.05, d.y);
    let belly = clamp((f - low) * 3.4 + 0.42, 0.0, 1.0); let near = exp(-e * 7.5);
    c *= 1.0 - U.p[4].y * (1.0 - smoothstep(0.015, 0.125, d.y)); // low down the city's own dust hides the glow
    c = mix(c, (U.sky1.rgb * 1.15 + U.glow.rgb * 0.34 * pow(g, 5.0)) * (0.20 + 1.5 * belly * belly) * (0.32 + near) + U.sky0.rgb * 0.6, dens * U.sky0.w);
  }
  return c;
}
fn sun(d: vec3f) -> vec3f { let c = dot(d, U.sunDir.xyz); return U.sunCol.rgb * smoothstep(U.sunDir.w, mix(U.sunDir.w, 1.0, 0.12), c); }

/* ---------- tracing ---------- */
struct Hit { t: f32, tri: u32, u: f32, v: f32 };
fn boxT(lo: vec3f, hi: vec3f, o: vec3f, inv: vec3f, tm: f32) -> f32 {
  let a = (lo - o) * inv; let b = (hi - o) * inv; let mn = min(a, b); let mx = max(a, b);
  let t0 = max(max(mn.x, mn.y), max(mn.z, 0.0)); let t1 = min(min(mx.x, mx.y), min(mx.z, tm));
  return select(1e30, t0, t0 <= t1);
}
var<private> stack: array<u32, 40>;
fn trace(o: vec3f, d: vec3f, tmax: f32) -> Hit {
  var h = Hit(tmax, 0xffffffffu, 0.0, 0.0);
  let inv = 1.0 / select(d, vec3f(1e-9), abs(d) < vec3f(1e-9));
  var sp = 0; stack[0] = U.cfg.z; sp = 1; if (U.cfg.w != 0xffffffffu) { stack[1] = U.cfg.w; sp = 2; }
  loop {
    if (sp == 0) { break; } sp -= 1; var ni = stack[sp];
    loop {
      let nd = nodes[ni];
      if (nd.n > 0u) {
        for (var i = nd.a; i < nd.a + nd.n; i++) {
          let e1 = tris[i].e1; let e2 = tris[i].e2; let p = cross(d, e2); let det = dot(e1, p);
          if (abs(det) < 1e-12) { continue; }
          let k = 1.0 / det; let s = o - tris[i].v0; let u = dot(s, p) * k; if (u < 0.0 || u > 1.0) { continue; }
          let q = cross(s, e1); let v = dot(d, q) * k; if (v < 0.0 || u + v > 1.0) { continue; }
          let t = dot(e2, q) * k; if (t > 0.0 && t < h.t) { h = Hit(t, i, u, v); }
        }
        break;
      }
      let t0 = boxT(nodes[nd.a].lo, nodes[nd.a].hi, o, inv, h.t); let t1 = boxT(nodes[nd.a + 1u].lo, nodes[nd.a + 1u].hi, o, inv, h.t);
      if (t0 > 1e29 && t1 > 1e29) { break; }
      if (t0 <= t1) { ni = nd.a; if (t1 < 1e29) { stack[sp] = nd.a + 1u; sp += 1; } } else { ni = nd.a + 1u; if (t0 < 1e29) { stack[sp] = nd.a; sp += 1; } }
    }
  }
  return h;
}
// how much light gets through: glass tints it, lamps do not block it
fn through(o: vec3f, d: vec3f, tmax: f32) -> vec3f {
  var T = vec3f(1.0);
  let inv = 1.0 / select(d, vec3f(1e-9), abs(d) < vec3f(1e-9));
  var sp = 1; stack[0] = U.cfg.z; if (U.cfg.w != 0xffffffffu) { stack[1] = U.cfg.w; sp = 2; }
  loop {
    if (sp == 0) { break; } sp -= 1; let nd = nodes[stack[sp]];
    if (nd.n > 0u) {
      for (var i = nd.a; i < nd.a + nd.n; i++) {
        let e1 = tris[i].e1; let e2 = tris[i].e2; let p = cross(d, e2); let det = dot(e1, p);
        if (abs(det) < 1e-12) { continue; }
        let k = 1.0 / det; let s = o - tris[i].v0; let u = dot(s, p) * k; if (u < 0.0 || u > 1.0) { continue; }
        let q = cross(s, e1); let v = dot(d, q) * k; if (v < 0.0 || u + v > 1.0) { continue; }
        let t = dot(e2, q) * k; if (t <= 0.0 || t >= tmax) { continue; }
        let m = tris[i].mat;
        if (mats[m].kind == 2u) { T *= vec3f(0.80) * mix(vec3f(1.0), exp(-mats[m].abs * 0.5), 0.8); } else if (mats[m].kind != 3u && mats[m].kind != 9u) { return vec3f(0.0); }
      }
    } else if (sp < 38) {
      if (boxT(nodes[nd.a].lo, nodes[nd.a].hi, o, inv, tmax) < 1e29) { stack[sp] = nd.a; sp += 1; }
      if (boxT(nodes[nd.a + 1u].lo, nodes[nd.a + 1u].hi, o, inv, tmax) < 1e29) { stack[sp] = nd.a + 1u; sp += 1; }
    }
  }
  return T;
}

/* ---------- lamps ---------- */
fn lampWeight(i: u32, p: vec3f) -> f32 { let l = lights[i]; let d = l.pos - p; return max(l.col.x, max(l.col.y, l.col.z)) * l.area / (dot(d, d) + l.area + 0.05); }
struct Lamp { d: vec3f, t: f32, col: vec3f, pdf: f32 };
fn pickLamp(p: vec3f, r: f32) -> vec2f {
  var tot = 0.0; var best = -1.0; var bw = 0.0; var q = r;
  for (var i = 0u; i < U.cfg.x; i++) { let w = lampWeight(i, p); if (w <= 0.0) { continue; } tot += w; let k = w / tot; if (q < k) { best = f32(i); bw = w; q = q / k; } else { q = (q - k) / (1.0 - k); } }
  return vec2f(best, bw / max(tot, 1e-9));
}
fn toLamp(p: vec3f, r: vec2f, i: u32, prob: f32) -> Lamp {
  let l = lights[i]; var q: vec3f; var n: vec3f;
  if (l.kind == 0u) { q = l.pos + l.u * (r.x * 2.0 - 1.0) + l.v * (r.y * 2.0 - 1.0); n = normalize(cross(l.u, l.v)); }
  else {
    // a ball: aim at the half of it that faces us
    let w = normalize(p - l.pos); let B = basis(w); let z = r.x; let s = sqrt(max(0.0, 1.0 - z * z)); let a = 2.0 * PI * r.y;
    n = B * vec3f(s * cos(a), s * sin(a), z); q = l.pos + n * l.u.x;
  }
  let v = q - p; let d2 = max(dot(v, v), 1e-6); let t = sqrt(d2); let w = v / t; let c = select(abs(dot(n, w)), max(-dot(n, w), 0.0), l.kind == 1u);
  if (c < 1e-4) { return Lamp(w, t, vec3f(0.0), 1.0); }
  let area = select(l.area, l.area * 0.5, l.kind == 1u);
  return Lamp(w, t, l.col, prob * d2 / (c * area));
}
fn lampPdf(p: vec3f, i: u32, t: f32, c: f32) -> f32 {
  var tot = 0.0; for (var k = 0u; k < U.cfg.x; k++) { tot += lampWeight(k, p); }
  let l = lights[i]; let area = select(l.area, l.area * 0.5, l.kind == 1u);
  return lampWeight(i, p) / max(tot, 1e-9) * t * t / max(c * area, 1e-6);
}

/* ---------- surfaces ---------- */
struct Surf { base: vec3f, rough: f32, f0: vec3f, emit: vec3f };
fn D(a2: f32, nh: f32) -> f32 { let q = nh * nh * (a2 - 1.0) + 1.0; return a2 / (PI * q * q); }
fn G1(a2: f32, c: f32) -> f32 { return 2.0 * c / (c + sqrt(a2 + (1.0 - a2) * c * c)); }
fn fres(f0: vec3f, c: f32) -> vec3f { return f0 + (max(f0, vec3f(1.0)) - f0) * pow(clamp(1.0 - c, 0.0, 1.0), 5.0); }
fn pSpec(s: Surf, nv: f32) -> f32 { let f = lum(fres(s.f0, nv)); let b = lum(s.base); return clamp(f / max(f + b * (1.0 - f), 1e-4), 0.10, 0.95); }
struct Bs { f: vec3f, pdf: f32 };
fn evalB(s: Surf, n: vec3f, v: vec3f, l: vec3f) -> Bs {
  let nl = dot(n, l); let nv = max(dot(n, v), 1e-3); if (nl <= 0.0) { return Bs(vec3f(0.0), 0.0); }
  let h = normalize(v + l); let nh = max(dot(n, h), 0.0); let vh = max(dot(v, h), 1e-4); let a = max(s.rough * s.rough, 0.0008); let a2 = a * a;
  let F = fres(s.f0, vh); let d = D(a2, nh); let sp = F * (d * G1(a2, nv) * G1(a2, nl) / (4.0 * nv * nl)); let k = pSpec(s, nv);
  return Bs((sp + s.base / PI * (1.0 - F)) * nl, k * d * G1(a2, nv) / (4.0 * nv) + (1.0 - k) * nl / PI);
}
fn sampleB(s: Surf, n: vec3f, v: vec3f, r: vec2f, c: f32) -> vec3f {
  let B = basis(n); let nv = max(dot(n, v), 1e-3);
  if (c < pSpec(s, nv)) {
    let a = max(s.rough * s.rough, 0.0008); let ve = v * B; let vh = normalize(vec3f(a * ve.x, a * ve.y, max(ve.z, 1e-3)));
    let len = vh.x * vh.x + vh.y * vh.y; let t1 = select(vec3f(1, 0, 0), vec3f(-vh.y, vh.x, 0.0) / sqrt(max(len, 1e-12)), len > 1e-9); let t2 = cross(vh, t1);
    let q = sqrt(r.x); let ph = 2.0 * PI * r.y; let x = q * cos(ph); var y = q * sin(ph); let m = 0.5 * (1.0 + vh.z); y = (1.0 - m) * sqrt(max(0.0, 1.0 - x * x)) + m * y;
    let nh = x * t1 + y * t2 + sqrt(max(0.0, 1.0 - x * x - y * y)) * vh; let h = B * normalize(vec3f(a * nh.x, a * nh.y, max(nh.z, 0.0)));
    return reflect(-v, h);
  }
  let q = sqrt(r.x); let ph = 2.0 * PI * r.y; return B * vec3f(q * cos(ph), q * sin(ph), sqrt(max(0.0, 1.0 - r.x)));
}

/*SURFACES*/

/* ---------- fog: thicker near the ground ---------- */
fn depthOf(o: vec3f, d: vec3f, t: f32) -> f32 {
  let H = U.fogP.x; let y0 = max(o.y, 0.0); let y1 = max(o.y + d.y * t, 0.0);
  if (abs(y1 - y0) < 0.01) { return U.fog.w * t * exp(-y0 / H); }
  return U.fog.w * t * H / (y1 - y0) * (exp(-y0 / H) - exp(-y1 / H));
}
fn air(d: vec3f) -> vec3f { return U.fog.rgb + sky(normalize(vec3f(d.x, 0.02, d.z))) * U.fogP.z; }

struct Out { c: vec3f, a: vec3f, n: vec3f };
fn path(o0: vec3f, d0: vec3f) -> Out {
  var o = o0; var d = d0; var T = vec3f(1.0); var L = vec3f(0.0); var spec = true; var pdfB = 0.0; var out: Out; var seen = false; var firstN = vec3f(0.0); var tint = vec3f(1.0); var glassHops = 0u; var cam = true;
  let nL = U.cfg.x; let hasSun = U.sunCol.w > 0.0; var org = o;
  for (var b = 0u; b < U.cfg.y; b++) {
    let h = trace(o, d, 4000.0); let hit = h.tri != 0xffffffffu; let t = h.t;
    let ap = o + d * t;
    // light caught by the air between here and there
    let od = depthOf(o, d, select(t, 1500.0, !hit));
    if (cam && nL > 0u && U.fogP.y > 0.0) {
      let r = rnd2(); let r1 = rnd2(); let tm = min(t, 140.0);
      let pk = pickLamp(o + d * min(tm * 0.5, 14.0), r1.x);
      if (pk.x >= 0.0) {
        let i = u32(pk.x); let c = lights[i].pos; let dl = dot(c - o, d); let D0 = max(length(o + d * dl - c), 0.05);
        let a0 = atan2(-dl, D0); let a1 = atan2(tm - dl, D0); let x = D0 * tan(mix(a0, a1, r.x)); let tt = clamp(dl + x, 0.0, tm); let pdf = D0 / ((a1 - a0) * (D0 * D0 + x * x));
        let p = o + d * tt; let l = toLamp(p, vec2f(r.y, r1.y), i, 1.0);
        if (l.col.x + l.col.y > 0.0) {
          let vis = through(p, l.d, l.t - 0.002); let g = 0.45; let mu = dot(d, l.d); let ph = (1.0 - g * g) / (4.0 * PI * pow(1.0 + g * g - 2.0 * g * mu, 1.5));
          let sg = U.fog.w * U.fogP.y * exp(-max(p.y, 0.0) / U.fogP.x);
          L += T * cap(vis * l.col * (ph * sg * exp(-depthOf(o, d, tt)) / (l.pdf * pdf * pk.y)), 6.0);
        }
      }
    }
    let tr = exp(-od); L += T * (1.0 - tr) * air(d); T *= tr;
    if (!hit) {
      var e = sky(d); if (spec && hasSun) { e += sun(d); }
      L += T * select(cap(e, U.fogP.w), e, cam);
      if (!seen) { out.a = tint * clamp(e, vec3f(0.0), vec3f(1.0)); out.n = firstN; seen = true; }
      break;
    }
    let tri = tris[h.tri]; let m = mats[tri.mat]; var ng = normalize(cross(tri.e1, tri.e2)); let back = dot(ng, d) > 0.0;
    var n = normalize(oct(tri.n0) * (1.0 - h.u - h.v) + oct(tri.n1) * h.u + oct(tri.n2) * h.v);
    if (dot(n, ng) < 0.0) { n = -n; }
    let uv = tri.uv0 * (1.0 - h.u - h.v) + tri.uv1 * h.u + tri.uv2 * h.v;
    if (m.kind == 9u) {
      let a = sign(uv); if (!cam) { var w = 1.0; if (!spec) { let pl = lampPdf(org, tri.obj, t, abs(dot(ng, d))); w = pdfB * pdfB / (pdfB * pdfB + pl * pl); } L += T * cap(a.rgb * a.a * m.emit * U.p[4].x * w, U.fogP.w); T *= 1.0 - a.a * 0.85; }
      o = ap + d * 2e-3; continue;
    }
    if (m.kind == 2u) {
      // clear stone
      if (firstN.x == 0.0 && firstN.y == 0.0 && firstN.z == 0.0) { firstN = ng; }
      if (back) { T *= exp(-m.abs * t); ng = -ng; }
      let eta = select(1.0 / m.ior, m.ior, back); let c = -dot(d, ng); let k = 1.0 - eta * eta * (1.0 - c * c);
      var F = 1.0; if (k > 0.0) { let ct = sqrt(k); let a = (eta * c - ct) / (eta * c + ct); let q = (c - eta * ct) / (c + eta * ct); F = clamp(0.5 * (a * a + q * q), 0.0, 1.0); }
      L += T * m.emit;
      if (rnd2().x < F) { d = reflect(d, ng); o = ap + ng * 1e-3; } else { d = normalize(eta * d + (eta * c - sqrt(max(k, 0.0))) * ng); o = ap - ng * 1e-3; }
      cam = false; spec = true; glassHops++; if (b == U.cfg.y - 1u) { break; } continue;
    }
    if (m.kind == 3u) {
      var w = 1.0; if (!spec) { let pl = lampPdf(org, tri.obj, t, abs(dot(ng, d))); w = pdfB * pdfB / (pdfB * pdfB + pl * pl); }
      let e = T * m.emit * (w * select(1.0, 0.45 + 0.95 * max(dot(ng, vec3f(-0.41, 0.60, 0.69)), 0.0), cam)); L += select(cap(e, U.fogP.w), e, cam || glassHops == b);
      if (!seen) { out.a = tint * clamp(m.emit, vec3f(0.0), vec3f(1.0)); out.n = select(firstN, ng, firstN.y == 0.0); seen = true; }
      break;
    }
    if (back) { ng = -ng; n = -n; }
    let v = -d; if (dot(n, v) < 0.02) { n = normalize(n + v * (0.021 - dot(n, v))); }
    var s = surface(m, tri.obj, ap, uv, &n, t, d);
    let e = T * s.emit; L += select(cap(e, U.fogP.w), e, cam || glassHops == b);
    if (!seen) { out.a = tint * clamp(s.base + s.f0 * 0.5 + s.emit, vec3f(0.0), vec3f(1.0)); out.n = select(n, firstN, any(firstN != vec3f(0.0))); seen = true; }
    let first = cam; cam = false; let po = ap + ng * max(1e-3, t * 2e-5);
    if (nL > 0u) {
      let r0 = rnd2(); let r1 = rnd2(); let pk = pickLamp(po, r0.x);
      if (pk.x >= 0.0) {
        let l = toLamp(po, r1, u32(pk.x), pk.y); let f = evalB(s, n, v, l.d);
        if (f.pdf > 0.0 && dot(ng, l.d) > 0.0 && l.col.x + l.col.y > 0.0) {
          let w = l.pdf * l.pdf / (l.pdf * l.pdf + f.pdf * f.pdf); let q = T * f.f * l.col * (w / l.pdf);
          if (max(q.x, q.y) > 1e-5) { let c = q * through(po, l.d, l.t - 0.004) * exp(-depthOf(po, l.d, l.t)); L += select(cap(c, U.fogP.w), c, first); }
        }
      }
    }
    if (hasSun) {
      let r = rnd2(); let z = mix(U.sunDir.w, 1.0, r.x); let q = sqrt(max(0.0, 1.0 - z * z)); let l = basis(U.sunDir.xyz) * vec3f(q * cos(6.2831853 * r.y), q * sin(6.2831853 * r.y), z);
      let f = evalB(s, n, v, l);
      if (f.pdf > 0.0 && dot(ng, l) > 0.0) { let c = T * f.f * U.sunCol.rgb * U.sunCol.w; if (max(c.x, c.y) > 1e-5) { let k = c * through(po, l, 3000.0); L += select(cap(k, U.fogP.w), k, first); } }
    }
    let ra = rnd2(); let rb = rnd2(); let nd = sampleB(s, n, v, ra, rb.x); let f = evalB(s, n, v, nd);
    if (f.pdf <= 1e-6 || dot(ng, nd) <= 0.0) { break; }
    T *= f.f / f.pdf; pdfB = f.pdf; spec = false; org = po; o = po; d = nd;
    if (b >= 2u) { let q = clamp(max(T.x, max(T.y, T.z)), 0.05, 0.95); if (rb.y > q) { break; } T /= q; }
  }
  out.c = L; return out;
}

@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  let w = u32(U.foc.y); let hh = u32(U.foc.z); let x = g.x; let y = g.y + J.y0; if (x >= w || y >= hh) { return; }
  let i = y * w + x; gSeed = hash(i * 0x1f123bb5u + J.seed * 7919u); gDim = 0u; gIdx = J.sample;
  let r = rnd2(); let q = rnd2();
  // a soft pixel, half as wide again as the pixel itself
  let j = vec2f(select(1.0 - sqrt(2.0 - 2.0 * r.x), sqrt(2.0 * r.x) - 1.0, r.x < 0.5), select(1.0 - sqrt(2.0 - 2.0 * r.y), sqrt(2.0 * r.y) - 1.0, r.y < 0.5)) * 0.75;
  let px = (vec2f(f32(x), f32(y)) + 0.5 + j) / vec2f(f32(w), f32(hh));
  var d = normalize(U.fwd.xyz * U.eye.w + U.right.xyz * ((px.x - 0.5) * U.right.w) + U.up.xyz * (U.up.w - px.y));
  var o = U.eye.xyz;
  if (U.fwd.w > 0.0) {
    let f = o + d * (U.foc.x / dot(d, U.fwd.xyz)); let a = 6.2831853 * q.y; let k = sqrt(q.x) * U.fwd.w;
    o += (U.right.xyz * cos(a) + U.up.xyz * sin(a)) * k; d = normalize(f - o);
  }
  let c = path(o, d); var col = c.c; if (!(col.x + col.y + col.z < 1e9)) { col = vec3f(0.0); }
  if (J.first == 1u) { sum[i] = vec4f(col, 1.0); sumA[i] = vec4f(c.a, 1.0); sumN[i] = vec4f(c.n * 0.5 + 0.5, 1.0); }
  else { sum[i] += vec4f(col, 1.0); sumA[i] += vec4f(c.a, 1.0); sumN[i] += vec4f(c.n * 0.5 + 0.5, 1.0); }
}`;

const BLEND = /* wgsl */ `
struct S { w: u32, h: u32, a: u32, b: u32 };
@group(0) @binding(0) var<uniform> Z: S;
@group(0) @binding(1) var<storage, read> F: array<vec4f>; @group(0) @binding(2) var<storage, read> L: array<vec4f>; @group(0) @binding(3) var<storage, read> P: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> O: array<vec4f>; @group(0) @binding(5) var<storage, read> F0: array<vec4f>; @group(0) @binding(6) var<storage, read> L0: array<vec4f>;
fn lum(c: vec3f) -> f32 { return dot(min(c, vec3f(4.0)), vec3f(0.3, 0.4, 0.3)); }
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) {
  if (g.x >= Z.w || g.y >= Z.h) { return; } let i = g.y * Z.w + g.x; var d = 0.0; var m = 0.02; var n = 0.0;
  for (var y = -3; y <= 3; y++) { for (var x = -3; x <= 3; x++) { let q = vec2i(g.xy) + vec2i(x, y); if (q.x < 0 || q.y < 0 || q.x >= i32(Z.w) || q.y >= i32(Z.h)) { continue; } let k = u32(q.y) * Z.w + u32(q.x); let a = lum(F0[k].rgb / F0[k].w); let b = lum(L0[k].rgb / L0[k].w); d += abs(a - b); m += max(a, b); n += 1.0; } }
  let w = smoothstep(0.10, 0.45, d / m); let f = F[i].rgb / F[i].w; let l = L[i].rgb / L[i].w; let p = P[i].rgb / P[i].w;
  O[i] = vec4f(max(mix(p + f - l, f, w), vec3f(0.0)), 1.0);
}`;

const AVG = /* wgsl */ `
@group(0) @binding(0) var<storage, read> a: array<vec4f>; @group(0) @binding(1) var<storage, read_write> b: array<vec4f>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) g: vec3u, @builtin(num_workgroups) n: vec3u) { let i = g.x + g.y * n.x * 64u; if (i < arrayLength(&a)) { let v = a[i]; b[i] = vec4f(v.rgb / max(v.w, 1.0), 1.0); } }`;

/* ---------- a tree of boxes over the triangles ---------- */
export function buildTree(count, lo, hi) {
  const order = new Uint32Array(count); for (let i = 0; i < count; i++) order[i] = i;
  const cx = new Float32Array(count * 3); for (let i = 0; i < count * 3; i++) cx[i] = (lo[i] + hi[i]) / 2;
  const F = new Float32Array(count * 2 * 8 + 16), I = new Uint32Array(F.buffer); let used = 1;
  const BINS = 14, bl = new Float32Array(BINS * 3), bh = new Float32Array(BINS * 3), bn = new Uint32Array(BINS), al = new Float32Array(BINS), ar = new Float32Array(BINS);
  const todo = [[0, 0, count]];
  while (todo.length) {
    const [ni, s, e] = todo.pop(); let a0 = 1e30, a1 = 1e30, a2 = 1e30, b0 = -1e30, b1 = -1e30, b2 = -1e30, c0 = 1e30, c1 = 1e30, c2 = 1e30, d0 = -1e30, d1 = -1e30, d2 = -1e30;
    for (let k = s; k < e; k++) {
      const i = order[k] * 3;
      if (lo[i] < a0) a0 = lo[i]; if (lo[i + 1] < a1) a1 = lo[i + 1]; if (lo[i + 2] < a2) a2 = lo[i + 2]; if (hi[i] > b0) b0 = hi[i]; if (hi[i + 1] > b1) b1 = hi[i + 1]; if (hi[i + 2] > b2) b2 = hi[i + 2];
      if (cx[i] < c0) c0 = cx[i]; if (cx[i + 1] < c1) c1 = cx[i + 1]; if (cx[i + 2] < c2) c2 = cx[i + 2]; if (cx[i] > d0) d0 = cx[i]; if (cx[i + 1] > d1) d1 = cx[i + 1]; if (cx[i + 2] > d2) d2 = cx[i + 2];
    }
    const o = ni * 8; F[o] = a0; F[o + 1] = a1; F[o + 2] = a2; F[o + 4] = b0; F[o + 5] = b1; F[o + 6] = b2;
    const n = e - s, leaf = () => { I[o + 3] = s; I[o + 7] = n; };
    if (n <= 3) { leaf(); continue; }
    const mn = [c0, c1, c2], mx = [d0, d1, d2]; let best = 1e30, bax = -1, bcut = 0;
    for (let ax = 0; ax < 3; ax++) {
      const w = mx[ax] - mn[ax]; if (w < 1e-7) continue; const k0 = BINS / w * 0.99999;
      bl.fill(1e30); bh.fill(-1e30); bn.fill(0);
      for (let k = s; k < e; k++) { const i = order[k] * 3, b = Math.floor((cx[i + ax] - mn[ax]) * k0), q = b * 3; bn[b]++; for (let c = 0; c < 3; c++) { if (lo[i + c] < bl[q + c]) bl[q + c] = lo[i + c]; if (hi[i + c] > bh[q + c]) bh[q + c] = hi[i + c]; } }
      const sweep = (from, to, step, outA) => { let l0 = 1e30, l1 = 1e30, l2 = 1e30, h0 = -1e30, h1 = -1e30, h2 = -1e30, m = 0; for (let b = from; b !== to; b += step) { const q = b * 3; if (bn[b]) { l0 = Math.min(l0, bl[q]); l1 = Math.min(l1, bl[q + 1]); l2 = Math.min(l2, bl[q + 2]); h0 = Math.max(h0, bh[q]); h1 = Math.max(h1, bh[q + 1]); h2 = Math.max(h2, bh[q + 2]); m += bn[b]; } const x = h0 - l0, y = h1 - l1, z = h2 - l2; outA[b] = m ? (x * y + y * z + z * x) * m : 0; } };
      sweep(0, BINS, 1, al); sweep(BINS - 1, -1, -1, ar);
      for (let b = 0; b < BINS - 1; b++) { const c = al[b] + ar[b + 1]; if (al[b] && ar[b + 1] && c < best) { best = c; bax = ax; bcut = b; } }
    }
    let mid;
    if (bax < 0) { if (n <= 8) { leaf(); continue; } mid = (s + e) >> 1; } else {
      const k0 = BINS / (mx[bax] - mn[bax]) * 0.99999; let i = s, j = e - 1;
      while (i <= j) { if (Math.floor((cx[order[i] * 3 + bax] - mn[bax]) * k0) <= bcut) i++; else { const t = order[i]; order[i] = order[j]; order[j] = t; j--; } }
      mid = i; if (mid === s || mid === e) mid = (s + e) >> 1;
    }
    const l = used; used += 2; I[o + 3] = l; I[o + 7] = 0; todo.push([l, s, mid], [l + 1, mid, e]);
  }
  return { nodes: F.subarray(0, used * 8), order, used };
}

/* ---------- the renderer ---------- */
export async function createTracer({ width, height, surfaces, maxTris = 420000, weights = '/weights/rt_hdr_alb_nrm.tza', strip = 64 }) {
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }), lim = adapter.limits;
  const device = await adapter.requestDevice({ requiredFeatures: ['shader-f16'].filter((f) => adapter.features.has(f)), requiredLimits: { maxStorageBufferBindingSize: lim.maxStorageBufferBindingSize, maxBufferSize: lim.maxBufferSize, maxStorageBuffersPerShaderStage: 10, maxComputeInvocationsPerWorkgroup: lim.maxComputeInvocationsPerWorkgroup, maxComputeWorkgroupSizeX: lim.maxComputeWorkgroupSizeX, maxComputeWorkgroupStorageSize: lim.maxComputeWorkgroupStorageSize } });
  device.addEventListener('uncapturederror', (e) => console.error('GPU', e.error.message));
  device.lost.then((i) => console.error('GPU lost', i.message));
  const Q = device.queue, S = GPUBufferUsage, buf = (size, usage) => device.createBuffer({ size: Math.max(16, Math.ceil(size / 16) * 16), usage });
  const mod = device.createShaderModule({ code: WGSL.replace('/*SURFACES*/', surfaces) });
  const info = await mod.getCompilationInfo(); for (const m of info.messages) if (m.type === 'error') console.error(`WGSL ${m.lineNum}:${m.linePos} ${m.message}`);
  const vis = GPUShaderStage.COMPUTE, ro = { type: 'read-only-storage' }, rw = { type: 'storage' };
  const bgl = device.createBindGroupLayout({ entries: [{ binding: 0, visibility: vis, buffer: { type: 'uniform' } }, ...[1, 2, 3, 4, 5].map((binding) => ({ binding, visibility: vis, buffer: ro })), ...[6, 7, 8].map((binding) => ({ binding, visibility: vis, buffer: rw })), { binding: 9, visibility: vis, buffer: { type: 'uniform', hasDynamicOffset: true } }, { binding: 10, visibility: vis, buffer: ro }] });
  const pipe = await device.createComputePipelineAsync({ layout: device.createPipelineLayout({ bindGroupLayouts: [bgl] }), compute: { module: mod, entryPoint: 'main' } });
  const avg = await device.createComputePipelineAsync({ layout: 'auto', compute: { module: device.createShaderModule({ code: AVG }), entryPoint: 'main' } });
  const blend = await device.createComputePipelineAsync({ layout: 'auto', compute: { module: device.createShaderModule({ code: BLEND }), entryPoint: 'main' } }), dims = buf(16, S.UNIFORM | S.COPY_DST);
  let plates = {};
  let W = width, H = height, px, group = null, unet = null;
  const uni = new Float32Array(84), uniI = new Uint32Array(uni.buffer);
  const B = { uni: buf(uni.byteLength, S.UNIFORM | S.COPY_DST), tris: buf(maxTris * 80, S.STORAGE | S.COPY_DST), nodes: buf(maxTris * 2 * 32, S.STORAGE | S.COPY_DST), mats: buf(128 * 48, S.STORAGE | S.COPY_DST), lights: buf(64 * 64, S.STORAGE | S.COPY_DST), objs: buf(4096 * 32, S.STORAGE | S.COPY_DST), job: buf(256 * 64, S.UNIFORM | S.COPY_DST), art: buf(1600 * 364 * 4, S.STORAGE | S.COPY_DST) };
  function size(w, h) {
    W = w; H = h; px?.forEach((b) => b.destroy()); Object.values(plates).flat().forEach((b) => b.destroy()); plates = {}; Q.writeBuffer(dims, 0, new Uint32Array([W, H, 0, 0]));
    px = Array.from({ length: 6 }, () => buf(W * H * 16, S.STORAGE | S.COPY_SRC | S.COPY_DST));
    group = device.createBindGroup({ layout: bgl, entries: [B.uni, B.tris, B.nodes, B.mats, B.lights, B.objs, px[0], px[1], px[2]].map((buffer, binding) => ({ binding, resource: { buffer } })).concat({ binding: 9, resource: { buffer: B.job, size: 16 } }, { binding: 10, resource: { buffer: B.art } }) });
  }
  size(W, H);
  let nStatic = 0, nodesStatic = 0;
  // mesh: { F, I (the same memory), n } with 20 numbers a triangle
  function put(mesh, triAt, nodeAt) {
    const n = mesh.n, lo = new Float32Array(n * 3), hi = new Float32Array(n * 3), F = mesh.F;
    for (let i = 0; i < n; i++) { const o = i * 20; for (let c = 0; c < 3; c++) { const a = F[o + c], b = a + F[o + 4 + c], d = a + F[o + 8 + c]; lo[i * 3 + c] = Math.min(a, b, d); hi[i * 3 + c] = Math.max(a, b, d); } }
    const t = buildTree(n, lo, hi), out = new Uint32Array(n * 20), src = mesh.I, N = new Uint32Array(t.nodes.buffer, t.nodes.byteOffset, t.nodes.length);
    for (let i = 0; i < n; i++) { const s = t.order[i] * 20; for (let k = 0; k < 20; k++) out[i * 20 + k] = src[s + k]; }
    for (let i = 0; i < t.used; i++) N[i * 8 + 3] += N[i * 8 + 7] ? triAt : nodeAt;
    Q.writeBuffer(B.tris, triAt * 80, out); Q.writeBuffer(B.nodes, nodeAt * 32, t.nodes);
    return t.used;
  }
  let jobs = 0;
  const E = {
    device, get W() { return W; }, get H() { return H; }, size,
    materials(list) { const F = new Float32Array(list.length * 12), I = new Uint32Array(F.buffer); list.forEach((m, i) => { F.set(m.base || [0, 0, 0], i * 12); I[i * 12 + 3] = m.kind || 0; F.set(m.emit || [0, 0, 0], i * 12 + 4); F[i * 12 + 7] = m.rough ?? 0.5; F.set(m.abs || [0, 0, 0], i * 12 + 8); F[i * 12 + 11] = m.ior || 1.5; }); Q.writeBuffer(B.mats, 0, F); },
    lights(list) { const F = new Float32Array(Math.max(1, list.length) * 16), I = new Uint32Array(F.buffer); list.forEach((l, i) => { F.set(l.pos, i * 16); I[i * 16 + 3] = l.r ? 1 : 0; F.set(l.r ? [l.r, 0, 0] : l.u, i * 16 + 4); F[i * 16 + 7] = l.r ? 4 * Math.PI * l.r * l.r : 4 * Math.hypot(l.u[1] * l.v[2] - l.u[2] * l.v[1], l.u[2] * l.v[0] - l.u[0] * l.v[2], l.u[0] * l.v[1] - l.u[1] * l.v[0]); F.set(l.v || [0, 0, 0], i * 16 + 8); F.set(l.col, i * 16 + 12); }); Q.writeBuffer(B.lights, 0, F); uniI[80 - 4 + 0] = 0; E.nL = list.length; },
    art(px) { Q.writeBuffer(B.art, 0, px); },
    objs(f32) { Q.writeBuffer(B.objs, 0, f32); },
    still(mesh) { nStatic = mesh.n; nodesStatic = put(mesh, 0, 0); },
    moving(mesh) { E.dyn = mesh.n > 0; if (mesh.n) put(mesh, nStatic, nodesStatic); },
    uniforms(u) {
      const v = [[...u.eye, u.focal], [...u.right, W / H], [...u.up, u.horizon], [...u.fwd, u.aperture || 0], [u.focus || 10, W, H, u.time || 0], [...u.sky0, u.cloud ?? 0], [...u.sky1, u.skyFall ?? 5], [...u.glow, u.glowPow ?? 6], [...u.glowDir, u.glowFall ?? 3], [...(u.sunDir || [0, 1, 0]), u.sunCos ?? 0.9999], [...(u.sunCol || [0, 0, 0]), u.sunCol ? u.sunPower ?? 0.02 : 0], [...u.fogCol, u.fog ?? 0.004], [u.fogHeight ?? 20, u.fogLamp ?? 1, u.fogSky ?? 0.5, u.clampTo ?? 8], ...(u.p || [])];
      uni.fill(0); v.forEach((a, i) => uni.set(a, i * 4)); uniI.set([E.nL || 0, u.bounces || 6, 0, E.dyn ? nodesStatic : 0xffffffff], 76); Q.writeBuffer(B.uni, 0, uni);
    },
    // one pass of samples over the whole picture, in strips so the desktop stays usable
    async sample(from, count, { seed = 1, first = false } = {}) {
      const strips = Math.ceil(H / strip), job = new Uint32Array(64 * strips);
      for (let s = from; s < from + count; s++) {
        for (let k = 0; k < strips; k++) job.set([s, k * strip, seed, first && s === from ? 1 : 0], k * 64);
        Q.writeBuffer(B.job, 0, job);
        for (let k = 0; k < strips; k++) { const c = device.createCommandEncoder(), p = c.beginComputePass(); p.setPipeline(pipe); p.setBindGroup(0, group, [k * 256]); p.dispatchWorkgroups(Math.ceil(W / 8), Math.ceil(Math.min(strip, H - k * strip) / 8)); p.end(); Q.submit([c.finish()]); }
        if (++jobs % 2 === 0) await Q.onSubmittedWorkDone();
      }
    },
    hasPlate: (k) => !!plates[k],
    keep(k) { const c = device.createCommandEncoder(), to = [0, 1, 2].map(() => buf(W * H * 16, S.STORAGE | S.COPY_DST | S.COPY_SRC)); to.forEach((b, i) => c.copyBufferToBuffer(px[i], 0, b, 0, W * H * 16)); Q.submit([c.finish()]); plates[k]?.forEach((b) => b.destroy()); plates[k] = to; },
    plate: (k) => plates[k],
    putPlate(k, arrays) { plates[k]?.forEach((b) => b.destroy()); plates[k] = arrays.map((a) => { const b = buf(W * H * 16, S.STORAGE | S.COPY_DST | S.COPY_SRC); Q.writeBuffer(b, 0, a); return b; }); },
    async read(b) { const r = buf(W * H * 16, S.MAP_READ | S.COPY_DST), c = device.createCommandEncoder(); c.copyBufferToBuffer(b, 0, r, 0, W * H * 16); Q.submit([c.finish()]); await r.mapAsync(GPUMapMode.READ); const f = new Float32Array(r.getMappedRange().slice(0)); r.destroy(); return f; },
    async resolve({ denoise = true, look = 'color', plate = null } = {}) {
      const c = device.createCommandEncoder(); for (let i = 0; i < 3; i++) {
        if (plate) { const p = c.beginComputePass(), hi = plates[plate + ':hi'], lo = plates[plate + ':lo']; p.setPipeline(blend); p.setBindGroup(0, device.createBindGroup({ layout: blend.getBindGroupLayout(0), entries: [dims, px[i], lo[i], hi[i], px[i + 3], px[0], lo[0]].map((buffer, binding) => ({ binding, resource: { buffer } })) })); p.dispatchWorkgroups(Math.ceil(W / 8), Math.ceil(H / 8)); p.end(); continue; } const p = c.beginComputePass(), n = Math.ceil(W * H / 64), nx = Math.min(n, 60000); p.setPipeline(avg); p.setBindGroup(0, device.createBindGroup({ layout: avg.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: px[i] } }, { binding: 1, resource: { buffer: px[i + 3] } }] })); p.dispatchWorkgroups(nx, Math.ceil(n / nx)); p.end(); } Q.submit([c.finish()]);
      if (look !== 'color') return E.read(px[look === 'albedo' ? 4 : 5]);
      if (!denoise) return E.read(px[3]);
      unet ||= await initUNetFromURL(weights, { device, adapterInfo: adapter.info }, { aux: true, hdr: true, maxTileSize: 400, dynamicTile: false });
      const out = await new Promise((done) => unet.tileExecute({ tileOverlap: 64, color: { data: px[3], width: W, height: H }, albedo: { data: px[4], width: W, height: H }, normal: { data: px[5], width: W, height: H }, done }));
      return E.read(out.data || out);
    },
  };
  return E;
}
