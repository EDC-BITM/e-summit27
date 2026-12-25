// The night: one unbroken shot. The photograph the hero opens onto turns out to be on the big screen of a
// summit, thousands of people in front of it. The screen shows last year, then goes dark; one person holds up an idea,
// the next one picks it up, and it runs to the horizon: The Economy of Ideas.
// Units are metres. p is the place in the running order, one unit is a little over half a screen of scroll.
import { TAN_WIDE, TAN_TALL, SCREEN_WIDE, SCREEN_TALL, coverFor } from './night-frame.js';
import { unpack } from './unpack.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, lin = (x, a, b) => clamp((x - a) / (b - a)), sm = (x, a = 0, b = 1) => { const t = lin(x, a, b); return t * t * (3 - 2 * t); }, sm5 = (x, a = 0, b = 1) => { const t = lin(x, a, b); return t * t * t * (t * (6 * t - 15) + 10); };
// thousands of sines a frame: read from a list, right to six places
const SINE = Float64Array.from({ length: 4097 }, (_, i) => Math.sin(i / 4096 * Math.PI * 2)), sine = (x) => { x *= 4096 / (Math.PI * 2); const i = Math.floor(x), k = i & 4095, a = SINE[k]; return a + (SINE[k + 1] - a) * (x - i); };
const rng = (a) => () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// the running order
const B = { pull: [0.35, 1.75], show: [1.5, 2.35, 3.75, 4.6, 5.45], crane: [5.5, 7.0], black: [6.95, 7.2], one: 7.35, spread: [7.75, 9.7], sat: 9.75, sun: 10.25 };
const P0 = [0.55, 50.4];                 // where the first person with an idea stands
// the colour each picture throws on the room, five places from left to right, pulled toward the summit's own magenta: d2298, d0151, lead, d0170, d1216, stat
const LIGHTS = { wide: [[1.4787,.4893,.7111,.1777,.0305,.0728,1.1884,.3955,.5262,.417,.1285,.2664,1.458,.4436,.5557], [.134,.0195,.1004,.3283,.1176,.3512,.1214,.012,.0643,.999,.3671,.8245,1.2689,.5467,.9809], [1.1165,.1187,.4071,.8348,.0874,.3041,.6655,.0685,.2405,.299,.028,.1065,.1763,.0144,.061], [.1447,.0235,.0595,.1182,.0142,.0429,.3145,.0927,.1468,.1154,.0104,.0425,.1132,.0088,.0434], [.3266,.0513,.1151,2.1081,.6383,1.0415,.1889,.0302,.0809,.4087,.0694,.1407,.7656,.1693,.298], [.1725,.0148,.0609,1.0412,.3495,.6181,.1449,.0115,.0532,3.7547,1.4789,2.3635,.2225,.0203,.0704]],
  tall: [[.4772,.0808,.1625,.2298,.0387,.0826,1.4096,.4787,.6217,1.0192,.3078,.4121,.331,.0966,.1977], [.1797,.0401,.1707,1.7649,.7016,1.1711,.1647,.0189,.0713,1.2509,.2319,1.0906,2.082,.821,1.3845], [2.3365,.7348,1.3608,1.7123,.4303,.9232,3.7547,1.4789,2.3635,3.7547,1.4789,2.3635,.8914,.0959,.3376], [.1022,.0065,.0358,.3056,.0584,.1111,.1122,.0128,.0451,.1027,.007,.0374,.1783,.0277,.0667], [1.4547,.3455,.5764,2.4543,.7726,1.1872,.1517,.02,.0609,2.6599,.9021,1.4127,1.4598,.4433,.7328], [.1218,.0086,.0439,.1235,.0088,.0451,.1643,.0136,.0581,.1243,.0088,.0438,.1262,.009,.0454]] };
const STONE = [0.065,0.336,-0.222,0.765,-0.009,-0.645,0.243,0.193,-0.008,0.765,-0.009,-0.645,0.241,-0.307,-0.004,0.765,-0.009,-0.645,0.065,0.336,-0.222,0.765,-0.009,-0.645,0.241,-0.307,-0.004,0.765,-0.009,-0.645,0.069,-0.185,-0.209,0.765,-0.009,-0.645,0.23,-0.338,0.014,0.854,-0.001,0.521,0.241,-0.307,-0.004,0.854,-0.001,0.521,0.243,0.193,-0.008,0.854,-0.001,0.521,0.23,-0.338,0.014,0.854,-0.001,0.521,0.243,0.193,-0.008,0.854,-0.001,0.521,0.16,0.353,0.13,0.854,-0.001,0.521,0.23,-0.338,0.014,0.854,-0.001,0.521,0.16,0.353,0.13,0.854,-0.001,0.521,0.107,0.219,0.216,0.854,-0.001,0.521,0.23,-0.338,0.014,0.854,-0.001,0.521,0.107,0.219,0.216,0.854,-0.001,0.521,0.103,-0.193,0.222,0.854,-0.001,0.521,-0.063,-0.358,0.183,-0.24,0.016,0.971,0.103,-0.193,0.222,-0.24,0.016,0.971,0.107,0.219,0.216,-0.24,0.016,0.971,-0.063,-0.358,0.183,-0.24,0.016,0.971,0.107,0.219,0.216,-0.24,0.016,0.971,-0.2,0.27,0.139,-0.24,0.016,0.971,-0.063,-0.358,0.183,-0.24,0.016,0.971,-0.2,0.27,0.139,-0.24,0.016,0.971,-0.187,-0.211,0.15,-0.24,0.016,0.971,-0.187,-0.211,0.15,-0.985,-0.023,0.172,-0.2,0.27,0.139,-0.985,-0.023,0.172,-0.208,0.325,0.099,-0.985,-0.023,0.172,-0.187,-0.211,0.15,-0.985,-0.023,0.172,-0.208,0.325,0.099,-0.985,-0.023,0.172,-0.243,0.035,-0.141,-0.985,-0.023,0.172,-0.187,-0.211,0.15,-0.985,-0.023,0.172,-0.243,0.035,-0.141,-0.985,-0.023,0.172,-0.236,-0.225,-0.136,-0.985,-0.023,0.172,-0.236,-0.225,-0.136,-0.229,-0.025,-0.973,-0.243,0.035,-0.141,-0.229,-0.025,-0.973,0.063,0.339,-0.221,-0.229,-0.025,-0.973,-0.236,-0.225,-0.136,-0.229,-0.025,-0.973,0.063,0.339,-0.221,-0.229,-0.025,-0.973,0.065,0.336,-0.222,-0.229,-0.025,-0.973,-0.236,-0.225,-0.136,-0.229,-0.025,-0.973,0.065,0.336,-0.222,-0.229,-0.025,-0.973,0.069,-0.185,-0.209,-0.229,-0.025,-0.973,-0.236,-0.225,-0.136,-0.229,-0.025,-0.973,0.069,-0.185,-0.209,-0.229,-0.025,-0.973,-0.114,-0.386,-0.161,-0.229,-0.025,-0.973,0.006,0.5,0.006,0.764,0.6,-0.235,0.16,0.353,0.13,0.764,0.6,-0.235,0.243,0.193,-0.008,0.764,0.6,-0.235,0.006,0.5,0.006,0.764,0.6,-0.235,0.243,0.193,-0.008,0.764,0.6,-0.235,0.065,0.336,-0.222,0.764,0.6,-0.235,0.006,0.5,0.006,0.764,0.6,-0.235,0.065,0.336,-0.222,0.764,0.6,-0.235,0.063,0.339,-0.221,0.764,0.6,-0.235,-0.208,0.325,0.099,-0.11,0.57,0.815,-0.2,0.27,0.139,-0.11,0.57,0.815,0.107,0.219,0.216,-0.11,0.57,0.815,-0.208,0.325,0.099,-0.11,0.57,0.815,0.107,0.219,0.216,-0.11,0.57,0.815,0.16,0.353,0.13,-0.11,0.57,0.815,-0.208,0.325,0.099,-0.11,0.57,0.815,0.16,0.353,0.13,-0.11,0.57,0.815,0.006,0.5,0.006,-0.11,0.57,0.815,0.063,0.339,-0.221,-0.661,0.524,-0.537,-0.243,0.035,-0.141,-0.661,0.524,-0.537,-0.208,0.325,0.099,-0.661,0.524,-0.537,0.063,0.339,-0.221,-0.661,0.524,-0.537,-0.208,0.325,0.099,-0.661,0.524,-0.537,0.006,0.5,0.006,-0.661,0.524,-0.537,-0.114,-0.386,-0.161,0.436,-0.565,-0.7,0.069,-0.185,-0.209,0.436,-0.565,-0.7,0.241,-0.307,-0.004,0.436,-0.565,-0.7,-0.114,-0.386,-0.161,0.436,-0.565,-0.7,0.241,-0.307,-0.004,0.436,-0.565,-0.7,0.23,-0.338,0.014,0.436,-0.565,-0.7,-0.114,-0.386,-0.161,0.436,-0.565,-0.7,0.23,-0.338,0.014,0.436,-0.565,-0.7,0.013,-0.5,0.01,0.436,-0.565,-0.7,0.23,-0.338,0.014,0.433,-0.594,0.678,0.103,-0.193,0.222,0.433,-0.594,0.678,-0.063,-0.358,0.183,0.433,-0.594,0.678,0.23,-0.338,0.014,0.433,-0.594,0.678,-0.063,-0.358,0.183,0.433,-0.594,0.678,0.013,-0.5,0.01,0.433,-0.594,0.678,0.013,-0.5,0.01,-0.772,-0.614,0.164,-0.063,-0.358,0.183,-0.772,-0.614,0.164,-0.187,-0.211,0.15,-0.772,-0.614,0.164,0.013,-0.5,0.01,-0.772,-0.614,0.164,-0.187,-0.211,0.15,-0.772,-0.614,0.164,-0.236,-0.225,-0.136,-0.772,-0.614,0.164,0.013,-0.5,0.01,-0.772,-0.614,0.164,-0.236,-0.225,-0.136,-0.772,-0.614,0.164,-0.114,-0.386,-0.161,-0.772,-0.614,0.164];

