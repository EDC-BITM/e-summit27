// The logo as a solid: thirteen pieces cut from the artwork's own outlines, long enough to reach
// back out of sight. The opening is one take. A light wakes in the valley of the first M, which
// from inside is a canyon; we chase it down, over the ridge and into the second. It bursts, and
// the blast throws us back out through the front of the letters. The rest of the name comes past
// the lens and lands around us. Then every tail slams flat, the artwork is there, and the light
// draws the line under it.
// Units here: a capital letter is 1 tall, (0, 0) is the middle of the artwork, y up, z toward the reader.
import { program, perspective, lookAt, mat4mul, clamp, mix, lin, smooth } from './mini.js';
import { mesh, track, TAIL } from './solid.js';
import { PARTS } from './logo-outline.js';

export const N = PARTS.length;
const [FLAG, E, S, U, M1, M1B, M2, M2B, I, T, AP, TWO, SEVEN] = PARTS.map((_, i) => i);
const FAR = 46, REST = 0.17;                       // how far back a letter reaches; how thick it stays

// the artwork itself, laid on the front of the solid. Each line of it can be held back.
// It is lit like the solid it lies on: a lamp above and to the left catches the upper edges, the magenta
// letters are the brightest thing in their own colour, and the city falls into shade right around them.
const artV = /* glsl */ `
uniform mat4 uVP; out vec2 vQ;
void main() { vQ = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 1.16 - 0.08; gl_Position = uVP * vec4((vQ.x * 1600.0 - 800.0) / 180.0, (182.0 - vQ.y * 364.0) / 180.0, 0.0, 1.0); }`;
const artF = /* glsl */ `
uniform sampler2D uT; uniform float uSweep, uLetters, uLine, uTag, uTop, uGlint; in vec2 vQ; out vec4 o;
float ink(vec2 q, float l) { vec2 k = step(vec2(0.0), q) * step(q, vec2(1.0)); return textureLod(uT, q, l).a * k.x * k.y; }
void main() {
  bool on = all(greaterThanEqual(vQ, vec2(0.0))) && all(lessThanEqual(vQ, vec2(1.0)));
  vec4 t = on ? texture(uT, vQ) : vec4(0.0); vec2 p = vQ * vec2(1600.0, 364.0);
  float lean = p.x + (p.y - 182.0) * 0.45, k;
  if (p.y > 286.0) k = p.x < 1094.0 ? smoothstep(3.0, -3.0, p.x - uLine) : smoothstep(12.0, -12.0, lean - mix(1090.0, 1700.0, uTag));
  else if (p.y < 60.0 && p.x > 210.0) k = smoothstep(12.0, -12.0, lean - mix(130.0, 480.0, uTop));
  else k = uLetters;
  float d = (vQ.x + (vQ.y - 0.5) * 0.10 - uSweep) / 0.075;
  t.rgb += t.a * exp(-d * d) * vec3(0.55, 0.30, 0.42);
  t.rgb *= 1.0 - 0.42 * exp(-pow((d - 2.3) / 1.5, 2.0));
  if (t.a > 0.0) {
    vec3 c = t.rgb / t.a; float m = smoothstep(0.10, 0.45, c.r - c.g) * step(c.g, 0.45);                       // the magenta parts of it
    c = mix(c, vec3(0.98, 0.03, 0.47) * (0.62 + 0.38 * smoothstep(0.30, 0.92, c.r)) + vec3(0.0, 0.10, 0.07) * smoothstep(250.0, 70.0, p.y), m * 0.80);
    vec2 px = vec2(1.0 / 1600.0, 1.0 / 364.0);
    float rim = clamp(t.a - ink(vQ + px * vec2(-2.6, -3.0), 0.0), 0.0, 1.0), low = clamp(t.a - ink(vQ + px * vec2(2.2, 2.8), 0.0), 0.0, 1.0);
    c = mix(c, vec3(1.0, 0.80, 0.90), rim * m * 0.95); c *= 1.0 - 0.34 * low * m;
    float g = (vQ.x + (vQ.y - 0.5) * 0.12 - uGlint) / 0.055; c += vec3(0.26, 0.20, 0.23) * exp(-g * g) * m;         // the lamp's own reflection: it slides as the solid turns
    t.rgb = min(c, 1.0) * t.a;
  }
  float shade = max(ink(vQ + vec2(0.0, -0.012), 4.0) * 0.55, max(ink(vQ, 5.3), ink(vQ, 6.2)) * 0.60);
  o = min(t, 1.0); o.a = max(o.a, shade * (1.0 - o.a)); o *= k;
}`;

