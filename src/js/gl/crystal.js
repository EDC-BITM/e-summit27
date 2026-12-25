// The nine stones, traced rather than faked.
// Each one is a convex solid described by its face planes. The mesh is only the front of it: for
// every pixel the fragment shader bends the view ray into the solid, bounces it off the hidden
// back faces until it escapes, and reads the scene (or the studio lights) on the way out. So the
// back edges show through the front, the scene behind breaks up facet by facet, and a refractive
// index of 1 makes the stone truly clear, which is what lets the page fly through one without a cut.
import { rng, program, vao, TAU } from './mini.js';

export const MAX_PLANES = 20;

/* ---------- shapes: one per event, none alike ---------- */
// n: side faces, top/bottom: faces that close each end, tilt: how steep those faces are,
// tip: how far they reach, flat: depth over width, table: a flat top like a cut gem
const CUTS = {
  // eleven faces, for eleven minutes: five sides, three at each end
  'capital-eleven': { seed: 5, n: 5, len: 2.7, top: 3, bottom: 3, tilt: 0.62, tipA: 1.25, tipB: 0.75, flat: 0.9, uneven: 0.10 },
  'b-plan': { seed: 31, n: 6, len: 1.5, top: 6, bottom: 6, tilt: 0.78, tipA: 1.15, tipB: 0.7, flat: 0.9, uneven: 0.12 },
  'ui-ux-arena': { seed: 12, n: 6, len: 0.16, top: 6, bottom: 6, tilt: 0.72, tipA: 0.9, tipB: 1.15, flat: 0.96, uneven: 0.04, table: 0.42 },
  'maze-of-markets': { seed: 44, n: 4, len: 1.9, top: 1, bottom: 1, tilt: 1.34, tipA: 0.1, tipB: 0.1, flat: 1, uneven: 0.08, corners: 3 },
  'fault-lines': { seed: 8, n: 4, len: 2.6, top: 2, bottom: 2, tilt: 0.72, tipA: 1.2, tipB: 0.8, flat: 0.42, uneven: 0.24 },
  workshop: { seed: 19, n: 0, len: 0, top: 4, bottom: 4, tilt: 0.62, tipA: 1, tipB: 1, flat: 0.95, uneven: 0.08, twist: 0 },
  'ad-venture': { seed: 27, n: 3, len: 2.4, top: 3, bottom: 3, tilt: 0.66, tipA: 1.5, tipB: 0.9, flat: 1, uneven: 0.06 },
  'intelligent-investor': { seed: 3, dodeca: true },
};
CUTS['reverse-shark-tank'] = CUTS['capital-eleven'];     // the same stone, upside down

function planesFor(P) {
  const r = rng(P.seed), j = (a) => (r() * 2 - 1) * a, out = [];
  if (P.dodeca) {
    const g = 1.618;
    for (const [a, b] of [[1, g], [-1, g], [1, -g], [-1, -g]]) for (const k of [0, 1, 2]) {
      const v = [0, 0, 0]; v[k] = a; v[(k + 1) % 3] = b;
      const l = Math.hypot(...v); out.push([v[0] / l, v[1] / l, v[2] / l, 1 + j(0.07)]);
    }
    return out;
  }
  const push = (x, y, z, d) => { const nz = z / P.flat, l = Math.hypot(x, y, nz); out.push([x / l, y / l, nz / l, d / l]); };
  const p0 = r() * TAU, h = P.len / 2;
  for (let i = 0; i < P.n; i++) { const a = p0 + ((i + j(0.12)) / P.n) * TAU; push(Math.cos(a), j(0.03), Math.sin(a), 1 + j(P.uneven)); }
  for (const up of [1, -1]) {
    const m = up > 0 ? P.top : P.bottom, tip = up > 0 ? P.tipA : P.tipB;
    for (let i = 0; i < m; i++) {
      const a = p0 + ((i + j(0.10) + (P.twist ?? 0.18) * up) / m) * TAU, t = P.tilt + j(0.08);
      const c = Math.cos(t), apex = h + tip * (1 + (i ? r() * 0.10 : 0));
      push(Math.cos(a) * c, Math.sin(t) * up, Math.sin(a) * c, Math.sin(t) * apex);
    }
  }
  if (P.table) push(0.02, 1, 0.03, P.table);
  for (let i = 0; i < (P.corners || 0); i++) { const a = p0 + (i * 1.25 + 0.5) * (TAU / 4), y = i % 2 ? -0.8 : 0.8; push(Math.cos(a), y, Math.sin(a), 1.42); }
  return out.slice(0, MAX_PLANES);
}

