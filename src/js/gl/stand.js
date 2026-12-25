// The stand: a full hall where everybody holds up one card, and the cards together make the picture.
// Before the speakers a wave runs through the rows, everyone turns their card over, and the next photograph is there.
// Before the form the picture has a gap in it: one empty seat, with a card on it. We go to that seat,
// and the card comes off it and becomes the form.
// Units are metres. The rows curve round the reader and climb away; y is up, the people face +z.
import { program, perspective, lookAt, mat4mul, clamp, mix, lin, smooth, smoother, rng } from './mini.js';

const PITCH = 0.62, ROW = 0.92, R0 = 30, ROWS = 37, HW = 0.292, HH = 0.262, CARD_Y = 1.17, CARD_Z = 0.34, FL = 12;
const rowY = (r) => 0.38 * r + 0.006 * r * r;
const HOME = { eye: [0, 9.2, 25.6], at: [0, 8.36, 0], fov: 26.4 };
const EDGE = 1.05;                                          // the photograph reaches a little past the screen, so the camera can drift
// how each wave crosses the picture: x, y run -1..1 over the screen, near is 1 beside the first camera and 0 at the far end
const SWEEP = {
  toward: (x, y, near) => near, across: (x, y) => (x * 0.5 + 0.5) * 0.78 + (y * 0.5 + 0.5) * 0.22,
  seat: (x, y, near, s) => Math.min(1, s.far / 26), out: (x, y) => Math.min(1, Math.hypot(x * 0.82, y * 0.62)), up: (x, y) => 0.5 + y * 0.42 + Math.abs(x) * 0.08,
};
const SHOWS = {
  a: { pics: [-1, 0, 1, 2, -1], waves: [['toward', 0.10, 0.34, 0.16], ['across', 0.46, 0.58, 0.22], ['out', 0.68, 0.80, 0.24], ['up', 0.90, 1.03, 0.30]] },
  b: { pics: [-1, 3, -1], waves: [['out', 0.02, 0.22, 0.24], ['seat', 0.56, 0.84, 0.22]] },
};

const LIGHT = /* glsl */ `
uniform vec3 uEye, uSeat, uAxis, uSweepA[3], uSweepC[3]; uniform vec4 uSweepP[3], uVeil; uniform vec2 uBar; uniform float uHouse, uSpot, uFade;
const vec3 KEY = vec3(-0.336, 0.529, 0.779), GOLD = vec3(1.0, 0.66, 0.16);
// one warm lamp finds the empty seat
float lamp(vec3 p) { vec3 d = p - uSeat; float t = dot(d, uAxis); vec3 q = d - uAxis * t; return exp(-pow(dot(q, q) * 2.3, 1.5)) * uSpot; }
// and before the picture is there, three stage lamps wander over the rows
vec3 sweep(vec3 p) { vec3 c = vec3(0.0); for (int i = 0; i < 3; i++) { vec3 d = p - uSweepP[i].xyz, q = d - uSweepA[i] * dot(d, uSweepA[i]); float r = dot(q, q) * 0.075; c += uSweepC[i] * exp(-r * r) * uSweepP[i].w; } return c; }
// the page's own ground shows through at the top and foot of the section
float veil() { return uFade * smoothstep(uVeil.x, uVeil.y, gl_FragCoord.y) * (1.0 - smoothstep(uVeil.z, uVeil.w, gl_FragCoord.y)); }
vec4 leave(vec3 c, vec3 p) { float f = 1.0 - exp(-max(distance(p, uEye) - 6.0, 0.0) * 0.0075); c = mix(c, vec3(0.060, 0.0030, 0.020) * (0.35 + 0.65 * uHouse), f); float m = veil(); return vec4(sqrt(max(c, 0.0)) * m * mix(0.30, 1.0, smoothstep(uBar.x, uBar.y, gl_FragCoord.y)), m); }`;
const INST = /* glsl */ `
layout(location=3) in vec4 iA; layout(location=4) in vec4 iB; layout(location=5) in vec4 iC;
uniform mat4 uVP; uniform float uT;
vec3 turnY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }`;

