// Letters and numerals as solids of cut glass, and the light that travels among them. The logo
// (logo3d.js) and the three days (days.js) are both made of this.
import { program, vao, rng } from './mini.js';
import { STUDIO } from './crystal.js';

const MAX = 13;                                    // pieces in one drawing

/* ---------- mesh ---------- */
// parts: { p: outline points, t: triangles of the face, n: points in each ring, if there is a hole }
export function mesh(G, parts) {
  const walls = [], caps = [];
  const put = (L, x, y, mx, my, nx, ny, s, part, kind) => L.push([x, y, mx, my, nx, ny, s, part, kind]);
  parts.forEach(({ p, t, n: rings = [p.length / 2] }, k) => {
    let first = 0, n = 0; const inward = [];
    const P = (i) => { const j = (first + ((i + n) % n)) * 2; return [p[j], p[j + 1]]; };
    const nor = (i) => { const a = P(i), b = P(i + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; };
    // the point moved inward by 1, along the corner
    const inw = (i) => { const a = nor(i - 1), b = nor(i), d = 1 + a[0] * b[0] + a[1] * b[1]; const m = Math.min(1 / Math.max(d, 0.2), 2.6); return [-(a[0] + b[0]) * m, -(a[1] + b[1]) * m]; };
    const soft = (i, own) => { const a = nor(i - 1), b = nor(i); if (a[0] * b[0] + a[1] * b[1] < 0.86) return own; const l = Math.hypot(a[0] + b[0], a[1] + b[1]); return [(a[0] + b[0]) / l, (a[1] + b[1]) / l]; };
    for (n of rings) {
    let s = 0;
    for (let i = 0; i < n; i++) {
      inward.push(inw(i));
      const a = P(i), b = P(i + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]), own = nor(i), na = soft(i, own), nb = soft(i + 1, own), ma = inw(i), mb = inw(i + 1);
      const quad = (L, k0, k1) => {
        const v = [[a, ma, na, s, k0], [b, mb, nb, s + l, k0], [b, mb, nb, s + l, k1], [a, ma, na, s, k1]];
        for (const j of [0, 3, 2, 0, 2, 1]) { const q = v[j]; put(L, ...q[0], ...q[1], ...q[2], q[3], k, q[4]); }
      };
      quad(walls, 3, 4); quad(caps, 1, 2);
      s += l;
    }
    first += n;
    }
    for (const i of t) put(caps, p[i * 2], p[i * 2 + 1], ...inward[i], 0, 0, 0, k, 0);
  });
  const all = [...walls, ...caps], pick = (f, n) => new Float32Array(all.flatMap((v) => v.slice(f, f + n)));
  return { ...vao(G, [[0, pick(0, 4), 4], [1, pick(4, 4), 4], [2, pick(8, 1), 1]]), walls: walls.length, count: all.length };
}

const vert = /* glsl */ `
layout(location=0) in vec4 aP;          // outline point, and the way inward from it
layout(location=1) in vec4 aN;          // side normal, distance round the outline, which piece
layout(location=2) in float aK;         // 0 face, 1 and 2 the bevel, 3 and 4 front and back of the side
uniform mat4 uVP;
uniform vec4 uPart[${MAX}];               // front, back, lit, heat
uniform vec3 uOff[${MAX}];
uniform vec4 uSpin[${MAX}];             // middle of the letter, then its turn about the x and y axes
uniform float uBev;
out vec3 vP, vN; out vec2 vUv, vS; flat out vec2 vL; flat out float vK;
void main() {
  int k = int(aN.w + 0.5);
  vec4 q = uPart[k];
  bool top = aK < 1.5;
  vec2 xy = aP.xy + (top ? aP.zw * uBev : vec2(0.0));
  float z = aK > 3.5 ? q.y : top ? q.x : q.x - uBev;
  vP = vec3(xy, z);
  vN = aK < 0.5 ? vec3(0.0, 0.0, 1.0) : aK < 2.5 ? normalize(vec3(aN.xy, 1.0)) : vec3(aN.xy, 0.0);
  vec4 r = uSpin[k];
  if (r.z != 0.0 || r.w != 0.0) {
    float cx = cos(r.z), sx = sin(r.z), cy = cos(r.w), sy = sin(r.w);
    mat3 R = mat3(cy, 0.0, -sy, 0.0, 1.0, 0.0, sy, 0.0, cy) * mat3(1.0, 0.0, 0.0, 0.0, cx, sx, 0.0, -sx, cx);
    vec3 c = vec3(r.xy, q.x); vP = R * (vP - c) + c; vN = R * vN;
  }
  vP += uOff[k];
  vec2 a = aP.xy + aP.zw * (aK < 0.5 ? 0.0 : 0.035);
  vUv = vec2(a.x * 180.0 + 800.0, 182.0 - a.y * 180.0) / vec2(1600.0, 364.0);
  vS = vec2(aN.z, q.x - z);
  vL = q.zw; vK = aK < 0.5 ? 0.0 : aK < 2.5 ? 1.0 : 2.0;
  gl_Position = uVP * vec4(vP, 1.0);
}`;