// Intersect the half-spaces: every triple of planes gives a corner if the other planes allow it.
export function solid(planes) {
  const V = [], on = planes.map(() => []);
  const N = planes.length;
  for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) for (let c = b + 1; c < N; c++) {
    const [A, B, C] = [planes[a], planes[b], planes[c]];
    const bc = [B[1] * C[2] - B[2] * C[1], B[2] * C[0] - B[0] * C[2], B[0] * C[1] - B[1] * C[0]];
    const det = A[0] * bc[0] + A[1] * bc[1] + A[2] * bc[2];
    if (Math.abs(det) < 1e-5) continue;
    const ca = [C[1] * A[2] - C[2] * A[1], C[2] * A[0] - C[0] * A[2], C[0] * A[1] - C[1] * A[0]];
    const ab = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]];
    const p = [0, 1, 2].map((k) => (A[3] * bc[k] + B[3] * ca[k] + C[3] * ab[k]) / det);
    if (planes.some((q) => q[0] * p[0] + q[1] * p[1] + q[2] * p[2] > q[3] + 1e-4)) continue;
    let id = V.findIndex((v) => Math.hypot(v[0] - p[0], v[1] - p[1], v[2] - p[2]) < 1e-3);
    if (id < 0) { id = V.length; V.push(p); }
    for (const k of [a, b, c]) if (!on[k].includes(id)) on[k].push(id);
  }
  return { V, on };
}

// the same stone as plain faces, one unit long, for the film tools
export function stonePlanes(id) {
  const planes = planesFor(CUTS[id]), { V } = solid(planes), lo = [9, 9, 9], hi = [-9, -9, -9];
  V.forEach((v) => v.forEach((x, k) => { lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); }));
  const c = lo.map((x, k) => (x + hi[k]) / 2), s = 1 / Math.max(...lo.map((x, k) => hi[k] - x));
  return planes.map((p) => [p[0], p[1], p[2], (p[3] - (p[0] * c[0] + p[1] * c[1] + p[2] * c[2])) * s]);
}

export function shape(G, id) {
  let planes = planesFor(CUTS[id]);
  let { V, on } = solid(planes);
  // drop planes that ended up outside the solid
  const keep = planes.map((_, i) => on[i].length >= 3);
  planes = planes.filter((_, i) => keep[i]); on = on.filter((_, i) => keep[i]);
  // centre it and make its longest side 1
  const lo = [9, 9, 9], hi = [-9, -9, -9];
  V.forEach((v) => v.forEach((x, k) => { lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); }));
  const c = lo.map((x, k) => (x + hi[k]) / 2), s = 1 / Math.max(...lo.map((x, k) => hi[k] - x));
  V = V.map((v) => v.map((x, k) => (x - c[k]) * s));
  planes = planes.map((p) => [p[0], p[1], p[2], (p[3] - (p[0] * c[0] + p[1] * c[1] + p[2] * c[2])) * s]);
  const pos = [], nrm = [], face = [], mid = [];
  planes.forEach((p, i) => {
    const ids = on[i];
    const m = [0, 1, 2].map((k) => ids.reduce((q, id) => q + V[id][k], 0) / ids.length);
    const rad = Math.max(...ids.map((id) => Math.hypot(V[id][0] - m[0], V[id][1] - m[1], V[id][2] - m[2])));
    const u = [V[ids[0]][0] - m[0], V[ids[0]][1] - m[1], V[ids[0]][2] - m[2]];
    const w = [p[1] * u[2] - p[2] * u[1], p[2] * u[0] - p[0] * u[2], p[0] * u[1] - p[1] * u[0]];
    const a = (id) => { const d = V[id].map((x, k) => x - m[k]); return Math.atan2(d[0] * w[0] + d[1] * w[1] + d[2] * w[2], d[0] * u[0] + d[1] * u[1] + d[2] * u[2]); };
    const ring = [...ids].sort((x, y) => a(x) - a(y));
    for (let k = 1; k < ring.length - 1; k++) for (const id of [ring[0], ring[k], ring[k + 1]]) { pos.push(...V[id]); nrm.push(p[0], p[1], p[2]); face.push(i); mid.push(m[0], m[1], m[2], rad); }
  });
  const flat = new Float32Array(MAX_PLANES * 4);
  planes.forEach((p, i) => flat.set(p, i * 4));
  const v = vao(G, [[0, new Float32Array(pos), 3], [1, new Float32Array(nrm), 3], [2, new Float32Array(face), 1], [3, new Float32Array(mid), 4]]);
  return { ...v, count: pos.length / 3, planes: flat, np: planes.length, size: hi.map((x, k) => (x - lo[k]) * s), flip: id === 'reverse-shark-tank' };
}