const PEOPLE_V = /* glsl */ `
layout(location=0) in vec3 aP; layout(location=1) in float aM; layout(location=2) in vec3 aN;
${INST}
uniform vec3 uTop[6]; out vec3 vP, vN, vC, vO; out float vK;
void main() {
  vec3 p = aP * (32767.0 / 12000.0); vO = p; float up = p.y * p.y;
  p.x += sin(uT * 0.9 + iB.x * 50.0) * 0.006 * up; p.y += iB.z * smoothstep(0.2, 0.7, p.y);
  vP = turnY(p, iA.w) + iA.xyz; vN = turnY(aN, iA.w); vK = aM; float s = fract(iB.x * 7.31);
  vC = aM < 0.5 ? uTop[int(s * 5.999)] : aM < 1.5 ? vec3(0.020, 0.010, 0.016) : aM < 2.5 ? vec3(0.050, 0.030, 0.034) : aM < 3.5 ? mix(vec3(0.24, 0.105, 0.066), vec3(0.50, 0.27, 0.18), fract(iB.x * 13.7)) : aM < 4.5 ? vec3(0.014, 0.007, 0.008) : aM < 5.5 ? vec3(0.255, 0.006, 0.040) : aM < 6.5 ? vec3(0.060, 0.012, 0.018) : vec3(0.026, 0.004, 0.011);
  gl_Position = uVP * vec4(vP, 1.0);
}`;
const PEOPLE_F = /* glsl */ `
in vec3 vP, vN, vC, vO; in float vK; out vec4 o; uniform vec4 uNote; uniform mat3 uNoteR;
${LIGHT}
void main() {
  vec3 N = normalize(vN + 1e-5), V = normalize(uEye - vP); float fine = 1.0 - smoothstep(0.002, 0.010, length(fwidth(vO))), cloth = step(4.5, vK) * step(vK, 5.5);
  // the seats are padded in upright channels; clothes fall in folds
  float ch = vO.x * 82.0; N = normalize(N + fine * (cloth * vec3(-cos(ch) * abs(cos(ch)) * 0.42, 0.0, 0.0) + step(vK, 1.5) * vec3(0.10, 0.22, 0.10) * cos(vO.y * 38.0 + 2.4 * sin(vO.x * 13.0) + 1.8 * sin(vO.z * 19.0))));
  float nv = clamp(dot(N, V), 0.0, 1.0), hair = step(3.5, vK) * step(vK, 4.5), floorK = step(6.5, vK), seat = step(4.5, vK) * step(vK, 5.5);
  // whoever sits in front keeps the light off the legs of the next one
  float open = floorK > 0.5 ? 0.35 : mix(0.10, 1.0, smoothstep(0.30, 1.02, vO.y));
  float strand = 1.0 + hair * 0.55 * sin(atan(vO.x, vO.z + 0.06) * 46.0 + vO.y * 30.0);
  vec3 c = vC * (vec3(1.0, 0.60, 0.72) * max(dot(N, KEY) * 0.75 + 0.25, 0.0) * 0.95 + vec3(0.30, 0.012, 0.10) * (0.5 + 0.5 * N.y)) * open * (0.22 + 0.78 * uHouse);
  c += vec3(0.62, 0.030, 0.20) * pow(1.0 - nv, 3.0) * smoothstep(0.0, 0.9, N.y + 0.25) * 0.42 * open * strand * (0.35 + 0.65 * uHouse);
  c += vec3(1.0, 0.72, 0.82) * hair * pow(max(dot(N, normalize(KEY + V)), 0.0), 22.0) * 0.10 * strand * open * uHouse;
  c += sweep(vP) * (vC * 2.2 + 0.012) * (0.25 + 0.75 * max(N.y, 0.0)) * open;
  float g = lamp(vP); vec3 L = normalize(uAxis + V * 0.15), n = (vP - uNote.xyz) * uNoteR; vec2 e = abs(n.xy + vec2(-0.010, 0.022 + 0.10 * uNote.w)) - vec2(0.195, 0.130); float soft = 0.035 + 0.16 * uNote.w;
  float under = (1.0 - smoothstep(-soft, soft, length(max(e, 0.0)) + min(max(e.x, e.y), 0.0))) * step(n.z, 0.02) * step(-0.35, n.z) * mix(0.78, 0.35, uNote.w), groove = 1.0 - 0.45 * cloth * fine * pow(abs(sin(ch)), 14.0);
  float dl = max(dot(N, L), 0.0); c += mix(GOLD, vec3(1.0, 0.80, 0.50), 0.55) * g * (vC * (vK > 2.5 && vK < 3.5 ? 1.5 : 3.0) * (0.06 + 0.94 * dl) * groove + cloth * vec3(0.34, 0.03, 0.03) * pow(1.0 - nv, 3.0) * 0.5 + (vK > 2.5 && vK < 3.5 ? 0.05 : 0.0) * pow(max(dot(N, normalize(L + V)), 0.0), 18.0)) * (1.0 - under);
  o = leave(c, vP);
}`;
const CARD_V = /* glsl */ `
${INST}
uniform mat4 uHome; out vec3 vP, vN; out vec2 vQ; out vec4 vUv; flat out ivec2 vI; out float vTurn;
float h1(float n) { return fract(sin(n * 91.345) * 47453.545); }
const float PI = 3.14159265;
vec2 seen(vec2 q) { vec3 p = vec3(q.x * ${HW}, q.y * ${HH}, 0.0); float c = cos(iC.x), s = sin(iC.x); p = vec3(p.x, p.y * c - p.z * s, p.y * s + p.z * c); p = turnY(p + vec3(0.0, ${CARD_Y}, ${CARD_Z}), iA.w) + iA.xyz; vec4 h = uHome * vec4(p, 1.0); return h.xy / h.w * 0.5 + 0.5; }
void main() {
  vec2 q = vec2(float(gl_VertexID & 1) * 2.0 - 1.0, float(gl_VertexID >> 1) * 0.5 - 1.0); float s = iB.x, n = iB.y, f = fract(n), e = f * f * (3.0 - 2.0 * f), th = PI * (floor(n) + e), k = sin(PI * f);
  // nobody holds a card perfectly straight, or perfectly still
  float a = (h1(s) - 0.5) * 0.085 + 0.010 * sin(uT * 1.1 + s * 40.0), b = (h1(s + 3.1) - 0.5) * 0.16 + 0.016 * sin(uT * 0.8 + s * 90.0), y = (h1(s + 7.7) - 0.5) * 0.15;
  vec3 p = vec3(q.x * ${HW}, q.y * ${HH}, (q.y * q.y - 0.3) * (0.020 * (h1(s + 5.0) - 0.4) + 0.075 * k)), m = vec3(0.0, -2.0 * q.y * (0.020 * (h1(s + 5.0) - 0.4) + 0.075 * k) / ${HH}, 1.0);
  float c0 = cos(a), s0 = sin(a); p.xy = vec2(p.x * c0 - p.y * s0, p.x * s0 + p.y * c0);
  float t = th + b * (1.0 - k) + iC.x, ct = cos(t), st = sin(t); p = vec3(p.x, p.y * ct - p.z * st, p.y * st + p.z * ct); m = vec3(0.0, m.y * ct - m.z * st, m.y * st + m.z * ct);
  p.xz += vec2(0.0, -p.x * y); m = normalize(m + vec3(y, 0.0, 0.0));
  p += vec3(0.0, ${CARD_Y} + iB.z + (h1(s + 9.0) - 0.5) * 0.030, ${CARD_Z} + 0.05 * k);
  vP = turnY(p, iA.w) + iA.xyz; vN = turnY(m, iA.w); vQ = q; vTurn = k; vUv = vec4(seen(q), seen(vec2(q.x, -q.y)));
  int w = int(floor(n)); vI = ivec2(2 * ((w + 1) / 2), 2 * (w / 2) + 1);
  gl_Position = uVP * vec4(vP, 1.0);
}`;
const CARD_F = /* glsl */ `
precision highp sampler2DArray;
in vec3 vP, vN; in vec2 vQ; in vec4 vUv; flat in ivec2 vI; in float vTurn; out vec4 o;
uniform sampler2DArray uPics; uniform sampler2D uLogo; uniform float uPic[6]; uniform vec4 uCrop[4];
${LIGHT}
void main() {
  bool front = gl_FrontFacing; vec3 N = normalize(front ? vN : -vN), V = normalize(uEye - vP); vec2 q = front ? vQ : vec2(vQ.x, -vQ.y), uv = front ? vUv.xy : vUv.zw;
  float pic = uPic[front ? vI.x : vI.y], px = fwidth(vQ.x) + 1e-4;
  // the E-Summit logo on every card: across its back, and small in the corner of the picture
  vec2 lu = 0.5 + (pic < 0.0 ? q : q - vec2(0.60, 0.86)) * vec2(0.5, ${(-0.5 * 4.3956 * HH / HW).toFixed(4)}) / (pic < 0.0 ? 0.94 : 0.32), in2 = step(vec2(0.0), lu) * step(lu, vec2(1.0));
  vec4 art = textureGrad(uLogo, lu, dFdx(lu) * 0.6, dFdy(lu) * 0.6) * in2.x * in2.y; float mm = art.a; vec3 ink = art.rgb * art.rgb;
  // its magenta letters are as easy to see from the back rows as its white ones
  ink *= mix(1.0, 2.3, smoothstep(0.12, 0.50, art.r - art.g)) * (1.0 + 0.9 * smoothstep(0.012, 0.055, px));
  float lit = 0.62 + 0.46 * max(dot(N, KEY), 0.0) + 0.16 * dot(N, V), edge = max(abs(vQ.x) * ${(HW / HH).toFixed(3)}, abs(vQ.y) + ${(HW / HH - 1).toFixed(3)}) - ${(HW / HH).toFixed(3)}, hem = smoothstep(-0.035 - px * 1.5, -0.035 + px * 1.5, edge) * clamp(1.0 - px * 12.0, 0.0, 1.0);
  vec3 c, w = sweep(vP);
  if (pic < 0.0) c = (mix(vec3(0.016, 0.0018, 0.0075), vec3(0.030, 0.0030, 0.013), q.y * 0.5 + 0.5) * lit * (1.0 - mm) + ink * lit * 0.55 + vec3(0.10, 0.004, 0.034) * hem) * (0.10 + 0.90 * uHouse) + w * (vec3(0.030, 0.004, 0.013) + (ink * 0.9 + mm * vec3(0.10, 0.004, 0.035)) + 0.05 * hem);
  else {
    vec4 k = uCrop[int(pic)]; vec2 t = vec2(uv.x, 1.0 - uv.y); t = ((t - 0.5) / ${EDGE} ) * k.xy + k.zw; vec2 z = step(vec2(0.0), t) * step(t, vec2(1.0));
    vec3 a = texture(uPics, vec3(t, pic)).rgb; a = mix(vec3(0.10, 0.02, 0.06), a, z.x * z.y); a += vec3(0.78, -0.16, -0.26) * max(a.b - max(a.r, a.g), 0.0); c = a * a * 1.12 * lit; c = mix(c, c * 0.55 + 0.20 * dot(c, vec3(0.3, 0.5, 0.2)) + 0.015, mm * clamp(1.0 - px * 16.0, 0.0, 1.0)); c *= 1.0 - 0.20 * hem;
    c *= mix(0.74, 1.0, smoothstep(-1.0, -0.45, q.y)) * (0.10 + 0.90 * uHouse + dot(w, vec3(0.5)));
  }
  // as a card tips over it catches the stage lamps
  float gl = pow(max(dot(N, normalize(KEY + V)), 0.0), 34.0); c += vec3(1.0, 0.70, 0.82) * gl * (0.030 + 1.35 * vTurn) * (0.25 + 0.75 * uHouse);
  c += lamp(vP) * max(dot(N, uAxis), 0.0) * (pic < 0.0 ? vec3(0.085, 0.009, 0.022) * (1.0 - mm) + ink * vec3(1.1, 0.8, 0.7) : GOLD * (c * 1.4 + 0.10));
  o = leave(c, vP);
}`;
// the air the lamp shines through
const BEAM_V = /* glsl */ `
uniform mat4 uVP; uniform vec3 uFrom, uTo, uEye; uniform vec2 uWide; out vec3 vQ; void main() { float v = float(gl_VertexID >> 1), x = float(gl_VertexID & 1) * 2.0 - 1.0; vec3 d = uTo - uFrom, m = uFrom + d * v, s = normalize(cross(d, uEye - m)); float w = mix(uWide.x, uWide.y, v); vQ = vec3(x * w, v, w); gl_Position = uVP * vec4(m + s * x * w, 1.0); }`;
const BEAM_F = /* glsl */ `
in vec3 vQ; out vec4 o; uniform float uK, uFade; uniform vec3 uTint; uniform vec4 uVeil; void main() { float x = vQ.x / vQ.z, a = max(1.0 - x * x, 0.0); a *= uFade * smoothstep(uVeil.x, uVeil.y, gl_FragCoord.y) * (1.0 - smoothstep(uVeil.z, uVeil.w, gl_FragCoord.y)); o = vec4(uTint * a * abs(a) * mix(0.55, 0.16, vQ.y) * smoothstep(0.0, 0.05, vQ.y) * smoothstep(1.0, 0.86, vQ.y) * uK, 0.0); }`;
// the card on the seat: paper there, and the form's own ground once it has grown to it
const LEAF_V = /* glsl */ `
uniform mat4 uVP; uniform vec3 uC[4]; out vec2 vQ; void main() { vQ = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = uVP * vec4(uC[gl_VertexID], 1.0); }`;
const LEAF_F = /* glsl */ `
in vec2 vQ; out vec4 o; uniform sampler2D uT; uniform vec2 uSize; uniform float uCut, uDark, uInk, uGlow, uAlpha; uniform sampler2D uLogo;
void main() {
  vec2 L = vQ * uSize; float a = min(L.x + L.y - uCut, (uSize.x - L.x) + (uSize.y - L.y) - uCut), w = max(fwidth(a), 1e-4), k = clamp(a / w + 0.5, 0.0, 1.0) * uAlpha;
  vec4 t = texture(uT, vQ); vec3 paper = mix(vec3(1.0, 0.945, 0.86), vec3(1.0, 0.86, 0.60), clamp(vQ.y * 0.9 - vQ.x * 0.2, 0.0, 1.0)); vec3 c = mix(paper, t.rgb, t.a * uInk) * uGlow;
  if (uDark > 0.0) { vec2 lu = 0.5 + (vQ - 0.5) * vec2(1.0, 4.3956 * uSize.y / uSize.x) / 0.76, b = step(vec2(0.0), lu) * step(lu, vec2(1.0)); vec4 m = textureGrad(uLogo, lu, dFdx(lu), dFdy(lu)) * b.x * b.y * uInk;
    c = mix(mix(vec3(0.30, 0.030, 0.150), vec3(0.17, 0.020, 0.090), vQ.y), vec3(0.0980, 0.0392, 0.0667), uDark) * (1.0 - m.a) + m.rgb; c *= uGlow; }
  o = vec4(c * k, k);
}`;