const frag = /* glsl */ `
uniform sampler2D uT;
uniform vec3 uEye; uniform vec4 uSpark;     // where the light is, and how strong
uniform vec2 uTurn, uWave; uniform vec3 uWay[3]; uniform float uFlat, uTime, uFade, uPulse, uIn, uBars; uniform vec4 uSun, uFace;
in vec3 vP, vN; in vec2 vUv, vS; flat in vec2 vL; flat in float vK;
out vec4 o;
${STUDIO}
vec2 h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
void main() {
  vec4 t = texture(uT, vUv);
  vec3 art = mix(t.rgb / max(t.a, 0.25), uFace.rgb, uFace.a);
  if (uFlat > 0.999 && vK < 0.5) { o = vec4(art, 1.0); return; }
  vec3 V = vP - uEye; float far = length(V); V /= far;
  vec3 Nn = normalize(vN);
  float chip = 0.5, seam = 0.0;
  if (vK > 1.5) {
    // the sides are hewn, not turned: flat chips, each leaning its own way, so lamps break up along them
    vec2 g = vS * vec2(6.5, 0.72), c = floor(g), f = fract(g), id = c; float a = 9.0, b = 9.0;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 k = vec2(x, y), r = k + h2(c + k) - f; float d = dot(r, r);
      if (d < a) { b = a; a = d; id = c + k; } else if (d < b) b = d;
    }
    vec2 r = h2(id + 7.7); chip = r.x;
    float near = 1.0 - smoothstep(6.0, 26.0, far);
    float w = max(fwidth(g.x) + fwidth(g.y), 1e-3);
    seam = (1.0 - smoothstep(0.0, 0.02 + w, sqrt(b) - sqrt(a))) * near;
    vec3 T = normalize(cross(Nn, vec3(0.0, 0.0, 1.0)));
    Nn = normalize(Nn + (T * (r.x - 0.5) + vec3(0.0, 0.0, r.y - 0.5)) * mix(0.62, 0.50, uIn) * (0.25 + 0.75 * near));
  }
  float nv = clamp(-dot(V, Nn), 0.0, 1.0), F = 0.05 + 0.95 * pow(1.0 - nv, 5.0);
  vec3 env = studio(reflect(V, Nn));
  float e = dot(env, vec3(0.34, 0.46, 0.20));
  // the travelling light: it falls on faces, and its reflection slides along them
  vec3 l = uSpark.xyz - vP; float d2 = dot(l, l); l *= inversesqrt(d2);
  float fall = uSpark.w / (0.10 + d2 * 1.5);
  float hit = fall * (0.20 + 0.80 * max(dot(Nn, l), 0.0)), spec = pow(max(dot(reflect(V, Nn), l), 0.0), 26.0) * uSpark.w / (0.5 + d2 * 0.35);
  float lit = vL.x;
  // the blast: a front of light that runs along the walls and trails off behind
  float wz = uWave.x - vP.z, wave = uWave.y * (wz > 0.0 ? exp(-wz * 0.16) : exp(wz * 2.2));
  vec3 c; float al = 1.0;
  if (vK > 1.5) {
    float d = vS.y, body = mix(exp(-d * 0.16), exp(-far * 0.30), uIn);
    float x = lit * (0.10 + 0.34 * body) * (0.55 + 0.75 * chip) + e * (0.20 + 0.9 * F) * (0.35 + 0.65 * lit) * mix(1.0, exp(-far * 0.13), uIn) + hit * 0.50 + min(spec, 1.0) * 0.8 + wave * (0.35 + 0.65 * chip);
    // light runs down the letters toward the reader
    float k = fract(d * 0.045 + uTime * 0.95 + vL.y); k = smoothstep(0.90, 0.995, k) * (1.0 - smoothstep(0.995, 1.0, k));
    x += k * uPulse * lit * 0.55 * exp(-d * 0.03);
    if (uIn > 0.0) {
      vec3 R = reflect(V, Nn);
      // bars of light hang over the canyon; the facets catch them as they go by, each at its own angle
      float up = (2.0 - vP.y) / max(R.y, 0.04); vec2 q = vP.xz + R.xz * up; float zz = q.y / 3.6, fw = fwidth(zz) + 0.02;
      float bar = abs(fract(zz) - 0.5); bar = 1.0 - smoothstep(0.055, 0.055 + fw, bar);
      bar = mix(bar, 0.11, smoothstep(0.4, 1.4, fw)) * smoothstep(0.02, 0.16, R.y) * (1.0 - smoothstep(1.6, 3.4, abs(q.x + 0.16)));
      // the light leaves a bright thread along the valley floor
      float th = clamp((uWay[0].z - vP.z) / (uWay[0].z - uWay[2].z), 0.0, 1.0); vec2 w = mix(mix(uWay[0].xy, uWay[1].xy, th), mix(uWay[1].xy, uWay[2].xy, th), th) - vP.xy;
      float thread = 0.0052 / (0.006 + dot(w, w)) * step(uSpark.z, vP.z + 0.2) * min(uSpark.w * 1.6, 1.0);
      float g = (0.030 + 0.085 * chip) * exp(-far * 0.10) + bar * uBars * (0.10 + 0.90 * F) * exp(-far * 0.045) + thread * (0.5 + 0.5 * chip) + hit * 0.55 + min(spec, 1.0) * 0.7 + wave * (0.30 + 0.70 * chip);
      vec3 sd = normalize(uSun.xyz - vP);                                       // and the burst, seen in every facet that faces it
      g += uSun.w * (pow(max(dot(R, sd), 0.0), 10.0) * (0.25 + 0.75 * F) + 0.10 * chip * max(dot(Nn, sd) + 0.35, 0.0));
      g += seam * (0.05 + thread * 0.4) * exp(-far * 0.3);
      x = mix(x, g, uIn); seam *= 1.0 - uIn;
    }
    x *= 1.0 - 0.45 * seam * (1.0 - clamp(hit, 0.0, 1.0)); x += seam * hit * 0.22;
    x *= mix(1.0, 0.62, uFlat * (1.0 - uPulse)) * mix(1.0, 0.66, uFace.a * (1.0 - uIn));        // the sides of a numeral stand in shade, so its face reads first
    c = logoRamp(clamp(x, 0.0, 1.0));
    float near = hit * 0.55 + min(spec, 1.0) * 0.9; near = clamp(near, 0.0, 1.0);
    // near the idea, the glass takes its colour. A numeral goes there by way of rose: magenta mixed straight into gold is orange
    if (uFace.a > 0.5) { near = smoothstep(0.45, 1.0, near); c = mix(mix(c, vec3(1.0, 0.70, 0.84), smoothstep(0.0, 0.6, near)), vec3(1.0, 0.90, 0.52), smoothstep(0.55, 1.0, near) * 0.9); }
    else c = mix(c, goldRamp(clamp(x, 0.0, 1.0)), min(near, 0.85));
    al = 1.0 - smoothstep(uFade * 0.35, uFade, d * (1.0 - uIn));
  } else {
    float edge = vK > 0.5 ? 1.0 : 0.0;
    if (uFace.a > 0.5 && vK < 0.5) {
      vec2 g = vP.xy * 2.6, c0 = floor(g), f = fract(g), id = c0; float a = 9.0, b = 9.0;
      for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 k = vec2(x, y), r = k + h2(c0 + k + 3.1) - f; float d = dot(r, r); if (d < a) { b = a; a = d; id = c0 + k; } else if (d < b) b = d; }
      vec2 r = h2(id + 5.3) - 0.5; Nn = normalize(vec3(r * 0.30, 1.0));
      float w = fwidth(g.x) + 0.004; seam = 1.0 - smoothstep(0.0, 0.010 + w, sqrt(b) - sqrt(a));
      float k = clamp(0.50 + dot(r, vec2(0.75, 0.95)) + 0.30 * vP.y, 0.0, 1.0);
      art = mix(mix(vec3(0.50, 0.024, 0.240), vec3(0.955, 0.075, 0.490), smoothstep(0.0, 0.72, k)), vec3(1.0, 0.44, 0.69), 0.75 * smoothstep(0.72, 1.0, k));
      art = mix(art, vec3(1.0, 0.66, 0.82), seam * 0.6); hit *= 0.5; spec *= 0.5;
    }
    c = art * lit * (0.62 + 0.38 * max(dot(Nn, normalize(vec3(-0.35, 0.55, 0.75))), 0.0));
    c += logoRamp(clamp(e * (0.12 + F) + hit * 0.42 + spec * 0.8 + edge * (e * 0.5 + 0.10 * lit), 0.0, 1.0)) * (0.55 + 0.45 * edge);
    if (uFace.a > 0.5) { float g = exp(-d2 * 70.0); c = mix(mix(c, vec3(1.0, 0.70, 0.84), g * 0.6), vec3(1.0, 0.90, 0.52), g * g * 0.9); }      // where the light cuts: rose, then gold
    c = mix(c, vec3(1.0, 0.95, 0.97), clamp(vL.y - 1.0, 0.0, 1.0));             // struck, it is white hot and cools
    c = mix(c, art, uFlat);
  }
  o = vec4(min(c, 1.0), 1.0) * al;
}`;