export async function createNight(cv, { tall = false, small = false, calm = () => new Promise((r) => requestAnimationFrame(r)) } = {}) {
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl || !(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return null;
  gl.getExtension('OES_texture_float_linear'); const ANI = gl.getExtension('EXT_texture_filter_anisotropic'); let dead = false;
  const TAN = tall ? TAN_TALL : TAN_WIDE, [SW, SH] = tall ? SCREEN_TALL : SCREEN_WIDE, SY = 3.4 + SH / 2, coverAt = (A) => coverFor(A, tall);
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
`;
const COMMON = `
uniform mat4 uVP; uniform vec3 uEye; uniform float uT; uniform vec3 uL[5]; uniform float uOn, uGold, uHaze;
vec3 screenLight(float x) { float t = clamp(x / 30.0 + 0.5, 0.0, 1.0) * 4.0; int i = int(min(t, 3.0)); return mix(uL[i], uL[i + 1], t - float(i)); }
float h1(float n) { return fract(sin(n * 91.345) * 47453.545); }
const vec3 GOLD = vec3(1.0, 0.70, 0.115), WINE = vec3(0.030, 0.0022, 0.0125), MAG = vec3(0.86, 0.018, 0.215), WARM = vec3(1.0, 0.345, 0.185);
// the air between here and there: lit by the screen when the show is on, by the ideas when it is not
vec3 airAt(vec3 p) { float near = exp(-max(p.z, 0.0) / 26.0); return screenLight(p.x) * uOn * (0.022 + 0.21 * near) * exp(-max(p.y - 1.0, 0.0) / 14.0) + WINE * (0.30 + 0.6 * uGold) + vec3(0.30, 0.010, 0.085) * uGold * 0.60 * exp(-max(p.y, 0.0) / 7.0); }
vec3 withAir(vec3 c, vec3 p) { float d = distance(p, uEye), f = 1.0 - exp(-d * uHaze); return mix(c, airAt(p), f); }
`;

/* ---------- people ---------- */
const PV = `layout(location=0) in vec3 aP; layout(location=1) in float aM; layout(location=2) in vec3 aN; layout(location=3) in vec4 iA; layout(location=4) in vec4 iB; layout(location=5) in vec4 iC; layout(location=6) in vec4 iD;
${COMMON}
// everything that is the same for a whole person is worked out once, in draw(): iA place and turn, iB seed, light, sway, clothes, iC the raised arm and height, iD the hand and nod
uniform float uArm; uniform vec3 uTop[6]; out vec4 vPK, vLL; out vec3 vN, vC, vO; out float vSd;
vec3 armTurn(vec3 q) { q = vec3(q.x, iC.x * q.y + iC.y * q.z, iC.x * q.z - iC.y * q.y); float co = sqrt(1.0 - iC.z * iC.z); return vec3(co * q.x - iC.z * q.y, co * q.y + iC.z * q.x, q.z); }
void main() {
  vec3 p = aP * (32767.0 / 12000.0), n = aN;
  if (uArm > 0.5) { p = armTurn(p) + vec3(0.178, 1.405, 0.0); n = armTurn(n); }
  vO = p; float b = p.y * p.y * 0.36; p.x += iB.z * b; p.z += iD.w * b;
  vec3 w = vec3(iA.z * p.x + iA.w * p.z + iA.x, p.y * iC.w, iA.z * p.z - iA.w * p.x + iA.y);
  vN = vec3(iA.z * n.x + iA.w * n.z, n.y * iC.w, iA.z * n.z - iA.w * n.x);
  vPK = vec4(w, aM); vLL = vec4(iD.xyz, iB.y); vSd = iB.x;
  vC = aM < 0.5 ? uTop[int(iB.w)] : aM < 1.5 ? vec3(0.022, 0.012, 0.018) : aM < 2.5 ? vec3(0.2) : aM < 3.5 ? mix(vec3(0.20, 0.085, 0.055), vec3(0.42, 0.21, 0.145), fract(iB.w)) : aM < 4.5 ? vec3(0.012, 0.006, 0.007) : vec3(0.05, 0.012, 0.025);
  gl_Position = uVP * vec4(w, 1.0);
}`;
const PF = `in vec4 vPK, vLL; in vec3 vN, vC, vO; in float vSd; out vec4 o; uniform vec4 uFirst; uniform float uNear;
${COMMON}
// the first idea lights the people round it
#define vP vPK.xyz
#define vK vPK.w
#define vLamp vLL.xyz
#define vLit vLL.w
#define vH vO.y
float nearLight(vec3 p, vec3 n) { vec3 l = uFirst.xyz - p; float d2 = dot(l, l); return uNear * clamp(dot(n, l) / sqrt(d2) * 0.8 + 0.2, 0.0, 1.0) / (d2 * d2 * 0.35 + d2 + 0.25) * 0.85; }
// every light is worked out only where it shines: a person far away has no folds to see, and before the ideas begin there is no gold
void main() {
  float vSeed = floor(vSd * 4096.0 + 0.5) / 4096.0, px = 1.0 - smoothstep(0.004, 0.014, length(fwidth(vO))), hair = step(3.5, vK) * step(vK, 4.5), cloth = step(vK, 1.5) * px, hr = hair * px;
  vec3 N = normalize(vN + 1e-5);
  if (cloth > 0.0) {
    float a1 = vO.y * 21.0 + 2.6 * sin(vO.x * 11.0 + vSeed * 40.0) + 1.7 * sin(vO.z * 17.0 + vO.y * 6.0), a2 = vO.y * 47.0 - vO.x * 31.0 + 3.0 * sin(vO.y * 9.0 + vSeed * 17.0);
    N = normalize(N + cloth * (vec3(0.10, 0.34, 0.10) * cos(a1) * (0.55 + 0.45 * sin(vO.x * 7.0 + vSeed * 60.0)) + vec3(-0.12, 0.13, 0.0) * cos(a2)));
  } else if (hr > 0.0) {
    float at = atan(vO.x, vO.z), an = at * 34.0 + 2.0 * sin(vO.y * 24.0 + vSeed * 9.0) + 1.2 * sin(vO.y * 61.0);
    N = normalize(N + hr * vec3(cos(at), 0.0, -sin(at)) * sin(an + 3.0 * sin(vO.y * 13.0 + vO.x * 40.0)) * 0.24);
  }
  vec3 V = normalize(uEye - vP); if (dot(N, V) < 0.0) N = normalize(N - 1.02 * dot(N, V) * V);
  float open = smoothstep(0.75, 1.55, vH), nv = clamp(dot(N, V), 0.0, 0.999), rim = 1.0 - nv, strand = hair > 0.5 ? 0.35 + 1.3 * h1(floor(atan(vN.x, vN.z) * 26.0) + vSeed * 91.0) : 1.0;
  vec3 air = WINE * (0.30 + 0.6 * uGold) + vec3(0.30, 0.010, 0.085) * uGold * 0.60 * exp(-max(vP.y, 0.0) / 7.0), c = vC * WINE * 0.9 * (0.65 + 0.35 * N.y) * open;
  // what the big screen gives: a bright edge on whoever stands between it and us
  if (uOn > 0.0) {
    vec3 Ls = normalize(vec3(-vP.x * 0.45, 9.0 - vP.y, -max(vP.z, 6.0))), S = screenLight(vP.x) * uOn;
    float back = dot(N, Ls), far = 26.0 / (26.0 + max(vP.z, 0.0)), edge = pow(rim, mix(3.4, 2.4, hair)) * smoothstep(-0.55, 0.45, back) * strand, wrap = pow(clamp(back * 0.62 + 0.36, 0.0, 1.0), 2.2);
    c += vC * S * wrap * 1.15 * far * open + S * edge * far * open * mix(0.50, 0.80, hair) * 1.55;
    // lamps over the stage catch hair and shoulders; the hall itself gives almost nothing
    c += vC * MAG * (pow(max(N.y, 0.0), 1.5) * 0.20 * open) * uOn;
    air += S * (0.022 + 0.21 * exp(-max(vP.z, 0.0) / 26.0)) * exp(-max(vP.y - 1.0, 0.0) / 14.0);
  }
  // the idea in this person's own hand
  if (vLit > 0.0) {
    vec3 l = vLamp - vP; float d2 = dot(l, l), d1 = sqrt(d2), skin = step(2.5, vK) * step(vK, 3.5), ww = mix(0.15, 0.62, skin), e = clamp(dot(N, l / d1) * (1.0 - ww) + ww, 0.0, 1.0) / (d2 + mix(0.055, 0.050, skin)) * mix(1.0, 0.42, skin);
    c += (vC * 0.8 + mix(0.012, 0.004, hair)) * mix(WARM, vec3(1.0, 0.50, 0.24), skin) * e * vLit * 0.62;
    c += WARM * pow(rim, 3.0) * clamp(dot(N, l / d1), 0.0, 1.0) / (d2 + 0.12) * vLit * 0.055 * (1.0 + strand * hair);
  }
  // and everybody else's, from in front
  if (uGold > 0.0) c += mix(vec3(0.95, 0.07, 0.24), WARM, 0.45) * (pow(rim, 2.6) * smoothstep(-0.7, 0.6, dot(N, normalize(vec3(0.0, 0.55, -1.0)))) * strand * 0.50 + vC * max(N.y, 0.0) * 0.55) * uGold * open;
  if (uNear > 0.0) c += WARM * nearLight(vP, N) * ((vC * 0.62 + mix(0.013, 0.004, hair)) + pow(rim, 2.5) * 0.22);
  o = vec4(mix(c, air, 1.0 - exp(-distance(vP, uEye) * uHaze)), 1.0);
}`;

/* ---------- things held up: stones that glow, and phones ---------- */
const GV = `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=3) in vec4 iA; layout(location=4) in vec4 iB;
${COMMON}
out vec3 vP, vN; out float vLit; out float vSeed;
void main() { float s = iA.w, a = iB.y + uT * 0.35; vec3 p = aP, n = aN; float c = cos(a), q = sin(a); p.xz = mat2(c, -q, q, c) * p.xz; n.xz = mat2(c, -q, q, c) * n.xz; float t = 0.16; p.xy = mat2(cos(t), sin(t), -sin(t), cos(t)) * p.xy; n.xy = mat2(cos(t), sin(t), -sin(t), cos(t)) * n.xy; vP = p * s + iA.xyz; vN = n; vLit = iB.z; vSeed = iB.x; gl_Position = uVP * vec4(vP, 1.0); }`;
const RAMP = `
vec3 logoRamp(float x) { const vec3 a = vec3(0.0027, 0.0009, 0.0017), b = vec3(0.0194, 0.0016, 0.0070), c = vec3(0.102, 0.0033, 0.0305), d = vec3(0.547, 0.0040, 0.0976), e = vec3(0.857, 0.0035, 0.188), f = vec3(1.0, 0.119, 0.367), g = vec3(1.0, 0.880, 0.932);
  if (x < 0.14) return mix(a, b, x / 0.14); if (x < 0.32) return mix(b, c, (x - 0.14) / 0.18); if (x < 0.54) return mix(c, d, (x - 0.32) / 0.22); if (x < 0.67) return mix(d, e, (x - 0.54) / 0.13); if (x < 0.80) return mix(e, f, (x - 0.67) / 0.13); return mix(f, g, clamp((x - 0.80) / 0.16, 0.0, 1.0)); }
`;
const GF = `in vec3 vP, vN; in float vLit; in float vSeed; out vec4 o; uniform float uStone;
${COMMON}${RAMP}
void main() {
  vec3 N = normalize(vN), V = normalize(uEye - vP), R = reflect(-V, N); if (uStone > 0.5) {
    // the set: tall cut stones, lit from the floor
    float up = clamp((vP.y - 1.0) / 26.0, 0.0, 1.0), k = 0.5 + 0.5 * dot(N, normalize(vec3(-0.72, 0.42, 0.55)));
    float a = k * k * 0.50 + 0.30 * pow(1.0 - up, 2.0) + 0.55 * smoothstep(0.86, 0.99, dot(R, normalize(vec3(0.5, 0.45, 0.74)))) + 0.10 * pow(1.0 - max(dot(N, V), 0.0), 3.0);
    vec3 c = logoRamp(clamp(a * (0.30 + 0.62 * vLit), 0.0, 1.0)) * (0.12 + 0.95 * vLit); c += screenLight(vP.x) * uOn * 0.10 * max(N.z, 0.0);
    o = vec4(withAir(c, vP), 1.0); return;
  }
  float f = 0.55 + 0.45 * dot(N, normalize(vec3(-0.5, 0.6, 0.62))), core = pow(max(dot(N, V), 0.0), 1.5);
  float hot = smoothstep(0.80, 0.98, dot(R, normalize(vec3(-0.35, 0.55, 0.76)))); vec3 c = mix(vec3(0.95, 0.40, 0.020), vec3(1.0, 0.72, 0.13), f) * (0.45 + 1.9 * f * f + 1.1 * core * f) + vec3(1.0, 0.86, 0.50) * hot * 1.6; o = vec4(c * vLit + WINE, 1.0);
}`;
const HV = `layout(location=0) in vec2 aP; layout(location=3) in vec4 iA; layout(location=4) in vec4 iB;
${COMMON}
out vec2 vUv; out float vOn; void main() { vec2 q = aP * vec2(0.082, 0.043) * 1.0; float t = (iB.x - 0.5) * 0.5; q = mat2(cos(t), sin(t), -sin(t), cos(t)) * q; vUv = aP * 0.5 + 0.5; vOn = iB.z; gl_Position = uVP * vec4(iA.xyz + vec3(q, 0.03), 1.0); }`;
const HF = `in vec2 vUv; in float vOn; out vec4 o; uniform sampler2DArray uM; uniform vec4 uSlide; ${COMMON}
void main() { vec2 b = smoothstep(vec2(0.0), vec2(0.05, 0.09), vUv) * smoothstep(vec2(0.0), vec2(0.05, 0.09), 1.0 - vUv); vec2 u = vec2(vUv.x, 1.0 - vUv.y) * 0.86 + 0.07; vec3 c = mix(textureLod(uM, vec3(u, uSlide.x), 3.0).rgb, textureLod(uM, vec3(u, uSlide.y), 3.0).rgb, step(vUv.x, uSlide.z)); o = vec4((c * 1.15 + 0.02) * b.x * b.y * vOn * uOn + vec3(0.002), 1.0); }`;

/* ---------- the screens, the backdrop, the lamps ---------- */
const SV = `layout(location=0) in vec2 aP; uniform vec4 uAt, uSize; ${COMMON} out vec2 vUv; out vec3 vP; void main() { vUv = aP * 0.5 + 0.5; vec2 q = aP * uSize.xy; vec3 w = vec3(uAt.x + q.x * cos(uAt.w), uAt.y + q.y, uAt.z + q.x * sin(uAt.w)); vP = w; gl_Position = uVP * vec4(w, 1.0); }`;
const SF = `in vec2 vUv; in vec3 vP; out vec4 o; uniform sampler2DArray uM; uniform vec4 uSlide, uSize; ${COMMON}
// a new picture arrives behind one slanted line of light
void main() {
  float x = vUv.x + (vUv.y - 0.5) * 0.16, go = uSlide.z * 1.24 - 0.12, w = step(x, go); vec2 u = vec2(vUv.x, 1.0 - vUv.y);
  vec3 a = texture(uM, vec3((u - 0.5) * (1.0 - uSlide.w * 0.05) + 0.5, uSlide.x)).rgb, b = texture(uM, vec3((u - 0.5) * (0.95 + (1.0 - uSlide.w) * 0.0) + 0.5, uSlide.y)).rgb;
  vec3 c = mix(a, b, w); float run = step(0.001, uSlide.z) * step(uSlide.z, 0.999); c += vec3(1.0, 0.72, 0.84) * (exp(-abs(x - go) * 420.0) * 3.2 + exp(-abs(x - go) * 26.0) * 0.32) * run;
  o = vec4(c * uSize.z, 1.0);
}`;
const BF = `in vec2 vUv; in vec3 vP; out vec4 o; uniform vec4 uSize; uniform float uFrame; ${COMMON}
float box(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
void main() {
  // the wall behind the stage: dark, with the screen's light bleeding into the haze round it
  float d = box(vP.xy, vec2(0.0, ${SY.toFixed(3)}), vec2(${(SW / 2).toFixed(2)}, ${(SH / 2).toFixed(3)}));
  vec3 L = screenLight(vP.x * 0.9) * uOn; vec3 c = WINE * 0.5 + L * (0.17 * exp(-max(d, 0.0) / 2.6) + 0.055 * exp(-max(d, 0.0) / 11.0)) + MAG * uOn * 0.035 * exp(-max(vP.y - 2.0, 0.0) / 12.0);
  o = vec4(c, 1.0);
}`;
const CF = `in vec2 vUv; in vec3 vP; out vec4 o; uniform sampler2D uC; uniform vec4 uSize; ${COMMON} void main() { vec3 c = texture(uC, vec2(vUv.x, 1.0 - vUv.y)).rgb; float l = dot(c, vec3(0.3, 0.5, 0.2)), up = clamp(vP.y / 34.0, 0.0, 1.0); vec3 S = screenLight(vP.x * 0.7); float br = 0.80 + 0.20 * sin(uT * 0.6 + vP.x * 0.11); c = mix(c, c * 0.6 + l * S * 1.6, 0.35) * br * uOn; c = mix(c, airAt(vec3(vP.xy, 0.0)), 0.20 + 0.25 * (1.0 - up)); o = vec4(c * 0.92, smoothstep(0.004, 0.05, l) * uOn); }`;
const EF = `in vec2 vUv; in vec3 vP; out vec4 o; uniform vec4 uSize; uniform vec3 uCol; ${COMMON} void main() { vec2 q = abs(vUv - 0.5) * 2.0 * uSize.xy; float e = max(q.x - uSize.x + 0.16, q.y - uSize.y + 0.16); if (e < 0.0) discard; o = vec4(uCol * uSize.z, 1.0); }`;
const LV = `layout(location=0) in vec2 aP; layout(location=3) in vec4 iA; layout(location=4) in vec4 iB; ${COMMON} out vec2 vQ; out vec4 vB;
void main() { vec3 a = iA.xyz, d = normalize(vec3(iB.x, iB.y, 0.10)); float v = aP.y * 0.5 + 0.5, L = iA.w; vec3 m = a + d * L * v, side = normalize(cross(d, uEye - m)); vQ = vec2(aP.x, v); vB = iB; gl_Position = uVP * vec4(m + side * aP.x * (0.10 + v * L * iB.z), 1.0); }`;
const LF = `in vec2 vQ; in vec4 vB; out vec4 o; ${COMMON} void main() { float a = 1.0 - vQ.x * vQ.x; float k = a * a * a * exp(-vQ.y * 3.4) * (1.0 - vQ.y) * smoothstep(0.0, 0.012, vQ.y); vec3 c = vB.w > 0.5 ? vec3(1.0, 0.30, 0.56) : vec3(0.95, 0.030, 0.27); o = vec4(c * k * 0.42 * uOn, 0.0); }`;
const HILL = `float hill(vec2 q) { float d = max(0.0, -q.y - 4.0), a = d * 0.040 + 0.0; vec2 p = q * 0.0125; float h = sin(p.x * 1.7 + p.y * 1.1) * 0.5 + sin(p.x * 0.7 - p.y * 2.3 + 2.1) * 0.6 + sin(p.x * 3.1 + p.y * 3.7 + 4.0) * 0.22; float side = min(pow(abs(q.x) / (60.0 + d * 0.55), 2.0), 1.6); return smoothstep(0.0, 160.0, d) * (h * (7.0 + 0.030 * d) + side * (12.0 + 0.05 * d) + d * 0.012); }`;
const TV = `layout(location=0) in vec2 aP; uniform float uSink; ${COMMON} ${HILL} out vec3 vP; void main() { float d = 6.0 + 1050.0 * pow(aP.y, 1.9); vec2 q = vec2(aP.x * (70.0 + d * 1.15), 4.0 - d); vP = vec3(q.x, hill(q) - 0.3 - uSink, q.y); gl_Position = uVP * vec4(vP, 1.0); }`;
const TF = `in vec3 vP; out vec4 o; ${COMMON} void main() { o = vec4(withAir(vec3(0.0008, 0.0002, 0.0005) + vec3(0.050, 0.0022, 0.0130) * uGold, vP), 1.0); }`;
const KF = `in vec2 vUv; in vec3 vP; out vec4 o; uniform vec4 uSize; ${COMMON} void main() { float y = max(vP.y, 0.0) / 1000.0, x = vP.x / 1000.0; vec3 c = WINE * (0.05 + 0.40 * exp(-y * 5.0)) + uGold * (vec3(0.62, 0.030, 0.150) * exp(-y * 19.0) * (0.30 + 0.70 * exp(-x * x * 6.0)) + vec3(0.150, 0.0048, 0.044) * exp(-y * 6.0) * (0.55 + 0.45 * exp(-x * x * 3.0)) + vec3(0.0100, 0.0005, 0.0040)); o = vec4(c, 1.0); }`;
// ideas too far away to see who is holding them
const DV = `layout(location=0) in vec4 iA; ${COMMON} ${HILL} uniform float uR, uPx; uniform vec4 uWave; out vec3 vC; void main() { vec3 p = vec3(iA.x, hill(iA.xy) + 1.9 + 0.35 * iA.w, iA.y); float r = distance(p.xz, vec2(${P0[0]}, ${P0[1]})), k = smoothstep(0.0, 0.16 * r + 3.0, uR - r * (0.92 + 0.16 * iA.z)); vec4 q = uVP * vec4(p, 1.0); gl_Position = q; float s = uPx * 0.170 / q.w; gl_PointSize = clamp(s, 1.5, 7.0); float w = 1.0 + uWave.y * exp(-pow((p.x / (0.6 * distance(p, uEye)) - uWave.x) * 2.6, 2.0));
  float d = distance(p, uEye), f = exp(-d * uHaze * 0.42), size = 0.35 + 1.5 * pow(fract(iA.z * 7.7 + iA.w * 3.3), 5.0); vec3 c = mix(vec3(1.0, 0.10, 0.34), vec3(1.0, 0.74, 0.13), clamp(f * 1.7 - 0.12, 0.0, 1.0)); vC = c * k * w * size * (0.78 + 0.22 * sin(uT * (0.8 + iA.z) + iA.w * 40.0)) * min(s / 1.5, 1.0) * mix(1.1, 3.0, f); }`;
const PTV = `layout(location=0) in vec4 iA; ${COMMON} uniform float uPx; out vec3 vC; void main() { vec4 q = uVP * vec4(iA.xyz, 1.0); gl_Position = q; float s = uPx * 0.170 / q.w; gl_PointSize = clamp(s, 1.5, 7.0); float f = exp(-distance(iA.xyz, uEye) * uHaze * 0.42); vC = mix(vec3(1.0, 0.10, 0.34), vec3(1.0, 0.74, 0.13), clamp(f * 1.7 - 0.12, 0.0, 1.0)) * iA.w * mix(0.8, 3.0, f); }`;
const DF = `in vec3 vC; out vec4 o; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float a = max(0.0, 1.0 - dot(q, q)); o = vec4(vC * a, 0.0); }`;

/* ---------- finishing: light spill and tone ---------- */
const QV = `layout(location=0) in vec2 aP; out vec2 vUv; void main() { vUv = aP * 0.5 + 0.5; gl_Position = vec4(aP, 0.0, 1.0); }`;
const DN = `in vec2 vUv; out vec4 o; uniform sampler2D uA; uniform vec2 uPx; uniform float uFirst; vec3 T(vec2 u) { vec4 q = texture(uA, u); vec3 c = q.rgb * (uFirst > 0.5 ? mix(0.10, 1.0, clamp(q.a, 0.0, 1.0)) : 1.0); return uFirst > 0.5 ? (any(isnan(c)) || any(isinf(c)) ? vec3(0.0) : clamp(c, 0.0, 60.0)) : c; }
void main() { vec3 c = T(vUv) * 4.0; for (int i = 0; i < 4; i++) { vec2 d = vec2(i % 2 == 0 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0); c += T(vUv + d * uPx) * 2.0; c += T(vUv + d.yx * vec2(2.0, 0.0) * uPx * 0.9) * 0.5 + T(vUv + vec2(0.0, d.y * 2.0) * uPx * 0.9) * 0.5; } c /= 16.0; if (uFirst > 0.5) { float m = max(c.r, max(c.g, c.b)); c *= smoothstep(0.35, 1.5, m) * min(1.0, 14.0 / max(m, 1e-3)); } o = vec4(c, 1.0); }`;
const UP = `in vec2 vUv; out vec4 o; uniform sampler2D uA, uB; uniform vec2 uPx; uniform float uK, uTint; void main() { vec3 c = vec3(0.0); for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) c += texture(uA, vUv + vec2(x, y) * uPx).rgb * float((2 - abs(x)) * (2 - abs(y))); c /= 16.0; float l = dot(c, vec3(0.45, 0.45, 0.10)); c = mix(c, l * vec3(1.30, 0.34, 0.36), uTint); o = vec4(texture(uB, vUv).rgb + c * uK, 1.0); }`;
const FN = `in vec2 vUv; out vec4 o; uniform sampler2D uA, uB; uniform float uBloom, uFilm, uFoot, uShade; uniform vec4 uBox; uniform vec3 uSrc;
// a smaller picture is enlarged with a sharp filter, so it does not go soft
vec3 shot(vec2 uv) { if (uSrc.z < 0.5) return texture(uA, uv).rgb; vec2 s = uSrc.xy, p = uv * s, c = floor(p - 0.5) + 0.5, f = p - c, w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w3 = f * f * (-0.5 + 0.5 * f), w2 = 1.0 - w0 - w1 - w3, w12 = w1 + w2, a = (c - 1.0) / s, b = (c + w2 / w12) / s, d = (c + 2.0) / s;
  vec3 r = texture(uA, vec2(b.x, a.y)).rgb * w12.x * w0.y + texture(uA, vec2(a.x, b.y)).rgb * w0.x * w12.y + texture(uA, b).rgb * w12.x * w12.y + texture(uA, vec2(d.x, b.y)).rgb * w3.x * w12.y + texture(uA, vec2(b.x, d.y)).rgb * w12.x * w3.y; return max(r / (w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y), 0.0); }