/* ---------- the canyon ---------- */
// s is the distance in from the front of the letters. The way runs down the valley of the first M,
// over the ridge where the two meet, and on down the valley of the second.
const V1 = -0.723, V2 = 0.397, BURST = 1.34, SEAT = 40;
function canyon(s) {
  const k = smooth(s, 7.5, 17.5), hump = Math.pow(Math.sin(Math.PI * k), 2);
  return [mix(V1, V2, k) + 0.05 * Math.sin(s * 0.42) * (1 - hump), 0.31 + 0.50 * hump + 0.03 * Math.sin(s * 0.6), -s];
}
const ride = (t) => 0.9 + 0.8 * t + 27.5 * Math.pow(clamp(t / BURST), 2.5);              // the reader
const lead = (t) => mix(1.3, SEAT - ride(BURST), Math.pow(clamp((t - 0.12) / (BURST - 0.12)), 1.7)); // and the light, ahead

/* ---------- the opening, timed ---------- */
export const TIMES = { burst: BURST, out: 2.02, slam: 3.16, line: [3.30, 3.78], page: 3.36, end: 5.0 };
const HIT = { [I]: 2.20, [U]: 2.27, [T]: 2.36, [S]: 2.43, [AP]: 2.50, [E]: 2.57, [TWO]: 2.64, [FLAG]: 2.76, [SEVEN]: 2.72 };
const summit = [(964.1 - 800) / 180, (182 - 80) / 180];
const flight = track([
  [TIMES.out, summit[0], summit[1] + 0.02, -0.4], [2.22, 2.2, 1.25, 0.9], [2.46, 4.7, 0.75, 0.9], [2.66, 5.0, -0.5, -1.4],
  [2.84, 1.2, 0.35, -3.6], [3.00, -3.4, 0.95, -1.4], [3.14, -5.3, 0.35, 0.6], [3.24, -5.0, -0.60, 0.35], [TIMES.line[0], -4.40, -0.817, 0.03],
]);
function light(t) {
  if (t < TIMES.out) { const p = canyon(ride(Math.min(t, BURST)) + lead(Math.min(t, BURST))); p[1] -= 0.04; return p; }
  if (t < TIMES.line[0]) return flight(t);
  const k = lin(t, ...TIMES.line); return [mix(-4.40, 1.42, k * (2 - k) * 0.35 + k * 0.65), -0.817, 0.03];
}
const back = (u) => ride(BURST) * (1 - Math.pow(u, 0.72 + 0.4 * u));                    // thrown out, fast first
// how far the front of the blast is behind us: it closes in, then overtakes at the mouth
const blast = (t) => { const u = lin(t, BURST, TIMES.out); return t < BURST ? 99 : 9 - 6.6 * smooth(u, 0, 0.30) - 7.6 * Math.pow(lin(u, 0.40, 1), 1.4); };
// outside: eye x y z, target x y z, roll, field of view (degrees)
const shots = track([
  [1.78, 0.42, 0.42, 0.9, 0.36, 0.26, -8, 0.05, 98],
  [2.06, 0.62, 0.30, 2.6, 0.30, 0.20, -6, 0.16, 92],
  [2.36, 1.25, -0.62, 3.9, 0.35, 0.10, -3.2, 0.10, 82],
  [2.72, -1.70, -1.05, 5.7, -0.05, 0.10, -2.2, -0.13, 66],
  [3.10, -1.90, -0.30, 8.8, -0.15, 0.02, -0.8, -0.05, 46],
]);
const MID = PARTS.map(({ p }) => { let a = 9, b = -9, c = 9, d = -9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); c = Math.min(c, p[i + 1]); d = Math.max(d, p[i + 1]); } return [(a + b) / 2, (c + d) / 2]; });