// lines that keep one width on screen however they turn: the light's wake, and the rush past it
const LINE = /* glsl */ `
uniform mat4 uVP; uniform vec2 uView;
vec4 line(vec3 a, vec3 b, float along, float side, float w) {
  vec4 A = uVP * vec4(a, 1.0), B = uVP * vec4(b, 1.0);
  if (A.w < 0.06 || B.w < 0.06) return vec4(2.0, 2.0, 2.0, 1.0);
  vec2 d = (B.xy / B.w - A.xy / A.w) * uView; d = length(d) < 1e-3 ? vec2(1.0, 0.0) : normalize(d);
  vec4 P = along < 0.5 ? A : B;
  P.xy += vec2(-d.y, d.x) * side * w / uView * P.w;
  return P;
}`;
export const TAIL = 56;
const wakeV = LINE + /* glsl */ `
uniform vec3 uTr[${TAIL + 1}]; uniform float uWide;
out float vA, vX;
void main() {
  int i = gl_VertexID >> 1; float s = float(gl_VertexID & 1) * 2.0 - 1.0;
  int j = min(i, ${TAIL} - 1); float k = float(i) / ${TAIL}.0;
  vA = 1.0 - k; vX = s;
  gl_Position = line(uTr[j], uTr[j + 1], float(i - j), s, uWide * (0.30 + 0.70 * vA));
}`;
const wakeF = /* glsl */ `
uniform float uK; in float vA, vX; out vec4 o;
void main() { float a = vX * vX, core = exp(-a * 34.0), soft = exp(-a * 5.0) * 0.20; a = min((core + soft) * pow(vA, 1.6) * uK, 1.0); o = vec4(mix(vec3(1.0, 0.79, 0.17), vec3(1.0, 0.90, 0.48), core * vA) * a, a); }`;
const headV = /* glsl */ `
uniform mat4 uVP; uniform vec2 uView; uniform vec3 uAt; uniform float uSize; out vec2 vQ;
void main() { vQ = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; vec4 p = uVP * vec4(uAt, 1.0); if (p.w < 0.06) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } p.xy += vQ * uSize / uView * p.w; p.z -= 0.002 * p.w; gl_Position = p; }`;
// the idea's light: pale gold at full strength. As it goes it cools through pale pink to the logo's magenta, never through orange
const headF = /* glsl */ `
uniform float uK, uSoft; in vec2 vQ; out vec4 o;
void main() {
  float r = length(vQ), core = 1.0 - smoothstep(0.10 - 0.10 * uSoft, 0.16 + 0.30 * uSoft, r), soft = pow(max(1.0 - r, 0.0), 3.2) * 0.55;
  vec3 pale = vec3(1.0, 0.74, 0.87), mag = vec3(0.92, 0.04, 0.42), c = uK > 0.5 ? mix(pale, vec3(1.0, 0.95, 0.72), clamp(uK * 2.0 - 1.0, 0.0, 1.0)) : mix(mag, pale, uK * 2.0);
  o = vec4((c * core + mix(mag, vec3(1.0, 0.85, 0.30), smoothstep(0.45, 0.85, uK)) * soft) * uK, min((core + soft) * uK, 1.0));
}`;
const rushV = LINE + /* glsl */ `
layout(location=0) in vec4 aS;           // angle, radius, depth, speed
uniform float uTime, uLen, uWide; out float vA, vX;
void main() {
  float e = float(gl_VertexID >> 1), s = float(gl_VertexID & 1) * 2.0 - 1.0;
  float z = fract(aS.z + uTime * aS.w) * 62.0 - 50.0;
  vec3 a = vec3(cos(aS.x) * aS.y * 1.5, sin(aS.x) * aS.y, z);
  vA = e * smoothstep(-50.0, -20.0, z) * (1.0 - smoothstep(6.0, 12.0, z)); vX = s;
  gl_Position = line(a - vec3(0.0, 0.0, uLen * (0.6 + aS.w)), a, e, s, uWide);
}`;
const rushF = /* glsl */ `
uniform float uK; in float vA, vX; out vec4 o;
void main() { o = vec4(mix(vec3(0.70, 0.07, 0.34), vec3(1.0, 0.90, 0.95), vA * vA) * vA * exp(-vX * vX * 3.0) * uK, 0.0); }`;