void main() { vec3 c = shot(vUv) + texture(uB, vUv).rgb * uBloom;
  // photographs keep their own colours; only what is brighter than paper rolls off
  float m = max(c.r, max(c.g, c.b)), t = m < 0.80 ? m : 0.80 + 0.20 * (1.0 - exp(-(m - 0.80) / 0.20)); vec3 q = c * (t / max(m, 1e-4)); q = mix(c, q, uFilm); q = mix(q, vec3(t), uFilm * clamp((m - 1.6) / 9.0, 0.0, 0.55) * vec3(1.0, 1.0, 0.86)); q = mix(q * 12.92, 1.055 * pow(max(q, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, q));
  // the page's own ground coming up from below as the scene leaves, and a quiet patch behind the small print
  float h = vUv.y / 0.34, a = h < 0.06 ? 1.0 : h < 0.26 ? mix(1.0, 0.86, (h - 0.06) / 0.20) : h < 0.58 ? mix(0.86, 0.45, (h - 0.26) / 0.32) : max(0.0, 0.45 * (1.0 - (h - 0.58) / 0.42));
  q = mix(q, vec3(16.0, 2.0, 9.0) / 255.0, uShade * 0.92 * (1.0 - smoothstep(0.30, 1.0, length((vUv - uBox.xy) / uBox.zw)))); q *= 1.0 - uFoot * smoothstep(0.22, 0.60, max(q.r, q.g)) * vec3(0.38, 0.62, 0.34); q = mix(q, vec3(7.0, 4.0, 5.0) / 255.0, a * uFoot);
  float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); o = vec4(q + (n - 0.5) / 255.0, 1.0); }`;

  // finishing touch: until the camera moves, the first picture must match the one the hero left on screen exactly
  const list = { body: [PV, PF], gem: [GV, GF], phone: [HV, HF], screen: [SV, SF], back: [SV, BF], edge: [SV, EF], plate: [SV, CF], land: [TV, TF], sky: [SV, KF], beam: [LV, LF], dots: [DV, DF], pts: [PTV, DF], down: [QV, DN], up: [QV, UP], fin: [QV, FN] };
  const nap = (ms) => new Promise((r) => setTimeout(r, ms)), par = gl.getExtension('KHR_parallel_shader_compile'), P = {};
  for (const k in list) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, list[k][0]], [gl.FRAGMENT_SHADER, list[k][1]]]) { const h = gl.createShader(t); gl.shaderSource(h, HEAD + s); gl.compileShader(h); gl.attachShader(p, h); } gl.linkProgram(p); P[k] = { p, u: {} }; }

  /* ---------- everything it needs, fetched while the shaders compile ---------- */
  const A0 = '/assets/night/', get = async (u) => { const r = await fetch(A0 + u, { priority: 'low' }); if (!r.ok) throw new Error(`${u} ${r.status}`); return r; };
  const pic = async (n) => createImageBitmap(await (await get(`${n}.webp`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const T_ = tall ? '-tall' : '', MAIN = ['d2298', 'd0151', 'lead', 'd0170', 'd1216', 'stat'], BACK = { lead: 'city', stat: 'd2302' }, SIDE = tall ? [] : ['d0184', 'd1229', 'd2376', 'd0192', 'd1222', 'd1248', 'd1233', 'd0155'];
  const shapes = get('people.json').then((r) => r.json());
  const [bin, table, plate, main, side] = await Promise.all([
    Promise.all([get('people.pack.gz'), shapes]).then(([r, t]) => unpack(r, t)), shapes, pic('plate'),
    Promise.all(MAIN.map((k) => pic(`m-${BACK[k] || k}${T_}`))), Promise.all(SIDE.map((k) => pic(`s-${k}`))),
    ...['700 100px "Stack Sans Notch"', '600 40px "Stack Sans Notch"', '500 40px "Stack Sans Notch"'].map((f) => document.fonts.load(f)),
  ]);
  if (par) while (!Object.values(P).every((o) => gl.getProgramParameter(o.p, par.COMPLETION_STATUS_KHR))) await nap(12);
  for (const k in P) { const { p, u } = P[k]; if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`night ${k}: ${gl.getProgramInfoLog(p)} ${gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join(' ')}`); for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); } await calm(40); if (dead) return null; }

  /* ---------- shapes ---------- */
  const buf = (d, t = gl.ARRAY_BUFFER) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, gl.STATIC_DRAW); return b; };
  const vbo = buf(bin), inst = gl.createBuffer(), folk = gl.createBuffer(), MAX = 7600, GEMS = 2600, PHONES = 1100, BEAM = 30, data = new Float32Array((GEMS + PHONES + BEAM) * 8), PF_ = 16, people = new Float32Array(MAX * PF_);
  const instAt = (o) => { gl.bindBuffer(gl.ARRAY_BUFFER, inst); for (const l of [3, 4]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o * 32 + (l - 3) * 16); gl.vertexAttribDivisor(l, 1); } };
  const folkAt = (o) => { gl.bindBuffer(gl.ARRAY_BUFFER, folk); for (let l = 0; l < 4; l++) { gl.enableVertexAttribArray(3 + l); gl.vertexAttribPointer(3 + l, 4, gl.FLOAT, false, PF_ * 4, o * PF_ * 4 + l * 16); gl.vertexAttribDivisor(3 + l, 1); } };
  await calm(40); const M = {}; for (const m of table) { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, true, 12, m.v); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 1, gl.SHORT, false, 12, m.v + 6); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 3, gl.BYTE, true, 12, m.v + 8); folkAt(0); const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, bin.subarray(m.i, m.i + m.n * 2), gl.STATIC_DRAW); M[m.name] = { v, n: m.n }; }
  const gemV = gl.createVertexArray(), gemN = STONE.length / 6; gl.bindVertexArray(gemV); buf(new Float32Array(STONE)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); instAt(0);
  const strip = (i) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); if (i) instAt(0); return v; }, quad = strip(false), quadI = strip(true);
  const points = (d) => { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); if (d) gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); return { v, b }; };
  const land = (() => { const nx = small ? 120 : 200, nz = small ? 60 : 84, a = [], ix = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) a.push(i / nx * 2 - 1, j / nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * (nx + 1) + i; ix.push(q, q + 1, q + nx + 1, q + 1, q + nx + 2, q + nx + 1); } const v = gl.createVertexArray(); gl.bindVertexArray(v); buf(new Float32Array(a)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); buf(new Uint32Array(ix), gl.ELEMENT_ARRAY_BUFFER); return { v, n: ix.length }; })();
  gl.bindVertexArray(null); await calm(40);

  /* ---------- who stands where ---------- */
  const r0 = rng(7), crowd = [], wide = tall ? 34 : 58, stepX = small && !tall ? 0.80 : 0.66;
  for (let z = 4.6; z < 92; z += z < 40 ? 0.86 : 0.817) for (let x = -wide; x < wide; x += stepX) {
    const px = x + (r0() - 0.5) * 0.42 + (Math.round(z / 0.86) % 2) * 0.33, pz = z + (r0() - 0.5) * 0.46, s = r0(), v = Math.floor(r0() * 8), k = r0(), t = r0(), gap = r0() < 0.05, sc = 0.93 + 0.13 * r0(), yaw = Math.PI + (r0() - 0.5) * 0.7, r = Math.hypot(px - P0[0], pz - P0[1]);
    if (!gap && r > 0.62) crowd.push({ x: px, z: pz, s, v, k, t, sc, yaw, r, first: false, phone: k < 0.13, near: r * (0.86 + 0.28 * t), w1: 0.7 + 0.5 * ((s * 7.3) % 1), w2: 1.1 + 0.6 * ((s * 3.1) % 1), cy: Math.cos(yaw), sy: Math.sin(yaw) });
  }
  // clothes: which of six, and how dark the skin is, both from the one number everybody has
  const TOPS = [0.030, 0.014, 0.020, 0.42, 0.36, 0.38, 0.22, 0.012, 0.070, 0.10, 0.012, 0.040, 0.12, 0.09, 0.105, 0.42, 0.05, 0.16], dress = (s) => { const q = (s * 13.7) % 1; return (q < 0.30 ? 0 : q < 0.48 ? 1 : q < 0.66 ? 2 : q < 0.80 ? 3 : q < 0.92 ? 4 : 5) + 0.98 * ((s * 29.1) % 1); };
  { const yaw = Math.PI - 0.12; crowd.push({ x: P0[0], z: P0[1], s: 0.31, v: 5, k: 0.9, t: 0, sc: 1, yaw, r: 0, first: true, phone: false, near: 0, w1: 0.83, w2: 1.68, cy: Math.cos(yaw), sy: Math.sin(yaw) }); }
  crowd.sort((a, b) => b.z - a.z); for (const q of crowd) { const a = 0.06 + 0.25 * q.t; q.dress = dress(q.s); q.ph = q.s * 6.2831; q.cs = q.cy * q.sc; q.ss = q.sy * q.sc; q.ca = Math.cos(a); q.sa = Math.sin(a); q.so = Math.sin(0.10 + 0.10 * q.sa); }
  // the few numbers that decide who is in the picture, side by side: all of them are looked at in every frame
  const CX = Float64Array.from(crowd, (q) => q.x), CZ = Float64Array.from(crowd, (q) => q.z), CV = Uint8Array.from(crowd, (q) => q.v), FIRST = crowd.findIndex((q) => q.first);
  await calm(40); if (dead) return null;
  const NF = small ? 14000 : 30000, far = new Float32Array(NF * 4); for (let i = 0; i < NF; i++) { const d = 48 + 940 * Math.pow(r0(), 1.75), z = P0[1] - d; far[i * 4] = (r0() * 2 - 1) * (d + 8) * (tall ? 0.42 : 0.80); far[i * 4 + 1] = z; far[i * 4 + 2] = r0(); far[i * 4 + 3] = r0(); }
  const farP = points(far), midP = points(null), mid = new Float32Array(MAX * 4);
  await calm(40);

  /* ---------- pictures ---------- */
  const MW = tall ? 960 : 1600, MH = tall ? 1200 : 842, canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  // two of the six have words on them. A picture goes to the graphics card a band at a time, one a frame, so nothing on the page stalls: n rows of it, from row y down
  let pen = null; const rows = (w) => Math.ceil(340000 / w);
  function slide(kind, img, y, n) {
    pen ||= canvas(MW, rows(MW)).getContext('2d', { willReadFrequently: true }); const g = pen, c = g.canvas; if (c.height !== n) c.height = n; g.setTransform(1, 0, 0, 1, 0, -y); g.textAlign = 'start'; g.drawImage(img, 0, 0, MW, MH);
    if (kind === 'stat') {
      g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(214,64,136)'; g.fillRect(0, 0, MW, MH); g.globalCompositeOperation = 'source-over';
      const q = g.createLinearGradient(0, 0, 0, MH); q.addColorStop(0, 'rgba(40,2,20,.74)'); q.addColorStop(0.62, 'rgba(40,2,20,.60)'); q.addColorStop(1, 'rgba(28,2,15,.12)'); g.fillStyle = q; g.fillRect(0, 0, MW, MH);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `700 ${tall ? 212 : 330}px "Stack Sans Notch"`; if ('letterSpacing' in g) g.letterSpacing = tall ? '-5px' : '-8px'; g.fillText('18,000+', MW / 2, tall ? 560 : 420); if ('letterSpacing' in g) g.letterSpacing = '0px'; g.font = `500 ${tall ? 70 : 92}px "Stack Sans Notch"`; g.fillStyle = '#ffd9e7'; g.fillText('people at past editions', MW / 2, tall ? 668 : 552); return c;
    }
    const q = tall ? g.createLinearGradient(0, 0, 0, MH) : g.createLinearGradient(0, 0, MW, 0); q.addColorStop(0, 'rgba(214,8,104,.96)'); q.addColorStop(tall ? 0.66 : 0.50, 'rgba(170,6,82,.86)'); q.addColorStop(1, 'rgba(120,4,58,.05)'); g.fillStyle = q; g.fillRect(0, 0, MW, MH);
    g.fillStyle = '#fff'; g.font = `600 ${tall ? 77 : 82}px "Stack Sans Notch"`;
    const lines = tall ? ['E-Summit is', 'BIT Mesra’s', 'entrepreneurship', 'festival: three days', 'in March for founders,', 'investors, students', 'and people who', 'work at start-ups.'] : ['E-Summit is BIT Mesra’s', 'entrepreneurship festival:', 'three days in March for', 'founders, investors, students', 'and people who work', 'at start-ups.'];
    lines.forEach((l, i) => g.fillText(l, tall ? 72 : 96, (tall ? 200 : 196) + i * (tall ? 88 : 96))); return c;
  }
  const array = async (w, h, list) => {
    const t = gl.createTexture(), lv = Math.floor(Math.log2(Math.max(w, h))) + 1; gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, gl.SRGB8_ALPHA8, w, h, list.length); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    for (let i = 0; i < list.length; i++) for (let y = 0; y < h; y += rows(w)) {
      const n = Math.min(rows(w), h - y), [kind, img] = list[i], part = kind ? null : await createImageBitmap(img, 0, y, w, n, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }); await calm(40); if (dead) return t;
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, y, i, w, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, part || slide(kind, img, y, n)); part?.close();
    }
    await calm(); gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.CLAMP_TO_EDGE); if (ANI) gl.texParameterf(gl.TEXTURE_2D_ARRAY, ANI.TEXTURE_MAX_ANISOTROPY_EXT, 4); return t;
  };
  const flat2 = (src, f) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, f, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
  const lights = tall ? LIGHTS.tall : LIGHTS.wide, mainT = await array(MW, MH, MAIN.map((k, i) => [BACK[k] ? k : '', main[i]])), sideT = SIDE.length ? await array(900, 600, side.map((b) => ['', b])) : null; await calm(); const plateT = flat2(plate, gl.SRGB8_ALPHA8);
  [...main, ...side, plate].forEach((b) => b.close());
  await calm();

  /* ---------- targets ---------- */
  let W = 0, H = 0, FW = 0, FH = 0, level = 1; const RT = {}; let chain = [];
  const SOFT = gl.getExtension('EXT_color_buffer_float') ? gl.R11F_G11F_B10F : gl.RGBA16F, tex = (w, h, f = gl.RGBA16F) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t; };
  const fbo = (t) => { const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return f; };
  let cw = cv.clientWidth, ch = cv.clientHeight; const sized = new ResizeObserver(() => { cw = cv.clientWidth; ch = cv.clientHeight; }); sized.observe(cv);
  function size() {
    if (!cw || !ch) return;
    const k = Math.min(devicePixelRatio || 1, small ? 1.75 : 1.5, Math.sqrt((small ? 1.0e6 : 2.1e6) / (cw * ch))), fw = Math.round(cw * k), fh = Math.round(ch * k), w = Math.round(fw * level), h = Math.round(fh * level); if (w === W && h === H && fw === FW) return; W = w; H = h;
    if (fw !== FW || fh !== FH) { FW = cv.width = fw; FH = cv.height = fh; if (RT.p) { gl.deleteTexture(RT.pt); gl.deleteFramebuffer(RT.p); } RT.pt = tex(FW, FH); RT.p = fbo(RT.pt); }
    if (RT.ms) { gl.deleteFramebuffer(RT.ms); gl.deleteRenderbuffer(RT.c); gl.deleteRenderbuffer(RT.d); gl.deleteTexture(RT.t); gl.deleteFramebuffer(RT.f); for (const l of chain) { gl.deleteTexture(l.t); gl.deleteFramebuffer(l.f); gl.deleteTexture(l.t2); gl.deleteFramebuffer(l.f2); } }
    // half the bytes for every one of the four samples a point is made of: a quarter off the time the whole picture takes
    const most = (f) => Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, f, gl.SAMPLES)?.[0] || 0), F = SOFT !== gl.RGBA16F && most(SOFT) >= most(gl.RGBA16F) ? SOFT : gl.RGBA16F, n = most(F), rb = (f) => { const r = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, W, H); return r; }; RT.c = rb(F); RT.d = rb(gl.DEPTH_COMPONENT24);
    RT.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, RT.ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, RT.c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, RT.d);
    RT.t = tex(W, H, F); RT.f = fbo(RT.t); chain = []; for (let i = 0; i < 6; i++) { w2 = Math.max(2, (i ? w2 : W) >> 1); h2 = Math.max(2, (i ? h2 : H) >> 1); const t = tex(w2, h2, SOFT), t2 = tex(w2, h2, SOFT); chain.push({ w: w2, h: h2, t, f: fbo(t), t2, f2: fbo(t2) }); }
  }
  let w2 = 0, h2 = 0;

  /* ---------- where the camera is ---------- */
  const cam = { x: 0, y: 0, z: 0, h: 0 }, vp = new Float32Array(16);
  function look(p, t, lean) {
    const A = W / H, cover = coverAt(A), D1 = tall ? Math.min(78, Math.max(51, SW * 1.10 / (2 * TAN * A))) : Math.max(60, SW * 1.12 / (2 * TAN * A)), k = sm5(p, ...B.pull), cr = sm5(p, ...B.crane), up = sm5(p, 8.0, 9.9), dn = sm(p, 6.6, 7.35), few = sm5(p, 7.75, 8.6), last = sm5(p, 11.2, 12.6), push = sm5(p, 3.75, 4.3) * (1 - sm5(p, 4.75, 5.45));
    let z = mix(cover, D1, k) - push * (tall ? 3 : 6) + cr * (tall ? 3 : 7), y = mix(SY, 1.80, k) + cr * 2.1, h = mix(0.5, tall ? 0.30 : 0.235, k) - push * 0.02 + cr * 0.035, x = tall ? 0 : Math.sin(lin(p, 1.6, 5.6) * Math.PI * 2) * 2.2 * k * (1 - cr);
    // back down among people for the first idea, then up over all of them
    z = mix(z, tall ? 55.4 : 54.9, dn) + up * 9 + few * 2.2; y = mix(y, 1.80, dn) + up * 2.2 + few * 0.5 + last * 1.2; h = mix(mix(h, 0.40, dn), tall ? 0.42 : 0.385, up) - last * 0.02; x = mix(x, tall ? 0.50 : 0.25, dn);
    cam.x = x + (Math.sin(t * 0.21) * 0.10 + lean * mix(1.2, 0.35, dn)) * k; cam.y = y + Math.sin(t * 0.17 + 1) * 0.04 * k; cam.z = z; cam.h = h;
    // it looks straight ahead; the picture is slid up or down instead, so the screen never leans
    const n = 0.25, f = 1400, fy = 1 / TAN, fx = fy / A, s = 2 * h - 1; vp.fill(0); vp[0] = fx; vp[5] = fy; vp[9] = -s; vp[10] = -(f + n) / (f - n); vp[11] = -1; vp[12] = -fx * cam.x; vp[13] = -fy * cam.y + s * z; vp[14] = -2 * f * n / (f - n) + (f + n) / (f - n) * z; vp[15] = z;
  }

  /* ---------- one frame ---------- */
  const U = { t: 0, on: 0, gold: 0, haze: 0, L: new Float32Array(15) };
  const use = (o) => { gl.useProgram(o.p); const g = o.u; gl.uniformMatrix4fv(g.uVP, false, vp); if (g.uEye) gl.uniform3f(g.uEye, cam.x, cam.y, cam.z); if (g.uT) gl.uniform1f(g.uT, U.t); if (g.uL) gl.uniform3fv(g.uL, U.L); if (g.uOn) gl.uniform1f(g.uOn, U.on); if (g.uGold) gl.uniform1f(g.uGold, U.gold); if (g.uHaze) gl.uniform1f(g.uHaze, U.haze); return g; };
  const bind = (i, t, k = gl.TEXTURE_2D) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(k, t); };
  const panel = (g, x, y, z, turn, hw, hh, a) => { gl.uniform4f(g.uAt, x, y, z, turn); gl.uniform4f(g.uSize, hw, hh, a, 0); gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  const slot = new Uint8Array(MAX), vis = new Uint16Array(MAX), count = new Uint32Array(32), at = new Uint32Array(33), put = new Uint32Array(32);
  let info = {};
  function draw(p, t, lean = 0, foot = 0, box = null) {
    size(); if (!W) return; look(p, t, lean);
    const c = cam, A = W / H, S = B.show; let i = 0; while (i < S.length && p > S[i] + 0.34) i++;
    const a = Math.min(i, MAIN.length - 1), b = Math.min(i + 1, MAIN.length - 1), wipe = i < S.length ? sm(p, S[i] - 0.02, S[i] + 0.34) : 0, drift = lin(p, i ? S[i - 1] : 0, i < S.length ? S[i] : S[i - 1] + 1.5);
    const off = sm(p, ...B.black), on = (1 - off) * sm(p, 0.35, 1.0), rad = p < B.spread[0] ? 0 : 0.9 * Math.exp(lin(p, ...B.spread) * 6.9);
    for (let k = 0; k < 15; k++) U.L[k] = mix(lights[a][k], lights[b][k], wipe); U.t = t; U.on = on; U.gold = sm(p, 8.25, 9.6); U.haze = mix(0.0105, 0.0095, off);
    const sat = sm(p, B.sat, B.sat + 0.7), sun = sm(p, B.sun, B.sun + 0.7), wx = sun > 0 ? mix(1.4, -1.4, sun) : mix(-1.4, 1.4, sat), wa = 1.5 * Math.sin(Math.PI * (sun > 0 ? sun : sat));
    let g;
    // the last step, onto the page
    const finish = (src, sw, sh, bloom, soft) => { const u = P.fin.u; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, FW, FH); gl.useProgram(P.fin.p); gl.bindVertexArray(quad); gl.uniform1i(u.uA, 0); gl.uniform1i(u.uB, 1); gl.uniform1f(u.uBloom, bloom); gl.uniform3f(u.uSrc, sw, sh, sw < FW ? 1 : 0); gl.uniform1f(u.uFilm, sm(p, 0.1, 0.8)); gl.uniform1f(u.uFoot, foot); gl.uniform1f(u.uShade, box ? sm(p, 5.70, 6.0) * (1 - sm(p, 6.6, 6.85)) : 0); if (box) gl.uniform4fv(u.uBox, box); bind(0, src); bind(1, soft); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    // while it is only the photograph, filling the screen, it is drawn at full size whatever the machine
    if (p < 0.35) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, RT.p); gl.viewport(0, 0, FW, FH); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); g = use(P.screen); gl.uniform1i(g.uM, 0); bind(0, mainT, gl.TEXTURE_2D_ARRAY); gl.uniform4f(g.uSlide, a, b, wipe, drift * sm(p, 0.2, 1)); panel(g, 0, SY, 0, 0, SW / 2, SH / 2, 1);
      finish(RT.pt, FW, FH, 0, chain[0].t); info = { n: 0, tris: 0, W, H, level }; return;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, RT.ms); gl.viewport(0, 0, W, H); gl.clearColor(0.0012, 0.0002, 0.0006, 1); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const behind = () => { if (off < 1) {
      if (p > 0.34) {
        g = use(P.back); panel(g, 0, 24, -19, 0, 130, 40, 1);
        // the set, rendered once by the film's own renderer
        g = use(P.plate); gl.uniform1i(g.uC, 0); bind(0, plateT); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); panel(g, 0, 19.4, -9, 0, 64, 20, 1); gl.disable(gl.BLEND); gl.depthMask(true);
      }
      g = use(P.screen); gl.uniform1i(g.uM, 0); bind(0, mainT, gl.TEXTURE_2D_ARRAY); gl.uniform4f(g.uSlide, a, b, wipe, drift * sm(p, 0.2, 1)); panel(g, 0, SY, 0, 0, SW / 2, SH / 2, 1 - off);
      const so = sm(p, 1.05, 1.5) * (1 - off);
      if (sideT && so > 0) { bind(0, sideT, gl.TEXTURE_2D_ARRAY); for (const s of [-1, 1]) { const q = s < 0 ? 0 : 4; gl.uniform4f(g.uSlide, (a + q) % 8, (b + q) % 8, wipe, 0); panel(g, s * 32.6, 11.2, 4.4, -s * 0.44, 9.6, 6.4, 0.82 * so); } }
      g = use(P.edge); gl.uniform3f(g.uCol, 1.0, 0.28, 0.56); panel(g, 0, SY, 0.05, 0, SW / 2 + 0.26, SH / 2 + 0.26, 1.1 * on); if (sideT && so > 0) for (const s of [-1, 1]) panel(g, s * 32.6, 11.2, 4.45, -s * 0.44, 9.85, 6.65, 0.9 * so);
      gl.uniform3f(g.uCol, 1.0, 0.03, 0.30); panel(g, 0, 2.1, 5.2, 0, 47, 0.07, 1.8 * on);
    }
    if (off > 0.5) { g = use(P.sky); panel(g, 0, 480, -1080, 0, 1500, 520, 1); g = use(P.land); gl.uniform1f(g.uSink, 0); gl.bindVertexArray(land.v); gl.drawElements(gl.TRIANGLES, land.n, gl.UNSIGNED_INT, 0); } };

    // people: near ones in full, further ones simpler
    const q0 = (small ? 0.72 : level) * mix(1, 0.78, sm(p, 8.2, 9.2)), nearD = 5.4 * q0, midD = 12 * q0, farD = 25 * q0, half = TAN * A * 1.04, dF = c.z - P0[1]; let n = 0, nG = 0, nP = 0, nM = 0; count.fill(0);
    const gAt = 0, hAt = GEMS * 8;
    // who can be seen, nearest first, and how much detail each of them gets
    if (p > 0.55) { const cx = c.x, cz = c.z, aisle = p > 7, toward = (P0[0] - cx) / dF; for (let j = 0; j < CX.length && n < MAX; j++) {
      const d = cz - CZ[j], dx = CX[j] - cx, w = d * half + 1.1; if (d < 0.9 || dx > w || -dx > w || (d < 2.3 && dx < 1.5 && dx > -1.5)) continue;
      if (aisle && j !== FIRST && d < dF - 0.15) { const e = CX[j] - (cx + toward * d); if (e < 0.62 && e > -0.62) continue; }
      const k = (d < nearD ? 0 : d < midD ? 8 : d < farD ? 16 : 24) + CV[j]; slot[n] = k; count[k]++; vis[n++] = j;
    } }
    if (n) {
      // their places in the list: by how much detail they get, then by build; nearest first, and the arms of one level lie together
      let s = 0; for (let k = 0; k < 32; k++) { put[k] = at[k] = s; s += count[k]; } at[32] = s;
      for (let i = 0; i < n; i++) {
        const q = crowd[vis[i]], o = put[slot[i]]++ * PF_, l = slot[i] >> 3, d = c.z - q.z;
        const own = q.first ? sm(p, B.one, B.one + 0.42) : rad > 0 ? clamp((rad - q.near) / (0.35 + q.r * 0.16)) : 0, lit = own * own * (3 - 2 * own); let wv = 0; if (lit > 0 && wa > 0.01) { const e = ((q.x - c.x) / (0.6 * Math.max(6, d)) - wx) * 2.6; if (e < 2.6 && e > -2.6) wv = wa * Math.exp(-e * e); }
        const show = q.phone && !lit ? sm(p, 1.2 + q.t * 0.4, 1.6 + q.t * 0.4) * (1 - sm(p, 6.95 + q.t * 0.2, 7.25 + q.t * 0.2)) : 0;
        let ca = q.ca, sa = q.sa, so = q.so; if (lit > 0 || show > 0) { const ang = mix(mix(0.06 + 0.25 * q.t, 2.32 + 0.2 * q.t, show), 2.62 + 0.36 * q.t + 0.10 * wv, sm(lit, 0, 0.75)); ca = sine(ang + Math.PI / 2); sa = sine(ang); so = sine(0.10 + 0.10 * sa); }
        const li = lit > 0 ? lit * (0.88 + 0.12 * sine(t * 1.7 + q.s * 40)) * (1 + 0.9 * wv) : 0, sway = sine(t * q.w1 + q.ph) * 0.022, nod = sine(t * q.w2 + q.ph * 2) * 0.010;
        people[o] = q.x; people[o + 1] = q.z; people[o + 2] = q.cs; people[o + 3] = q.ss; people[o + 4] = q.s; people[o + 5] = li; people[o + 6] = sway; people[o + 7] = q.dress; people[o + 8] = ca; people[o + 9] = sa; people[o + 10] = so; people[o + 11] = q.sc; people[o + 15] = nod;
        if (lit > 0 || show > 0.3) { // where the hand is: the same sum the shader does
          const Y1 = ca * -0.66 + sa * 0.07; let Z = ca * 0.07 + sa * 0.66, X = 0.178 - so * Y1; const Y = 1.405 + Math.sqrt(1 - so * so) * Y1, bl = Y * Y * 0.36; X += sway * bl; Z += nod * bl; const hx = (q.cy * X + q.sy * Z) * q.sc + q.x, hy = Y * q.sc, hz = (q.cy * Z - q.sy * X) * q.sc + q.z; people[o + 12] = hx; people[o + 13] = hy; people[o + 14] = hz;
          if (lit > 0.01) {
            if (l === 3 || nG >= GEMS) { const m = nM++ * 4; mid[m] = hx; mid[m + 1] = hy; mid[m + 2] = hz; mid[m + 3] = li * (0.45 + q.t); }
            else { const m = gAt + nG++ * 8; data[m] = hx; data[m + 1] = hy + 0.05 * q.sc; data[m + 2] = hz; data[m + 3] = 0.112 * (0.4 + 0.6 * lit) * (q.first ? 1.25 : 1); data[m + 4] = q.s; data[m + 5] = q.s * 6; data[m + 6] = li; data[m + 7] = 0; }
          } else if (show > 0.3 && nP < PHONES) { const m = hAt + nP++ * 8; data[m] = hx; data[m + 1] = hy; data[m + 2] = hz; data[m + 3] = 1; data[m + 4] = q.s; data[m + 5] = 0; data[m + 6] = show; data[m + 7] = 0; }
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, folk); gl.bufferData(gl.ARRAY_BUFFER, people, gl.DYNAMIC_DRAW, 0, n * PF_);
    }
    const bAt = (GEMS + PHONES) * 8; if (on > 0.01 && p > 0.5) for (let k = 0; k < BEAM; k++) { const u = k / (BEAM - 1) * 2 - 1, h = u * 1.30, w = Math.sin(t * 0.32 + k * 0.55) * 0.16 + Math.sin(t * 0.23 + k * 1.3) * 0.10, o = bAt + k * 8; data[o] = Math.sin(h) * 15; data[o + 1] = 15 + Math.cos(h) * 5; data[o + 2] = -4; data[o + 3] = 58; data[o + 4] = Math.sin(h - w); data[o + 5] = Math.cos(h - w); data[o + 6] = 0.024; data[o + 7] = k % 4 === 1 ? 1 : 0; }
    gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); for (const [o, many] of [[gAt, nG], [hAt, nP], [bAt, on > 0.01 && p > 0.5 ? BEAM : 0]]) if (many) gl.bufferSubData(gl.ARRAY_BUFFER, o * 4, data, o, many * 8);
    let tris = 0;
    if (n) {
      g = use(P.body); gl.uniform4f(g.uFirst, P0[0] + 0.1, 2.08, P0[1], 0); gl.uniform1f(g.uNear, sm(p, B.one + 0.1, B.one + 0.45) * (1 - sm(p, 8.2, 8.9))); gl.uniform3fv(g.uTop, TOPS); gl.enable(gl.CULL_FACE);
      const some = (m, from, many) => { gl.bindVertexArray(m.v); gl.bindBuffer(gl.ARRAY_BUFFER, folk); for (let l = 0; l < 4; l++) gl.vertexAttribPointer(3 + l, 4, gl.FLOAT, false, PF_ * 4, from * PF_ * 4 + l * 16); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, many); tris += m.n / 3 * many; };
      gl.uniform1f(g.uArm, 0); for (let k = 0; k < 32; k++) if (count[k]) some(M[`b${k & 7}l${k >> 3}`], at[k], count[k]);
      gl.uniform1f(g.uArm, 1); for (let l = 0; l < 4; l++) if (at[l * 8 + 8] > at[l * 8]) some(M[`a0l${l}`], at[l * 8], at[l * 8 + 8] - at[l * 8]);
      gl.disable(gl.CULL_FACE);
    }
    behind();
    if (nG) { g = use(P.gem); gl.uniform1f(g.uStone, 0); gl.bindVertexArray(gemV); instAt(0); gl.drawArraysInstanced(gl.TRIANGLES, 0, gemN, nG); }
    if (nP) { g = use(P.phone); gl.uniform1i(g.uM, 0); bind(0, mainT, gl.TEXTURE_2D_ARRAY); gl.uniform4f(g.uSlide, a, b, wipe, 0); gl.bindVertexArray(quadI); instAt(GEMS); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nP); }
    // light in the air
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false);
    if (on > 0.01 && p > 0.5) { use(P.beam); gl.bindVertexArray(quadI); instAt(GEMS + PHONES); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, BEAM); }
    if (nM) { g = use(P.pts); gl.uniform1f(g.uPx, H / (2 * TAN)); gl.bindVertexArray(midP.v); gl.bindBuffer(gl.ARRAY_BUFFER, midP.b); gl.bufferData(gl.ARRAY_BUFFER, mid, gl.DYNAMIC_DRAW, 0, nM * 4); gl.drawArrays(gl.POINTS, 0, nM); }
    if (rad > 20) { g = use(P.dots); gl.uniform1f(g.uR, rad); gl.uniform1f(g.uPx, H / (2 * TAN)); gl.uniform4f(g.uWave, wx, wa, 0, 0); gl.bindVertexArray(farP.v); gl.drawArrays(gl.POINTS, 0, NF); }
    gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.DEPTH_TEST);

    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, RT.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, RT.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]); gl.bindVertexArray(quad);
    const bloom = mix(0.10, 0.26, off) * sm(p, 0.3, 0.9); let cur = chain[0].t;
    if (bloom > 0) {
      gl.useProgram(P.down.p); gl.uniform1i(P.down.u.uA, 0); let src = RT.t, sw = W, sh = H; for (let k = 0; k < chain.length; k++) { const l = chain[k]; gl.bindFramebuffer(gl.FRAMEBUFFER, l.f); gl.viewport(0, 0, l.w, l.h); bind(0, src); gl.uniform2f(P.down.u.uPx, 1 / sw, 1 / sh); gl.uniform1f(P.down.u.uFirst, k ? 0 : 1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); src = l.t; sw = l.w; sh = l.h; }
      gl.useProgram(P.up.p); gl.uniform1i(P.up.u.uA, 0); gl.uniform1i(P.up.u.uB, 1); cur = chain[chain.length - 1].t; for (let k = chain.length - 2; k >= 0; k--) { const l = chain[k], q = chain[k + 1]; gl.bindFramebuffer(gl.FRAMEBUFFER, l.f2); gl.viewport(0, 0, l.w, l.h); bind(0, cur); bind(1, l.t); gl.uniform2f(P.up.u.uPx, 1 / q.w, 1 / q.h); gl.uniform1f(P.up.u.uK, 0.9); gl.uniform1f(P.up.u.uTint, 0.30 * off); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); cur = l.t2; }
    }
    finish(RT.t, W, H, bloom, cur);
    info = { n, tris: Math.round(tris), gems: nG, mid: nM, phones: nP, W, H, level };
  }
  return {
    draw,
    // the first use of a program is slow on some machines: use each once before anyone is looking
    async warm() { for (const p of [0, 3, 7.7, 9.4]) { await calm(); if (dead) break; draw(p, 1); gl.flush(); } }, get info() { return info; }, get W() { return W; }, // how long the graphics chip works on moment p, by its own clock where it has one: the hero is being drawn at the same time
    async cost(p) {
      const tq = gl.getExtension('EXT_disjoint_timer_query_webgl2');
      if (tq) { const q = gl.createQuery(); gl.getParameter(tq.GPU_DISJOINT_EXT); gl.beginQuery(tq.TIME_ELAPSED_EXT, q); draw(p, 1); gl.endQuery(tq.TIME_ELAPSED_EXT); gl.flush(); for (let i = 0; i < 30; i++) { await nap(10); if (dead) return 0; if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) { const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6, off = gl.getParameter(tq.GPU_DISJOINT_EXT); gl.deleteQuery(q); if (!off && ms > 0.05) return ms; break; } } }
      const px = new Uint8Array(4), ask = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ask(); const t = performance.now(); draw(p, 1); ask(); return (performance.now() - t) * 0.8;
    },
    // a machine that cannot keep up gets fewer pixels and simpler people, never fewer frames
    ease() { if (level < 0.6) return false; level *= 0.82; return true; },
    lose() { dead = true; sized.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