/* ---------- shader ---------- */
const vert = /* glsl */ `
layout(location=0) in vec3 aP;
layout(location=1) in vec3 aN;
layout(location=2) in float aF;
layout(location=3) in vec4 aM;          // the face's middle and radius
uniform mat4 uVP; uniform mat3 uRot; uniform vec3 uPos; uniform float uScale;
out vec3 vP; flat out vec3 vN; flat out int vF; out float vC; flat out float vT;
void main() {
  vP = aP; vN = aN; vF = int(aF + 0.5);
  gl_Position = uVP * vec4(uRot * (aP * uScale) + uPos, 1.0);
  // where this point sits across its own face, 0..1, along one slanted direction
  vec3 dir = normalize(cross(aN, vec3(0.35, 0.9, 0.2)));
  vC = dot(aP - aM.xyz, dir) / max(aM.w, 1e-3) * 0.5 + 0.5;
  // faces near the middle of the screen open first
  vec4 m = uVP * vec4(uRot * (aM.xyz * uScale) + uPos, 1.0);
  vT = clamp(length(m.xy / max(m.w, 0.05)) * 0.62, 0.0, 1.0);
}`;

// the night's own wine, laid over a bright photograph while it arrives and while it leaves
export const VEIL = /* glsl */ `
vec3 veil(vec3 c, float k) { return mix(c, vec3(0.13, 0.010, 0.060) + dot(c, vec3(0.30, 0.59, 0.11)) * vec3(0.56, 0.10, 0.29), k) * (1.0 - 0.30 * k); }
`;

// the room every solid on the page stands in: hard-edged lamps, and the logo's colours
export const STUDIO = /* glsl */ `
// a lamp with a hard edge: 1 inside the rectangle, 0 outside, fading along its length only
float lamp(vec3 d, vec3 c, vec3 u, vec3 v, vec2 s, float e) {
  float t = dot(d, c);
  if (t <= 0.0) return 0.0;
  vec3 p = d / t - c;
  vec2 q = vec2(dot(p, u), dot(p, v));
  vec2 k = abs(q) - s;
  return (1.0 - smoothstep(-e, e, k.x)) * (1.0 - smoothstep(-e, e, k.y)) * (0.14 + 0.86 * smoothstep(s.y, -s.y, q.y));
}
vec3 studio(vec3 d) {
  d.xz = mat2(uTurn.y, -uTurn.x, uTurn.x, uTurn.y) * d.xz;
  vec3 c = mix(vec3(0.030, 0.002, 0.012), vec3(0.003, 0.0004, 0.0015), smoothstep(-0.9, 0.3, d.y));
  c += vec3(0.42, 0.012, 0.13) * pow(max(0.5 + 0.5 * dot(d, vec3(0.70, -0.25, -0.67)), 0.0), 7.0);
  // key: a tall window, upper left
  c += vec3(0.95, 0.42, 0.62) * 0.95 * lamp(d, vec3(-0.70, 0.36, 0.62), vec3(0.663, 0.0, 0.749), vec3(0.269, 0.932, -0.238), vec2(0.36, 0.95), 0.008);
  // rim: a narrow tube, far right
  c += vec3(1.00, 0.95, 0.97) * 3.4 * lamp(d, vec3(0.80, 0.42, 0.43), vec3(-0.473, 0.0, 0.881), vec3(-0.370, 0.907, -0.199), vec2(0.075, 0.80), 0.006);
  // top and back panels, seen mostly by light that has bounced inside the stone
  c += vec3(0.80, 0.10, 0.34) * 0.85 * lamp(d, vec3(0.0, 0.97, -0.24), vec3(1.0, 0.0, 0.0), vec3(0.0, 0.24, 0.97), vec2(0.8, 0.22), 0.012);
  c += vec3(0.62, 0.03, 0.22) * 0.60 * lamp(d, vec3(-0.55, -0.42, -0.72), vec3(0.795, 0.0, -0.607), vec3(-0.255, 0.908, -0.334), vec2(0.55, 0.42), 0.01);
  c += vec3(0.70, 0.05, 0.28) * 0.55 * lamp(d, vec3(0.62, 0.30, -0.72), vec3(0.758, 0.0, 0.653), vec3(-0.196, 0.954, 0.227), vec2(0.30, 0.70), 0.01);
  return c;
}
// every light in the stone lands on one ramp, the logo's own: wine, maroon, ruby, magenta, pink, white
vec3 logoRamp(float x) {
  const vec3 a = vec3(0.035, 0.012, 0.022), b = vec3(0.150, 0.022, 0.080), c = vec3(0.353, 0.043, 0.192),
             d = vec3(0.765, 0.050, 0.345), e = vec3(0.935, 0.045, 0.470), f = vec3(1.0, 0.380, 0.640), g = vec3(1.0, 0.945, 0.969);
  if (x < 0.14) return mix(a, b, x / 0.14);
  if (x < 0.32) return mix(b, c, (x - 0.14) / 0.18);
  if (x < 0.54) return mix(c, d, (x - 0.32) / 0.22);
  if (x < 0.67) return mix(d, e, (x - 0.54) / 0.13);
  if (x < 0.80) return mix(e, f, (x - 0.67) / 0.13);
  return mix(f, g, clamp((x - 0.80) / 0.16, 0.0, 1.0));
}
// the one other colour on the page: the light of an idea. The shade stays wine, only what is lit turns gold.
vec3 goldRamp(float x) {
  vec3 g = mix(vec3(0.58, 0.405, 0.085), vec3(1.0, 0.835, 0.290), smoothstep(0.26, 0.58, x));
  return mix(mix(logoRamp(x), g, smoothstep(0.16, 0.36, x)), vec3(1.0, 0.975, 0.880), smoothstep(0.72, 0.96, x));
}
`;