/* ---------- time ---------- */
// a smooth line through [time, value...] keys: no key is a stop unless two of them agree
export function track(keys) {
  const n = keys.length, m = keys[0].length - 1;
  const slope = keys.map((k, i) => { const a = keys[Math.max(0, i - 1)], b = keys[Math.min(n - 1, i + 1)], out = []; for (let j = 1; j <= m; j++) out.push(i === 0 || i === n - 1 ? 0 : (b[j] - a[j]) / (b[0] - a[0])); return out; });
  return (t) => {
    if (t <= keys[0][0]) return keys[0].slice(1); if (t >= keys[n - 1][0]) return keys[n - 1].slice(1);
    let i = 0; while (keys[i + 1][0] < t) i++;
    const a = keys[i], b = keys[i + 1], h = b[0] - a[0], s = (t - a[0]) / h, s2 = s * s, s3 = s2 * s, out = [];
    for (let j = 1; j <= m; j++) out.push((2 * s3 - 3 * s2 + 1) * a[j] + (s3 - 2 * s2 + s) * h * slope[i][j - 1] + (3 * s2 - 2 * s3) * b[j] + (s3 - s2) * h * slope[i + 1][j - 1]);
    return out;
  };
}


export function createSolid(G, { small = false } = {}) {
  const solid = program(G, vert, frag, 'solid'), wake = program(G, wakeV, wakeF, 'wake'), head = program(G, headV, headF, 'light'), rush = program(G, rushV, rushF, 'rush');
  const r = rng(27), count = small ? 150 : 320, seeds = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) seeds.set([r() * Math.PI * 2, 2.2 + Math.pow(r(), 0.7) * 9, r(), 0.45 + r() * 0.75], i * 4);
  return { solid, wake, head, rush, rushVa: vao(G, [[0, seeds, 4, 1]]), count, empty: G.gl.createVertexArray(), programs: [solid, wake, head, rush] };
}