export function createStand(G, { small = false } = {}) {
  const { gl } = G, people = program(G, PEOPLE_V, PEOPLE_F, 'stand people'), cards = program(G, CARD_V, CARD_F, 'stand cards'), beam = program(G, BEAM_V, BEAM_F, 'lamp'), leaf = program(G, LEAF_V, LEAF_F, 'leaf');
  const TOPS = new Float32Array([0.115, 0.007, 0.040, 0.020, 0.012, 0.018, 0.300, 0.275, 0.290, 0.400, 0.012, 0.115, 0.055, 0.010, 0.050, 0.100, 0.085, 0.100]);
  let M = null, inst = null, data = null, pics = null, crops = null, tall = false, note = null, empty = null, S = null, key = '', logo = null; const NONE = gl.createVertexArray();
  const VP = new Float32Array(16), HM = new Float32Array(16), QM = new Float32Array(16);

  function shapes(bin, table) {
    const buf = (d, t = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; }, vbo = buf(bin); inst = gl.createBuffer(); M = {};
    for (const m of table) { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 12, m.v); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.SHORT, false, 12, m.v + 6); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.BYTE, true, 12, m.v + 8); at(0); buf(bin.subarray(m.i, m.i + m.n * 2), gl.ELEMENT_ARRAY_BUFFER); M[m.name] = { v, n: m.n }; }
    const v = gl.createVertexArray(); gl.bindVertexArray(v); at(0); M.card = { v }; gl.bindVertexArray(null);
  }
  function at(o) { gl.bindBuffer(gl.ARRAY_BUFFER, inst); for (let l = 0; l < 3; l++) { gl.enableVertexAttribArray(3 + l); gl.vertexAttribPointer(3 + l, 4, gl.FLOAT, false, FL * 4, o * FL * 4 + l * 16); gl.vertexAttribDivisor(3 + l, 1); } }

  const START = () => (tall ? [-1.5, 2.5, 2.3] : [-5.0, 2.45, 1.75]);
  // everybody's place, for this shape of screen
  function seats(aspect) {
    const id = aspect.toFixed(2); if (id === key) return; key = id; S = []; const r0 = rng(11), tan = Math.tan(HOME.fov * Math.PI / 360);
    mat4mul(HM, perspective(HOME.fov * Math.PI / 180, aspect, 1, 200), lookAt(HOME.eye, HOME.at));
    const ndc = (x, y, z) => { const w = HM[3] * x + HM[7] * y + HM[11] * z + HM[15]; return [(HM[0] * x + HM[4] * y + HM[8] * z + HM[12]) / w, (HM[1] * x + HM[5] * y + HM[9] * z + HM[13]) / w]; };
    const near = START(); let far = 0;
    for (let r = 0; r < ROWS; r++) {
      const p = R0 + ROW * r, y = rowY(r), da = PITCH / p, off = r % 2 ? 0.5 : 0, reach = Math.min(60, Math.ceil((p * tan * aspect * 1.75 + 2) / PITCH));
      for (let i = -reach; i <= reach; i++) {
        const a = (i + off) * da, x = p * Math.sin(a), z = R0 - p * Math.cos(a), cy = y + CARD_Y, [u, v] = ndc(x - Math.sin(a) * CARD_Z, cy, z + Math.cos(a) * CARD_Z), seed = r0(); if (Math.abs(u) > 1.16 && (tall || u < 0 && r > 6 || u > 1.72)) continue;
        const d = Math.hypot(x - near[0], cy - near[1], z - near[2]); far = Math.max(far, d);
        S.push({ x, y, z, yaw: -a, tip: -Math.atan2(HOME.eye[1] - cy, Math.hypot(HOME.eye[0] - x, HOME.eye[2] - z)), u, v, seed, who: Math.floor(r0() * 4), late: (r0() - 0.5) * 0.05, d, r });
      }
    }
    for (const s of S) s.near = 1 - s.d / far;
    // the empty one: a little below the middle, where the eye already is
    const [tu, tv] = tall ? [0.02, -0.12] : [0.20, -0.16]; empty = S.reduce((b, s) => { const q = Math.hypot((s.u - tu) * aspect, s.v - tv); return q < b[0] ? [q, s] : b; }, [9, null])[1];
    for (const s of S) s.far = Math.hypot(s.x - empty.x, s.y - empty.y, s.z - empty.z);
    if (!data || data.length < S.length * FL * 3) { data = new Float32Array(S.length * FL * 3); gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); }
  }

  /* ---------- where we stand ---------- */
  const B2 = (a, b, c, t) => a.map((v, i) => (1 - t) * (1 - t) * v + 2 * (1 - t) * t * b[i] + t * t * c[i]);
  const ahead = (d, up, side = 0) => { const f = [Math.sin(empty.yaw), 0, Math.cos(empty.yaw)]; return [empty.x + f[0] * d + f[2] * side, empty.y + up, empty.z + f[2] * d - f[0] * side]; };
  function camera(show, k, ptr, still) {
    const drift = [ptr[0] * 0.55, ptr[1] * -0.30, 0]; let eye, at, fov;
    if (show === 'a') {
      const e = still ? 1 : smoother(k, 0.09, 0.43), a = START(), b = tall ? [1.6, 5.2, -7] : [4.6, 5.6, -8.5], out = smooth(k, 0.42, 1.0);
      a[0] += clamp(k + 0.25, 0, 0.5) * 1.6;
      eye = B2(a, [tall ? -3 : -8.5, 9.0, 17], HOME.eye, e); at = B2(b, [2, 7.6, -7], HOME.at, e); fov = mix(tall ? 60 : 50, HOME.fov, e); eye[0] += Math.sin(out * Math.PI) * 1.5; eye[2] -= out * 1.1;
    } else {
      const e = still ? +(k > 0.62) : smoother(k, 0.44, 0.93), z = still ? 0 : smooth(k, 0.0, 0.5);
      eye = B2([HOME.eye[0], HOME.eye[1], HOME.eye[2] - z * 0.9], ahead(13, 5.6, -1.5), ahead(tall ? 1.55 : 1.22, tall ? 1.50 : 1.36), e); at = B2(HOME.at, ahead(0, 1.0), ahead(-0.1, tall ? 0.80 : 0.79, tall ? 0 : -0.47), e); fov = mix(HOME.fov, tall ? 58 : 50, e); drift[0] *= mix(1, 0.10, e); drift[1] *= mix(1, 0.12, e);
    }
    return { eye: eye.map((v, i) => v + drift[i]), at, fov: fov * Math.PI / 180 };
  }

  /* ---------- the card on the seat ---------- */
  // its four corners in the hall: top left, top right, bottom left, bottom right. e lifts it off and turns it to the reader.
  function corners(e, eye) {
    const w = 0.205, h = 0.140, f = [Math.sin(empty.yaw), 0, Math.cos(empty.yaw)], rest = ahead(-0.178, 0.80), up = ahead(0.42, 1.02), c = rest.map((v, i) => mix(v, up[i], e) + (i === 1 ? Math.sin(e * Math.PI) * 0.10 : 0));
    let n = [f[0], Math.tan(0.14), f[2]], d = eye.map((v, i) => v - c[i]); const L = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); }; n = L(L(n).map((v, i) => mix(v, L(d)[i], e)));
    const r = L([n[2], 0, -n[0]]), u = [n[1] * r[2] - n[2] * r[1], n[2] * r[0] - n[0] * r[2], n[0] * r[1] - n[1] * r[0]], P = (x, y) => c.map((v, i) => v + r[i] * x * w + u[i] * y * h + n[i] * 0.004);
    return [P(-1, 1), P(1, 1), P(-1, -1), P(1, -1)];
  }
  const ID3 = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  const noteTurn = () => { const f = [Math.sin(empty.yaw), 0, Math.cos(empty.yaw)], c = Math.cos(0.14), s = Math.sin(0.14); return new Float32Array([f[2], 0, -f[0], -f[0] * s, c, -f[2] * s, f[0] * c, s, f[2] * c]); };      // columns: across, up and out of the card
  function writeNote() {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 1024; c.height = 700; g.fillStyle = '#4a0626'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = '700 152px "Stack Sans Notch", sans-serif'; g.fillText('Reserved', 512, 292); g.fillStyle = '#c4005f'; g.fillText('for you', 512, 440); g.fillStyle = '#4a0626'; g.font = '600 46px "Stack Sans Text", sans-serif'; g.fillText('E-Summit ’27, 5–7 March', 512, 566);
    note = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, note); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
    for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
  }
  const over = () => { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); };
  const cam = { eye: [0, 0, 1], e: 0 };
  // where they hang, which rows they wander over, how far and how fast
  const lamps = [{ from: [16, 27, -13], r: 7, dr: 5, a: 0.02, da: 0.15, w: 0.55, k: 0.95, c: [1.0, 0.07, 0.40] }, { from: [24, 27, -7], r: 14, dr: 7, a: 0.24, da: 0.16, w: 0.42, k: 0.55, c: [1.0, 0.50, 0.72] }, { from: [6, 29, -18], r: 21, dr: 8, a: -0.08, da: 0.20, w: 0.47, k: 0.90, c: [0.95, 0.04, 0.34] }];
  const SP = new Float32Array(12), SA = new Float32Array(9), SC = new Float32Array(lamps.flatMap((l) => l.c.map((v) => v * 1.5)));

  return {
    programs: [people, cards, beam, leaf], get ready() { return !!(M && pics); },
    load(bin, table, tex, focus, isTall, logoTex) { tall = isTall; logo = logoTex; shapes(bin, table); pics = tex; crops = focus; key = ''; writeNote(); },
    // show: 'a' or 'b'. k: how far through it we are. fade: 0 is the page's own ground
    // veil: canvas pixels from the foot, where the section comes in and where it is all there, at its lower and then its upper edge
    draw({ show, k, fade, time, aspect, view, ptr = [0, 0], veil = [-2, -1, 1e6, 1e6 + 1], lift = 0, still = false, bar = 1 }) {
      seats(aspect); const { pics: list, waves } = SHOWS[show], c = camera(show, k, still ? [0, 0] : ptr, still), P = perspective(c.fov, aspect, 0.12, 160), V = lookAt(c.eye, c.at); mat4mul(VP, P, V);
      const b = show === 'b', spot = b ? smooth(k, 0.27, 0.42) : 0, house = (b ? mix(1, mix(0.13, 0.045, smooth(k, 0.60, 0.92)), spot) : mix(0.40, 1, smooth(k, 0.08, 0.30)) * mix(1, 0.4, smooth(k, 0.95, 1.1))) * (0.55 + 0.45 * smooth(fade)), pxM = view[1] / (2 * Math.tan(c.fov / 2)), w0 = waves.map(([n, a, z, d]) => [SWEEP[n], lin(k, a, z), d]);
      const bins = [[], [], [], [], [], [], [], [], [], [], [], []]; let N = 0; const put = (s, i) => { const o = i * FL; data[o] = s.x; data[o + 1] = s.y; data[o + 2] = s.z; data[o + 3] = s.yaw; data[o + 4] = s.seed; data[o + 5] = s.n; data[o + 6] = s.up; data[o + 7] = 0; data[o + 8] = s.tip; };
      const near = [];
      for (const s of S) {
        const y = s.y + 1.0, w = VP[3] * s.x + VP[7] * y + VP[11] * s.z + VP[15]; if (w < -0.6) continue; const m = 0.9 * pxM / Math.max(w, 0.3), X = (VP[0] * s.x + VP[4] * y + VP[8] * s.z + VP[12]), Y = (VP[1] * s.x + VP[5] * y + VP[9] * s.z + VP[13]);
        if (w > 0.8 && (Math.abs(X) - w) * view[0] * 0.5 > m * w || w > 0.8 && (Math.abs(Y) - w) * view[1] * 0.5 > m * 1.3 * w) continue;
        let n = 0, up = 0; for (const [f, p, d] of w0) { const q = clamp((p * (1 + d) - clamp(f(s.u, s.v, s.near, s) + s.late * (p > 0 && p < 1 ? 1 : 0))) / d); n += q; if (q > 0 && q < 1) up += Math.sin(q * Math.PI) * 0.15; }
        s.n = Math.min(n, list.length - 1); s.up = up; s.at = N; put(s, N++); const size = 0.6 * pxM / Math.max(w, 0.3), l = size > (small ? 316 : 190) ? 0 : size > (small ? 70 : 58) ? 1 : 2; if (l < 2) near.push(s); if (!(b && s === empty)) bins[l * 4 + s.who].push(s);
      }
      near.sort((p, q) => Math.hypot(p.x - c.eye[0], p.y + 1 - c.eye[1], p.z - c.eye[2]) - Math.hypot(q.x - c.eye[0], q.y + 1 - c.eye[1], q.z - c.eye[2]));
      let o = N; const spans = bins.map((l) => { const a = o; for (const s of l) put(s, o++); return [a, l.length]; }), sn = o; for (const s of near) put(s, o++);
      gl.bindBuffer(gl.ARRAY_BUFFER, inst); if (o * FL > data.length) throw new Error('stand: too many'); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, o * FL);
      const from = b ? ahead(5.5, 11, 3.2) : [0, 1, 0], seat = b ? ahead(0, 0.75) : [0, -99, 0], ax = from.map((v, i) => v - seat[i]), al = Math.hypot(...ax), U = { uVP: VP, uT: time, uEye: c.eye, uSeat: seat, uAxis: ax.map((v) => v / al), uHouse: house, uSpot: spot, uFade: fade * (still && b ? Math.min(1, Math.abs(k - 0.62) / 0.05) : 1), uVeil: veil, uBar: [view[1] - bar * 0.15, view[1] - bar * 1.7], uSweepP: SP, uSweepA: SA, uSweepC: SC };
      const roam = b ? 1 - smooth(k, 0.04, 0.22) : 1 - smooth(k, 0.20, 0.42); lamps.forEach((l, i) => { const r = l.r + l.dr * Math.sin(time * l.w + i * 2.1 + k * 5), a = l.a + l.da * Math.sin(time * l.w * 0.73 + i * 1.3 + k * 3), p = R0 + ROW * r, to = [p * Math.sin(a), rowY(Math.max(0, r)) + CARD_Y, R0 - p * Math.cos(a)], d = l.from.map((v, j) => v - to[j]), n = Math.hypot(...d); l.to = to; SP.set([...to, roam], i * 4); SA.set(d.map((v) => v / n), i * 3); });
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (fade <= 0) return;
      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
      cards.use({ ...U, uHome: HM, uPics: pics, uLogo: logo, uPic: new Float32Array([0, 1, 2, 3, 4, 5].map((i) => list[i] ?? -1)), uCrop: crops(aspect) }); gl.bindVertexArray(M.card.v); at(0);
      if (!b) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 10, N); else { const i = empty.at; if (i > 0) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 10, i); if (N - i - 1 > 0) { at(i + 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 10, N - i - 1); } }
      gl.enable(gl.CULL_FACE); people.use({ ...U, uTop: TOPS, uNote: b ? [...ahead(-0.178, 0.80), lift] : [0, -99, 0, 0], uNoteR: b ? noteTurn() : ID3 });
      const go = (m, a, n) => { if (!n) return; gl.bindVertexArray(m.v); at(a); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, n); };
      for (let l = 0; l < 3; l++) for (let w = 0; w < 4; w++) go(M[`p${w}l${l}`], ...spans[l * 4 + w]);
      go(M[small ? 's1' : 's0'], sn, Math.min(near.length, 60)); if (near.length > 60) go(M.s1, sn + 60, near.length - 60); go(M.f, 0, N);
      gl.disable(gl.CULL_FACE);
      if (spot > 0 || roam > 0) {
        gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.bindVertexArray(NONE); const shine = (o) => { beam.use({ uVP: VP, uEye: c.eye, uVeil: veil, uFade: U.uFade, ...o }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
        if (roam > 0) for (const l of lamps) shine({ uFrom: l.from, uTo: l.to, uWide: [0.30, 2.9], uTint: l.c, uK: roam * l.k });
        if (spot > 0) shine({ uFrom: from, uTo: ahead(0.1, 0.15), uWide: [0.10, 1.15], uTint: [1.0, 0.72, 0.24], uK: spot * mix(1, 0.30, smooth(k, 0.6, 0.95)) });
        gl.depthMask(true); if (spot > 0 && lift < 1) { over(); const q = corners(lift, c.eye); leaf.use({ uVP: VP, uC: q.flat(), uT: note, uSize: [1.46, 1], uCut: 0.13, uDark: 0, uLogo: logo, uInk: 1, uGlow: mix(0.35, 1.0, spot) * mix(0.4, 1, fade), uAlpha: 1 }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
        gl.disable(gl.BLEND);
      }
      gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(null); cam.eye = c.eye;
    },
    // the same card once it has left the hall, drawn flat on the page: g takes it from where it was to the form
    grow({ g, view, to, cut }) {
      const q = corners(1, cam.eye).map((p) => { const w = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15]; return [((VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) / w * 0.5 + 0.5) * view[0], (0.5 - (VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) / w * 0.5) * view[1]]; });
// on its way it turns over, as all the others have, and it is the back of the card that opens into the form
      const e = g < 0.5 ? 4 * g * g * g : 1 - Math.pow(-2 * g + 2, 3) / 2, t = smooth(g, 0.06, 0.60) * Math.PI, face = Math.cos(t), tip = Math.sin(t), T = [[to[0], to[1]], [to[0] + to[2], to[1]], [to[0], to[1] + to[3]], [to[0] + to[2], to[1] + to[3]]];
      const C = q.map((p, i) => [mix(p[0], T[i][0], e), mix(p[1], T[i][1], e), 0]), mx = (C[0][0] + C[3][0]) / 2, my = (C[0][1] + C[3][1]) / 2, w = C[1][0] - C[0][0], h = C[2][1] - C[0][1];
      for (let i = 0; i < 4; i++) { const near = 1 + (i < 2 ? 1 : -1) * 0.16 * tip * (face >= 0 ? 1 : -1); C[i][0] = mx + (C[i][0] - mx) * near; C[i][1] = my + (C[i][1] - my) * Math.max(0.004, Math.abs(face)) * near; }
      QM.set([2 / view[0], 0, 0, 0, 0, -2 / view[1], 0, 0, 0, 0, 0, 0, -1, 1, 0, 1]); gl.disable(gl.DEPTH_TEST); over(); gl.bindVertexArray(NONE); const back = face < 0;
      leaf.use({ uVP: QM, uC: C.flat(), uT: note, uLogo: logo, uSize: [w, h], uCut: mix(h * 0.13, cut, e), uDark: back ? Math.max(0.001, smooth(g, 0.50, 0.92)) : 0, uInk: back ? 1 - smooth(g, 0.62, 0.86) : 1, uGlow: back ? 1 + 1.6 * tip * tip * tip : 1 - 0.55 * tip, uAlpha: 1 }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND); gl.bindVertexArray(null);
    },
  };
}