const frag = (bounces) => /* glsl */ `
#define NP ${MAX_PLANES}
uniform vec4 uPl[NP]; uniform int uNP;
uniform mat4 uVP; uniform mat3 uRot; uniform vec3 uPos; uniform float uScale;
uniform vec3 uCamL;                     // camera in the stone's own space
uniform sampler2D uA, uB;               // the page behind the stone, and the photograph it opens onto
uniform vec4 uCrop;                     // the photograph's cover crop: scale xy, offset xy
uniform float uPortal;                  // 0: every face shows the page, 1: every face shows the photograph
uniform float uIor, uLod, uPx, uBevel, uBackZ, uLight, uAlpha, uGrade, uGold, uTone;
uniform vec3 uAbs;                      // light drunk per unit length
uniform vec2 uTurn;                     // the pointer turns the lights, never the stone
in vec3 vP; flat in vec3 vN; flat in int vF; in float vC; flat in float vT;
out vec4 o;

${STUDIO}${VEIL}
// first back face the ray meets from inside
void march(vec3 p, vec3 d, out vec3 q, out int k, out float t) {
  t = 1e6; k = 0;
  for (int i = 0; i < NP; i++) {
    if (i >= uNP) break;
    float den = dot(uPl[i].xyz, d);
    if (den > 1e-5) { float s = (uPl[i].w - dot(uPl[i].xyz, p)) / den; if (s < t) { t = s; k = i; } }
  }
  t = max(t, 0.0);
  q = p + d * t;
}
// distance along face k from q to its nearest edge, and the face on the other side of that edge
vec2 edgeAt(vec3 q, int k) {
  vec2 e = vec2(1e6, 0.0);
  vec3 n = uPl[k].xyz;
  for (int i = 0; i < NP; i++) {
    if (i >= uNP) break;
    if (i == k) continue;
    float c = dot(n, uPl[i].xyz);
    float s = (uPl[i].w - dot(uPl[i].xyz, q)) * inversesqrt(max(1.0 - c * c, 1e-3));
    if (s < e.x) e = vec2(s, float(i));
  }
  return e;
}

void main() {
  vec3 V = normalize(vP - uCamL), N = vN;
  float solidK = clamp((uIor - 1.0) / 0.45, 0.0, 1.0);     // 0 when the stone has become clear air
  N = normalize(N + (vP - N * dot(vP, N)) * 0.09 * solidK); // faces are slightly crowned, so light slides across them
  float f0 = (uIor - 1.0) / (uIor + 1.0); f0 *= f0;
  float cosi = clamp(-dot(V, N), 0.0, 1.0);
  float F = f0 + (1.0 - f0) * pow(1.0 - cosi, 5.0) * solidK;

  vec3 d = refract(V, N, 1.0 / uIor), p = vP, q = vP, n = N, r = d;
  float len = 0.0, t, inner = 0.0, trail = 0.0; int k = vF; bool gone = false;
  for (int b = 0; b < ${bounces}; b++) {
    march(p, d, q, k, t);
    len += t;
    n = uPl[k].xyz; trail = trail * 23.0 + float(k);
    if (b == 0) inner = 1.0 - smoothstep(0.0, uPx * 1.5, edgeAt(q, k).x);
    r = refract(d, -n, uIor);
    if (dot(r, r) > 0.0) { gone = true; break; }
    d = reflect(d, n); p = q;
  }
  if (!gone) r = d;

  // where the escaping ray lands on the page behind
  vec3 pw = uRot * (q * uScale) + uPos, rw = uRot * r;
  // a face opens from one side to the other, behind one hard line of light
  float go = clamp((uPortal * 1.25 - vT * 0.95) / 0.30, 0.0, 1.0) * 1.16 - 0.08;
  float m = step(vC, go), line = (1.0 - step(0.006, abs(vC - go))) * step(0.001, uPortal) * solidK;
  // an open face mirrors the hall even where the light was heading back to the reader
  vec3 seen = m > 0.5 ? vec3(rw.xy, -max(abs(rw.z), 0.22)) : rw;
  float tb = clamp((uBackZ - pw.z) / min(seen.z, -0.02), 0.0, 6.0);
  vec4 clip = uVP * vec4(pw + seen * tb, 1.0);
  vec2 uv = clip.xy / max(clip.w, 1e-3) * 0.5 + 0.5;
  float back = max(m, smoothstep(0.02, 0.20, -rw.z));
  uv = mix(uv, 1.0 - abs(1.0 - abs(uv)), m);                // past its edge the photograph is mirrored, never smeared
  vec2 size = vec2(textureSize(uA, 0));
  float stretch = fwidth(trail) > 0.5 ? 0.0 : length(fwidth(uv) * size);
  vec3 c = m > 0.5 ? textureLod(uB, vec2(uv.x, 1.0 - uv.y) * uCrop.xy + uCrop.zw, clamp(log2(max(stretch, 1.0)), 0.0, 4.0)).rgb : textureLod(uA, uv, uLod).rgb;
  c = pow(max(c, 0.0), vec3(2.2)) * back;
  c *= 1.0 - mix(solidK * smoothstep(6.0, 16.0, stretch), 0.82 * smoothstep(9.0, 34.0, stretch), m);       // where the picture would smear, the stone stays dark

  // light that comes back out toward the reader carries the room's own colour, so no face goes dead
  vec3 fill = vec3(0.30, 0.018, 0.105) * smoothstep(-0.1, 0.9, rw.z) * (0.45 + 0.55 * smoothstep(-0.7, 0.8, rw.y));
  c += (studio(rw) + fill) * solidK * uLight * 0.62 * (1.0 - m);
  c *= exp(-len * uAbs * (1.0 - m));
  vec3 refl = studio(uRot * reflect(V, N)) * uLight;
  c = mix(c, refl, F * (1.0 - 0.7 * m)) + refl * 0.10 * solidK * (1.0 - 0.85 * m);

  c *= mix(1.0, 0.70 + 0.52 * vC, solidK * (1.0 - m));      // glass is never one flat colour across a face

  // edges are real bevels, a sliver of the face turned toward its neighbour: each one takes the
  // light that sits between its two faces, so most stay dark and a few flash
  vec2 e = edgeAt(vP, vF);
  vec3 bn = normalize(vN + uPl[int(e.y + 0.5)].xyz);
  vec3 glint = studio(uRot * reflect(V, bn)) * uLight;
  float bevel = 1.0 - smoothstep(uBevel - uPx, uBevel + uPx, e.x);
  c = mix(c, c * 0.45 + glint, bevel * solidK * (1.0 - 0.75 * m));
  c += vec3(0.030, 0.003, 0.012) * inner * solidK * uLight;

  c = pow(max(c, 0.0), vec3(1.0 / 2.2));
  // photographs keep their own colour; stone and light take the logo's
  float tone = clamp(dot(c, vec3(0.34, 0.46, 0.20)) * 1.06 - 0.03, 0.0, 1.0); tone = mix(pow(tone, uTone), 0.15 + 0.24 * tone, clamp(uTone * 2.0 - 2.6, 0.0, 1.0)); vec3 graded = uGold > 0.0 ? mix(logoRamp(tone), goldRamp(tone), uGold) : logoRamp(tone);
  c = mix(c, graded, uGrade * solidK * (1.0 - m));
  c = mix(c, veil(c, 0.45 * (1.0 - smoothstep(0.60, 1.0, uPortal))), m);
  c = mix(c, vec3(1.0, 0.93, 0.96), line);
  o = vec4(c, 1.0) * uAlpha;
}`;

export const stoneProgram = (G, bounces = 2) => program(G, vert, frag(bounces), 'stone');

// how much light each kind of stone drinks (red, green, blue)
export const ABSORB = { clear: [0.10, 0.55, 0.28], rose: [0.22, 2.6, 1.15], garnet: [0.75, 6.5, 3.1] };