export function createLogo3d(G, kit) {
  const { gl } = G, { solid, wake, head, rush, rushVa, count: COUNT, empty } = kit, body = mesh(G, PARTS);
  const art = program(G, artV, artF, 'logo art');
  const way = new Float32Array(9), part = new Float32Array(N * 4), spin = new Float32Array(N * 4), off = new Float32Array(N * 3), VP = new Float32Array(16), trail = new Float32Array((TAIL + 1) * 3);
  const set = (k, front, back, lit, heat) => { part[k * 4] = front; part[k * 4 + 1] = back; part[k * 4 + 2] = lit; part[k * 4 + 3] = heat; };
  const over = () => { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };

  // home: { x, y, c, D, aspect, fov }: where the artwork stands (scene units) and how big a capital is
  function camera(t, home) {
    const Df = home.D / home.c, ex = -home.x / home.c, ey = -home.y / home.c, last = [ex, ey, Df, ex, ey, 0, 0, (home.fov * 180) / Math.PI];
    const wide = Math.max(1, 1.45 / home.aspect);                        // a narrow screen stands further back
    let s = null;
    if (t < 2.02) {
      // in: chasing the light. out: thrown back the way we came, faster than we went in
      const deep = ride(Math.min(t, BURST)), u = lin(t, BURST + 0.05, 2.02), sIn = t < BURST ? deep : back(u);
      const a = canyon(sIn), l = t < BURST ? canyon(sIn + 1.6 + lead(t) * 0.35) : canyon(sIn + 6), b = canyon(sIn + 0.8);
      const jolt = t < BURST ? 0 : Math.exp(-(t - BURST) * 7) * 0.05;
      const k = smooth(t, BURST - 0.02, BURST + 0.16);
      s = [a[0] + jolt * Math.sin(t * 90), a[1] + 0.04 + jolt * Math.cos(t * 77), a[2], l[0], l[1] - 0.05, l[2], (a[0] - b[0]) * 1.5 + 0.10 * Math.sin(t * 2.4) * (1 - k), mix(mix(70, 88, Math.pow(lin(t, 0, BURST), 2)), 104, k)];
      const j = smooth(t, 1.74, 2.02); if (j > 0) { const n = shots(t); s = s.map((v, i) => mix(v, n[i], j)); }
    } else s = shots(t);
    const home1 = lin(t, 2.80, 3.86), k = home1 >= 1 ? 1 : 1 - Math.pow(1 - smooth(home1), 2.2);
    if (t > TIMES.slam && t < TIMES.slam + 0.4) { const q = Math.exp(-(t - TIMES.slam) * 11) * 0.09; s[0] += q * Math.sin(t * 95); s[1] += q * Math.cos(t * 83); s[6] += q * 0.10 * Math.sin(t * 70); }
    if (wide > 1.01 && t > 1.8) { const w = mix(1, wide, smooth(t, 1.8, 2.5)); for (let i = 0; i < 3; i++) s[i] = s[i + 3] + (s[i] - s[i + 3]) * (1 + (w - 1) * 0.50); s[7] = Math.min(104, s[7] * (1 + (w - 1) * 0.10)); }
    return last.map((v, i) => mix(s[i], v, k));
  }
  return {
    first: [art], times: TIMES, light,
    // t: seconds into the opening, or Infinity once it is over. deep: how far the letters reach back again on the way out.
    draw({ t, home, view, tex, turn, tilt = [0, 0], slide = [0, 0, 0], deep = 0, run = 0, sweep = 9 }) {
      const playing = t < TIMES.end, slam = TIMES.slam;
      const cam = playing ? camera(t, home) : [-home.x / home.c, -home.y / home.c, home.D / home.c, -home.x / home.c, -home.y / home.c, 0, 0, (home.fov * 180) / Math.PI];
      const eye = cam.slice(0, 3), at = cam.slice(3, 6), roll = cam[6];
      const P = perspective((cam[7] * Math.PI) / 180, home.aspect, 0.04, 140), V = lookAt(eye, at, [Math.sin(roll), Math.cos(roll), 0]);
      mat4mul(VP, P, V);
      if (tilt[0] || tilt[1]) {                               // the pointer turns the solid about its own middle
        const [a, b] = tilt, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
        const Rm = [ca, sa * sb, -sa * cb, 0, 0, cb, sb, 0, sa, -ca * sb, ca * cb, 0, ...slide, 1];
        mat4mul(VP, new Float32Array(VP), Rm);
      }
      const flat = playing ? smooth(t, slam + 0.02, slam + 0.30) : 1;
      const rest = -REST - deep;
      spin.fill(0); off.fill(0);
      for (let k = 0; k < N; k++) {
        const mid = k >= M1 && k <= M2B;
        if (!playing) { set(k, 0, rest, 1, (k * 0.37) % 1); continue; }
        const tail = slam - 0.13 + Math.abs(k - 5.5) * 0.010, b = lin(t, tail, tail + 0.13), back = b * b;
        const kick = b >= 1 ? Math.exp(-(t - tail - 0.13) * 12) * Math.sin((t - tail - 0.13) * 30) * 0.20 : 0;
        const flash = b >= 1 ? 1 + 0.9 * Math.exp(-(t - tail - 0.13) * 9) : 0;                       // every face goes white as its tail comes home
        if (mid) { const w = t > TIMES.out - 0.03 ? 1 + Math.exp(-(t - TIMES.out + 0.03) * 6) : 0; set(k, kick, mix(-FAR, rest, back), 1, Math.max(w, flash)); continue; }
        // the rest of the name flies in past the reader, turning, and stops dead
        const h = lin(t, HIT[k] - 0.42, HIT[k]), after = t - HIT[k];
        if (h <= 0) { set(k, 0, 0, 0, 0); off[k * 3 + 2] = 400; continue; }
        const far = Math.pow(1 - h, 1.25), side = k > M2B ? 1 : -1, ring = after > 0 ? Math.exp(-after * 15) * Math.sin(after * 38) * 0.22 : 0;
        off[k * 3] = side * far * 1.1; off[k * 3 + 1] = (k % 2 ? 0.9 : -0.7) * far; off[k * 3 + 2] = far * 13 - ring;
        spin.set([...MID[k], (k % 2 ? 1 : -1) * far * 1.9, side * far * 2.3], k * 4);
        const reach = after <= 0 ? -0.30 : mix(-0.30, -FAR, Math.pow(lin(after, 0, 0.34), 2));      // and its depth shoots away behind it
        set(k, kick, mix(reach, rest, back), 1, Math.max(after > 0 ? 1 + 0.9 * Math.exp(-after * 8) : 1, flash));
      }
      const L = playing ? light(t) : [0, 0, 9], inside = playing ? 1 - smooth(t, 1.86, 2.10) : 0, hot = t - BURST;
      const seen = t < BURST + 0.02 || t > TIMES.out ? 1 : 0;
      const on = playing ? smooth(t, 0.05, 0.30) * seen * (1 - smooth(t, TIMES.line[1], TIMES.line[1] + 0.22)) : 0;
      const strength = on * (t < TIMES.out ? mix(0.10, 1.5, smooth(t, 0.1, BURST)) : mix(0.9, 0.5, smooth(t, 2.9, 3.2)));

      if (inside > 0) { const s0 = -eye[2] - 0.4, s1 = -L[2]; for (let i = 0; i < 3; i++) { const p = canyon(mix(s0, s1, i / 2)); if (i === 1) { const a = canyon(s0), b = canyon(s1); p[0] = 2 * p[0] - (a[0] + b[0]) / 2; p[1] = 2 * p[1] - (a[1] + b[1]) / 2; } p[1] -= 0.10; way.set(p, i * 3); } }
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.CULL_FACE); over();
      solid.use({ uVP: VP, uPart: part, uOff: off, uSpin: spin, uWave: [eye[2] - blast(t), playing ? smooth(t, BURST, BURST + 0.06) * (1 - smooth(t, TIMES.out + 0.05, TIMES.out + 0.45)) * 1.25 : 0], uWay: way, uSun: [...canyon(SEAT), hot > 0 ? Math.exp(-hot * 4.2) * 1.5 : 0], uBars: playing ? smooth(t, 0.30, 0.85) * 1.15 : 0, uIn: inside, uBev: playing ? 0.026 * (1 - flat) : 0, uT: tex, uFace: [0, 0, 0, 0], uEye: eye, uSpark: [...L, strength], uTurn: turn, uFlat: flat, uTime: playing ? t : run, uPulse: playing ? smooth(t, 0.5, 1.1) * (1 - flat) : clamp(deep / 6), uFade: playing ? FAR : 3.2 + deep * 1.1 });
      gl.bindVertexArray(body.va);
      const n = flat >= 1 ? body.walls : body.count;
      gl.drawArrays(gl.TRIANGLES, 0, n);
      gl.disable(gl.CULL_FACE); gl.depthMask(false);

      if (playing) {
        gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
        const px1 = view[1] / 900, rk = smooth(t, 0.55, 1.2) * (1 - smooth(t, slam - 0.25, slam));
        if (rk > 0.01) { rush.use({ uVP: VP, uView: view, uTime: t * 1.15, uLen: 3.4, uWide: 1.7 * px1, uK: rk * 0.85 }); gl.bindVertexArray(rushVa.va); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, COUNT); }
        if (on > 0) {
          const sL = -L[2], sE = -eye[2] + 0.7;
          for (let i = 0; i <= TAIL; i++) trail.set(t < TIMES.out ? ((p) => { p[1] -= 0.04; return p; })(canyon(mix(sL, Math.max(sE, sL - 7), i / TAIL))) : light(Math.max(t < TIMES.out ? 0.05 : TIMES.out, t - (i / TAIL) * 0.42)), i * 3);
          gl.bindVertexArray(empty);
          wake.use({ uVP: VP, uView: view, uTr: trail, uWide: 13 * px1, uK: on }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, (TAIL + 1) * 2);
          const w = VP[3] * L[0] + VP[7] * L[1] + VP[11] * L[2] + VP[15];
          head.use({ uVP: VP, uView: view, uAt: L, uSize: clamp(70 / Math.max(w, 0.3), 26, 110) * px1 * 1.5, uK: on, uSoft: 0 }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        if (hot > 0 && hot < 0.60) { gl.bindVertexArray(empty); head.use({ uVP: VP, uView: view, uAt: canyon(SEAT), uSize: px1 * (260 + 5200 * Math.pow(hot / 0.6, 0.55)), uK: Math.min(1, hot / 0.03) * Math.exp(-hot * 5.2) * 1.25 * (1 - lin(hot, 0.3, 0.6)), uSoft: 1 }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
      }
      gl.disable(gl.DEPTH_TEST); gl.depthMask(true); over();
      const line = playing ? lin(t, ...TIMES.line) : 1;
      if (!playing || t > slam) {
        art.use({ uVP: VP, uT: tex, uSweep: sweep, uGlint: 0.5 + tilt[0] * 1.9, uLetters: flat, uLine: playing ? (line >= 1 ? 1100 : 800 + light(t)[0] * 180) : 1100, uTag: playing ? smooth(t, 3.92, 4.35) : 1, uTop: playing ? smooth(t, 3.72, 4.1) : 1 });
        gl.bindVertexArray(empty); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.disable(gl.BLEND);
    },
  };
}
