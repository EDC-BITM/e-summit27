(() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __export = (target2, all) => {
    for (var name in all)
      __defProp(target2, name, { get: all[name], enumerable: true });
  };
  var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

  // source:src\js\gl\night-frame.js
  function openCrop(aspect, tall) {
    const [w, h] = tall ? SCREEN_TALL : SCREEN_WIDE, vh = 2 * (tall ? TAN_TALL : TAN_WIDE) * coverFor(aspect, tall);
    const pw = tall ? 1066 / 2e3 : 1, ph = tall ? 1 : 2e3 / 1.9 / 1333, top = tall ? 0 : (1 - ph) * 0.45;
    const cw = pw * vh * aspect / w, ch = ph * vh / h;
    return [cw, ch, 0.5 - cw / 2, top + ph / 2 - ch / 2];
  }
  var TAN_WIDE, TAN_TALL, isTall, SCREEN_WIDE, SCREEN_TALL, IN, coverFor;
  var init_night_frame = __esm({
    "source:src\\js\\gl\\night-frame.js"() {
      TAN_WIDE = Math.tan(15 * Math.PI / 180);
      TAN_TALL = Math.tan(21 * Math.PI / 180);
      isTall = (aspect) => aspect < 0.95;
      SCREEN_WIDE = [40, 40 / 1.9];
      SCREEN_TALL = [18, 22.5];
      IN = 0.985;
      coverFor = (aspect, tall) => {
        const [w, h] = tall ? SCREEN_TALL : SCREEN_WIDE, t = 2 * (tall ? TAN_TALL : TAN_WIDE);
        return Math.min(w / (t * aspect), h / t) * IN;
      };
    }
  });

  // source:src\js\gl\unpack.js
  async function unpack(res, table) {
    const b = new Uint8Array(await new Response(res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    let V = 0, end = 0;
    for (const m of table) {
      V += m.nv;
      end = Math.max(end, m.i + (m.n + 1 >> 1) * 4);
    }
    const N2 = table.reduce((a, m) => a + m.n, 0), raw = new ArrayBuffer(end), S2 = new Int16Array(raw), C = new Int8Array(raw), I2 = new Uint16Array(raw), J = V * 11;
    let v = 0, n = 0, t = performance.now();
    for (const m of table) {
      for (let k = 0; k < 4; k++) for (let i = 0, p = 0, lo = V * k * 2 + v, o = m.v / 2 + k; i < m.nv; i++, o += 6) {
        const z = b[lo + i] | b[lo + V + i] << 8;
        S2[o] = p = p + (z >>> 1 ^ -(z & 1));
      }
      for (let k = 0; k < 3; k++) for (let i = 0, p = 0, at = V * (8 + k) + v, o = m.v + 8 + k; i < m.nv; i++, o += 12) {
        const z = b[at + i];
        C[o] = p = p + (z >>> 1 ^ -(z & 1));
      }
      for (let i = 0, top = 0, lo = J + n, o = m.i / 2; i < m.n; i++) {
        const z = b[lo + i] | b[lo + N2 + i] << 8, x = top - (z >>> 1 ^ -(z & 1));
        I2[o + i] = x;
        if (x === top) top++;
      }
      v += m.nv;
      n += m.n;
      if (performance.now() - t > 5) {
        await nap();
        t = performance.now();
      }
    }
    return new Uint8Array(raw);
  }
  var nap;
  var init_unpack = __esm({
    "source:src\\js\\gl\\unpack.js"() {
      nap = () => new Promise((r) => setTimeout(r, 0));
    }
  });

  // source:src\js\gl\night.js
  var night_exports = {};
  __export(night_exports, {
    createNight: () => createNight
  });
  async function createNight(cv, { tall = false, small = false, calm = () => new Promise((r) => requestAnimationFrame(r)) } = {}) {
    const gl = cv.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return null;
    gl.getExtension("OES_texture_float_linear");
    const ANI = gl.getExtension("EXT_texture_filter_anisotropic");
    let dead = false;
    const TAN = tall ? TAN_TALL : TAN_WIDE, [SW, SH] = tall ? SCREEN_TALL : SCREEN_WIDE, SY = 3.4 + SH / 2;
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
    // Surfaces. One tiling layer each, drawn once by the graphics chip (see MT): slope in rg,
    // roughness in b, albedo in a, where a half leaves the colour as it is.
    const SURF = `
uniform sampler2DArray uMat;
const float FLEECE = 0.0, JERSEY = 1.0, RIB = 2.0, WEAVE = 3.0, DENIM = 4.0, NYLON = 5.0, SKIN = 6.0, CONCRETE = 7.0, PANEL = 8.0;
// Cook-Torrance: GGX, Smith-Schlick, Schlick
vec3 ggx(vec3 N, vec3 V, vec3 L, float rough, vec3 f0) {
  vec3 H = normalize(V + L); float a = rough * rough, a2 = a * a, nh = max(dot(N, H), 0.0), nl = max(dot(N, L), 0.0), nv = max(dot(N, V), 0.05), k = (rough + 1.0) * (rough + 1.0) * 0.125, q = nh * nh * (a2 - 1.0) + 1.0;
  return (f0 + (1.0 - f0) * pow(1.0 - max(dot(V, H), 0.0), 5.0)) * (a2 / (3.14159 * q * q) * 0.25 * nl / ((nv * (1.0 - k) + k) * (nl * (1.0 - k) + k)));
}
`;
    const PV = `layout(location=0) in vec3 aP; layout(location=1) in float aM; layout(location=2) in vec3 aN; layout(location=3) in vec4 iA; layout(location=4) in vec4 iB; layout(location=5) in vec4 iC; layout(location=6) in vec4 iD; layout(location=7) in vec4 iPose;
${COMMON}
// everything that is the same for a whole person is worked out once, in draw(): iA place and turn, iB seed, light, sway, clothes, iC the raised arm and height, iD the hand and nod
vec3 hairTone(float s) { float q = h1(s * 7.13 + 0.37); return q < 0.52 ? vec3(0.011, 0.007, 0.007) : q < 0.80 ? vec3(0.026, 0.013, 0.009) : q < 0.95 ? vec3(0.052, 0.022, 0.012) : vec3(0.075, 0.066, 0.064); }
vec3 gearTone(float s) { float q = h1(s * 3.71 + 0.11) * 7.0; return q < 1.0 ? vec3(0.018, 0.016, 0.022) : q < 2.0 ? vec3(0.20, 0.022, 0.032) : q < 3.0 ? vec3(0.030, 0.060, 0.17) : q < 4.0 ? vec3(0.40, 0.37, 0.33) : q < 5.0 ? vec3(0.27, 0.125, 0.032) : q < 6.0 ? vec3(0.036, 0.075, 0.062) : vec3(0.21, 0.080, 0.125); }
uniform float uArm, uMir; uniform vec3 uTop[14]; out vec4 vWear; out vec4 vPK, vLL; out vec3 vN, vC, vO; out float vSd;
vec3 armTurn(vec3 q) { q = vec3(q.x, iC.x * q.y + iC.y * q.z, iC.x * q.z - iC.y * q.y); float co = sqrt(1.0 - iC.z * iC.z); return vec3(co * q.x - iC.z * q.y, co * q.y + iC.z * q.x, q.z); }
void main() {
  vec3 p = aP * (32767.0 / 12000.0), n = aN;
  // iB.w packs the top's colour, the build (average, woman, heavy, lean) and the skin
  float build = floor(iB.w / 16.0), top = floor(mod(iB.w, 16.0)), skinMix = fract(iB.w), tee = step(h1(iB.x * 5.3 + 0.7), build > 0.5 && build < 1.5 ? 0.42 : 0.34);
  vWear = vec4(uArm > 0.5 ? -p.y : -1.0, skinMix, tee, build);
  if (uArm > 0.5) { if (aM < 0.5) p -= n * tee * 0.009 * smoothstep(0.225, 0.24, -p.y) * smoothstep(0.49, 0.40, -p.y); }
  else if (aM < 2.5 || aM > 4.5) {
    float waist = exp(-pow((p.y - 1.10) / 0.13, 2.0)), hip = exp(-pow((p.y - 0.90) / 0.13, 2.0));
    vec2 q = build < 0.5 ? vec2(0.0) : build < 1.5 ? vec2(-0.15, 0.10) : build < 2.5 ? vec2(0.27, 0.17) : vec2(-0.08, -0.06);
    float k = waist * q.x + hip * q.y; p.x += clamp(p.x, -0.17, 0.17) * k; p.z += clamp(p.z, -0.14, 0.14) * k * 1.15;
  }
  if (uArm > 0.5) {
    // Negative light encodes the recording pose. Flex around the elbow.
    if (iB.y < 0.0) {
      float bend = -iB.y * smoothstep(.265,.355,-p.y);
      mat2 joint=mat2(cos(bend),-sin(bend),sin(bend),cos(bend));
      p.yz=joint*(p.yz+vec2(.31,0.0))-vec2(.31,0.0);
      n.yz=joint*n.yz;
    }
    p = armTurn(p) + vec3(0.178, 1.405, 0.0); n = armTurn(n); }
  // Width and posture vary independently from height. Keep the raised arm
  // attached at the shoulder and rotate the head around the neck joint.
  float neck=uArm<.5?smoothstep(1.455,1.575,p.y):0.;
  float breadth=mix(iPose.z,1.+(iPose.z-1.)*.24,neck);
  p.x*=breadth; n.x/=breadth;
#ifdef NEAR
  // cloth and hair are laid on the body at rest, so they turn with the head and the arm
  vO = uArm > 0.5 ? aP * (32767.0 / 12000.0) : p;
#endif
  if(neck>0.){
    vec2 angle=iPose.xy*neck;
    vec2 cs=cos(angle),sn=sin(angle);
    mat2 turn=mat2(cs.x,-sn.x,sn.x,cs.x);
    mat2 pitch=mat2(cs.y,-sn.y,sn.y,cs.y);
    p.y-=1.51;
    p.xz=turn*p.xz; n.xz=turn*n.xz;
    p.yz=pitch*p.yz; n.yz=pitch*n.yz;
    p.y+=1.51;
  }
  if(aM>3.5&&aM<4.5){
    float crown=smoothstep(1.58,1.73,p.y);
    float curl=sin(97.*p.x+31.*iB.x)*sin(106.*p.z+41.*p.y);
    p+=normalize(n+1e-6)*crown*(iPose.w+.0035*curl);
  }
  p.x *= uMir; n.x *= uMir;
#ifndef NEAR
  vO = p;
#else
  vO.x *= uMir;
#endif
  float b = p.y * p.y * 0.36; p.x += iB.z * b; p.z += iD.w * b;
  vec3 w = vec3(iA.z * p.x + iA.w * p.z + iA.x, p.y * iC.w, iA.z * p.z - iA.w * p.x + iA.y);
  vN = vec3(iA.z * n.x + iA.w * n.z, n.y * iC.w, iA.z * n.z - iA.w * n.x);
  vPK = vec4(w, aM); vLL = vec4(iD.xyz, iB.y); vSd = iB.x;
  vec3 shirt = uTop[int(top)] * mix(0.62, 1.22, fract(iB.x * 35.31));
  // trousers, denim, or a long kurta that carries the colour of the top down
  float leg = h1(iB.x * 9.1 + 0.3); vec3 legs = leg < 0.45 ? vec3(0.022, 0.014, 0.020) : leg < 0.75 ? vec3(0.030, 0.045, 0.095) : vec3(0.085, 0.066, 0.048);
  if (build > 0.5 && build < 1.5 && leg > 0.62 && aP.y * 2.7306 > 0.52) legs = shirt;
  vC = aM < 0.5 ? shirt : aM < 1.5 ? legs : aM < 2.5 ? vec3(0.2) : aM < 3.5 ? mix(vec3(0.115, 0.046, 0.028), vec3(0.42, 0.21, 0.145), skinMix) : aM < 4.5 ? hairTone(iB.x) : aM < 6.5 ? gearTone(iB.x + aM) : vec3(0.05, 0.045, 0.05);
#ifdef NEAR
  float knit = h1(iB.x * 11.7 + 0.9), plaid = fract((floor(iB.x * 4096.0 + 0.5) / 4096.0) * 57.31);
  // which surface this is; the fourth number is free to carry it
  vWear.w = aM < 0.5 ? (plaid > 0.14 && plaid < 0.30 ? 3.0 : tee > 0.5 ? 1.0 : knit < 0.40 ? 0.0 : knit < 0.68 ? 2.0 : knit < 0.84 ? 1.0 : 4.0) : aM < 1.5 ? (leg > 0.45 && leg < 0.75 ? 4.0 : 3.0) : aM < 2.5 ? 5.0 : aM < 3.5 ? 6.0 : aM < 4.5 ? 9.0 : aM < 5.5 ? 5.0 : aM < 6.5 ? (knit < 0.5 ? 1.0 : 3.0) : 9.0;
#endif
  gl_Position = uVP * vec4(w, 1.0);
}`;
    const PF = `in vec4 vPK, vLL, vWear; in vec3 vN, vC, vO; in float vSd; out vec4 o; uniform vec4 uFirst; uniform float uNear;
${COMMON}
#ifdef NEAR
${SURF}
#endif
// the first idea lights the people round it
#define vP vPK.xyz
#define vLamp vLL.xyz
#define vLit vLL.w
#ifdef NEAR
#define vH vPK.y
#else
#define vH vO.y
#endif
float nearLight(vec3 p, vec3 n) { vec3 l = uFirst.xyz - p; float d2 = dot(l, l); return uNear * clamp(dot(n, l) / sqrt(d2) * 0.8 + 0.2, 0.0, 1.0) / (d2 * d2 * 0.35 + d2 + 0.25) * 0.85; }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise2(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + 1.0), f.x), f.y); }
// drapery: creases pulled along the diagonal, sharper on one side than the other
float drape(vec2 q, float s) { q.x += 0.32 * q.y * (s > 0.5 ? 1.0 : -1.0); float a = noise2(q * vec2(15.0, 6.5) + s * 37.0), b = noise2(q * vec2(9.0, 23.0) + s * 91.0); return a * a * 0.022 + b * 0.008; }
// light along a strand of hair
float strandGlow(vec3 T, vec3 L, vec3 V, float e) { float h = dot(T, normalize(L + V)); return pow(max(1.0 - h * h, 0.0), e); }
// every light is worked out only where it shines: a person far away has no folds to see, and before the ideas begin there is no gold
void main() {
  float vSeed = floor(vSd * 4096.0 + 0.5) / 4096.0, vK = vPK.w;
  // how far down the sleeve we are: known on the lifted arm, judged by place on the other
  float sl = vWear.x >= 0.0 ? vWear.x : smoothstep(0.185, 0.20, abs(vO.x)) * max(1.405 - vO.y, 0.0), bare = vK < 0.5 ? vWear.z * step(0.23, sl) : 0.0;
  if (bare > 0.5) vK = 3.0;
  float px = 1.0 - smoothstep(0.006, 0.023, length(fwidth(vO))), live = step(0.0005, abs(vLit) + uOn + uGold + uNear), hair = step(3.5, vK) * step(vK, 4.5), cloth = (step(vK, 1.5) + step(4.5, vK) * step(vK, 6.5)) * px * live, hr = hair * px * live;
  vec3 N = normalize(vN + 1e-5), tone = bare > 0.5 ? mix(vec3(0.115, 0.046, 0.028), vec3(0.42, 0.21, 0.145), vWear.y) : vC; float lock = 0.5, fine = 0.5;
  if (cloth > 0.0) {
    vec2 q = vec2(vO.x + 0.6 * vO.z, vO.y); float e = 0.006, d0 = drape(q, vSeed), dx = drape(q + vec2(e, 0.0), vSeed) - d0, dy = drape(q + vec2(0.0, e), vSeed) - d0;
    N = normalize(N - cloth * 0.62 * vec3(-dx, dy, 0.0) / e);
    if (vK < 0.5) {
      // what people wear: plain, striped or checked, with a collar, a yoke and set-in sleeves
      float w = abs(vO.x), kind = fract(vSeed * 57.31), wear = fract(vSeed * 23.7), sx = smoothstep(0.35, 0.65, abs(fract(vO.x * 15.0) - 0.5) * 2.0), sy = smoothstep(0.35, 0.65, abs(fract(vO.y * 15.0) - 0.5) * 2.0);
      float cut = kind < 0.14 ? mix(0.52, 1.18, smoothstep(0.42, 0.58, abs(fract(vO.y * 11.0) - 0.5) * 2.0)) : kind < 0.30 ? 0.50 + 0.36 * (sx + sy) : 1.0;
      // sleeves of another colour, or something printed across the back
      if (kind > 0.30 && kind < 0.42) cut *= mix(1.0, kind < 0.36 ? 2.3 : 0.32, smoothstep(0.02, 0.035, sl));
      if (kind > 0.42 && kind < 0.56 && vWear.x < 0.0) { vec2 b = vec2(vO.x, vO.y - 1.24); float mark = kind < 0.47 ? smoothstep(0.004, 0.0, abs(length(b) - 0.062) - 0.013) : kind < 0.52 ? step(abs(b.x), 0.075) * max(step(abs(b.y - 0.018), 0.011), step(abs(b.y + 0.014), 0.006) * step(b.x, 0.03)) : step(abs(b.y), 0.028); tone = mix(tone, vec3(0.36, 0.33, 0.31) * step(tone.r, 0.2) + 0.02, mark * 0.8 * px); }
      cut *= 1.0 - 0.4 * vWear.z * smoothstep(0.006, 0.0, abs(sl - 0.222));
      float yoke = vO.y - 1.405 + 0.05 * w, rib = (1.0 - smoothstep(0.007, 0.013, abs(vO.y - 1.452 - 0.05 * smoothstep(0.0, 0.13, w)))) * (1.0 - smoothstep(0.09, 0.13, w));
      float stitch = (1.0 - smoothstep(0.0015, 0.005, abs(yoke))) * step(w, 0.17) * step(0.45, wear);
      tone *= mix(1.0, cut * (1.0 - 0.38 * rib - 0.42 * stitch) * (0.90 + 0.20 * noise2(vO.xy * 9.0 + vSeed * 50.0)), px);
    }
    tone *= 1.0 - cloth * 0.22 * smoothstep(0.012, 0.0, d0);
  } else if (hr > 0.0) {
    // locks and strands run down from the crown; the join is kept on the face side
    float at = atan(vO.x, -vO.z), wv = 0.35 * sin(vO.y * 21.0 + vSeed * 40.0);
    lock = noise2(vec2(at * 6.5 + wv, vO.y * 9.0 + vSeed * 60.0)); fine = noise2(vec2(at * 46.0 + wv * 4.0, vO.y * 7.0 + vSeed * 31.0));
    N = normalize(N + hr * vec3(-cos(at), 0.0, sin(at)) * ((lock - 0.5) * 0.55 + (fine - 0.5) * 0.50));
    tone *= mix(1.0, (0.45 + 1.1 * lock) * (0.60 + 0.8 * fine), hr);
  }
  // the surface itself, projected along whichever axes of the resting body it faces
#ifdef NEAR
  float rough = hair > 0.5 ? 0.45 : vK > 6.5 ? 0.28 : 0.85, near = 1.0 - smoothstep(0.010, 0.032, length(fwidth(vO))); int sf = bare > 0.5 ? 6 : int(vWear.w + 0.5);
  if (near * live > 0.0 && sf < 9) {
    float per = sf == 0 ? 3.6 : sf == 1 ? 4.6 : sf == 2 ? 3.4 : sf == 6 ? 7.0 : 4.2, lay = float(sf);
    vec3 rp = vO * per + vSeed * vec3(3.0, 7.0, 5.0), gx = dFdx(rp), gy = dFdy(rp), bw = abs(cross(gx, gy)), g = vec3(0.0); bw = pow(bw / max(max(bw.x, max(bw.y, bw.z)), 1e-12), vec3(5.0)); bw = max(bw - 0.12, 0.0); bw /= bw.x + bw.y + bw.z; vec2 ra = vec2(0.0);
    if (bw.z > 0.0) { vec4 m = textureGrad(uMat, vec3(rp.xy, lay), gx.xy, gy.xy); vec2 k = m.rg * 4.0 - 2.0; g += bw.z * vec3(k, 0.0); ra += bw.z * m.ba; }
    if (bw.x > 0.0) { vec4 m = textureGrad(uMat, vec3(rp.zy, lay), gx.zy, gy.zy); vec2 k = m.rg * 4.0 - 2.0; g += bw.x * vec3(0.0, k.y, k.x); ra += bw.x * m.ba; }
    if (bw.y > 0.0) { vec4 m = textureGrad(uMat, vec3(rp.xz, lay), gx.xz, gy.xz); vec2 k = m.rg * 4.0 - 2.0; g += bw.y * vec3(k.x, 0.0, k.y); ra += bw.y * m.ba; }
    // turn the slope on the resting body into one on the body as it stands
    vec3 px1 = dFdx(vP), px2 = dFdy(vP), r1 = cross(px2, N), r2 = cross(N, px1); float det = dot(px1, r1);
    if (abs(det) > 1e-12) { vec3 sg = (r1 * dot(g, gx) + r2 * dot(g, gy)) / (det * per); N = normalize(N - sg * min(1.0, 1.6 / max(length(sg), 1e-4)) * near); }
    tone *= mix(1.0, ra.y * 2.0, near); rough = mix(rough, clamp(ra.x, 0.2, 1.0), near);
    float warmDetail = near * clamp(max(vLit, uGold), 0.0, 1.0);
    if (sf == 6 || sf < 5) {
      float base = sf == 6 ? 0.52 : 0.82;
      rough = mix(rough, clamp(base - 0.08 + 1.45 * (ra.x - base), 0.30, 0.96), warmDetail);
      tone *= 1.0 + warmDetail * clamp(0.52 * (ra.y - 0.5), -0.14, 0.14);
    }
  }
#endif
  vec3 V = normalize(uEye - vP); if (dot(N, V) < 0.0) N = normalize(N - 1.02 * dot(N, V) * V);
  float open = smoothstep(0.75, 1.55, vH), nv = clamp(dot(N, V), 0.0, 0.999), rim = 1.0 - nv, strand = hair > 0.5 ? 0.35 + 1.3 * mix(0.5, fine, px) : 1.0;
  vec3 air = WINE * (0.30 + 0.6 * uGold) + vec3(0.30, 0.010, 0.085) * uGold * 0.60 * exp(-max(vP.y, 0.0) / 7.0), c = tone * WINE * 0.9 * (0.65 + 0.35 * N.y) * open;
  // what the big screen gives: a bright edge on whoever stands between it and us
  if (uOn > 0.0) {
    vec3 Ls = normalize(vec3(-vP.x * 0.45, 9.0 - vP.y, -max(vP.z, 6.0))), S = screenLight(vP.x) * uOn;
    float back = dot(N, Ls), far = 26.0 / (26.0 + max(vP.z, 0.0)), edge = pow(rim, mix(3.4, 2.4, hair)) * smoothstep(-0.55, 0.45, back) * strand, wrap = pow(clamp(back * 0.62 + 0.36, 0.0, 1.0), 2.2);
    // Broad reflected light across the back, interrupted by nearby shoulders.
    float exposure=.53+.47*fract(vSeed*11.76);
    float crown=smoothstep(1.38,1.72,vH);
    float occlusion=smoothstep(.93,1.46,vH)*(.48+.52*exposure);
    float loft=max(0.,N.y*.76+.24);
    vec3 bounce=mix(vec3(.11,.045,.085),S,.38)*uOn;
    float side=clamp(.48+N.x*.47+N.y*.24,.0,1.);
    vec3 fill=mix(vec3(.042,.052,.095),vec3(.20,.022,.061),side)*uOn;
    c+=tone*occlusion*(S*wrap*far*.91+fill*(.17+.32*loft)+bounce*loft*.23);
    c+=S*edge*far*occlusion*(.16+.33*loft)*mix(.76,1.,hair);
    // Break up broad highlights with tapered locks and fine cloth structure.
    float sheen=.022+.13*loft*loft;
    sheen*=mix(1.,.45+1.1*lock,hr);
    c+=hair*(fill+.38*bounce)*sheen*crown*exposure;
    c+=tone*MAG*loft*loft*.085*occlusion*uOn;
#ifdef NEAR
    if (hair < .5 && near > 0.) {
      c += near*S*far*occlusion*min(ggx(N,V,Ls,max(rough,.4),vec3(.04)),vec3(1.5))*1.5;
      // Reflected stage light reaches the camera-facing side of clothing.
      vec3 reflected = normalize(vec3(.45, .72, .53));
      c += cloth*near*occlusion*(fill + bounce)*ggx(N,V,reflected,max(rough,.48),vec3(.04));
    }
#endif
    air+=S*(.009+.112*exp(-max(vP.z,0.)/24.))*exp(-max(vP.y-1.,0.)/14.);
  }
  if(vLit<0.0){
    vec3 delta=vLamp-vP;
    float spill=1.0/(1.0+dot(delta,delta)*145.0);
    c+=(vec3(.012,.017,.024)+tone*.11)*spill*(-vLit)*uOn;
  }
  // the idea in this person's own hand
  if (vLit > 0.0) {
    vec3 l = vLamp - vP; float d2 = dot(l, l), d1 = sqrt(d2), skin = step(2.5, vK) * step(vK, 3.5), nl = dot(N, l / d1);
    // red travels further through skin than blue, so its shadows end warm; cloth only softens
    vec3 ww = mix(vec3(0.62), vec3(0.95, 0.80, 0.70), skin), e = clamp((nl + ww) / (1.0 + ww), 0.0, 1.0); e = mix(e, e * e, 0.30);
    // the head and the lifted arm stand between the light and the small of the back
    float shade = mix(1.0, 0.35 + 0.65 * smoothstep(0.80, 1.50, vH), 1.0 - skin);
    vec3 lamp = mix(WARM, vec3(1.0, 0.60, 0.34), 0.50 + 0.45 * skin) * vLit * shade / (d2 + mix(0.075, 0.060, skin));
    c += (tone * mix(0.86, 0.43, skin) + mix(0.007, 0.0, max(hair, skin))) * lamp * (e + 0.13 * (1.0 - skin)) * 0.62;
    // fingers round the stone let some of it through
    c += skin * vec3(0.95, 0.27, 0.09) * vLit * exp(-d2 * 160.0) * (0.35 + 0.65 * rim) * 0.27;
#ifdef NEAR
    // Soft skin transmission and grazing sheen on fabric.
    float backLight = max(-nl, 0.0) * pow(max(dot(-l / d1, V), 0.0), 3.0);
    c += lamp * near * (skin * vec3(0.095, 0.024, 0.009) * backLight
      + cloth * sqrt(max(tone, vec3(0.0))) * rough * rim * rim * e * 0.18);
    if (hair < 0.5) c += lamp * min(ggx(N, V, l / d1, rough, vec3(mix(0.04, 0.028, skin))), vec3(0.6)) * 0.62;
#else
    c += skin * lamp * pow(clamp(dot(N, normalize(l / d1 + V)), 0.0, 1.0), 22.0) * 0.030;
#endif
    if (hair > 0.5) {
      vec3 T = normalize(vec3(0.0, -1.0, 0.0) + N * N.y + 1e-4), T1 = normalize(T + N * (0.10 + 0.34 * (fine - 0.5))), T2 = normalize(T - N * (0.12 - 0.30 * (lock - 0.5)));
      float seen = smoothstep(-0.25, 0.55, nl);
      c += lamp * seen * (0.011 * strandGlow(T1, l / d1, V, 70.0) + (tone * 0.9 + 0.002) * strandGlow(T2, l / d1, V, 14.0)) * (0.4 + 1.2 * fine);
    }
    c += WARM * pow(rim, 3.2) * clamp(nl, 0.0, 1.0) / (d2 + 0.12) * vLit * 0.050 * (1.0 + strand * hair);
  }
  // and everybody else's, from in front
  if (uGold > 0.0) c += mix(vec3(0.95, 0.07, 0.24), WARM, 0.45) * (pow(rim, 2.6) * smoothstep(-0.7, 0.6, dot(N, normalize(vec3(0.0, 0.55, -1.0)))) * strand * 0.50 + tone * max(N.y, 0.0) * 0.55) * uGold * open;
  if (uNear > 0.0) c += WARM * nearLight(vP, N) * ((tone * 0.62 + mix(0.013, 0.004, hair)) + pow(rim, 2.5) * 0.22);
  o = vec4(mix(c, air, 1.0 - exp(-distance(vP, uEye) * uHaze)), 1.0);
}`;
    // A hand-sized quartz point. The cut is worked out in the stone's own space, so light can be followed through it.
    const GV = `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=3) in vec4 iA; layout(location=4) in vec4 iB;
${COMMON}
out vec3 vCut, vN; flat out vec3 vEye, vSc; flat out vec4 vTurn; out float vLit; flat out float vSeed, vRose, vFly;
void main() {
  float code = floor(iB.y / 8.0), a = iB.y - code * 8.0 + 0.35 * sin(uT * 0.55 + iB.x * 40.0), t = 0.10 + 0.16 * fract(iB.x * 13.7) + (code > 0.0 ? code / 400.0 - 3.2 : 0.0); vFly = min(iB.w, 1.0); vRose = max(iB.w - 1.0, 0.0); vTurn = vec4(cos(a), sin(a), cos(t), sin(t));
  vSc = vec3(0.88 + 0.30 * fract(iB.x * 5.3), 0.90 + 0.26 * fract(iB.x * 9.1), 0.88 + 0.30 * fract(iB.x * 7.9));
  mat2 A = mat2(vTurn.x, -vTurn.y, vTurn.y, vTurn.x), B = mat2(vTurn.z, vTurn.w, -vTurn.w, vTurn.z);
  vCut = aP * vSc; vN = aN / vSc; vec3 p = vCut, e = (uEye - iA.xyz) / iA.w;
  p.xz = A * p.xz; p.xy = B * p.xy; e.xy = e.xy * B; e.xz = e.xz * A;
  vEye = e; vLit = iB.z; vSeed = iB.x; gl_Position = uVP * vec4(p * iA.w + iA.xyz, 1.0);
}`;
    const GF = `in vec3 vCut, vN; flat in vec3 vEye, vSc; flat in vec4 vTurn; in float vLit; flat in float vSeed, vRose, vFly; out vec4 o; uniform int uTurns; uniform vec4 uCut[${CUT.length}];
${SURF}${COMMON}
vec3 world(vec3 v) { v.xz = mat2(vTurn.x, -vTurn.y, vTurn.y, vTurn.x) * v.xz; v.xy = mat2(vTurn.z, vTurn.w, -vTurn.w, vTurn.z) * v.xy; return v; }
// what a facet sees: a dark hall, a band of small gold lights at eye level, one soft lamp and the sun
vec3 around(vec3 d) {
  float band = exp(-d.y * d.y * 9.0), az = atan(d.x, -d.z), dots = pow(0.5 + 0.5 * sin(az * 23.0 + 3.0 * sin(d.y * 19.0)), 3.0);
  vec3 c = vec3(0.030, 0.007, 0.012) + vec3(1.0, 0.56, 0.17) * band * (0.10 + 0.55 * dots) * (0.55 + 0.45 * uGold);
  c += vec3(1.0, 0.90, 0.74) * (2.6 * smoothstep(0.90, 0.985, dot(d, vec3(-0.349, 0.549, 0.759))) + 1.1 * smoothstep(0.93, 0.99, dot(d, vec3(0.806, 0.322, -0.496))));
  return c + vec3(1.0, 0.42, 0.52) * uGold * 1.2 * (1.0 - vFly) * smoothstep(0.88, 1.0, dot(d, vec3(0.30, 0.20, -0.93)));
}
void main() {
  vec3 N = normalize(vN), V = normalize(vEye - vCut), side = N; float gap = 1e3, px = length(fwidth(vCut));
  for (int i = 0; i < ${CUT.length}; i++) { vec3 m = uCut[i].xyz / vSc; float k = 1.0 / length(m); m *= k; float g = uCut[i].w * k - dot(m, vCut); if (dot(m, N) < 0.999 && g < gap) { gap = g; side = m; } }
  // worn edges, and the fine level lines quartz grows with
  float worn = 1.0 - smoothstep(0.004, 0.014 + px, gap), close = 1.0 - smoothstep(0.006, 0.030, px);
  vec4 skin = texture(uMat, vec3(vec2(atan(vCut.x, vCut.z) * 0.10, vCut.y * 0.9) + vSeed, 9.0));
  N.y += close * (0.030 * sin(vCut.y * 95.0 + 5.0 * skin.b + vSeed * 50.0) * smoothstep(0.75, 0.35, abs(N.y)) + 0.10 * (skin.g - 0.5));
  N = normalize(mix(N, side, 0.5 * worn)); N = normalize(N + max(0.02 - dot(N, V), 0.0) * V);
  float f = 0.045 + 0.955 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
  vec3 c = around(world(reflect(-V, N))) * f * vec3(1.6, 1.25, 0.80), thr = vec3(1.0 - f) * vec3(1.0, 0.86, 0.56), d = refract(-V, N, 0.648), at = vCut, glow = vec3(0.0);
  c += vec3(1.0, 0.68, 0.27) * worn * mix(0.26, 0.09, vFly);
  for (int b = 0; b < uTurns; b++) {
    float t = 1e3; vec3 n = N;
    for (int i = 0; i < ${CUT.length}; i++) { vec3 m = uCut[i].xyz / vSc; float k = dot(m, d); if (k > 1e-4) { float h = (uCut[i].w - dot(m, at)) / k; if (h < t) { t = h; n = m; } } }
    t = clamp(t, 0.0, 2.0); n = normalize(n);
    // the light sits low in the stone; clouds and healed cracks catch it on the way through
    vec3 seat = vec3(0.0, -0.12, 0.0), q = at + d * clamp(dot(seat - at, d), 0.0, t) - seat, mid = at + d * t * 0.45;
    float veil = texture(uMat, vec3(mid.xy * 0.55 + mid.z * vec2(0.31, 0.47) + vSeed * 3.0, 9.0)).a, cloud = smoothstep(0.44, 0.60, veil) * smoothstep(0.62, -0.25, mid.y);
    glow += thr * mix(vec3(1.0, 0.36, 0.030), vec3(1.0, 0.62, 0.13), exp(-dot(q, q) * 26.0)) * t * (2.7 * exp(-dot(q, q) * 9.0) + 0.95 * cloud + 0.20);
    thr *= exp(-vec3(0.12, 1.25, 4.60) * t); at += d * t;
    vec3 out_ = refract(d, -n, 1.543); float g = 1.0;
    if (dot(out_, out_) > 0.0) { g = 0.045 + 0.955 * pow(1.0 - clamp(dot(out_, n), 0.0, 1.0), 5.0); c += thr * (1.0 - g) * around(world(out_)); }
    thr *= g; d = reflect(d, n); at += d * 1e-3;
  }
c = mix(c, c * c * vec3(2.3, 1.62, 0.95), 0.72 * vFly); c = c * mix(vLit, 0.95 * sqrt(vLit), vFly) + glow * vLit;
  c *= 1.0 + vec3(2.6, 3.1, 2.9) * uGold * (1.0 - vFly);   // held up under the sun they are at their brightest
  float l = dot(c, vec3(0.45, 0.45, 0.10)); c = mix(c, vec3(1.0, 0.012, 0.26) * l * 1.5 + vec3(1.0, 0.75, 0.88) * max(l - 0.75, 0.0) * 0.8, vRose);
  o = vec4(c + WINE * (1.0 - vFly), 1.0);
}`;
    const HV = `layout(location=0) in vec2 aP; layout(location=3) in vec4 iA; layout(location=4) in vec4 iB;
${COMMON}
out vec2 vUv; flat out vec3 device;
void main(){
  vec2 halfSize=mix(vec2(.078,.038),vec2(.038,.078),iB.w);
  vec2 q=aP*halfSize*iA.w;
  float roll=iB.y;
  q=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*q;
  float yaw=clamp(iA.x/max(iA.z,5.0),-.52,.52);
  vec3 pos=iA.xyz+vec3(q.x*cos(yaw),q.y*.972,-q.x*sin(yaw)+q.y*.235);
  vUv=aP*.5+.5; device=iB.xzw;
  gl_Position=uVP*vec4(pos,1.0);
}`;
    // Move the grain field with the wave so reverse scrolling retraces its path.
    const grainGLSL = `vec3 wavePhoto(vec2 uv) {
  float t = uSlide.z;
  float phase = uv.y * 7.5 - t * 4.0;
  float front = mix(-.24, 1.24, t) + .085 * sin(phase) + .022 * sin(phase * 2.0);
  float distanceToFront = front - uv.x;
  vec2 grid = vec2(textureSize(uM, 0).xy);
  vec2 moving = uv - vec2(front, 0.0);
  vec3 p = fract(vec3(floor(moving * grid), uSlide.x + 1.0) * vec3(.1031,.1030,.0973));
  p += dot(p, p.yzx + 33.33);
  float grain = fract((p.x + p.y) * p.z);
  float incoming = step((grain - .5) * .19, distanceToFront);
  float band = 1.0 - smoothstep(0.0, .19, abs(distanceToFront));
  float slide = band * (.018 + .068 * grain);
  vec2 oldUV = (uv - .5) * (1.0 - .016 * sin(3.14159 * uSlide.w)) + .5;
  vec2 sampleUV = mix(oldUV, uv, incoming) + vec2((1.0 - 2.0 * incoming) * slide, 0.0);
  // Keep the fine grain offsets from forcing blurry mip levels.
  return textureGrad(uM, vec3(clamp(sampleUV, .0, 1.0), mix(uSlide.x, uSlide.y, incoming)), dFdx(uv), dFdy(uv)).rgb;
}`;
    const HF = `in vec2 vUv; flat in vec3 device; out vec4 o; uniform sampler2DArray uM; uniform vec4 uSlide; ${COMMON}${grainGLSL}
void main(){
  vec2 size=mix(vec2(2.04,1.),vec2(1.,2.04),device.z);
  vec2 q=(vUv-.5)*size;
  vec2 d=abs(q)-size*.5+.115;
  float sdf=length(max(d,0.))+min(max(d.x,d.y),0.)-.115;
  if(sdf>0.)discard;
  float aa=clamp(fwidth(sdf),.008,.13);
  float glass=1.-smoothstep(-.066-aa,-.066+aa,sdf);
  vec2 u=vec2(vUv.x,1.-vUv.y);
  float ratio=float(textureSize(uM,0).x)/float(textureSize(uM,0).y);
  float fit=size.x/size.y/ratio;
  // Match the live LED image, including its pan and moving transition.
  vec2 crop=vec2(min(1.,fit),min(1.,1./fit))*(.91+.08*device.x);
  vec2 uv=(u-.5)*crop+.5+(1.-crop)*vec2((device.x-.5)*.24,.018);
  vec3 c=wavePhoto(uv);
  c=c*(.74+.24*device.x)+vec3(.009,.014,.021);
  float dotDist=length(q-vec2(0.,size.y*.5-.134));
  c=mix(c,vec3(.95,.012,.018),1.-smoothstep(.028,.044,dotDist));
  float rim=smoothstep(-.028,0.,sdf)*(.2+.8*vUv.y);
  vec3 bezel=vec3(.004,.003,.006)+rim*vec3(.13,.072,.1);
  o=vec4(mix(bezel,c,glass*device.y*uOn),1.);
}`;
    const SV = `layout(location=0) in vec2 aP; uniform vec4 uAt, uSize; ${COMMON} out vec2 vUv; out vec3 vP; void main() { vUv = aP * 0.5 + 0.5; vec2 q = aP * uSize.xy;
  // Local cabinet faces. The display stays on its original plane.
  float depth=0.;
  if(uSize.w>0.){
    bool inner=uSize.w>4.;
    float face=uSize.w-(inner?4.:0.);
    float side=mod(face,2.)>.5?-1.:1.;
    vec2 h=uSize.xy-(inner?.28:0.);
    q=face<3.?vec2(side*h.x,aP.y*h.y):vec2(aP.x*h.x,side*h.y);
    depth=(face<3.?vUv.x:vUv.y)*(inner?-.15:-.9);
  }
  vec2 axis=vec2(cos(uAt.w),sin(uAt.w));
  vec3 w=uAt.xyz+vec3(axis.x*q.x-axis.y*depth,q.y,axis.y*q.x+axis.x*depth); vP = w; gl_Position = uVP * vec4(w, 1.0); }`;
    const SF = `in vec2 vUv; in vec3 vP; out vec4 o; uniform sampler2DArray uM; uniform vec4 uSlide, uSize; ${COMMON}
${grainGLSL}
void main(){
  vec2 u=vec2(vUv.x,1.-vUv.y);
  vec3 c=wavePhoto(u);
  vec2 border=min(vUv,1.-vUv)*uSize.xy*2.;
  float edge=min(border.x,border.y);
  // Fade the LED tile joints below pixel resolution to prevent shimmer.
  vec2 tile=vUv*round(2.*uSize.xy/1.3);
  vec2 px=max(fwidth(tile),vec2(.0001));
  vec2 joint=1.-smoothstep(vec2(0.),px,min(fract(tile),1.-fract(tile)));
  joint*=min(vec2(.055),.0025/px)*(1.-smoothstep(.09,.24,px));
  float variation=fract(sin(dot(floor(tile),vec2(12.9898,78.233)))*43758.54)-.5;
  vec3 normal=normalize(cross(dFdx(vP),dFdy(vP)));
  float facing=abs(dot(normal,normalize(uEye-vP)));
  float reveal=smoothstep(.0,1.,-uSize.w);
  c*=1.-reveal*(max(joint.x,joint.y)+.012*variation+.32*pow(1.-min(facing,1.),2.));
  c*=.80+.20*smoothstep(0.,.26,edge);
  c+=.014*screenLight(vP.x)*exp(-edge*3.);
  o=vec4(c*uSize.z,1.);
}`;
    const BF = `in vec2 vUv; in vec3 vP; out vec4 o; uniform vec4 uSize; uniform float uFrame; ${COMMON}${SURF}
float box(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
void main() {
  // the wall behind the stage: dark, with the screen's light bleeding into the haze round it
  float d = box(vP.xy, vec2(0.0, ${SY.toFixed(3)}), vec2(${(SW / 2).toFixed(2)}, ${(SH / 2).toFixed(3)}));
  // Low, diffuse light spilling from the projection onto a dark stage.
  float glow = exp(-max(d,0.0)*0.27);
  vec3 tint = mix(vec3(0.17,0.024,0.076),screenLight(vP.x*0.64),0.32);
  vec3 c = vec3(0.0018,0.0011,0.0036) + uOn*tint*(0.013+0.085*glow);
  // steel panels, raked by the light that comes off the edge of the screen
  vec4 m = texture(uMat, vec3(vP.xy / vec2(14.0, 14.0), PANEL)); vec2 k = (m.rg * 4.0 - 2.0) * 1.6;
  vec2 q = vP.xy - vec2(0.0, ${SY.toFixed(3)}), to = clamp(q, -vec2(${(SW / 2).toFixed(2)}, ${(SH / 2).toFixed(3)}), vec2(${(SW / 2).toFixed(2)}, ${(SH / 2).toFixed(3)})) - q;
  vec3 N = normalize(vec3(-k, 1.0)), V = normalize(uEye - vP), L = normalize(vec3(to, 9.0));
  c *= m.a * 2.0 * mix(0.55, 1.35, clamp(dot(N, L), 0.0, 1.0)); c += uOn * tint * glow * min(ggx(N, V, L, m.b, vec3(0.45)), vec3(2.0)) * 0.10;
  // Project the wall onto the screen plane so the halo follows the camera.
  vec2 screenPoint = mix(uEye.xy, vP.xy, uEye.z / max(uEye.z - vP.z, 0.001));
  float gap = max(0.0, box(screenPoint, vec2(0.0, ${SY.toFixed(3)}),
      vec2(${(SW / 2).toFixed(2)}, ${(SH / 2).toFixed(3)})) - 0.28);
  float halo = 0.026 * exp(-gap * 1.6) + 0.005 * exp(-gap * 0.55);
  c += vec3(halo) * uOn * smoothstep(0.0, 2.0, uEye.z);
  o = vec4(c, 1.0);
}`;
    const CF = `in vec2 vUv; in vec3 vP; out vec4 o; uniform sampler2D uC; uniform vec4 uSize; ${COMMON} void main() { vec3 c = texture(uC, vec2(vUv.x, 1.0 - vUv.y)).rgb; float l = dot(c, vec3(0.3, 0.5, 0.2)), up = clamp(vP.y / 34.0, 0.0, 1.0); vec3 S = screenLight(vP.x * 0.7); float br = 0.80 + 0.20 * sin(uT * 0.6 + vP.x * 0.11); c = mix(c, c * 0.6 + l * S * 1.6, 0.35) * br * uOn; c = mix(c, airAt(vec3(vP.xy, 0.0)), 0.20 + 0.25 * (1.0 - up)); o = vec4(c * 0.92, smoothstep(0.004, 0.05, l) * uOn); }`;
    const EF = `in vec2 vUv; in vec3 vP; out vec4 o; uniform vec4 uSize; uniform vec3 uCol; ${COMMON}${SURF} void main(){
  vec2 d=min(vUv,1.-vUv)*2.*uSize.xy;
  float r=min(d.x,d.y);
  if(uSize.y<.1){o=vec4(uCol*uSize.z,1.);return;}
  vec3 spill=screenLight(vP.x)*.16;
  vec4 worn=texture(uMat,vec3((abs(uSize.w)>0.?vec2(vP.z,vP.y):vP.xy)/6.,PANEL));
  vec3 metal=vec3(.009,.008,.012)*worn.a*2.;
  spill*=1.45-worn.b;
  if(uSize.w>0.){
    float z=mod(uSize.w-1.,4.)<2.?vUv.x:vUv.y;
    float ridge=exp(-abs(z-.12)*35.)+.5*exp(-abs(z-.86)*38.);
    vec3 wall=uSize.w>4.?metal+spill*(.3+.7*z):metal*(.6+ridge)+uCol*(.016+.052*ridge);
    o=vec4(wall*uSize.z,1.);return;
  }
  float aa=clamp(fwidth(r),.008,.09);
  if(r>.28)discard;
  float bevel=1.-smoothstep(.0,aa+.018,abs(r-.035));
  float lip=1.-smoothstep(.0,aa+.012,abs(r-.235));
  float corner=1.-smoothstep(.32,1.45,max(d.x,d.y));
  float along=d.x<d.y?vP.y:vP.x;
  float seam=1.-smoothstep(.0,.045+aa,abs(fract(along/2.6+.5)-.5)*2.6);
  vec3 frame=metal*(1.-.65*seam)+spill*(.12+.78*lip);
  frame+=uCol*(.036+.09*corner+.065*(1.-vUv.y))*bevel;
  frame+=vec3(.045,.038,.046)*lip*(1.-seam);
  o=vec4(frame*uSize.z,1.);
}`;
    // The mountains. Their shape and shadows are worked out once, at load, into two textures (see LH and LS):
    // height, the way the ground faces, and how much sun reaches it. Rows are close together near us and far apart far away.
    const LANDMAP = `uniform sampler2D uLand;
vec2 landAt(vec2 g) { float d = 6.0 + 1050.0 * pow(g.y, 1.9); return vec2(g.x * (70.0 + d * 1.15), 4.0 - d); }
vec2 landUv(vec2 q) { float d = 4.0 - q.y; return vec2(q.x / (70.0 + d * 1.15) * 0.5 + 0.5, pow(clamp((d - 6.0) / 1050.0, 0.0, 1.0), 1.0 / 1.9)); }
`;
    const NOISE = `
float hs(ivec2 p) { uint n = uint(p.x) * 374761393u + uint(p.y) * 668265263u; n = (n ^ (n >> 13)) * 1274126177u; return float((n ^ (n >> 16)) & 65535u) / 65535.0; }
float vn(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0); ivec2 a = ivec2(i); return mix(mix(hs(a), hs(a + ivec2(1, 0)), f.x), mix(hs(a + ivec2(0, 1)), hs(a + 1), f.x), f.y); }
float fbm(vec2 p, int n) { float a = 0.5, r = 0.0; for (int i = 0; i < n; i++) { r += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 17.3; a *= 0.5; } return r; }
// sharp crests with gullies between them, each finer layer strongest on the crests of the last
float crags(vec2 p, int n) { float a = 0.5, r = 0.0, w = 1.0; for (int i = 0; i < n; i++) { float v = 1.0 - abs(vn(p) * 2.0 - 1.0); v *= v * w; w = clamp(v * 1.8, 0.0, 1.0); r += a * v; p = mat2(1.6, 1.2, -1.2, 1.6) * p + 9.1; a *= 0.52; } return r; }
`;
    const LH = `in vec2 vUv; out vec4 o; ${LANDMAP}${NOISE}
float ridge(float D, float at, float front, float back) { float t = (D - at) / (D < at ? front : back); return pow(max(1.0 - abs(t), 0.0), 1.15); }
float ground(vec2 q) {
  float D = 66.0 - q.y, a = q.x / D * ${tall ? "2.5" : "1.0"}; vec2 w = q + 26.0 * (vec2(fbm(q * 0.011, 3), fbm(q * 0.011 + 40.0, 3)) - 0.45);
  float n = fbm(vec2(a * 5.0 + 3.0, D * 0.004), 4) - 0.45;
  // a long shoulder falling from the left, a valley, and hills that step back on the right to the far range
  float A = 50.0 * clamp((0.06 - a) / 0.60, 0.0, 1.25) * ridge(D + n * 90.0, 330.0, 205.0, 260.0);
  float C = 54.0 * smoothstep(-0.02, 0.27, a) * (1.0 - 0.30 * smoothstep(0.30, 0.52, a)) * ridge(D + n * 160.0, 610.0, 240.0, 200.0);
  float E = 38.0 * smoothstep(0.20, 0.62, a) * ridge(D + n * 70.0, 285.0, 165.0, 200.0);
  float F = (54.0 + 90.0 * max(n, -0.3) + 52.0 * exp(-pow((a - 0.47) / 0.075, 2.0)) + 24.0 * exp(-pow((a - 0.20) / 0.05, 2.0))) * (0.45 + 0.55 * smoothstep(0.02, 0.16, abs(a - 0.03))) * ridge(D, 930.0, 210.0, 200.0);
  float h = max(max(A, C), max(E, F)), k = crags(w * vec2(0.021, 0.0115), 7);
  return h * (0.80 + 0.42 * k) + smoothstep(1.0, 14.0, h) * (crags(w * 0.075, 5) - 0.4) * 2.6 + smoothstep(0.0, 6.0, h) * fbm(q * 0.55, 3) * 0.5;
}
void main() {
  vec2 q = landAt(vec2(vUv.x * 2.0 - 1.0, vUv.y)); float e = 0.45 + (66.0 - q.y) * 0.0012, h[3];
  for (int i = 0; i < 3; i++) h[i] = ground(q + (i == 1 ? vec2(e, 0.0) : i == 2 ? vec2(0.0, e) : vec2(0.0)));
  o = vec4(h[0], (h[0] - h[1]) / e, (h[0] - h[2]) / e, fbm(q * vec2(0.16, 0.05), 5));
}`;
    const SUNDIR = "normalize(vec3(0.66, 0.40, -0.42))";
    const LS = `in vec2 vUv; out vec4 o; ${LANDMAP}
void main() {
  vec2 q = landAt(vec2(vUv.x * 2.0 - 1.0, vUv.y)); float h = textureLod(uLand, vUv, 0.0).r, lit = 1.0, sky = 0.0, s = 1.5; vec3 L = ${SUNDIR}; vec2 dir = L.xz / length(L.xz); float up = L.y / length(L.xz);
  for (int i = 0; i < 40; i++) { float g = textureLod(uLand, landUv(q + dir * s), 0.0).r; lit = min(lit, 0.5 + 7.0 * (h + 0.3 + up * s - g) / s); s *= 1.12; s += 0.6; }
  for (int i = 0; i < 8; i++) { float a = float(i) * 0.785; vec2 v = vec2(cos(a), sin(a)); sky += clamp((textureLod(uLand, landUv(q + v * 5.0), 0.0).r - h) / 5.0, 0.0, 1.0) + clamp((textureLod(uLand, landUv(q + v * 16.0), 0.0).r - h) / 16.0, 0.0, 1.0); }
  o = vec4(clamp(lit, 0.0, 1.0), clamp(1.0 - sky / 9.0, 0.0, 1.0), 0.0, 1.0);
}`;
    // Clouds, drawn once: how thick, and how much sun comes through from the upper right.
    const LC = `in vec2 vUv; out vec4 o; ${NOISE}
float puff(vec2 p, vec2 c, vec2 r) { vec2 q = (p - c) / r; q.y *= q.y < 0.0 ? 1.9 : 1.0; return 1.0 - dot(q, q); }
float thick(vec2 p) {
  float m = max(max(puff(p, vec2(0.296, 0.094), vec2(0.062, 0.027)), puff(p, vec2(0.246, 0.084), vec2(0.036, 0.017))), max(puff(p, vec2(0.505, 0.150), vec2(0.026, 0.012)), max(puff(p, vec2(-0.415, 0.135), vec2(0.060, 0.021)), puff(p, vec2(-0.335, 0.122), vec2(0.040, 0.014)))));
  return clamp(max(m, -1.0) * 0.75 + (fbm(p * vec2(34.0, 46.0), 6) - 0.52) * 2.1, 0.0, 1.0);
}
void main() { vec2 p = vec2(vUv.x * 1.6 - 0.8, vUv.y * 0.4); float d = thick(p), s = 0.0; for (int i = 1; i < 6; i++) s += thick(p + vec2(0.0042, 0.0036) * float(i)); o = vec4(smoothstep(0.0, 0.55, d), exp(-s * 0.75), 0.0, 1.0); }`;
    // A black sky with a sun too bright to have an edge. skyAt is the rose haze that lies on the hills only.
    const SUN = `uniform vec2 uSun;
vec2 seen(vec3 p) { return (p.xy - uEye.xy) / max(uEye.z - p.z, 0.01); }
vec2 sunAt() { return vec2(uSun.x, uSun.y - 0.16 * (1.0 - uGold)); }
vec3 skyAt(vec2 t) { vec2 s = t - sunAt(); float b = max(t.y, 0.0); return vec3(0.290, 0.034, 0.096) * exp(-b * 13.5) * (0.14 + 0.86 * exp(-abs(s.x) * 2.4)) + vec3(0.040, 0.0030, 0.0150) * exp(-b * 6.0 - abs(s.x) * 1.7); }
float ray(float x) { float i = floor(x), f = x - i; f = f * f * (3.0 - 2.0 * f); return mix(h1(i), h1(i + 1.0), f); }
vec3 glare(vec2 t, float least) {
  vec2 s = t - sunAt(); float r = max(length(s), least), a = atan(s.x, -s.y), beam = ray(a * 4.0 + 20.0) * 0.65 + ray(a * 9.0 + 50.0) * 0.35;
  beam = mix(1.0, 0.45 + 1.1 * beam, smoothstep(0.02, 0.12, r) * (0.5 + 0.5 * cos(a)));
  return vec3(4.2, 2.9, 3.3) * exp(-pow(r / 0.021, 2.0)) + vec3(1.30, 0.62, 0.78) * exp(-r * 27.0) + vec3(0.40, 0.055, 0.150) * exp(-r * 15.0) * beam;
}
`;
    const TV = `layout(location=0) in vec2 aP; ${COMMON} ${LANDMAP} out vec3 vP; out vec2 vQ; void main() { vec2 q = landAt(aP); vQ = vec2(aP.x * 0.5 + 0.5, aP.y); vP = vec3(q.x, textureLod(uLand, vQ, 0.0).r - 0.3, q.y); gl_Position = uVP * vec4(vP, 1.0); }`;
    const TF = `in vec3 vP; in vec2 vQ; out vec4 o; uniform sampler2D uLand, uLit; ${COMMON} ${SUN} void main() {
  vec4 m = texture(uLand, vQ); vec2 lit = texture(uLit, vQ).rg; vec3 N = normalize(vec3(m.y, 1.0, m.z)), V = normalize(uEye - vP), L = ${SUNDIR}; float d = distance(vP, uEye); vec2 t = seen(vP);
  // turf on the easy ground, bare rock where it is steep
  float rock = smoothstep(0.80, 0.55, N.y + (m.a - 0.45) * 0.5); vec3 tone = mix(vec3(0.105, 0.030, 0.050), vec3(0.230, 0.130, 0.145), rock) * (0.25 + 1.55 * m.a);
  float sun = max(dot(N, L), 0.0) * lit.x, edge = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0) * lit.x;
  vec3 c = tone * (vec3(1.0, 0.36, 0.47) * 5.2 * sun * sun * (0.55 + 0.45 * smoothstep(-0.75, 0.25, t.x)) + (vec3(0.034, 0.006, 0.020) + 0.24 * skyAt(vec2(t.x, 0.02))) * lit.y * lit.y * (0.55 + 0.45 * N.y)) + vec3(0.9, 0.24, 0.42) * edge * 0.10;
  // each range is paler than the one in front of it
  c = mix(c, skyAt(vec2(t.x, 0.015)) * 0.50, 1.0 - exp(-max(d - 260.0, 0.0) * 0.00150)); c += glare(t, 0.07) * 0.42 * smoothstep(0.35, 1.0, uGold);   // light spills over the hills, but the sun itself stays behind them
  // the glow of the crowd itself, low down
  c += vec3(0.12, 0.018, 0.028) * exp(-max(vP.y, 0.0) / 4.5) * exp(-d * 0.0026);
  o = vec4(mix(withAir(vec3(0.0008, 0.0002, 0.0005), vP), c, uGold), 1.0); }`;
    const KF = `in vec2 vUv; in vec3 vP; out vec4 o; uniform vec4 uSize; uniform sampler2D uCloud; ${COMMON} ${SUN} void main() {
  vec3 c = WINE * (0.05 + 0.40 * exp(-max(vP.y, 0.0) * 0.005)) * (1.0 - uGold); vec2 t = seen(vP), s = t - sunAt(); float r = length(s);
  vec3 k = vec3(0.0), g = glare(t, 0.0); vec2 q = vec2(t.x - uSun.x + 0.397, t.y); vec2 m = texture(uCloud, vec2((q.x + 0.8 + uT * 0.00012) / 1.6, q.y / 0.4)).rg * step(q.y, 0.395) * step(0.005, q.y);
  // lit edges towards the sun, plum in the thick of it
  vec3 cloud = mix(vec3(0.085, 0.012, 0.036), vec3(1.25, 0.52, 0.68), m.y) * (0.16 + 1.25 * exp(-r * 4.2));
  k = mix(k + g, cloud + g * 0.55, m.x * ${tall ? "0.0" : "0.88"});   // upright, the title fills the sky, so it is left clear
  o = vec4(c + uGold * k, 1.0); }`;
    const DV = `layout(location=0) in vec4 iA; ${COMMON} ${LANDMAP} uniform float uR, uPx; uniform vec4 uWave; out vec3 vC; void main() { float ground = textureLod(uLand, landUv(iA.xy), 0.0).r; vec3 p = vec3(iA.x, ground + mix(1.9, 0.3, smoothstep(60.0, 220.0, -iA.y)) + 0.35 * iA.w, iA.y); p.y += uWave.z * uWave.z * (0.12 + 1.1 * iA.z) * distance(p.xz, uEye.xz); float r = distance(p.xz, vec2(${P0[0]}, ${P0[1]})), k = smoothstep(0.0, 0.16 * r + 3.0, uR - r * (0.92 + 0.16 * iA.z)); vec4 q = uVP * vec4(p, 1.0); gl_Position = q; float s = uPx * 0.170 / q.w; gl_PointSize = clamp(s, 1.5, 7.0); float w = 1.0 + uWave.y * exp(-pow((p.x / (0.6 * distance(p, uEye)) - uWave.x) * 2.6, 2.0));
  float d = distance(p, uEye), f = exp(-d * uHaze * 0.42), size = 0.35 + 1.5 * pow(fract(iA.z * 7.7 + iA.w * 3.3), 5.0); vec3 c = mix(vec3(1.0, 0.10, 0.34), vec3(1.0, 0.58, 0.12), clamp(f * 1.7 - 0.12, 0.0, 1.0)); vC = c * k * w * size * (1.0 - smoothstep(2.0, 9.0, ground)) * (0.78 + 0.22 * sin(uT * (0.8 + iA.z) + iA.w * 40.0)) * min(s / 1.5, 1.0) * mix(1.1, 3.0, f) * (1.0 - smoothstep(0.50, 0.95, uWave.z)); }`;
    // Further back a stone is a few pixels: still upright, pointed, and lighter on one side.
    const PTV = `layout(location=0) in vec4 iA; ${COMMON} uniform float uPx; out vec3 vC; flat out vec2 vK; void main() { vec4 q = uVP * vec4(iA.xyz, 1.0); gl_Position = q; float s = clamp(uPx * 0.185 / q.w, 1.5, 16.0); gl_PointSize = s; vK = vec2(s, fract(iA.x * 7.31 + iA.z * 3.17)); float f = exp(-distance(iA.xyz, uEye) * uHaze * 0.42); vC = mix(vec3(1.0, 0.10, 0.34), vec3(1.0, 0.50, 0.105), clamp(f * 1.7 - 0.12, 0.0, 1.0)) * iA.w * mix(0.8, 1.25, f); }`;
    const PTF = `in vec3 vC; flat in vec2 vK; out vec4 o; void main() {
  vec2 p = (gl_PointCoord - 0.5) * vec2(2.0, -2.0); float s = vK.x, lean = (vK.y - 0.5) * 0.5, big = smoothstep(3.0, 6.5, s); p.x -= p.y * lean;
  float soft = 2.2 / s, tip = p.x - (vK.y - 0.5) * 0.24, w = min(0.40, (0.96 - p.y) * 0.62), body = smoothstep(soft, -soft, abs(tip) - w) * smoothstep(-0.95 - soft, -0.80, p.y), dotted = smoothstep(1.0, 0.25, length(p));
  float ridge = smoothstep(-soft, soft, tip - 0.07 + 0.14 * vK.y), facet = mix(1.15, 0.38, ridge) * mix(1.0, 1.7, smoothstep(0.30, 0.42, p.y) * (1.0 - ridge)) * mix(1.25, 0.72, smoothstep(-0.8, 0.8, p.y));
  o = vec4(vC * mix(dotted, body * facet, big), 1.0); }`;
    const DF = `in vec3 vC; out vec4 o; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float a = max(0.0, 1.0 - dot(q, q)); o = vec4(vC * a, 0.0); }`;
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
    // Draws the layers of SURF. Everything repeats over the unit square.
    const MT = `in vec2 vUv; out vec4 o; uniform float uLayer;
float hs(ivec2 p, int per, int s) { p = ((p % per) + per) % per; uint n = uint(p.x) * 374761393u + uint(p.y) * 668265263u + uint(s) * 1274126177u; n = (n ^ (n >> 13)) * 1274126177u; return float((n ^ (n >> 16)) & 65535u) / 65535.0; }
float vn(vec2 u, ivec2 per, int s) { vec2 p = u * vec2(per), i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); ivec2 a = ivec2(i); ivec2 b = (a + 1) % per; a = a % per; return mix(mix(hs(a, 4096, s), hs(ivec2(b.x, a.y), 4096, s), f.x), mix(hs(ivec2(a.x, b.y), 4096, s), hs(b, 4096, s), f.x), f.y); }
float fbm(vec2 u, int p, int s) { float a = 0.5, r = 0.0; for (int i = 0; i < 4; i++) { r += a * vn(u, ivec2(p << i), s + i); a *= 0.5; } return r; }
float cell(vec2 u, int per, int s) { vec2 p = u * float(per); ivec2 i = ivec2(floor(p)); float d = 9.0; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { ivec2 c = i + ivec2(x, y); vec2 q = vec2(c) + vec2(hs(c, per, s), hs(c, per, s + 9)) - p; d = min(d, dot(q, q)); } return sqrt(d); }
float stitch(vec2 u, float cols, float rows) { float x = abs(fract(u.x * cols) - 0.5) * 2.0, leg = 1.0 - pow(abs(x - 0.5) * 2.0, 2.0), y = 0.5 + 0.5 * cos(6.28318 * (u.y * rows + x * 0.55)); return leg * (0.35 + 0.65 * y); }
// height, roughness, albedo; heights are in tiles
vec3 surf(vec2 u) {
  int k = int(uLayer + 0.5);
  // each kind of noise is written out once, with settings chosen per layer: far quicker to compile
  bool up = (int(floor(u.x * 34.0)) + int(floor(u.y * 34.0))) % 2 == 0;
  ivec2 fs = k == 0 ? ivec2(40, 1) : k == 4 ? ivec2(5, 11) : k == 5 ? ivec2(5, 21) : k == 6 ? ivec2(10, 17) : k == 7 ? ivec2(3, 23) : ivec2(6, 43), cs = k == 0 ? ivec2(44, 5) : k == 6 ? ivec2(42, 13) : ivec2(30, 31);
  ivec3 vs = k == 1 ? ivec3(150, 150, 3) : k == 2 ? ivec3(140, 140, 3) : k == 3 ? (up ? ivec3(34, 4, 6) : ivec3(4, 34, 6)) : k == 4 ? ivec3(90, 5, 7) : k == 6 ? ivec3(18, 70, 19) : k == 7 ? ivec3(30, 30, 33) : ivec3(6, 220, 47);
  float big = fbm(u, k == 7 ? 3 : 4, k == 7 ? 37 : 40), F = fbm(u, fs.x, fs.y), C = cell(u, cs.x, cs.y), Q = vn(u, vs.xy, vs.z), S = stitch(k == 2 ? u + vec2(0.5 / 18.0, 0.0) : u, k == 2 ? 18.0 : 26.0, k == 2 ? 22.0 : 30.0);
  if (k == 0) { float f = F, c = 1.0 - smoothstep(0.0, 0.75, C); return vec3(big * 0.030 + f * 0.0060 + c * 0.0022, 0.94, 0.66 + 0.50 * f + 0.16 * c + 0.25 * (big - 0.45)); }
  if (k == 1) { float t = S, f = Q; return vec3(big * 0.026 + t * 0.0085 + f * 0.001, 0.84, 0.70 + 0.36 * t + 0.10 * f); }
  if (k == 2) { float x = abs(fract(u.x * 9.0) - 0.5) * 2.0, rib = sqrt(max(1.0 - x * x, 0.0)), t = S, f = Q; return vec3(big * 0.014 + rib * 0.019 + t * 0.010 * rib, 0.90, 0.46 + 0.42 * rib + 0.24 * t * rib + 0.12 * f); }
  if (k == 3) { vec2 p = u * 34.0, f = fract(p) - 0.5; vec2 q = up ? f : f.yx; float t = (1.0 - 3.2 * q.x * q.x) * (1.0 - 1.8 * q.y * q.y), sl = Q; return vec3(big * 0.026 + max(t, 0.0) * 0.0095, 0.80, 0.52 + 0.38 * max(t, 0.0) + 0.24 * sl); }
  if (k == 4) { float d = 0.5 + 0.5 * cos(6.28318 * (u.x * 38.0 + u.y * 38.0)), warp = Q, f = F; return vec3(big * 0.026 + d * 0.0060 + warp * 0.0020, 0.78, 0.38 + 0.42 * d * (0.55 + 0.9 * warp) + 0.80 * f); }
  if (k == 5) { vec2 g = abs(fract(u * 9.0) - 0.5) * 2.0; float rip = smoothstep(0.80, 0.95, max(g.x, g.y)), cr = abs(F - 0.47), t = 0.5 + 0.25 * (cos(6.28318 * u.x * 60.0) + cos(6.28318 * u.y * 60.0)); return vec3(smoothstep(0.0, 0.12, cr) * 0.008 + rip * 0.0045 + t * 0.0012, 0.42 + 0.12 * t, 0.86 + 0.14 * t + 0.16 * rip); }
  if (k == 6) { float pore = smoothstep(0.42, 0.12, C), f = F, line = Q; return vec3(f * 0.012 - pore * 0.0030 + line * 0.0022, 0.42 + 0.20 * f + 0.10 * pore, 0.80 + 0.44 * f - 0.10 * pore); }
  // Polished facets with fine striations and cloudy mineral inclusions.
  if (k == 9) {
    float veil = 1.0 - smoothstep(0.0, 0.065, abs(big + 0.13 * F - 0.54));
    return vec3(0.0018 * F + 0.00018 * Q, 0.13 + 0.16 * F + 0.10 * veil, 0.84 + 0.18 * big + 0.23 * veil);
  }
  if (k == 7) { float f = F, g = vn(u, ivec2(60), 29), pit = smoothstep(0.30, 0.10, C) * step(0.55, Q), crack = 1.0 - smoothstep(0.0, 0.012, abs(big - 0.47)); vec2 j = min(fract(u * 2.0), 1.0 - fract(u * 2.0)); float cut = 1.0 - smoothstep(0.004, 0.010, min(j.x, j.y)); return vec3(g * 0.0040 - pit * 0.0022 - crack * 0.0015 - cut * 0.006, clamp(0.24 + 0.62 * f + 0.3 * pit, 0.2, 0.95), (0.62 + 0.62 * f + 0.25 * g) * (1.0 - 0.45 * max(crack, cut))); }
  vec2 a = vec2(u.x * 4.0, u.y * 2.0); ivec2 id = ivec2(floor(a)); vec2 f = fract(a), e = min(f, 1.0 - f) * vec2(0.5, 1.0); float lip = smoothstep(0.006, 0.030, min(e.x, e.y)), bolt = 1.0 - smoothstep(0.010, 0.016, length(e - 0.055)), scr = F, br = Q, own = hs(id, 64, 51);
  return vec3(lip * 0.012 + bolt * 0.004 + br * 0.0005, clamp(0.34 + 0.40 * scr + 0.12 * br, 0.2, 0.9), (0.72 + 0.34 * own + 0.30 * scr) * (0.45 + 0.55 * lip) + 0.10 * bolt);
}
void main() {
  vec3 material = surf(vUv);
  // Bake roughness into the cloth maps so distant threads filter together.
  if (uLayer < 4.5) {
    float nap = fbm(vUv, 5, 83);
    float thread = material.z - 0.9;
    material.y = clamp(material.y + 0.32 * (nap - 0.5) - 0.24 * thread, 0.48, 0.98);
    material.z *= 0.84 + 0.34 * nap;
    material.x += 0.012 * nap;
  }
  o = vec4(material, 1.0);
}`;
    // and turns their height into slope. Two small steps: asked for in one, some drivers take many seconds to compile it
    const MS = `in vec2 vUv; out vec4 o; uniform sampler2D uA;
void main() { ivec2 n = textureSize(uA, 0), c = ivec2(gl_FragCoord.xy); vec3 m = texelFetch(uA, c, 0).rgb;
  vec2 g = vec2(texelFetch(uA, ivec2((c.x + 1) % n.x, c.y), 0).r - texelFetch(uA, ivec2((c.x + n.x - 1) % n.x, c.y), 0).r, texelFetch(uA, ivec2(c.x, (c.y + 1) % n.y), 0).r - texelFetch(uA, ivec2(c.x, (c.y + n.y - 1) % n.y), 0).r) * float(n.x) * 0.5;
  o = vec4(clamp(g, -2.0, 2.0) * 0.25 + 0.5, m.y, clamp(m.z * 0.5, 0.0, 1.0)); }`;
    // The floor the crowd stands on: sealed concrete that picks up the screen and the first idea.
    const OV = `layout(location=0) in vec2 aP; ${COMMON} out vec3 vP; void main() { vP = vec3(aP.x * 64.0, 0.0, 46.0 + aP.y * 48.0); gl_Position = uVP * vec4(vP, 1.0); }`;
    const OF = `in vec3 vP; out vec4 o; uniform vec4 uFirst; uniform float uNear; ${COMMON}${SURF}
void main() {
  vec4 m = texture(uMat, vec3(vP.xz * 0.25, CONCRETE)); vec2 k = m.rg * 4.0 - 2.0; vec3 N = normalize(vec3(-k.x, 1.0, -k.y)), V = normalize(uEye - vP), R = reflect(-V, N); float rough = m.b; vec3 tone = vec3(0.060, 0.050, 0.056) * m.a * 2.0, c = tone * WINE * 0.9;
  float t = vP.z / max(-R.z, 0.02), y = vP.y + R.y * t, soft = 0.6 + rough * t * 0.35, hit = smoothstep(-soft, soft, y - ${(3.4).toFixed(1)}) * smoothstep(-soft, soft, ${(3.4 + SH).toFixed(3)} - y) * step(0.0, -R.z), fr = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 S = screenLight(vP.x) * uOn; c += S * (tone * 0.30 + hit * fr * (1.0 - 0.75 * rough) * 0.35);
  vec3 l = uFirst.xyz - vP; float d2 = dot(l, l); vec3 L = l / sqrt(d2);
  c += WARM * uNear * 5.0 / (d2 + 0.6) * (tone * max(dot(N, L), 0.0) + min(ggx(N, V, L, max(rough, 0.25), vec3(0.04)), vec3(1.0)) * 0.6);
  c += mix(vec3(0.95, 0.07, 0.24), WARM, 0.6) * uGold * (tone * 0.55 + fr * (1.0 - rough) * 0.05);
  o = vec4(withAir(c, vP), 1.0);
}`;
    const list = { mat: [QV, MT], slope: [QV, MS], floor: [OV, OF], body: [PV, PF], close: [`#define NEAR
${PV}`, `#define NEAR
${PF}`], gem: [GV, GF], phone: [HV, HF], screen: [SV, SF], back: [SV, BF], edge: [SV, EF], plate: [SV, CF], land: [TV, TF], landH: [QV, LH], landS: [QV, LS], cloud: [QV, LC], sky: [SV, KF], dots: [DV, DF], pts: [PTV, PTF], down: [QV, DN], up: [QV, UP], fin: [QV, FN] };
    const nap2 = (ms) => new Promise((r) => setTimeout(r, ms)), par = gl.getExtension("KHR_parallel_shader_compile"), P = {};
    for (const k in list) {
      const p = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, list[k][0]], [gl.FRAGMENT_SHADER, list[k][1]]]) {
        const h = gl.createShader(t);
        gl.shaderSource(h, HEAD + s);
        gl.compileShader(h);
        gl.attachShader(p, h);
      }
      gl.linkProgram(p);
      P[k] = { p, u: {} };
    }
    const A02 = "/summit/assets/night/", get = async (u) => {
      const r = await siteFetch(A02 + u, { priority: "low" });
      if (!r.ok) throw new Error(`${u} ${r.status}`);
      return r;
    };
    const pic = async (n) => createImageBitmap(await (await get(`${n}.webp`)).blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" });
    const T_ = tall ? "-tall" : "", MAIN = ["d2298", "d0151", "lead", "d0170", "d1216", "stat"], BACK = { lead: "city", stat: "d2302" }, SIDE = tall ? [] : ["d0184", "d1229", "d2376", "d0192", "d1222", "d1248", "d1233", "d0155"];
    const shapes = get("people.json").then((r) => r.json());
    const [bin, table, plate, main, side] = await Promise.all([
      Promise.all([get("people.pack.gz"), shapes]).then(([r, t]) => unpack(r, t)),
      shapes,
      pic("plate"),
      Promise.all(MAIN.map((k) => pic(`m-${BACK[k] || k}${T_}`))),
      Promise.all(SIDE.map((k) => pic(`s-${k}`))),
      ...['700 100px "Display"', '600 40px "Stack Sans Notch"', '400 40px "Inter"'].map((f) => document.fonts.load(f))
    ]);
    if (par) while (!Object.values(P).every((o) => gl.getProgramParameter(o.p, par.COMPLETION_STATUS_KHR))) await nap2(12);
    for (const k in P) {
      const { p, u } = P[k];
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`night ${k}: ${gl.getProgramInfoLog(p)} ${gl.getAttachedShaders(p).map((s) => gl.getShaderInfoLog(s)).join(" ")}`);
      for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
        const a = gl.getActiveUniform(p, i);
        u[a.name.replace("[0]", "")] = gl.getUniformLocation(p, a.name);
      }
      await calm(40);
      if (dead) return null;
    }
    const buf = (d, t = gl.ARRAY_BUFFER) => {
      const b = gl.createBuffer();
      gl.bindBuffer(t, b);
      gl.bufferData(t, d, gl.STATIC_DRAW);
      return b;
    };
    const vbo = buf(bin), inst = gl.createBuffer(), folk = gl.createBuffer(), MAX2 = 7600, GEMS = 2600, PHONES = 2500, data = new Float32Array((GEMS + PHONES) * 8), PF_ = 20, people = new Float32Array(MAX2 * PF_), worn = gl.createBuffer(), wornAt = new Float32Array(MAX2 * 2 * PF_);
    const instAt = (o) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      for (const l of [3, 4]) {
        gl.enableVertexAttribArray(l);
        gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o * 32 + (l - 3) * 16);
        gl.vertexAttribDivisor(l, 1);
      }
    };
    const folkAt = (o) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, folk);
      for (let l = 0; l < 5; l++) {
        gl.enableVertexAttribArray(3 + l);
        gl.vertexAttribPointer(3 + l, 4, gl.FLOAT, false, PF_ * 4, o * PF_ * 4 + l * 16);
        gl.vertexAttribDivisor(3 + l, 1);
      }
    };
    await calm(40);
    const M = {};
    // The packed second-level hand is a mitten and the third a spike. Weld the full arm to a grid
    // instead: fine over the fingers, coarse along the sleeve.
    const weld = (m, fingers, sleeve) => {
      const S = new Int16Array(bin.buffer, m.v, m.nv * 6), C = new Int8Array(bin.buffer, m.v, m.nv * 12), I = new Uint16Array(bin.buffer, m.i, m.n);
      const cells = new Map(), to = new Uint16Array(m.nv), sum = [];
      for (let i = 0; i < m.nv; i++) {
        const o = i * 6, k = S[o + 3], g = k === 3 ? fingers : sleeve, key = [k, Math.round(S[o] / g), Math.round(S[o + 1] / g), Math.round(S[o + 2] / g)].join();
        let c = cells.get(key);
        if (c === undefined) {
          cells.set(key, c = sum.length);
          sum.push([0, 0, 0, k, 0, 0, 0, 0]);
        }
        const q = sum[to[i] = c];
        for (let a = 0; a < 3; a++) {
          q[a] += S[o + a];
          q[4 + a] += C[i * 12 + 8 + a];
        }
        q[7]++;
      }
      const raw = new ArrayBuffer(sum.length * 12), P2 = new Int16Array(raw), N2 = new Int8Array(raw), ix = [];
      sum.forEach((q, i) => {
        const l = Math.hypot(q[4], q[5], q[6]) || 1;
        for (let a = 0; a < 3; a++) {
          P2[i * 6 + a] = Math.round(q[a] / q[7]);
          N2[i * 12 + 8 + a] = Math.round(q[4 + a] / l * 127);
        }
        P2[i * 6 + 3] = q[3];
      });
      for (let i = 0; i < m.n; i += 3) {
        const a = to[I[i]], b = to[I[i + 1]], c = to[I[i + 2]];
        if (a !== b && b !== c && c !== a) ix.push(a, b, c);
      }
      return { vbo: buf(raw), ix: new Uint16Array(ix) };
    };
    const arm = table.find((m) => m.name === "a0l0"), arms = { a0l1: weld(arm, 108, 300), a0l2: weld(arm, 260, 620) };
    for (const m of table) {
      const own = arms[m.name], ix = own ? own.ix : /^b.l[0-2]$/.test(m.name) ? (() => {
        const S = new Int16Array(bin.buffer, m.v, m.nv * 6), I = new Uint16Array(bin.buffer, m.i, m.n), o = [];
        for (let i = 0; i < m.n; i += 3) if (S[I[i] * 6 + 3] < 4) o.push(I[i], I[i + 1], I[i + 2]);
        return new Uint16Array(o);
      })() : bin.subarray(m.i, m.i + m.n * 2);
      if (own) {
        m.v = 0;
        m.n = ix.length;
      }
      const v = gl.createVertexArray();
      gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, own ? own.vbo : vbo);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 3, gl.SHORT, true, 12, m.v);
      gl.enableVertexAttribArray(1);
      gl.vertexAttribPointer(1, 1, gl.SHORT, false, 12, m.v + 6);
      gl.enableVertexAttribArray(2);
      gl.vertexAttribPointer(2, 3, gl.BYTE, true, 12, m.v + 8);
      folkAt(0);
      const ib = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
      M[m.name] = { v, n: ix instanceof Uint16Array ? ix.length : m.n };
    }
    // ---- wardrobe: hair, headwear and bags are taken off the eight packed
    // people, joined by new pieces, and handed out separately from the bodies
    const part = (name, mat) => {
      const m = table.find((x) => x.name === name), S = new Int16Array(bin.buffer, m.v, m.nv * 6), C = new Int8Array(bin.buffer, m.v, m.nv * 12), I = new Uint16Array(bin.buffer, m.i, m.n), g = { p: [], n: [], m: [], i: [] }, to = new Map();
      for (let i = 0; i < m.n; i += 3) if (S[I[i] * 6 + 3] === mat) for (let k = 0; k < 3; k++) {
        const v = I[i + k];
        let w = to.get(v);
        if (w === undefined) {
          to.set(v, w = g.m.length);
          g.p.push(S[v * 6] / 12e3, S[v * 6 + 1] / 12e3, S[v * 6 + 2] / 12e3);
          g.n.push(C[v * 12 + 8] / 127, C[v * 12 + 9] / 127, C[v * 12 + 10] / 127);
          g.m.push(mat);
        }
        g.i.push(w);
      }
      return g;
    };
    const join = (...gs) => {
      const g = { p: [], n: [], m: [], i: [] };
      for (const q of gs) {
        const o = g.m.length;
        for (const k of ["p", "n", "m"]) for (const x of q[k]) g[k].push(x);
        for (const x of q.i) g.i.push(x + o);
      }
      return g;
    };
    // a sheet of nu by nv points, closed round u, with normals facing away from c
    const sheet = (nu, nv, mat, at2, c, keep = () => true) => {
      const g = { p: [], n: new Array((nu + 1) * (nv + 1) * 3).fill(0), m: [], i: [] };
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        g.p.push(...at2(i / nu, j / nv));
        g.m.push(mat);
      }
      let out = 0;
      const tri = (a, b, d) => {
        const P2 = g.p, u = [0, 1, 2].map((k) => P2[b * 3 + k] - P2[a * 3 + k]), v = [0, 1, 2].map((k) => P2[d * 3 + k] - P2[a * 3 + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        for (const q of [a, b, d]) for (let k = 0; k < 3; k++) g.n[q * 3 + k] += n[k];
        out += n.reduce((e, x, k) => e + x * (P2[a * 3 + k] - c[k]), 0);
        g.i.push(a, b, d);
      };
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) if (keep((i + 0.5) / nu, (j + 0.5) / nv)) {
        const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1;
        tri(a, b, d);
        tri(b, d + 1, d);
      }
      const s = out < 0 ? -1 : 1, wrap = Math.hypot(...[0, 1, 2].map((k) => g.p[(nu + 1) * 3 * (nv >> 1) + k] - g.p[((nu + 1) * (nv >> 1) + nu) * 3 + k])) < 1e-6;
      if (s < 0) for (let i = 0; i < g.i.length; i += 3) [g.i[i], g.i[i + 1]] = [g.i[i + 1], g.i[i]];
      if (wrap) for (let j = 0; j <= nv; j++) for (let k = 0; k < 3; k++) {
        const a = j * (nu + 1) * 3 + k, b = a + nu * 3, q = g.n[a] + g.n[b];
        g.n[a] = g.n[b] = q;
      }
      for (let i = 0; i < g.n.length; i += 3) {
        const l = s * (Math.hypot(g.n[i], g.n[i + 1], g.n[i + 2]) || 1);
        for (let k = 0; k < 3; k++) g.n[i + k] /= l;
      }
      return g;
    };
    const ball = (x, y, z, rx, ry, rz, mat, d) => sheet(d ? 7 : 12, d ? 5 : 8, mat, (u, v) => {
      const a = u * Math.PI * 2, t = v * Math.PI;
      return [x + rx * Math.sin(t) * Math.cos(a), y + ry * Math.cos(t), z + rz * Math.sin(t) * Math.sin(a)];
    }, [x, y, z]);
    const HC = [0, 1.622, -0.004], skull = (() => {
      const out = [];
      for (const g of [part("b0l1", 3), part("b0l1", 4)]) for (let i = 0; i < g.p.length; i += 3) if (g.p[i + 1] > 1.53) out.push([g.p[i], g.p[i + 1] - HC[1], g.p[i + 2] - HC[2]]);
      return out;
    })();
    // how far the head reaches in a direction; u runs round from the back, t down from the crown
    const reach = (u, t, more) => {
      const a = u * Math.PI * 2, d = [Math.sin(t) * Math.sin(a), Math.cos(t), -Math.sin(t) * Math.cos(a)];
      let h = 0;
      for (const q of skull) h = Math.max(h, q[0] * d[0] + q[1] * d[1] + q[2] * d[2]);
      h += more;
      return [HC[0] + d[0] * h, HC[1] + d[1] * h, HC[2] + d[2] * h];
    };
    const back = (u) => 0.5 + 0.5 * Math.cos(u * Math.PI * 2);
    const shell = (l, mat, more, low, keep) => sheet([30, 20, 12][l], [15, 10, 6][l], mat, (u, v) => reach(u, Math.max(1e-3, v * low(u)), more(u, v)), HC, keep);
    const under = (g, y2) => {
      const o = { p: g.p, n: g.n, m: g.m, i: [] };
      for (let i = 0; i < g.i.length; i += 3) if (Math.min(g.p[g.i[i] * 3 + 1], g.p[g.i[i + 1] * 3 + 1], g.p[g.i[i + 2] * 3 + 1]) < y2) o.i.push(g.i[i], g.i[i + 1], g.i[i + 2]);
      return o;
    };
    const hair = (v, l) => part(`b${v}l${l}`, 4), rad2 = Math.PI / 180;
    const cap = (l, turn) => {
      const g = join(shell(l, 6, (u, v) => 0.007 + (v > 0.86 ? 0.003 : 0), (u) => (84 + 8 * back(u)) * rad2), sheet(l > 1 ? 6 : 12, 3, 6, (u, v) => {
        const a = (u - 0.5) * 2, z = 0.088 + v * 0.082 * Math.sqrt(1 - a * a * 0.72);
        return [a * 0.080, 1.633 - 0.020 * a * a - v * 0.012, z];
      }, [0, 1.2, 0.1]), sheet(l > 1 ? 6 : 12, 3, 6, (u, v) => {
        const a = (u - 0.5) * 2, z = 0.088 + v * 0.082 * Math.sqrt(1 - a * a * 0.72);
        return [a * 0.080, 1.628 - 0.020 * a * a - v * 0.012, z];
      }, [0, 2, 0.1]), ball(0, 1.752, -0.004, 0.008, 0.005, 0.008, 6, 1));
      if (turn) for (let i = 0; i < g.p.length; i += 3) {
        g.p[i] *= -1;
        g.p[i + 2] = -0.008 - g.p[i + 2];
        g.n[i] *= -1;
        g.n[i + 2] *= -1;
      }
      return join(g, under(hair(0, l), 1.61));
    };
    const WEAR = {
      crop: (l) => hair(0, l),
      long: (l) => hair(1, l),
      quiff: (l) => hair(2, l),
      side: (l) => hair(4, l),
      curls: (l) => hair(5, l),
      tail: (l) => hair(6, l),
      bun: (l) => join(hair(4, l), ball(0, 1.735, -0.092, 0.047, 0.042, 0.045, 4, l > 1)),
      knot: (l) => join(hair(0, l), ball(0, 1.585, -0.132, 0.046, 0.040, 0.034, 4, l > 1)),
      braid: (l) => join(hair(4, l), ...Array.from({ length: 10 }, (_, i) => ball((i % 2 - 0.5) * 0.013, 1.555 - i * 0.041, -0.118 - 0.045 * Math.sin(Math.min(1, i / 5) * 1.5), 0.029 - i * 0.0013, 0.030, 0.022 - i * 0.0006, 4, 1))),
      bob: (l) => sheet([34, 22, 14][l], [18, 12, 7][l], 4, (u, v) => {
        const top = reach(u, Math.max(1e-3, Math.min(v / 0.6, 1) * 92 * rad2), 0.013 + 0.004 * Math.sin(u * 60)), d = Math.max(0, v - 0.6) / 0.4;
        return [top[0] * (1 + 0.10 * Math.sin(d * 2.6)), top[1] - d * 0.125, top[2] * (1 + 0.06 * Math.sin(d * 2.6))];
      }, HC, (u, v) => back(u) > 0.24 || v < 0.30),
      beanie: (l) => join(shell(l, 6, (u, v) => 0.011 + 0.020 * Math.pow(1 - v, 3) + (v > 0.76 ? 0.008 : 0), (u) => (82 + 20 * back(u)) * rad2), under(hair(0, l), 1.575)),
      cap: (l) => cap(l, false),
      capback: (l) => cap(l, true),
      turban: (l) => shell(l, 6, (u, v) => 0.013 + 0.021 * Math.sin(Math.min(1, v * 1.25) * 2.6) + (l > 1 ? 0 : 0.0045 * Math.sin(v * 34 + Math.cos(u * Math.PI * 2) * 5)), (u) => (76 + 26 * back(u)) * rad2),
      hijab: (l) => sheet([34, 22, 14][l], [20, 13, 8][l], 6, (u, v) => {
        const q = Math.min(v / 0.55, 1), a = u * Math.PI * 2, e = reach(u, Math.max(1e-3, q * 104 * rad2), 0.012), d = Math.max(0, v - 0.55) / 0.45, k = d * d * (3 - 2 * d), w = 1 + 0.05 * Math.sin(a * 7) * k;
        return [e[0] + (0.172 * Math.sin(a) * w - e[0]) * k, e[1] + (1.352 - 0.03 * back(u) - e[1]) * d, e[2] + (-0.142 * Math.cos(a) * w - 0.012 - e[2]) * k];
      }, HC, (u, v) => back(u) > 0.13 || v < 0.24 || v > 0.62),
      phones: (l) => join(hair(4, l), sheet(4, l > 1 ? 8 : 18, 7, (u, v) => {
        const a = (v - 0.5) * Math.PI * 1.02, b = u * Math.PI * 2, q = 0.121 + 0.006 * Math.cos(b);
        return [Math.sin(a) * q * 0.94, 1.632 + Math.cos(a) * q * 1.05, -0.004 + 0.013 * Math.sin(b)];
      }, [0, 1.63, 0]), ball(0.108, 1.622, 0, 0.020, 0.038, 0.033, 7, l > 1), ball(-0.108, 1.622, 0, 0.020, 0.038, 0.033, 7, l > 1)),
      pack: (l) => part(`b3l${l}`, 5)
    }, KINDS = Object.keys(WEAR), PACK = KINDS.indexOf("pack"), wearM = [];
    for (const k of KINDS) {
      for (let l = 0; l < 3; l++) {
        const g = WEAR[k](l), nv = g.m.length, raw = new ArrayBuffer(nv * 12), P2 = new Int16Array(raw), N2 = new Int8Array(raw);
        for (let i = 0; i < nv; i++) {
          for (let a = 0; a < 3; a++) {
            P2[i * 6 + a] = Math.round(g.p[i * 3 + a] * 12e3);
            N2[i * 12 + 8 + a] = Math.round(g.n[i * 3 + a] * 127);
          }
          P2[i * 6 + 3] = g.m[i];
        }
        const v = gl.createVertexArray();
        gl.bindVertexArray(v);
        buf(raw);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.SHORT, true, 12, 0);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 1, gl.SHORT, false, 12, 6);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 3, gl.BYTE, true, 12, 8);
        folkAt(0);
        buf(new Uint16Array(g.i), gl.ELEMENT_ARRAY_BUFFER);
        wearM.push({ v, n: g.i.length });
      }
      await calm(40);
      if (dead) return null;
    }
    gl.bindVertexArray(null);
    const gemV = gl.createVertexArray(), STONE = cutStone(CUT), gemN = STONE.length / 6;
    gl.bindVertexArray(gemV);
    buf(new Float32Array(STONE));
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    instAt(0);
    const strip = (i) => {
      const v = gl.createVertexArray();
      gl.bindVertexArray(v);
      buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      if (i) instAt(0);
      return v;
    }, quad = strip(false), quadI = strip(true);
    const points = (d) => {
      const v = gl.createVertexArray(), b = gl.createBuffer();
      gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      if (d) gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
      return { v, b };
    };
    const land = (() => {
      const nx = small ? 300 : 640, nz = small ? 130 : 210, a = new Float32Array((nx + 1) * (nz + 1) * 2), ix = new Uint32Array(nx * nz * 6);
      let na = 0, ni = 0;
      for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
        a[na++] = i / nx * 2 - 1;
        a[na++] = j / nz;
      }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const q = j * (nx + 1) + i;
        for (const k of [q, q + 1, q + nx + 1, q + 1, q + nx + 2, q + nx + 1]) ix[ni++] = k;
      }
      const v = gl.createVertexArray();
      gl.bindVertexArray(v);
      buf(a);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      buf(ix, gl.ELEMENT_ARRAY_BUFFER);
      return { v, n: ix.length };
    })();
    gl.bindVertexArray(null);
    await calm(40);
    const r0 = rng(7), crowd = [], wide = tall ? 34 : 58, stepX = small && !tall ? 0.8 : 0.66;
    for (let z = 4.6; z < 92; z += z < 40 ? 0.86 : 0.817) for (let x = -wide; x < wide; x += stepX) {
      const px = x + (r0() - 0.5) * 0.42 + Math.round(z / 0.86) % 2 * 0.33, pz = z + (r0() - 0.5) * 0.46, s = r0(), v = Math.floor(r0() * 8), k = r0(), t = r0(), gap = r0() < 0.05, sc = 0.897 + 0.157 * r0() + .035*t, yaw = Math.PI + (r0() - 0.5) * .87 + Math.atan2(px,pz+8)*.6, r = Math.hypot(px - P0[0], pz - P0[1]);
      if (!gap && r > 0.62) crowd.push({ x: px, z: pz, s, v, k, t, sc, yaw, r, first: false, phone: k < 0.32, near: r * (0.86 + 0.28 * t), w1: 0.7 + 0.5 * (s * 7.3 % 1), w2: 1.1 + 0.6 * (s * 3.1 % 1), cy: Math.cos(yaw), sy: Math.sin(yaw) });
    }
    const TOPS = [
      0.030, 0.014, 0.020, 0.390, 0.360, 0.320, 0.035, 0.065, 0.140, 0.140, 0.022, 0.035, 0.105, 0.110, 0.125,
      0.065, 0.105, 0.087, 0.250, 0.150, 0.055, 0.030, 0.095, 0.105, 0.270, 0.125, 0.150, 0.080, 0.085, 0.050,
      0.120, 0.090, 0.160, 0.016, 0.026, 0.070, 0.190, 0.075, 0.045, 0.185, 0.235, 0.270
    ];
    {
      const yaw = Math.PI - 0.12;
      crowd.push({ x: P0[0], z: P0[1], s: 0.31, v: 5, k: 0.9, t: 0, sc: 1, yaw, r: 0, first: true, phone: false, near: 0, w1: 0.83, w2: 1.68, cy: Math.cos(yaw), sy: Math.sin(yaw) });
    }
    crowd.sort((a, b) => b.z - a.z);
    // Cast the crowd: a build first, then hair and clothes that suit it, trying
    // again whenever somebody close by already looks like that.
    const rc = rng(41), pick = (a) => a[Math.floor(rc() * a.length)], seenAt = new Map();
    const HERS = ["long", "long", "tail", "tail", "braid", "braid", "bun", "knot", "bob", "bob", "curls", "hijab", "cap", "phones"], HIS = ["crop", "crop", "quiff", "quiff", "side", "side", "curls", "curls", "cap", "capback", "beanie", "turban", "phones", "knot"];
    for (const q of crowd) {
      const a = 0.06 + 0.25 * q.t, gx = Math.round(q.x / 1.3), gz = Math.round(q.z / 1.3), near = [];
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) near.push(...seenAt.get((gx + i) * 4096 + gz + j) || []);
      let best = null, least = 1e9;
      for (let k = 0; k < 9 && least > 0; k++) {
        const w = rc() < 0.46, u = rc(), c = { build: w ? 1 : u < 0.40 ? 0 : u < 0.70 ? 2 : 3, look: q.first ? "curls" : pick(w ? HERS : HIS), top: Math.floor(rc() * 14), v: q.first ? 5 : Math.floor(rc() * 8), mir: q.first ? 0 : rc() < 0.5 ? 1 : 0 };
        let same = 0;
        for (const o of near) same += (o.look === c.look ? 3 : 0) + (o.top === c.top ? 2 : 0) + (o.v % 5 === c.v % 5 && o.mir === c.mir ? 1 : 0);
        if (same < least) {
          least = same;
          best = c;
        }
      }
      const key = gx * 4096 + gz;
      seenAt.has(key) ? seenAt.get(key).push(best) : seenAt.set(key, [best]);
      const tone = Math.pow(rc(), 0.8), wide2 = rc(), tall2 = rc();
      q.v = best.v;
      q.mir = best.mir;
      q.wear = KINDS.indexOf(best.look);
      q.pack = !q.first && rc() < 0.13 && !/long|braid/.test(best.look);
      q.dress = best.top + 16 * best.build + 0.98 * tone;
      if (!q.first) {
        q.sc = best.build === 1 ? 0.865 + 0.105 * tall2 : best.build === 2 ? 0.93 + 0.10 * tall2 : best.build === 3 ? 0.95 + 0.12 * tall2 : 0.92 + 0.12 * tall2;
      }
      q.width = best.build === 1 ? 0.83 + 0.11 * wide2 : best.build === 2 ? 1.07 + 0.14 * wide2 : best.build === 3 ? 0.86 + 0.09 * wide2 : 0.94 + 0.12 * wide2;
      q.ph = q.s * 6.2831;
      q.hair=-.004+.014*(q.s*26.74%1);
      q.rest=(q.t-.5)*.074;
      q.gaze=(q.s*9.12%1-.5)*.42;
      q.tempo=.39+.6*(q.s*18.37%1);
      q.cs = q.cy * q.sc;
      q.ss = q.sy * q.sc;
      q.ca = Math.cos(a);
      q.sa = Math.sin(a);
      q.so = Math.sin(0.1 + 0.1 * q.sa);
    }
    const CX = Float64Array.from(crowd, (q) => q.x), CZ = Float64Array.from(crowd, (q) => q.z), CV = Uint8Array.from(crowd, (q) => q.v), CMIR = Uint8Array.from(crowd, (q) => q.mir), CW = Uint8Array.from(crowd, (q) => q.wear), CP = Uint8Array.from(crowd, (q) => q.pack ? 1 : 0), FIRST = crowd.findIndex((q) => q.first);
    await calm(40);
    if (dead) return null;
    const NF = small ? 14e3 : 3e4, far = new Float32Array(NF * 4);
    for (let i = 0; i < NF; i++) {
      const d = 48 + 940 * Math.pow(r0(), 1.75), z = P0[1] - d;
      far[i * 4] = (r0() * 2 - 1) * (d + 8) * (tall ? 0.42 : 0.8);
      far[i * 4 + 1] = z;
      far[i * 4 + 2] = r0();
      far[i * 4 + 3] = r0();
    }
    const farP = points(far), midP = points(null), mid = new Float32Array(MAX2 * 4);
    await calm(40);
    const MW = tall ? 960 : 1600, MH = tall ? 1200 : 842, canvas2 = (w, h) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      return c;
    };
    // the surfaces are made here rather than downloaded
    const matT = (() => {
      const N = small ? 256 : 512, L = 10, t = gl.createTexture(), f = gl.createFramebuffer(), h = gl.createTexture(), hf = gl.createFramebuffer();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, h);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, N, N);
      for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, q, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, hf);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, h, 0);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(N) + 1, gl.RGBA8, N, N, L);
      gl.viewport(0, 0, N, N);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(quad);
      for (let i = 0; i < L; i++) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, hf);
        gl.useProgram(P.mat.p);
        gl.uniform1f(P.mat.u.uLayer, i);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, i);
        gl.useProgram(P.slope.p);
        gl.uniform1i(P.slope.u.uA, 0);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      for (const q of [f, hf]) gl.deleteFramebuffer(q);
      gl.deleteTexture(h);
      gl.bindVertexArray(null);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      if (ANI) gl.texParameterf(gl.TEXTURE_2D_ARRAY, ANI.TEXTURE_MAX_ANISOTROPY_EXT, 2);
      return t;
    })();
    await calm(40);
    if (dead) return null;
    // the mountains, the sunlight on them and the clouds, each drawn once
    const bake = (o, f, w, h, from) => {
      const t = gl.createTexture(), b = gl.createFramebuffer();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(w, h))) + 1, f, w, h);
      gl.bindFramebuffer(gl.FRAMEBUFFER, b);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.useProgram(o.p);
      if (from) {
        gl.bindTexture(gl.TEXTURE_2D, from);
        gl.uniform1i(o.u.uLand, 0);
      }
      gl.bindVertexArray(quad);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindVertexArray(null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.deleteFramebuffer(b);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      if (ANI) gl.texParameterf(gl.TEXTURE_2D, ANI.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      return t;
    };
    const LW = small ? 1024 : 2048, landT = bake(P.landH, gl.RGBA16F, LW, LW / 2);
    await calm(40);
    if (dead) return null;
    const litT = bake(P.landS, gl.RGBA8, LW, LW / 2, landT);
    await calm(40);
    if (dead) return null;
    const cloudT = bake(P.cloud, gl.RGBA8, LW, LW / 4);
    await calm(40);
    if (dead) return null;
    let pen = null;
    const rows = (w) => Math.ceil(34e4 / w);
    function slide(kind, img2, y2, n) {
      pen || (pen = canvas2(MW, rows(MW)).getContext("2d", { willReadFrequently: true }));
      const g = pen, c = g.canvas;
      if (c.height !== n) c.height = n;
      g.setTransform(1, 0, 0, 1, 0, -y2);
      g.textAlign = "start";
      g.drawImage(img2, 0, 0, MW, MH);
      if (kind === "stat") {
        g.globalCompositeOperation = "multiply";
        g.fillStyle = "rgb(214,64,136)";
        g.fillRect(0, 0, MW, MH);
        g.globalCompositeOperation = "source-over";
        const q2 = g.createLinearGradient(0, 0, 0, MH);
        q2.addColorStop(0, "rgba(40,2,20,.74)");
        q2.addColorStop(0.62, "rgba(40,2,20,.60)");
        q2.addColorStop(1, "rgba(28,2,15,.12)");
        g.fillStyle = q2;
        g.fillRect(0, 0, MW, MH);
        g.fillStyle = "#fff";
        g.textAlign = "center";
        g.font = `700 ${tall ? 210 : 330}px "Display", Arial, sans-serif`;
        if ("letterSpacing" in g) g.letterSpacing = tall ? "-5px" : "-8px";
        const x=(MW-g.measureText("18,000+").width)/2, baseline=tall?560:420;
        g.textAlign="left";
        g.fillText("18,000",x,baseline);
        g.fillStyle="#ff397b";
        g.fillText("+",x+g.measureText("18,000").width,baseline);
        g.textAlign="center";
        if ("letterSpacing" in g) g.letterSpacing = "0px";
        g.font = `400 ${tall ? 59 : 80}px "Inter", Arial, sans-serif`;
        g.fillStyle = "#ffd9e7";
        g.fillText("people at past editions", MW / 2, tall ? 668 : 552);
        return c;
      }
      const q = tall ? g.createLinearGradient(0, 0, 0, MH) : g.createLinearGradient(0, 0, MW, 0);
      q.addColorStop(0, "rgba(214,8,104,.96)");
      q.addColorStop(tall ? 0.66 : 0.5, "rgba(170,6,82,.86)");
      q.addColorStop(1, "rgba(120,4,58,.05)");
      g.fillStyle = q;
      g.fillRect(0, 0, MW, MH);
      g.fillStyle = "#fff";
      g.font = `700 ${tall ? 75 : 80}px "Display", Arial, sans-serif`;
      const lines = tall ? ["E-Summit is", "BIT Mesra\u2019s", "entrepreneurship", "festival: three days", "in March for founders,", "investors, students", "and people who", "work at start-ups."] : ["E-Summit is BIT Mesra\u2019s", "entrepreneurship festival:", "three days in March for", "founders, investors, students", "and people who work", "at start-ups."];
      lines.forEach((l, i) => g.fillText(l, tall ? 72 : 96, (tall ? 200 : 196) + i * (tall ? 88 : 96)));
      return c;
    }
    const array = async (w, h, list2) => {
      const t = gl.createTexture(), lv = Math.floor(Math.log2(Math.max(w, h))) + 1;
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, lv, gl.SRGB8_ALPHA8, w, h, list2.length);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      for (let i = 0; i < list2.length; i++) for (let y2 = 0; y2 < h; y2 += rows(w)) {
        const n = Math.min(rows(w), h - y2), [kind, img2] = list2[i], part = kind ? null : await createImageBitmap(img2, 0, y2, w, n, { colorSpaceConversion: "none", premultiplyAlpha: "none" });
        await calm(40);
        if (dead) return t;
        gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
        gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, y2, i, w, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, part || slide(kind, img2, y2, n));
        part?.close();
      }
      await calm();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, t);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, gl.CLAMP_TO_EDGE);
      if (ANI) gl.texParameterf(gl.TEXTURE_2D_ARRAY, ANI.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      return t;
    };
    const flat2 = (src, f) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, f, gl.RGBA, gl.UNSIGNED_BYTE, src);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      return t;
    };
    const lights2 = tall ? LIGHTS.tall : LIGHTS.wide, mainT = await array(MW, MH, MAIN.map((k, i) => [BACK[k] ? k : "", main[i]])), sideT = SIDE.length ? await array(900, 600, side.map((b) => ["", b])) : null;
    await calm();
    const plateT = flat2(plate, gl.SRGB8_ALPHA8);
    [...main, ...side, plate].forEach((b) => b.close());
    await calm();
    let W = 0, H = 0, FW = 0, FH = 0, level = 1;
    const RT = {};
    let chain = [];
    const SOFT = gl.getExtension("EXT_color_buffer_float") ? gl.R11F_G11F_B10F : gl.RGBA16F, tex = (w, h, f = gl.RGBA16F) => {
      const t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    };
    const fbo = (t) => {
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return f;
    };
    let cw = cv.clientWidth, ch = cv.clientHeight;
    const sized2 = new ResizeObserver(() => {
      cw = cv.clientWidth;
      ch = cv.clientHeight;
    });
    sized2.observe(cv);
    function size() {
      if (!cw || !ch) return;
      const k = Math.min(devicePixelRatio || 1, small ? 1.75 : 1.5, Math.sqrt((small ? 1e6 : 21e5) / (cw * ch))), fw = Math.round(cw * k), fh = Math.round(ch * k), w = Math.round(fw * level), h = Math.round(fh * level);
      if (w === W && h === H && fw === FW) return;
      W = w;
      H = h;
      if (fw !== FW || fh !== FH) {
        FW = cv.width = fw;
        FH = cv.height = fh;
      }
      if (RT.ms) {
        gl.deleteFramebuffer(RT.ms);
        gl.deleteRenderbuffer(RT.c);
        gl.deleteRenderbuffer(RT.d);
        gl.deleteTexture(RT.t);
        gl.deleteFramebuffer(RT.f);
        for (const l of chain) {
          gl.deleteTexture(l.t);
          gl.deleteFramebuffer(l.f);
          gl.deleteTexture(l.t2);
          gl.deleteFramebuffer(l.f2);
        }
      }
      const most = (f) => Math.min(4, gl.getInternalformatParameter(gl.RENDERBUFFER, f, gl.SAMPLES)?.[0] || 0), F = SOFT !== gl.RGBA16F && most(SOFT) >= most(gl.RGBA16F) ? SOFT : gl.RGBA16F, n = most(F), rb = (f) => {
        const r = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, r);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, W, H);
        return r;
      };
      RT.c = rb(F);
      RT.d = rb(gl.DEPTH_COMPONENT24);
      RT.ms = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, RT.ms);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, RT.c);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, RT.d);
      RT.t = tex(W, H, F);
      RT.f = fbo(RT.t);
      chain = [];
      for (let i = 0; i < 6; i++) {
        w2 = Math.max(2, (i ? w2 : W) >> 1);
        h2 = Math.max(2, (i ? h2 : H) >> 1);
        const t = tex(w2, h2, SOFT), t2 = tex(w2, h2, SOFT);
        chain.push({ w: w2, h: h2, t, f: fbo(t), t2, f2: fbo(t2) });
      }
    }
    let w2 = 0, h2 = 0;
    const cam = { x: 0, y: 0, z: 0, h: 0 }, vp = new Float32Array(16);
    function look(p, t, lean) {
      const A = W / H, D1 = tall ? Math.min(78, Math.max(51, SW * 1.1 / (2 * TAN * A))) : Math.max(60, SW * 1.12 / (2 * TAN * A)), cr = sm5(p, ...B.crane), up = sm5(p, 8, 9.9), dn = sm(p, 6.6, 7.35), few = sm5(p, 7.75, 8.6), last2 = sm5(p, 11.2, 12.6), push = sm5(p, 3.75, 4.3) * (1 - sm5(p, 4.75, 5.45));
      let z = D1 - push * (tall ? 3 : 6) + cr * (tall ? 3 : 7), y2 = 1.8 + cr * 2.1, h = (tall ? 0.3 : 0.235) - push * 0.02 + cr * 0.035, x = tall ? 0 : Math.sin(lin(p, 1.6, 5.6) * Math.PI * 2) * 2.2 * (1 - cr);
      z = mix(z, tall ? 55.4 : 54.9, dn) + up * 9 + few * 2.2;
      y2 = mix(y2, 1.8, dn) + up * 2.2 + few * 0.5 + last2 * 1.2;
      h = mix(mix(h, 0.4, dn), tall ? 0.42 : 0.385, up) - last2 * 0.02 - 1.12 * sm5(p, ...B.tilt);
      x = mix(x, tall ? 0.5 : 0.25, dn);
      // Frame the speaker at the right of the photo, then center the whole screen.
      const room = Math.max(0,SW*.5-z*TAN*A);
      cam.x = Math.min(room*.98,SW*(tall?.37:.25)) + x + (Math.sin(t * 0.21) * 0.1 + lean * mix(1.2, 0.35, dn));
      cam.y = y2 + Math.sin(t * 0.17 + 1) * 0.04;
      cam.z = z;
      cam.h = h;
      const n = 0.25, f = 1400, fy = 1 / TAN, fx = fy / A, s = 2 * h - 1;
      vp.fill(0);
      vp[0] = fx;
      vp[5] = fy;
      vp[9] = -s;
      vp[10] = -(f + n) / (f - n);
      vp[11] = -1;
      vp[12] = -fx * cam.x;
      vp[13] = -fy * cam.y + s * z;
      vp[14] = -2 * f * n / (f - n) + (f + n) / (f - n) * z;
      vp[15] = z;
    }
    const U2 = { t: 0, on: 0, gold: 0, haze: 0, L: new Float32Array(15) };
    const use = (o) => {
      gl.useProgram(o.p);
      const g = o.u;
      gl.uniformMatrix4fv(g.uVP, false, vp);
      if (g.uEye) gl.uniform3f(g.uEye, cam.x, cam.y, cam.z);
      if (g.uT) gl.uniform1f(g.uT, U2.t);
      if (g.uL) gl.uniform3fv(g.uL, U2.L);
      if (g.uOn) gl.uniform1f(g.uOn, U2.on);
      if (g.uGold) gl.uniform1f(g.uGold, U2.gold);
      if (g.uHaze) gl.uniform1f(g.uHaze, U2.haze);
      for (const [k, i, t] of [["uLand", 4, landT], ["uLit", 5, litT], ["uCloud", 6, cloudT]]) if (g[k]) {
        gl.uniform1i(g[k], i);
        bind(i, t);
      }
      if (g.uSun) gl.uniform2f(g.uSun, TAN * W / H * (tall ? 0.63 : 0.72), tall ? 0.318 : 0.168);
      if (g.uMat) {
        gl.uniform1i(g.uMat, 3);
        bind(3, matT, gl.TEXTURE_2D_ARRAY);
      }
      return g;
    };
    const bind = (i, t, k = gl.TEXTURE_2D) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(k, t);
    };
    const panel2 = (g, x, y2, z, turn, hw, hh, a, face = 0) => {
      gl.uniform4f(g.uAt, x, y2, z, turn);
      gl.uniform4f(g.uSize, hw, hh, a, face);
      gl.bindVertexArray(quad);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const slot = new Uint8Array(MAX2), vis = new Uint16Array(MAX2), count = new Uint32Array(64), at = new Uint32Array(65), put = new Uint32Array(64), WN = KINDS.length * 6, wCount = new Uint32Array(WN), wAt = new Uint32Array(WN + 1), wPut = new Uint32Array(WN);
    let info = {};
    // The stones that make the first date. Each has a place on the numeral, seen through the camera
    // of the dates scene. They are the number for the whole first day, and the camera then flies in between them.
    const role = new Int16Array(CX.length);
    let spots = null, places = null, placedFor = 0;
    const flights = new Float32Array(64 * 32 * 4);
    function castFive(A, k) {
      if (placedFor !== A) {
        placedFor = A;
        const half = TAN * A, pick = [], r = rng(515), across = (j) => (CX[j] - cam.x) / (cam.z - CZ[j]);
        for (let j = 0; j < CX.length; j++) {
          const d = cam.z - CZ[j];
          if (d < 3.2 || d > 48 || Math.abs(across(j)) > half * 0.92) continue;
          if (j !== FIRST && d < cam.z - P0[1] && Math.abs(CX[j] - cam.x - (P0[0] - cam.x) / (cam.z - P0[1]) * d) < 1.5) continue;
          pick.push(j);
        }
        pick.sort((a, b) => a === FIRST ? -1 : b === FIRST ? 1 : crowd[a].s - crowd[b].s);
        pick.length = Math.min(pick.length, small ? 900 : 1880);
        pick.sort((a, b) => across(a) - across(b));
        // as many places as there are hands in sight: the fewer the stones, the larger they are
        spots = fivePoints(pick.length, r).sort((a, b) => a[0] - b[0]).map((v) => [...v, r() - 0.5, r() - 0.5, r()]);
        places = spots.map((v) => [0, 0, 1, 0, 0, v[4]]);
        role.fill(-1);
        spots.forEach((v, i) => role[pick[i]] = i);
      }
      const m = dayCamera(Math.max(0, k), A, small).VP, burst = sm(k, 0.225, 0.29), dive = sm(k, 0.198, 0.246), v = window.summitFive.pose(cw, ch);
      spots.forEach(([x0, y0, z0, size, , glowed, ex, ey, ez], i) => {
        // they open out round the camera as it comes through
        const x = x0 + ex * 0.22 * burst, y = y0 + ey * 0.22 * burst, z = z0 + ez * 0.20 * burst, behind2 = m[3] * x + m[7] * y + m[11] * z + m[15], w = Math.max(0.05, behind2), T = places[i];
        // first as the numeral stands, then on into the flight through it
        const a = x0 * 5.71, b = y0 * 5.71, c = z0 * 5.71 + 4.4, on = v.at(a, b, c), D = 10 - 0.3 * (c - 4.4);
        T[0] = mix(on[0], (m[0] * x + m[4] * y + m[8] * z + m[12]) / w, dive);
        T[1] = mix(on[1], (m[1] * x + m[5] * y + m[9] * z + m[13]) / w, dive);
        T[2] = mix(D, w * 5.5, dive);
        T[3] = mix(size * 5.71 * v.unit * on[2] * 2 * TAN * D, size * 5.5 * clamp3((behind2 - 0.06) / 0.12), dive);
        T[4] = glowed;
      });
    }
    const wrap1 = (v) => v - Math.floor(v);
    function draw(p, t, lean = 0, foot = 0, box = null, day2 = -1) {
      size();
      if (!W) return;
      look(p, t, lean);
      if (p > B.rise) castFive(W / H, day2);
      const assembling = p > 15 && p < 16.9 && window.summitFive.ready;
      if (assembling) {
        flights.fill(0);
        window.summitFive.track(spots, flights);
      }
      const c = cam, A = W / H, S2 = B.show, dissolveLead = 0.14, dissolveTail = 0.54;
      let i = 0;
      while (i < S2.length && p > S2[i] + dissolveTail) i++;
      const a = Math.min(i, MAIN.length - 1), b = Math.min(i + 1, MAIN.length - 1), wipe = i < S2.length ? sm(p, S2[i] - dissolveLead, S2[i] + dissolveTail) : 0, drift = lin(p, i ? S2[i - 1] : 0, i < S2.length ? S2[i] : S2[i - 1] + 1.5);
      const off = sm(p, ...B.black), on = 1 - off, rad = p < B.spread[0] ? 0 : 0.9 * Math.exp(lin(p, ...B.spread) * 6.9);
      for (let k = 0; k < 15; k++) U2.L[k] = mix(lights2[a][k], lights2[b][k], wipe);
      U2.t = t;
      U2.on = on;
      U2.gold = sm(p, 8.25, 9.6);
      U2.haze = mix(0.0105, 95e-4, off);
      const sat = sm(p, B.sat, B.sat + 0.7), sun = sm(p, B.sun, B.sun + 0.7), wx = sun > 0 ? mix(1.4, -1.4, sun) : mix(-1.4, 1.4, sat), wa = 1.5 * Math.sin(Math.PI * (sun > 0 ? sun : sat));
      let g;
      const finish = (src, sw, sh, bloom2, soft) => {
        const u = P.fin.u;
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, FW, FH);
        gl.useProgram(P.fin.p);
        gl.bindVertexArray(quad);
        gl.uniform1i(u.uA, 0);
        gl.uniform1i(u.uB, 1);
        gl.uniform1f(u.uBloom, bloom2);
        gl.uniform3f(u.uSrc, sw, sh, sw < FW ? 1 : 0);
        gl.uniform1f(u.uFilm, 1);
        gl.uniform1f(u.uFoot, foot);
        gl.uniform1f(u.uShade, box ? sm(p, 5.7, 6) * (1 - sm(p, 6.6, 6.85)) : 0);
        if (box) gl.uniform4fv(u.uBox, box);
        bind(0, src);
        bind(1, soft);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      };
      gl.bindFramebuffer(gl.FRAMEBUFFER, RT.ms);
      gl.viewport(0, 0, W, H);
      gl.clearColor(12e-4, 2e-4, 6e-4, 1);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      const behind = () => {
        g = use(P.floor);
        gl.uniform4f(g.uFirst, P0[0] + 0.1, 2.08, P0[1], 0);
        gl.uniform1f(g.uNear, sm(p, B.one + 0.1, B.one + 0.45) * (1 - sm(p, 8.2, 8.9)));
        gl.bindVertexArray(quad);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (off < 1) {
          g = use(P.back);
          panel2(g, 0, 24, -19, 0, 130, 40, 1);
          g = use(P.screen);
          gl.uniform1i(g.uM, 0);
          bind(0, mainT, gl.TEXTURE_2D_ARRAY);
          gl.uniform4f(g.uSlide, a, b, wipe, drift * sm(p, 0.2, 1));
          panel2(g, 0, SY, 0, 0, SW / 2, SH / 2, 1 - off, -1);
          const so = 1 - off;
          if (sideT && so > 0) {
            bind(0, sideT, gl.TEXTURE_2D_ARRAY);
            for (const s of [-1, 1]) {
              const q = s < 0 ? 0 : 4;
              gl.uniform4f(g.uSlide, (a + q) % 8, (b + q) % 8, wipe, 0);
              panel2(g, s * 32.6, 11.2, 4.4, -s * 0.44, 9.6, 6.4, 0.82 * so, -1);
            }
          }
          g = use(P.edge);
          gl.uniform3f(g.uCol, 1, 0.065, 0.235);
          // Extrude the housing along each screen's own normal.
          const cabinet=(x,y,z,angle,w,h,power)=>{
            for(let face=0;face<=8;face++)
              panel2(g,x-.13*Math.sin(angle),y,z+.13*Math.cos(angle),angle,w+.28,h+.28,power,face);
          };
          cabinet(0,SY,0,0,SW/2,SH/2,on);
          if(sideT && so>0) for(const s of [-1,1])
            cabinet(s*32.6,11.2,4.4,-s*.44,9.6,6.4,.9*so);
          gl.uniform3f(g.uCol, 1, 0.03, 0.3);
          panel2(g, 0, 2.1, 5.2, 0, 47, 0.07, 1.8 * on);
        }
        if (off > 0.5) {
          g = use(P.sky);
          panel2(g, 0, 480, -1080, 0, 1500, 520, 1);
          g = use(P.land);
          gl.bindVertexArray(land.v);
          gl.drawElements(gl.TRIANGLES, land.n, gl.UNSIGNED_INT, 0);
        }
      };
      const q0 = (small ? 0.72 : level) * mix(1, 0.78, sm(p, 8.2, 9.2)), nearD = 6.5 * q0, midD = 14 * q0, farD = 25 * q0, half = TAN * A * 1.04, dF = c.z - P0[1];
      let n = 0, nG = 0, nP = 0, nM = 0;
      count.fill(0);
      wCount.fill(0);
      const gAt = 0, hAt = GEMS * 8, up = 2 * c.h - 1, below = up < -1.1, rose = 0.85 * sm(day2, 0.205, 0.264);
      {
        const cx = c.x, cz = c.z, aisle = p > 7, toward = (P0[0] - cx) / dF, dim = p > B.black[1] ? 0.6 : 1;
        let stars = 0, most = 64 * level * level;
        for (let j = 0; j < CX.length && n < MAX2; j++) {
          const d = cz - CZ[j], dx = CX[j] - cx, w = d * half + 1.1;
          if (d < 0.9 || dx > w || -dx > w || d < 2.3 && dx < 1.5 && dx > -1.5) continue;
          if (aisle && j !== FIRST && d < dF - 0.15) {
            const e = CX[j] - (cx + toward * d);
            if (e < 0.62 && e > -0.62) continue;
          }
          // Once the hall is dark only people holding a light can be seen. The
          // nearest keep the full model at any quality level; silhouettes pay for it.
          const lit = dim < 1 && (j === FIRST ? p > B.one : rad > crowd[j].near), star = lit && d < 24 && stars < most, cut = lit ? 1 : dim;
          if (star) stars++;
          const k = (star || d < nearD * cut ? 0 : d < midD * cut ? 16 : d < farD ? 32 : 48) + CMIR[j] * 8 + CV[j];
          if (k < 48) {
            const w = (k >> 4) * 2 + CMIR[j];
            wCount[CW[j] * 6 + w]++;
            if (CP[j]) wCount[PACK * 6 + w]++;
          }
          slot[n] = k;
          count[k]++;
          vis[n++] = j;
        }
      }
      if (n) {
        let s = 0;
        for (let k = 0; k < 64; k++) {
          put[k] = at[k] = s;
          s += count[k];
        }
        at[64] = s;
        s = 0;
        for (let k = 0; k < WN; k++) {
          wPut[k] = wAt[k] = s;
          s += wCount[k];
        }
        wAt[WN] = s;
        for (let i2 = 0; i2 < n; i2++) {
          const q = crowd[vis[i2]], o = put[slot[i2]]++ * PF_, l = slot[i2] >> 4, d = c.z - q.z;
          const own = q.first ? sm(p, B.one, B.one + 0.42) : rad > 0 ? clamp3((rad - q.near) / (0.35 + q.r * 0.16)) : 0, lit = own * own * (3 - 2 * own);
          let wv = 0;
          if (lit > 0 && wa > 0.01) {
            const e = ((q.x - c.x) / (0.6 * Math.max(6, d)) - wx) * 2.6;
            if (e < 2.6 && e > -2.6) wv = wa * Math.exp(-e * e);
          }
          // Keep the foreground clear as the camera passes a row.
          const rise=.89+q.t*.67, lower=6.28+q.s*.64;
          const recording=sm(d,2.65,4.05)*(1-sm(d,11,25)*sm(q.k,.105,.25));
          const show=q.phone&&!lit&&d>2.65?recording*sm(p,rise,rise+.35+q.s*.25)*(1-sm(p,lower,lower+.42)):0;
          const bend=show*(.32+.47*q.t);
          let ca = q.ca, sa = q.sa, so = q.so;
          if (lit > 0 || show > 0) {
            const ang = mix(mix(0.06 + 0.25 * q.t, 2.32 + .45*q.s - .48*bend + .032*sine(t*q.w2+q.ph), show), 2.62 + 0.36 * q.t + 0.1 * wv, sm(lit, 0, 0.75));
            ca = sine(ang + Math.PI / 2);
            sa = sine(ang);
            so = sine(0.1 + 0.1 * sa - show*(.08+.29*q.t));
          }
          const li = lit > 0 ? lit * (0.88 + 0.12 * sine(t * 1.7 + q.s * 40)) * (1 + 0.9 * wv) : 0, sway = q.rest + sine(t*q.w1+q.ph)*(.012+.019*q.t)+sine(t*q.tempo*.42+q.ph*3)*.016,
                nod = (q.k-.5)*.036 + sine(t*q.w2+q.ph*2)*.009;
          // Occasional glances separated by long holds, with a small breathing motion.
          const glance=d<16?sm(sine(t*q.tempo+q.ph*4),.58,.97):0;
          people[o+16]=q.gaze+(q.t-.5)*.83*glance;
          people[o+17]=.105+.08*q.t+.017*sine(t*q.w2+q.ph)-.12*glance;
          people[o+18]=q.width;
          people[o+19]=q.hair;
          people[o] = q.x;
          people[o + 1] = q.z;
          people[o + 2] = q.cs;
          people[o + 3] = q.ss;
          people[o + 4] = q.s;
          // The stone leaves the hand, nearest first, and takes its light with it.
          const J = vis[i2], home = p > B.rise ? role[J] : -1, u = p > B.rise && lit > 0.01 ? clamp3((p - B.rise - (q.first ? 0 : 0.1 + 0.55 * clamp3(d / 45) + 0.5 * q.t)) / 2.65) : 0, away = u > 0 ? sm(u, 0, 0.55) : 0;
          people[o + 5] = bend ? -bend : li * (1 - away);
          people[o + 6] = sway;
          people[o + 7] = q.dress;
          people[o + 8] = ca;
          people[o + 9] = sa;
          people[o + 10] = so;
          people[o + 11] = q.sc;
          people[o + 15] = nod;
          if (lit > 0 || show > 0) {
            // Match the forearm transform above so the grip follows the wrist.
            const ay=bend ? -.31-.33*Math.cos(bend)+.07*Math.sin(bend) : -.66;
            const az=bend ? .33*Math.sin(bend)+.07*Math.cos(bend) : .07;
            const Y1=ca*ay+sa*az;
            let Z = ca*az-sa*ay, X = 0.178 - so * Y1;
            const Y = 1.405 + Math.sqrt(1 - so * so) * Y1, bl = Y * Y * 0.36;
            X = X*q.width*(q.mir?-1:1)+sway*bl;
            Z += nod * bl;
            const hx = (q.cy * X + q.sy * Z) * q.sc + q.x, hy = Y * q.sc, hz = (q.cy * Z - q.sy * X) * q.sc + q.z;
            people[o + 12] = hx;
            people[o + 13] = hy;
            people[o + 14] = hz;
            if (u > 0) {
              const r1 = wrap1(q.s * 7.13 + q.t), r2 = wrap1(q.s * 3.71 + q.t * 5.3), r3 = wrap1(q.t * 9.7 + q.s), d0 = Math.max(0.5, c.z - hz), join = home < 0 ? 0 : sm5(u, 0.40, 1), a2 = away * away;
              let sx = (hx - c.x) / (d0 * TAN * A), sy = (hy - c.y) / (d0 * TAN) + up;
              sx = mix(sx, sx * 0.6 + (r1 - 0.5) * 1.0, a2);
              sy = mix(sy, home < 0 ? -0.9 + 2.3 * r2 : -0.25 + 1.05 * r2, away);
              let D = Math.exp(mix(Math.log(d0), Math.log(home < 0 ? 14 + 26 * r3 : 8 + 13 * r3), away));
              if (home >= 0) {
                const T = places[home], turn = Math.sin(Math.PI * join) * 0.16, ph = r3 * 6.28 + join * 4;
                sx = mix(sx, T[0], join) + turn * Math.cos(ph) / A;
                sy = mix(sy, T[1], join) + turn * Math.sin(ph);
                D = mix(D, T[2], join);
              }
              const X3 = c.x + sx * D * TAN * A, Y3 = c.y + (sy - up) * D * TAN, Z3 = c.z - D;
              if (home >= 0 && nG < GEMS) {
                let growth = 0;
                if (assembling) {
                  // Each facet cluster follows its own hand until the last part of its flight.
                  growth = sm(p, 15.05 + .54 * r1, 16.25 + .54 * r1) * sm(join, .45, .99);
                  flights[4 * home] = sx;
                  flights[4 * home + 1] = sy;
                  flights[4 * home + 2] = growth;
                  flights[4 * home + 3] = 1;
                }
                if (growth < 1) {
                  const m = gAt + nG++ * 8;
                  data[m] = X3;
                  data[m + 1] = Y3;
                  data[m + 2] = Z3;
                  data[m + 3] = mix(mix(0.122 * (q.first ? 1.25 : 1), 0.17, away), places[home][3], join) * (1 - sm(growth, .12, 1));
                  data[m + 4] = q.s;
                  {
                    const turn3 = (q.s * 6 + (1 - (1 - u) * (1 - u)) * (3 + 5 * r1)) % 6.2831853, lean3 = mix(away * 1.7 * (r2 - 0.5), places[home][5], join);
                    data[m + 5] = turn3 + 8 * Math.round((lean3 + 3.2) * 400);
                  }
                  data[m + 6] = mix(mix(li, 0.95, away), places[home][4], join) * (1 + .48 * join * (1 - sm(day2, .16, .19)));
                  data[m + 7] = away + rose;
                }
              } else {
                const m = nM++ * 4;
                mid[m] = X3;
                mid[m + 1] = Y3;
                mid[m + 2] = Z3;
                mid[m + 3] = li * (0.45 + q.t) * (1 + 1.1 * U2.gold * (1 - away)) * (1 - sm(u, 0.45, 0.95));
              }
            } else if (lit > 0.01) {
              if (l === 3 || nG >= GEMS) {
                const m = nM++ * 4;
                mid[m] = hx;
                mid[m + 1] = hy;
                mid[m + 2] = hz;
                mid[m + 3] = li * (0.45 + q.t) * (1 + 1.1 * U2.gold);
              } else {
                const m = gAt + nG++ * 8;
                data[m] = hx;
                data[m + 1] = hy + 0.018 * q.sc;
                data[m + 2] = hz;
                data[m + 3] = 0.122 * (0.4 + 0.6 * lit) * (q.first ? 1.25 : 1);
                data[m + 4] = q.s;
                data[m + 5] = q.s * 6;
                data[m + 6] = li;
                data[m + 7] = 0;
              }
            } else if (show > 0 && nP < PHONES) {
              const m = hAt + nP++ * 8;
              const portrait=(q.s*7.31%1)<.52;
              data[m]=hx+(portrait ? .021 : .049)*q.sc*(q.mir?-1:1);
              data[m+1]=hy+(portrait ? .054 : .022)*q.sc;
              data[m+2]=hz-.012;
              data[m+3]=q.sc*(1.02+.1*q.t);
              data[m+4]=q.s;
              data[m+5]=(q.t-.5)*.28+.019*sine(t*1.55+q.ph);
              data[m+6]=sm(show,.04,.85);
              data[m+7]=portrait?1:0;
            }
          }
          if (l < 3) {
            const w = l * 2 + q.mir;
            wornAt.set(people.subarray(o, o + PF_), wPut[q.wear * 6 + w]++ * PF_);
            if (q.pack) wornAt.set(people.subarray(o, o + PF_), wPut[PACK * 6 + w]++ * PF_);
          }
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, folk);
        gl.bufferData(gl.ARRAY_BUFFER, people, gl.DYNAMIC_DRAW, 0, n * PF_);
        if (wAt[WN]) {
          gl.bindBuffer(gl.ARRAY_BUFFER, worn);
          gl.bufferData(gl.ARRAY_BUFFER, wornAt, gl.DYNAMIC_DRAW, 0, wAt[WN] * PF_);
        }
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      for (const [o, many] of [[gAt, nG], [hAt, nP]]) if (many) gl.bufferSubData(gl.ARRAY_BUFFER, o * 4, data, o, many * 8);
      let tris = 0;
      if (n && !below) {
        const suit = (o) => {
          g = use(o);
          gl.uniform4f(g.uFirst, P0[0] + 0.1, 2.08, P0[1], 0);
          gl.uniform1f(g.uNear, sm(p, B.one + 0.1, B.one + 0.45) * (1 - sm(p, 8.2, 8.9)));
          gl.uniform3fv(g.uTop, TOPS);
        };
        gl.enable(gl.CULL_FACE);
        const some = (m, from, many, src = folk) => {
          gl.bindVertexArray(m.v);
          gl.bindBuffer(gl.ARRAY_BUFFER, src);
          for (let l = 0; l < 5; l++) gl.vertexAttribPointer(3 + l, 4, gl.FLOAT, false, PF_ * 4, from * PF_ * 4 + l * 16);
          gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, many);
          tris += m.n / 3 * many;
        };
        // half the crowd is the other way round, so the arm that goes up differs too
        // and cloth, skin and nylon are only worked out for the two nearest levels of detail
        for (const [o, from, to] of [[P.close, 0, 2], [P.body, 2, 4]]) {
          suit(o);
          for (let f = 0; f < 2; f++) {
            gl.uniform1f(g.uMir, f ? -1 : 1);
            gl.frontFace(f ? gl.CW : gl.CCW);
            gl.uniform1f(g.uArm, 0);
            for (let l = from; l < to; l++) for (let v = 0; v < 8; v++) {
              const k = l * 16 + f * 8 + v;
              if (count[k]) some(M[`b${v}l${l}`], at[k], count[k]);
            }
            for (let k = f; k < WN; k += 2) if (wCount[k] && (k % 6 >> 1) >= from && (k % 6 >> 1) < to) some(wearM[k >> 1], wAt[k], wCount[k], worn);
            gl.uniform1f(g.uArm, 1);
            for (let l = from; l < to; l++) {
              const k = l * 16 + f * 8;
              if (at[k + 8] > at[k]) some(M[`a0l${l}`], at[k], at[k + 8] - at[k]);
            }
          }
        }
        gl.frontFace(gl.CCW);
        gl.disable(gl.CULL_FACE);
      }
      if (up > -1.75) behind();
      if (nG) {
        g = use(P.gem);
        gl.uniform4fv(g.uCut, CUT.flat()); gl.uniform1i(g.uTurns, p > 14 ? 2 : 3);
        gl.bindVertexArray(gemV);
        instAt(0);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, gemN, nG);
      }
      if (nP) {
        g = use(P.phone);
        gl.uniform1i(g.uM, 0);
        bind(0, mainT, gl.TEXTURE_2D_ARRAY);
        gl.uniform4f(g.uSlide, a, b, wipe, drift * sm(p, 0.2, 1));
        gl.bindVertexArray(quadI);
        instAt(GEMS);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nP);
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.depthMask(false);
      if (nM) {
        g = use(P.pts);
        gl.uniform1f(g.uPx, H / (2 * TAN));
        gl.bindVertexArray(midP.v);
        gl.bindBuffer(gl.ARRAY_BUFFER, midP.b);
        gl.bufferData(gl.ARRAY_BUFFER, mid, gl.DYNAMIC_DRAW, 0, nM * 4);
        gl.drawArrays(gl.POINTS, 0, nM);
      }
      if (rad > 20 && p < 15.6) {
        g = use(P.dots);
        gl.uniform1f(g.uR, rad);
        gl.uniform1f(g.uPx, H / (2 * TAN));
        gl.uniform4f(g.uWave, wx, wa, sm(p, 12.5, 15.6), 0);
        gl.bindVertexArray(farP.v);
        gl.drawArrays(gl.POINTS, 0, NF);
      }
      gl.disable(gl.BLEND);
      gl.depthMask(true);
      gl.disable(gl.DEPTH_TEST);
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, RT.ms);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, RT.f);
      gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
      gl.bindVertexArray(quad);
      const bloom = mix(0.1 - 0.03 * U2.gold, 0.26, off) * sm(p, 0.3, 0.9);
      let cur = chain[0].t;
      if (bloom > 0) {
        gl.useProgram(P.down.p);
        gl.uniform1i(P.down.u.uA, 0);
        let src = RT.t, sw = W, sh = H;
        for (let k = 0; k < chain.length; k++) {
          const l = chain[k];
          gl.bindFramebuffer(gl.FRAMEBUFFER, l.f);
          gl.viewport(0, 0, l.w, l.h);
          bind(0, src);
          gl.uniform2f(P.down.u.uPx, 1 / sw, 1 / sh);
          gl.uniform1f(P.down.u.uFirst, k ? 0 : 1);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          src = l.t;
          sw = l.w;
          sh = l.h;
        }
        gl.useProgram(P.up.p);
        gl.uniform1i(P.up.u.uA, 0);
        gl.uniform1i(P.up.u.uB, 1);
        cur = chain[chain.length - 1].t;
        for (let k = chain.length - 2; k >= 0; k--) {
          const l = chain[k], q = chain[k + 1];
          gl.bindFramebuffer(gl.FRAMEBUFFER, l.f2);
          gl.viewport(0, 0, l.w, l.h);
          bind(0, cur);
          bind(1, l.t);
          gl.uniform2f(P.up.u.uPx, 1 / q.w, 1 / q.h);
          gl.uniform1f(P.up.u.uK, 0.9);
          gl.uniform1f(P.up.u.uTint, 0.3 * off);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          cur = l.t2;
        }
      }
      finish(RT.t, W, H, bloom, cur);
      info = { n, tris: Math.round(tris), gems: nG, mid: nM, phones: nP, W, H, level };
    }
    return {
      draw,
      // the first use of a program is slow on some machines: use each once before anyone is looking
      async warm() {
        for (const p of [0, 3, 7.7, 9.4, 14.5]) {
          await calm();
          if (dead) break;
          draw(p, 1);
          gl.flush();
        }
      },
      get info() {
        return info;
      },
      get W() {
        return W;
      },
      // how long the graphics chip works on moment p, by its own clock where it has one: the hero is being drawn at the same time
      async cost(p) {
        const tq = gl.getExtension("EXT_disjoint_timer_query_webgl2");
        if (tq) {
          const q = gl.createQuery();
          gl.getParameter(tq.GPU_DISJOINT_EXT);
          gl.beginQuery(tq.TIME_ELAPSED_EXT, q);
          draw(p, 1);
          gl.endQuery(tq.TIME_ELAPSED_EXT);
          gl.flush();
          for (let i = 0; i < 30; i++) {
            await nap2(10);
            if (dead) return 0;
            if (gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) {
              const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6, off = gl.getParameter(tq.GPU_DISJOINT_EXT);
              gl.deleteQuery(q);
              if (!off && ms > 0.05) return ms;
              break;
            }
          }
        }
        const px = new Uint8Array(4), ask = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        ask();
        const t = performance.now();
        draw(p, 1);
        ask();
        return (performance.now() - t) * 0.8;
      },
      // a machine that cannot keep up gets fewer pixels and simpler people, never fewer frames
      ease() {
        if (level < 0.6) return false;
        level *= 0.82;
        return true;
      },
      lose() {
        dead = true;
        sized2.disconnect();
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    };
  }
  var clamp3, mix, lin, sm, sm5, SINE, sine, rng, B, P0, LIGHTS, CUT, cutStone;
  var init_night = __esm({
    "source:src\\js\\gl\\night.js"() {
      init_night_frame();
      init_unpack();
      clamp3 = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
      mix = (a, b, t) => a + (b - a) * t;
      lin = (x, a, b) => clamp3((x - a) / (b - a));
      sm = (x, a = 0, b = 1) => {
        const t = lin(x, a, b);
        return t * t * (3 - 2 * t);
      };
      sm5 = (x, a = 0, b = 1) => {
        const t = lin(x, a, b);
        return t * t * t * (t * (6 * t - 15) + 10);
      };
      SINE = Float64Array.from({ length: 4097 }, (_, i) => Math.sin(i / 4096 * Math.PI * 2));
      sine = (x) => {
        x *= 4096 / (Math.PI * 2);
        const i = Math.floor(x), k = i & 4095, a = SINE[k];
        return a + (SINE[k + 1] - a) * (x - i);
      };
      rng = (a) => () => {
        a = a + 1831565813 | 0;
        let t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
      B = { show: [1.5, 2.35, 3.75, 4.6, 5.45], crane: [5.5, 7], black: [6.95, 7.2], one: 7.35, spread: [7.75, 9.7], sat: 9.75, sun: 10.25, rise: 12.2, tilt: [12.95, 15.5] };
      P0 = [0.55, 50.4];
      LIGHTS = {
        wide: [[1.4787, 0.4893, 0.7111, 0.1777, 0.0305, 0.0728, 1.1884, 0.3955, 0.5262, 0.417, 0.1285, 0.2664, 1.458, 0.4436, 0.5557], [0.134, 0.0195, 0.1004, 0.3283, 0.1176, 0.3512, 0.1214, 0.012, 0.0643, 0.999, 0.3671, 0.8245, 1.2689, 0.5467, 0.9809], [1.1165, 0.1187, 0.4071, 0.8348, 0.0874, 0.3041, 0.6655, 0.0685, 0.2405, 0.299, 0.028, 0.1065, 0.1763, 0.0144, 0.061], [0.1447, 0.0235, 0.0595, 0.1182, 0.0142, 0.0429, 0.3145, 0.0927, 0.1468, 0.1154, 0.0104, 0.0425, 0.1132, 88e-4, 0.0434], [0.3266, 0.0513, 0.1151, 2.1081, 0.6383, 1.0415, 0.1889, 0.0302, 0.0809, 0.4087, 0.0694, 0.1407, 0.7656, 0.1693, 0.298], [0.1725, 0.0148, 0.0609, 1.0412, 0.3495, 0.6181, 0.1449, 0.0115, 0.0532, 3.7547, 1.4789, 2.3635, 0.2225, 0.0203, 0.0704]],
        tall: [[0.4772, 0.0808, 0.1625, 0.2298, 0.0387, 0.0826, 1.4096, 0.4787, 0.6217, 1.0192, 0.3078, 0.4121, 0.331, 0.0966, 0.1977], [0.1797, 0.0401, 0.1707, 1.7649, 0.7016, 1.1711, 0.1647, 0.0189, 0.0713, 1.2509, 0.2319, 1.0906, 2.082, 0.821, 1.3845], [2.3365, 0.7348, 1.3608, 1.7123, 0.4303, 0.9232, 3.7547, 1.4789, 2.3635, 3.7547, 1.4789, 2.3635, 0.8914, 0.0959, 0.3376], [0.1022, 65e-4, 0.0358, 0.3056, 0.0584, 0.1111, 0.1122, 0.0128, 0.0451, 0.1027, 7e-3, 0.0374, 0.1783, 0.0277, 0.0667], [1.4547, 0.3455, 0.5764, 2.4543, 0.7726, 1.1872, 0.1517, 0.02, 0.0609, 2.6599, 0.9021, 1.4127, 1.4598, 0.4433, 0.7328], [0.1218, 86e-4, 0.0439, 0.1235, 88e-4, 0.0451, 0.1643, 0.0136, 0.0581, 0.1243, 88e-4, 0.0438, 0.1262, 9e-3, 0.0454]]
      };
      // six sides of unequal width, six faces to an off-centre point, and a rough broken foot
      CUT = [0, 1, 2, 3, 4, 5].flatMap((i) => {
        const a = i * Math.PI / 3 + [0.05, -0.07, 0.04, 0.08, -0.05, 0.02][i], x = Math.cos(a), z = Math.sin(a);
        return [[x, 0.02, z, [0.215, 0.190, 0.225, 0.200, 0.218, 0.186][i]], [x * 0.80, 0.60, z * 0.80, 0.60 * 0.70 + x * 0.80 * 0.045 + [0, 0.035, 0.012, 0.050, 0.004, 0.030][i]]];
      }).concat([[0.10, -0.99, 0.08, 0.47], [-0.62, -0.74, 0.26, 0.45]]);
      cutStone = (cut) => {
        const out = [], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        for (const f of cut) {
          const l = Math.hypot(f[0], f[1], f[2]), n = [f[0] / l, f[1] / l, f[2] / l], u = cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]), ul = Math.hypot(...u), U = u.map((v) => v / ul), W = cross(n, U);
          let poly = [[-2, -2], [2, -2], [2, 2], [-2, 2]].map(([a, b]) => [0, 1, 2].map((k) => n[k] * f[3] / l + U[k] * a + W[k] * b));
          for (const g of cut) if (g !== f) {
            const next = [];
            poly.forEach((a, i) => {
              const b = poly[(i + 1) % poly.length], da = dot(a, g) - g[3], db = dot(b, g) - g[3];
              if (da <= 0) next.push(a);
              if (da < 0 !== db < 0) next.push(a.map((v, k) => v + (b[k] - v) * da / (da - db)));
            });
            poly = next;
          }
          for (let i = 2; i < poly.length; i++) for (const v of [poly[0], poly[i - 1], poly[i]]) out.push(...v, ...n);
        }
        return out;
      };
    }
  });

  // source:src\js\data.js
  function minutes(t) {
    const m = [...String(t).matchAll(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/g)].map(([, h, mm = 0, ap]) => (+h % 12 + (ap === "PM" ? 12 : 0)) * 60 + +mm);
    return [m[0], m[1] ?? m[0] + 30];
  }
  var EMAIL, DAYS, EVENTS, FIXED, SCHEDULE, eventById, esc;
  var init_data = __esm({
    "source:src\\js\\data.js"() {
      EMAIL = "team.edc@bitmesra.ac.in";
      DAYS = {
        1: { date: "Friday 5 March", short: "Fri 5 March", iso: "2027-03-05" },
        2: { date: "Saturday 6 March", short: "Sat 6 March", iso: "2027-03-06" },
        3: { date: "Sunday 7 March", short: "Sun 7 March", iso: "2027-03-07" }
      };
      EVENTS = [
        {
          id: "capital-eleven",
          title: "Capital Eleven",
          day: 2,
          time: "10 AM \u2013 1 PM",
          venue: "Seminar Hall 1",
          flagship: true,
          roles: ["founders", "investors", "students"],
          team: true,
          desc: "The investor summit. Founders get eleven minutes each in front of investors, with live questions, after two screening rounds.",
          detail: "Open to founders and student teams who already have a working product, or a simple first version (MVP). Investors come to listen and ask live questions.",
          see: { id: "b-plan", text: "Only have an idea? See B-Plan" },
          open: "Still to be announced: deadline, screening dates, how to submit and which investors will attend.",
          apply: true,
          note: "Sending this does not confirm a pitch slot. Teams are chosen after two screening rounds.",
          ask: "What your product does, its stage, and a link to it or to your deck if you have one.",
          invest: "hear pitches"
        },
        {
          id: "reverse-shark-tank",
          title: "Reverse Shark Tank",
          day: 3,
          time: "10 AM \u2013 1 PM",
          venue: "LH1",
          flagship: true,
          roles: ["investors"],
          desc: "Investors explain what they back and why. Founders question them on timing, risk and exits.",
          detail: "The day after Capital Eleven, the roles swap. Scored live, with counter-questions.",
          invest: "pitch your thesis"
        },
        {
          id: "b-plan",
          title: "B-Plan",
          day: 3,
          time: "10 AM \u2013 1 PM",
          venue: "Seminar Hall 1",
          flagship: true,
          roles: ["founders"],
          team: true,
          desc: "Teams take an idea from scratch to a business plan and a pitch deck, then pitch it live to a jury.",
          detail: "Decks are screened in two stages. The jury checks whether the numbers work and what stops others from copying you.",
          open: "Still to be announced: deadline, screening dates, how to submit and prizes.",
          note: "Sending this does not confirm a place before the jury. Decks are screened in two stages."
        },
        {
          id: "ui-ux-arena",
          title: "UI/UX Arena",
          day: 3,
          time: "2 PM \u2013 4 PM",
          venue: "Classroom",
          flagship: true,
          roles: ["students"],
          team: true,
          desc: "Design a product flow from a surprise brief in a live sprint, then explain every decision.",
          detail: "Scored on usability, visual hierarchy and flow clarity, with feedback from product people."
        },
        {
          id: "maze-of-markets",
          title: "Maze of Markets",
          day: 2,
          time: "11 AM \u2013 1 PM",
          venue: "LH1",
          roles: ["students"],
          team: true,
          desc: "Business simulation. Run a company while the market keeps changing. Decide where the money goes and what to give up."
        },
        {
          id: "fault-lines",
          title: "Fault Lines",
          day: 2,
          time: "11 AM \u2013 1 PM",
          venue: "LH2",
          roles: ["students"],
          team: true,
          desc: "Live case competition. Teams get tough company problems, pick a way out and defend it live before a jury."
        },
        {
          id: "workshop",
          title: "Workshop",
          day: 2,
          time: "2 PM \u2013 4 PM",
          venue: "CAT Hall",
          roles: [],
          desc: "A two-hour, hands-on session. We\u2019ll post the topic and the host here."
        },
        {
          id: "ad-venture",
          title: "Ad-Venture",
          day: 2,
          time: "3 PM \u2013 5 PM",
          venue: "LH2",
          roles: ["students"],
          team: true,
          desc: "Fuse two brands into one, design their joint visual story and make a short reel."
        },
        {
          id: "intelligent-investor",
          title: "Intelligent Investor",
          day: 3,
          time: "2 PM \u2013 4 PM",
          venue: "LH1",
          roles: ["students"],
          team: true,
          desc: "Virtual trading contest. Read the economy, trade virtual shares and derivatives, and explain why you made each trade."
        }
      ];
      FIXED = {
        1: [
          { time: "5:30 PM", title: "Inauguration ceremony", venue: "CAT Hall", kind: "Opening" },
          { time: "6 PM \u2013 7:30 PM", title: "Keynote session", venue: "CAT Hall", kind: "Keynote" }
        ],
        2: [
          { time: "5:30 PM \u2013 7 PM", title: "Keynote session", venue: "CAT Hall", kind: "Keynote" }
        ],
        3: [
          { time: "1:30 PM \u2013 3 PM", title: "Keynote session", venue: "CAT Hall", kind: "Keynote" },
          { time: "5:30 PM \u2013 7 PM", title: "Podcast session, prize distribution and closing ceremony", venue: "GP Birla Auditorium and CAT Hall", kind: "Closing" }
        ]
      };
      SCHEDULE = Object.fromEntries(Object.entries(FIXED).map(([d, rows]) => [d, [...EVENTS.filter((e) => e.day === +d).map(({ time, title, venue, id }) => ({ time, title, venue, id })), ...rows].sort((x, y2) => minutes(x.time)[0] - minutes(y2.time)[0])]));
      eventById = (id) => EVENTS.find((e) => e.id === id);
      esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    }
  });

  // source:src\js\gl\mini.js
  function createGL(canvas2, attrs) {
    const gl = canvas2.getContext("webgl2", attrs);
    if (!gl) return null;
    return { gl, par: gl.getExtension("KHR_parallel_shader_compile"), aniso: gl.getExtension("EXT_texture_filter_anisotropic") };
  }
  function program(G, vs, fs, name = "") {
    const { gl, par } = G;
    let p = null, shaders = null, u = null;
    const self = {
      name,
      begin() {
        if (p) return self;
        p = gl.createProgram();
        shaders = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => {
          const s = gl.createShader(type);
          gl.shaderSource(s, "#version 300 es\nprecision highp float;\nprecision highp int;\n" + src);
          gl.compileShader(s);
          gl.attachShader(p, s);
          return s;
        });
        gl.linkProgram(p);
        return self;
      },
      get done() {
        return u !== null || !par || gl.getProgramParameter(self.begin() && p, par.COMPLETION_STATUS_KHR);
      },
      finish() {
        if (u) return self;
        self.begin();
        if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
          throw new Error(`${name}: ${shaders.map((s) => gl.getShaderInfoLog(s)).join("\n")} ${gl.getProgramInfoLog(p)}`);
        }
        shaders.forEach((s) => gl.deleteShader(s));
        u = {};
        let unit = 0;
        gl.useProgram(p);
        const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        for (let i = 0; i < n; i++) {
          const info = gl.getActiveUniform(p, i);
          const key = info.name.replace(/\[0\]$/, "");
          const loc = gl.getUniformLocation(p, info.name);
          const entry = { loc, type: info.type, unit: -1 };
          if (info.type === gl.SAMPLER_2D || info.type === gl.SAMPLER_2D_ARRAY) {
            entry.unit = unit;
            gl.uniform1i(loc, unit++);
          }
          u[key] = entry;
        }
        return self;
      },
      use(values) {
        gl.useProgram(p);
        if (values) self.set(values);
        return self;
      },
      set(values) {
        for (const k in values) {
          const e = u[k];
          if (!e) continue;
          const v = values[k];
          switch (e.type) {
            case gl.FLOAT:
              if (typeof v === "number") gl.uniform1f(e.loc, v);
              else gl.uniform1fv(e.loc, v);
              break;
            case gl.FLOAT_VEC2:
              gl.uniform2fv(e.loc, v);
              break;
            case gl.FLOAT_VEC3:
              gl.uniform3fv(e.loc, v);
              break;
            case gl.FLOAT_VEC4:
              gl.uniform4fv(e.loc, v);
              break;
            case gl.FLOAT_MAT3:
              gl.uniformMatrix3fv(e.loc, false, v);
              break;
            case gl.FLOAT_MAT4:
              gl.uniformMatrix4fv(e.loc, false, v);
              break;
            case gl.INT:
              gl.uniform1i(e.loc, v);
              break;
            case gl.SAMPLER_2D:
              gl.activeTexture(gl.TEXTURE0 + e.unit);
              gl.bindTexture(gl.TEXTURE_2D, v);
              break;
            case gl.SAMPLER_2D_ARRAY:
              gl.activeTexture(gl.TEXTURE0 + e.unit);
              gl.bindTexture(gl.TEXTURE_2D_ARRAY, v);
              break;
          }
        }
        return self;
      }
    };
    return self;
  }
  function vao(G, attrs, index) {
    const { gl } = G;
    const va = gl.createVertexArray();
    const bufs = [];
    gl.bindVertexArray(va);
    for (const [loc, data, size, div = 0] of attrs) {
      const b = gl.createBuffer();
      bufs.push(b);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
      if (div) gl.vertexAttribDivisor(loc, div);
    }
    if (index) {
      const b = gl.createBuffer();
      bufs.push(b);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
    }
    gl.bindVertexArray(null);
    return { va, dispose() {
      gl.deleteVertexArray(va);
      bufs.forEach((b) => gl.deleteBuffer(b));
    } };
  }
  function target(G) {
    const { gl } = G;
    const t = { w: 0, h: 0, tex: null, fbo: null, mipped: false };
    t.size = (w, h) => {
      if (w === t.w && h === t.h) return false;
      if (t.tex) {
        gl.deleteTexture(t.tex);
        gl.deleteFramebuffer(t.fbo);
      }
      t.w = w;
      t.h = h;
      t.mipped = false;
      t.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texStorage2D(gl.TEXTURE_2D, Math.min(5, 1 + Math.floor(Math.log2(Math.max(w, h)))), gl.RGB10_A2, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
      t.fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
      t.depth && gl.deleteRenderbuffer(t.depth);
      t.depth = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, t.depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.depth);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return true;
    };
    let ms = null;
    t.bind = (smooth2 = false) => {
      if (smooth2 && (!ms || ms.w !== t.w || ms.h !== t.h)) {
        if (ms) {
          gl.deleteFramebuffer(ms.fbo);
          gl.deleteRenderbuffer(ms.c);
          gl.deleteRenderbuffer(ms.d);
        }
        ms = { w: t.w, h: t.h, fbo: gl.createFramebuffer(), c: gl.createRenderbuffer(), d: gl.createRenderbuffer() };
        const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
        gl.bindFramebuffer(gl.FRAMEBUFFER, ms.fbo);
        gl.bindRenderbuffer(gl.RENDERBUFFER, ms.c);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGB10_A2, t.w, t.h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ms.c);
        gl.bindRenderbuffer(gl.RENDERBUFFER, ms.d);
        gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, t.w, t.h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, ms.d);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, smooth2 ? ms.fbo : t.fbo);
      gl.viewport(0, 0, t.w, t.h);
      t.mipped = false;
    };
    t.resolve = () => {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.fbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.fbo);
      gl.blitFramebuffer(0, 0, t.w, t.h, 0, 0, t.w, t.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
    };
    t.mips = () => {
      if (t.mipped) return;
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.generateMipmap(gl.TEXTURE_2D);
      t.mipped = true;
    };
    return t;
  }
  function imageTexture(G, source, { srgb = false, mips = true } = {}) {
    const { gl, aniso } = G;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    return tex;
  }
  function rng2(seed) {
    let s = seed >>> 0;
    return () => {
      s = s + 1831565813 >>> 0;
      let t = s;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function mat4mul(o, a, b) {
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return o;
  }
  function straightCamera(o, { x, y: y2, D: D2, fovY, aspect, near, far, lx = 0, ly = 0 }) {
    const f = 1 / Math.tan(fovY / 2), a = f / aspect;
    const cx = x + lx, cy = y2 + ly;
    const A = (far + near) / (near - far), B2 = 2 * far * near / (near - far);
    const sx = -(a * lx) / D2, sy = -(f * ly) / D2;
    o.fill(0);
    o[0] = a;
    o[5] = f;
    o[8] = sx;
    o[9] = sy;
    o[10] = A;
    o[11] = -1;
    o[14] = B2;
    o[12] = a * -cx + sx * -D2;
    o[13] = f * -cy + sy * -D2;
    o[14] += A * -D2;
    o[15] = D2;
    return o;
  }
  function lookAt(eye, at, up = [0, 1, 0]) {
    const s3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const n3 = (a) => {
      const l = Math.hypot(...a) || 1;
      return [a[0] / l, a[1] / l, a[2] / l];
    };
    const x3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const d3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const z = n3(s3(eye, at)), x = n3(x3(up, z)), y2 = x3(z, x);
    return new Float32Array([x[0], y2[0], z[0], 0, x[1], y2[1], z[1], 0, x[2], y2[2], z[2], 0, -d3(x, eye), -d3(y2, eye), -d3(z, eye), 1]);
  }
  function perspective(fovY, aspect, near, far) {
    const f = 1 / Math.tan(fovY / 2);
    return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]);
  }
  function qAxis(ax, ay, az, a) {
    const l = Math.hypot(ax, ay, az) || 1, s = Math.sin(a / 2) / l;
    return [ax * s, ay * s, az * s, Math.cos(a / 2)];
  }
  function qMul(a, b) {
    return [
      a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
      a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
      a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
      a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]
    ];
  }
  function qMat3(o, q) {
    const [x, y2, z, w] = q;
    o[0] = 1 - 2 * (y2 * y2 + z * z);
    o[1] = 2 * (x * y2 + z * w);
    o[2] = 2 * (x * z - y2 * w);
    o[3] = 2 * (x * y2 - z * w);
    o[4] = 1 - 2 * (x * x + z * z);
    o[5] = 2 * (y2 * z + x * w);
    o[6] = 2 * (x * z + y2 * w);
    o[7] = 2 * (y2 * z - x * w);
    o[8] = 1 - 2 * (x * x + y2 * y2);
    return o;
  }
  var TAU, clamp4, mix2, lin2, smooth, smoother;
  var init_mini = __esm({
    "source:src\\js\\gl\\mini.js"() {
      TAU = Math.PI * 2;
      clamp4 = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
      mix2 = (a, b, t) => a + (b - a) * t;
      lin2 = (x, a, b) => clamp4((x - a) / (b - a));
      smooth = (x, a = 0, b = 1) => {
        const t = lin2(x, a, b);
        return t * t * (3 - 2 * t);
      };
      smoother = (x, a = 0, b = 1) => {
        const t = lin2(x, a, b);
        return t * t * t * (t * (t * 6 - 15) + 10);
      };
    }
  });

  // source:src\js\gl\crystal.js
  function planesFor(P) {
    const r = rng2(P.seed), j = (a) => (r() * 2 - 1) * a, out = [];
    if (P.dodeca) {
      const g = 1.618;
      for (const [a, b] of [[1, g], [-1, g], [1, -g], [-1, -g]]) for (const k of [0, 1, 2]) {
        const v = [0, 0, 0];
        v[k] = a;
        v[(k + 1) % 3] = b;
        const l = Math.hypot(...v);
        out.push([v[0] / l, v[1] / l, v[2] / l, 1 + j(0.07)]);
      }
      return out;
    }
    const push = (x, y2, z, d) => {
      const nz = z / P.flat, l = Math.hypot(x, y2, nz);
      out.push([x / l, y2 / l, nz / l, d / l]);
    };
    const p0 = r() * TAU, h = P.len / 2;
    for (let i = 0; i < P.n; i++) {
      const a = p0 + (i + j(0.12)) / P.n * TAU;
      push(Math.cos(a), j(0.03), Math.sin(a), 1 + j(P.uneven));
    }
    for (const up of [1, -1]) {
      const m = up > 0 ? P.top : P.bottom, tip = up > 0 ? P.tipA : P.tipB;
      for (let i = 0; i < m; i++) {
        const a = p0 + (i + j(0.1) + (P.twist ?? 0.18) * up) / m * TAU, t = P.tilt + j(0.08);
        const c = Math.cos(t), apex = h + tip * (1 + (i ? r() * 0.1 : 0));
        push(Math.cos(a) * c, Math.sin(t) * up, Math.sin(a) * c, Math.sin(t) * apex);
      }
    }
    if (P.table) push(0.02, 1, 0.03, P.table);
    for (let i = 0; i < (P.corners || 0); i++) {
      const a = p0 + (i * 1.25 + 0.5) * (TAU / 4), y2 = i % 2 ? -0.8 : 0.8;
      push(Math.cos(a), y2, Math.sin(a), 1.42);
    }
    return out.slice(0, MAX_PLANES);
  }
  function solid(planes) {
    const V = [], on = planes.map(() => []);
    const N2 = planes.length;
    for (let a = 0; a < N2; a++) for (let b = a + 1; b < N2; b++) for (let c = b + 1; c < N2; c++) {
      const [A, B2, C] = [planes[a], planes[b], planes[c]];
      const bc = [B2[1] * C[2] - B2[2] * C[1], B2[2] * C[0] - B2[0] * C[2], B2[0] * C[1] - B2[1] * C[0]];
      const det = A[0] * bc[0] + A[1] * bc[1] + A[2] * bc[2];
      if (Math.abs(det) < 1e-5) continue;
      const ca = [C[1] * A[2] - C[2] * A[1], C[2] * A[0] - C[0] * A[2], C[0] * A[1] - C[1] * A[0]];
      const ab = [A[1] * B2[2] - A[2] * B2[1], A[2] * B2[0] - A[0] * B2[2], A[0] * B2[1] - A[1] * B2[0]];
      const p = [0, 1, 2].map((k) => (A[3] * bc[k] + B2[3] * ca[k] + C[3] * ab[k]) / det);
      if (planes.some((q) => q[0] * p[0] + q[1] * p[1] + q[2] * p[2] > q[3] + 1e-4)) continue;
      let id = V.findIndex((v) => Math.hypot(v[0] - p[0], v[1] - p[1], v[2] - p[2]) < 1e-3);
      if (id < 0) {
        id = V.length;
        V.push(p);
      }
      for (const k of [a, b, c]) if (!on[k].includes(id)) on[k].push(id);
    }
    return { V, on };
  }
  function shape(G, id) {
    let planes = planesFor(CUTS[id]);
    let { V, on } = solid(planes);
    const keep = planes.map((_, i) => on[i].length >= 3);
    planes = planes.filter((_, i) => keep[i]);
    on = on.filter((_, i) => keep[i]);
    const lo = [9, 9, 9], hi = [-9, -9, -9];
    V.forEach((v2) => v2.forEach((x, k) => {
      lo[k] = Math.min(lo[k], x);
      hi[k] = Math.max(hi[k], x);
    }));
    const c = lo.map((x, k) => (x + hi[k]) / 2), s = 1 / Math.max(...lo.map((x, k) => hi[k] - x));
    V = V.map((v2) => v2.map((x, k) => (x - c[k]) * s));
    planes = planes.map((p) => [p[0], p[1], p[2], (p[3] - (p[0] * c[0] + p[1] * c[1] + p[2] * c[2])) * s]);
    const pos = [], nrm = [], face = [], mid = [];
    planes.forEach((p, i) => {
      const ids = on[i];
      const m = [0, 1, 2].map((k) => ids.reduce((q, id2) => q + V[id2][k], 0) / ids.length);
      const rad = Math.max(...ids.map((id2) => Math.hypot(V[id2][0] - m[0], V[id2][1] - m[1], V[id2][2] - m[2])));
      const u = [V[ids[0]][0] - m[0], V[ids[0]][1] - m[1], V[ids[0]][2] - m[2]];
      const w = [p[1] * u[2] - p[2] * u[1], p[2] * u[0] - p[0] * u[2], p[0] * u[1] - p[1] * u[0]];
      const a = (id2) => {
        const d = V[id2].map((x, k) => x - m[k]);
        return Math.atan2(d[0] * w[0] + d[1] * w[1] + d[2] * w[2], d[0] * u[0] + d[1] * u[1] + d[2] * u[2]);
      };
      const ring = [...ids].sort((x, y2) => a(x) - a(y2));
      for (let k = 1; k < ring.length - 1; k++) for (const id2 of [ring[0], ring[k], ring[k + 1]]) {
        pos.push(...V[id2]);
        nrm.push(p[0], p[1], p[2]);
        face.push(i);
        mid.push(m[0], m[1], m[2], rad);
      }
    });
    const flat = new Float32Array(MAX_PLANES * 4);
    planes.forEach((p, i) => flat.set(p, i * 4));
    const v = vao(G, [[0, new Float32Array(pos), 3], [1, new Float32Array(nrm), 3], [2, new Float32Array(face), 1], [3, new Float32Array(mid), 4]]);
    return { ...v, count: pos.length / 3, planes: flat, np: planes.length, size: hi.map((x, k) => (x - lo[k]) * s), flip: id === "reverse-shark-tank" };
  }
  var MAX_PLANES, CUTS, vert, VEIL, STUDIO, frag, stoneProgram, ABSORB;
  var init_crystal = __esm({
    "source:src\\js\\gl\\crystal.js"() {
      init_mini();
      MAX_PLANES = 20;
      CUTS = {
        // eleven faces, for eleven minutes: five sides, three at each end
        "capital-eleven": { seed: 5, n: 5, len: 2.7, top: 3, bottom: 3, tilt: 0.62, tipA: 1.25, tipB: 0.75, flat: 0.9, uneven: 0.1 },
        "b-plan": { seed: 31, n: 6, len: 1.5, top: 6, bottom: 6, tilt: 0.78, tipA: 1.15, tipB: 0.7, flat: 0.9, uneven: 0.12 },
        "ui-ux-arena": { seed: 12, n: 6, len: 0.16, top: 6, bottom: 6, tilt: 0.72, tipA: 0.9, tipB: 1.15, flat: 0.96, uneven: 0.04, table: 0.42 },
        "maze-of-markets": { seed: 44, n: 4, len: 1.9, top: 1, bottom: 1, tilt: 1.34, tipA: 0.1, tipB: 0.1, flat: 1, uneven: 0.08, corners: 3 },
        "fault-lines": { seed: 8, n: 4, len: 2.6, top: 2, bottom: 2, tilt: 0.72, tipA: 1.2, tipB: 0.8, flat: 0.42, uneven: 0.24 },
        workshop: { seed: 19, n: 0, len: 0, top: 4, bottom: 4, tilt: 0.62, tipA: 1, tipB: 1, flat: 0.95, uneven: 0.08, twist: 0 },
        "ad-venture": { seed: 27, n: 3, len: 2.4, top: 3, bottom: 3, tilt: 0.66, tipA: 1.5, tipB: 0.9, flat: 1, uneven: 0.06 },
        "intelligent-investor": { seed: 3, dodeca: true }
      };
      CUTS["reverse-shark-tank"] = CUTS["capital-eleven"];
      vert = /* glsl */
      `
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
      VEIL = /* glsl */
      `
vec3 veil(vec3 c, float k) { return mix(c, vec3(0.13, 0.010, 0.060) + dot(c, vec3(0.30, 0.59, 0.11)) * vec3(0.56, 0.10, 0.29), k) * (1.0 - 0.30 * k); }
`;
      STUDIO = /* glsl */
      `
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
      frag = (bounces) => (
        /* glsl */
        `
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
}`
      );
      stoneProgram = (G, bounces = 2) => program(G, vert, frag(bounces), "stone");
      ABSORB = { clear: [0.1, 0.55, 0.28], rose: [0.22, 2.6, 1.15], garnet: [0.75, 6.5, 3.1] };
    }
  });

  // source:src\js\glsl\houselights.js
  var houseLightsGLSL, TINT, mixTint, HL_KEYS, HANDOFF;
  var init_houselights = __esm({
    "source:src\\js\\glsl\\houselights.js"() {
      houseLightsGLSL = /* glsl */
      `
float hlIgn(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056,0.00583715)))); }
// px: CSS px, y down from the viewport top. view: viewport size in CSS px.
// pool: pool centre in CSS px. poolR: radius in CSS px. poolI: 0..0.2.
// tint: brand colour. ceilI: ceiling wash (0.03..0.05). shaft: 0..1 (lulls).
vec3 houseLights(vec2 px, vec2 view, vec2 pool, float poolR, float poolI, vec3 tint, float ceilI, float shaft){
  vec2 d = px - pool;
  d = mat2(0.985,-0.174,0.174,0.985)*d; d.x /= 1.3;        // ellipse along the brand's 100deg sweep
  float pool_ = exp(-1.6*dot(d,d)/max(poolR*poolR, 1.0));
  vec2 d2 = (px - (pool + vec2(-0.18*view.x, 0.1*view.y)))/max(poolR*1.8, 1.0);
  float far_ = exp(-1.2*dot(d2,d2));
  float ceil_ = exp(-px.y/(0.22*view.y));
  float floor_ = smoothstep(0.62, 1.0, px.y/view.y);
  vec3 c = vec3(0.027,0.016,0.020)
         + tint*(pool_*poolI + far_*poolI*0.35)
         + vec3(0.353,0.043,0.192)*ceil_*ceilI
         + vec3(0.227,0.024,0.125)*floor_*0.018;
  if (shaft > 0.0) {
    float sh = 0.0;
    for (int i = 0; i < 3; i++) {
      float x0 = view.x*(0.3 + 0.2*float(i));
      float q = (px.x - x0 - px.y*0.176)/(0.05*view.x);   // 10deg slant
      sh += exp(-q*q);
    }
    c += tint*sh*(1.0 - smoothstep(0.0, 0.85*view.y, px.y))*0.05*shaft;
  }
  return c + (hlIgn(px*2.0) - 0.5)/255.0;                  // static sub-LSB dither, not grain
}
`;
      TINT = {
        wine: [0.227, 0.024, 0.125],
        // #3a0620
        maroon: [0.353, 0.043, 0.192],
        // #5a0b31
        ruby: [0.765, 0.086, 0.325],
        // #c31653
        magenta: [0.925, 0.102, 0.514],
        // #ec1a83
        ink: [1, 0.353, 0.659]
        // #ff5aa8
      };
      mixTint = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
      HL_KEYS = {
        about: { I: 0.1, tint: TINT.wine, ceil: 0.04, shaft: 0, R: 1 },
        lull: { I: 0.16, tint: TINT.ruby, ceil: 0.05, shaft: 1, R: 1.4 },
        events: { I: 0.12, tint: TINT.ruby, ceil: 0.04, shaft: 0, R: 1 },
        schedule: { I: 0.08, tint: TINT.maroon, ceil: 0.03, shaft: 0, R: 1 },
        speakers: { I: 0.14, tint: TINT.magenta, ceil: 0.04, shaft: 0, R: 1 },
        brands: { I: 0, tint: TINT.maroon, ceil: 0.04, shaft: 0, R: 1 },
        venue: { I: 0.05, tint: TINT.maroon, ceil: 0.03, shaft: 0, R: 1 },
        register: { I: 0.15, tint: mixTint(TINT.ruby, TINT.ink, 0.4), ceil: 0.04, shaft: 0, R: 1 },
        faq: { I: 0.06, tint: TINT.maroon, ceil: 0.03, shaft: 0, R: 1 }
      };
      HANDOFF = { ...HL_KEYS.about, poolRFrac: 0.55 };
    }
  });

  // source:src\js\gl\lights.js
  function createLights(G) {
    const { gl } = G, va = gl.createVertexArray();
    const sky = program(
      G,
      /* glsl */
      `void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.0, 1.0); }`,
      /* glsl */
      `
uniform vec2 uView; uniform float uDPR; uniform vec2 uPool; uniform float uPoolR, uPoolI, uCeil, uShaft; uniform vec3 uTint;
${houseLightsGLSL}
out vec4 o;
void main(){ o = vec4(houseLights(vec2(gl_FragCoord.x / uDPR, uView.y - gl_FragCoord.y / uDPR), uView, uPool, uPoolR, uPoolI, uTint, uCeil, uShaft), 1.0); }`,
      "lights"
    );
    const L = { uView: [1, 1], uDPR: 1, uPool: [0, 0], uPoolR: 500, uPoolI: 0.1, uCeil: 0.04, uShaft: 0, uTint: [0.227, 0.024, 0.125] };
    return { program: sky, L, draw() {
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      sky.use(L);
      gl.bindVertexArray(va);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } };
  }
  var init_lights = __esm({
    "source:src\\js\\gl\\lights.js"() {
      init_mini();
      init_houselights();
    }
  });

  // source:src\js\gl\stand.js
  function createStand(G, { small = false } = {}) {
    const { gl } = G, people = program(G, PEOPLE_V, PEOPLE_F, "stand people"), cards = program(G, CARD_V, CARD_F, "stand cards"), beam = program(G, BEAM_V, BEAM_F, "lamp"), leaf = program(G, LEAF_V, LEAF_F, "leaf");
    const TOPS = new Float32Array([0.115, 7e-3, 0.04, 0.02, 0.012, 0.018, 0.3, 0.275, 0.29, 0.4, 0.012, 0.115, 0.055, 0.01, 0.05, 0.1, 0.085, 0.1]);
    let M = null, inst = null, data = null, pics = null, crops = null, tall = false, note = null, empty = null, S2 = null, key = "", logo = null;
    const NONE = gl.createVertexArray();
    const VP = new Float32Array(16), HM = new Float32Array(16), QM = new Float32Array(16);
    function shapes(bin, table) {
      const buf = (d, t = gl.ARRAY_BUFFER) => {
        const b = gl.createBuffer();
        gl.bindBuffer(t, b);
        gl.bufferData(t, d, gl.STATIC_DRAW);
        return b;
      }, vbo = buf(bin);
      inst = gl.createBuffer();
      M = {};
      for (const m of table) {
        const v2 = gl.createVertexArray();
        gl.bindVertexArray(v2);
        gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 3, gl.SHORT, true, 12, m.v);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribPointer(1, 1, gl.SHORT, false, 12, m.v + 6);
        gl.enableVertexAttribArray(2);
        gl.vertexAttribPointer(2, 3, gl.BYTE, true, 12, m.v + 8);
        at(0);
        buf(bin.subarray(m.i, m.i + m.n * 2), gl.ELEMENT_ARRAY_BUFFER);
        M[m.name] = { v: v2, n: m.n };
      }
      const v = gl.createVertexArray();
      gl.bindVertexArray(v);
      at(0);
      M.card = { v };
      gl.bindVertexArray(null);
    }
    function at(o) {
      gl.bindBuffer(gl.ARRAY_BUFFER, inst);
      for (let l = 0; l < 3; l++) {
        gl.enableVertexAttribArray(3 + l);
        gl.vertexAttribPointer(3 + l, 4, gl.FLOAT, false, FL * 4, o * FL * 4 + l * 16);
        gl.vertexAttribDivisor(3 + l, 1);
      }
    }
    const START = () => tall ? [-1.5, 2.5, 2.3] : [-5, 2.45, 1.75];
    function seats(aspect) {
      const id = aspect.toFixed(2);
      if (id === key) return;
      key = id;
      S2 = [];
      const r0 = rng2(11), tan = Math.tan(HOME.fov * Math.PI / 360);
      mat4mul(HM, perspective(HOME.fov * Math.PI / 180, aspect, 1, 200), lookAt(HOME.eye, HOME.at));
      const ndc = (x, y2, z) => {
        const w = HM[3] * x + HM[7] * y2 + HM[11] * z + HM[15];
        return [(HM[0] * x + HM[4] * y2 + HM[8] * z + HM[12]) / w, (HM[1] * x + HM[5] * y2 + HM[9] * z + HM[13]) / w];
      };
      const near = START();
      let far = 0;
      for (let r = 0; r < ROWS; r++) {
        const p = R0 + ROW * r, y2 = rowY(r), da = PITCH / p, off = r % 2 ? 0.5 : 0, reach = Math.min(60, Math.ceil((p * tan * aspect * 1.75 + 2) / PITCH));
        for (let i = -reach; i <= reach; i++) {
          const a = (i + off) * da, x = p * Math.sin(a), z = R0 - p * Math.cos(a), cy = y2 + CARD_Y, [u, v] = ndc(x - Math.sin(a) * CARD_Z, cy, z + Math.cos(a) * CARD_Z), seed = r0();
          if (Math.abs(u) > 1.16 && (tall || u < 0 && r > 6 || u > 1.72)) continue;
          const d = Math.hypot(x - near[0], cy - near[1], z - near[2]);
          far = Math.max(far, d);
          S2.push({ x, y: y2, z, yaw: -a, tip: -Math.atan2(HOME.eye[1] - cy, Math.hypot(HOME.eye[0] - x, HOME.eye[2] - z)), u, v, seed, who: Math.floor(r0() * 4), late: (r0() - 0.5) * 0.05, d, r });
        }
      }
      for (const s of S2) s.near = 1 - s.d / far;
      const [tu, tv] = tall ? [0.02, -0.12] : [0.2, -0.16];
      empty = S2.reduce((b, s) => {
        const q = Math.hypot((s.u - tu) * aspect, s.v - tv);
        return q < b[0] ? [q, s] : b;
      }, [9, null])[1];
      for (const s of S2) s.far = Math.hypot(s.x - empty.x, s.y - empty.y, s.z - empty.z);
      if (!data || data.length < S2.length * FL * 3) {
        data = new Float32Array(S2.length * FL * 3);
        gl.bindBuffer(gl.ARRAY_BUFFER, inst);
        gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
      }
    }
    const B2 = (a, b, c, t) => a.map((v, i) => (1 - t) * (1 - t) * v + 2 * (1 - t) * t * b[i] + t * t * c[i]);
    const ahead = (d, up, side = 0) => {
      const f = [Math.sin(empty.yaw), 0, Math.cos(empty.yaw)];
      return [empty.x + f[0] * d + f[2] * side, empty.y + up, empty.z + f[2] * d - f[0] * side];
    };
    function camera(show, k, ptr, still) {
      const drift = [ptr[0] * 0.55, ptr[1] * -0.3, 0];
      let eye, at2, fov;
      if (show === "a") {
        const e = still ? 1 : smoother(k, 0.09, 0.43), a = START(), b = tall ? [1.6, 5.2, -7] : [4.6, 5.6, -8.5], out = smooth(k, 0.42, 1);
        a[0] += clamp4(k + 0.25, 0, 0.5) * 1.6;
        eye = B2(a, [tall ? -3 : -8.5, 9, 17], HOME.eye, e);
        at2 = B2(b, [2, 7.6, -7], HOME.at, e);
        fov = mix2(tall ? 60 : 50, HOME.fov, e);
        eye[0] += Math.sin(out * Math.PI) * 1.5;
        eye[2] -= out * 1.1;
      } else {
        const e = still ? +(k > 0.62) : smoother(k, 0.44, 0.93), z = still ? 0 : smooth(k, 0, 0.5);
        eye = B2([HOME.eye[0], HOME.eye[1], HOME.eye[2] - z * 0.9], ahead(13, 5.6, -1.5), ahead(tall ? 1.55 : 1.22, tall ? 1.5 : 1.36), e);
        at2 = B2(HOME.at, ahead(0, 1), ahead(-0.1, tall ? 0.8 : 0.79, tall ? 0 : -0.47), e);
        fov = mix2(HOME.fov, tall ? 58 : 50, e);
        drift[0] *= mix2(1, 0.1, e);
        drift[1] *= mix2(1, 0.12, e);
      }
      return { eye: eye.map((v, i) => v + drift[i]), at: at2, fov: fov * Math.PI / 180 };
    }
    function corners(e, eye) {
      const w = 0.205, h = 0.14, f = [Math.sin(empty.yaw), 0, Math.cos(empty.yaw)], rest = ahead(-0.178, 0.8), up = ahead(0.42, 1.02), c = rest.map((v, i) => mix2(v, up[i], e) + (i === 1 ? Math.sin(e * Math.PI) * 0.1 : 0));
      let n = [f[0], Math.tan(0.14), f[2]], d = eye.map((v, i) => v - c[i]);
      const L = (v) => {
        const l = Math.hypot(...v);
        return v.map((x) => x / l);
      };
      n = L(L(n).map((v, i) => mix2(v, L(d)[i], e)));
      const r = L([n[2], 0, -n[0]]), u = [n[1] * r[2] - n[2] * r[1], n[2] * r[0] - n[0] * r[2], n[0] * r[1] - n[1] * r[0]], P = (x, y2) => c.map((v, i) => v + r[i] * x * w + u[i] * y2 * h + n[i] * 4e-3);
      return [P(-1, 1), P(1, 1), P(-1, -1), P(1, -1)];
    }
    const ID3 = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
    const noteTurn = () => {
      const f = [Math.sin(empty.yaw), 0, Math.cos(empty.yaw)], c = Math.cos(0.14), s = Math.sin(0.14);
      return new Float32Array([f[2], 0, -f[0], -f[0] * s, c, -f[2] * s, f[0] * c, s, f[2] * c]);
    };
    function writeNote() {
      const c = document.createElement("canvas"), g = c.getContext("2d");
      c.width = 1024;
      c.height = 700;
      g.fillStyle = "#4a0626";
      g.textAlign = "center";
      g.textBaseline = "alphabetic";
      g.font = '700 152px "Stack Sans Notch", sans-serif';
      g.fillText("Reserved", 512, 292);
      g.fillStyle = "#c4005f";
      g.fillText("for you", 512, 440);
      g.fillStyle = "#4a0626";
      g.font = '600 46px "Stack Sans Text", sans-serif';
      g.fillText("E-Summit \u201927, 5\u20137 March", 512, 566);
      note = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, note);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, c);
      gl.generateMipmap(gl.TEXTURE_2D);
      for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v);
    }
    const over = () => {
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    };
    const cam = { eye: [0, 0, 1], e: 0 };
    const lamps = [{ from: [16, 27, -13], r: 7, dr: 5, a: 0.02, da: 0.15, w: 0.55, k: 0.95, c: [1, 0.07, 0.4] }, { from: [24, 27, -7], r: 14, dr: 7, a: 0.24, da: 0.16, w: 0.42, k: 0.55, c: [1, 0.5, 0.72] }, { from: [6, 29, -18], r: 21, dr: 8, a: -0.08, da: 0.2, w: 0.47, k: 0.9, c: [0.95, 0.04, 0.34] }];
    const SP = new Float32Array(12), SA = new Float32Array(9), SC = new Float32Array(lamps.flatMap((l) => l.c.map((v) => v * 1.5)));
    return {
      programs: [people, cards, beam, leaf],
      get ready() {
        return !!(M && pics);
      },
      load(bin, table, tex, focus, isTall2, logoTex) {
        tall = isTall2;
        logo = logoTex;
        shapes(bin, table);
        pics = tex;
        crops = focus;
        key = "";
        writeNote();
      },
      // show: 'a' or 'b'. k: how far through it we are. fade: 0 is the page's own ground
      // veil: canvas pixels from the foot, where the section comes in and where it is all there, at its lower and then its upper edge
      draw({ show, k, fade, time, aspect, view, ptr = [0, 0], veil = [-2, -1, 1e6, 1e6 + 1], lift = 0, still = false, bar = 1 }) {
        seats(aspect);
        const { pics: list, waves } = SHOWS[show], c = camera(show, k, still ? [0, 0] : ptr, still), P = perspective(c.fov, aspect, 0.12, 160), V = lookAt(c.eye, c.at);
        mat4mul(VP, P, V);
        const b = show === "b", spot = b ? smooth(k, 0.27, 0.42) : 0, house = (b ? mix2(1, mix2(0.13, 0.045, smooth(k, 0.6, 0.92)), spot) : mix2(0.4, 1, smooth(k, 0.08, 0.3)) * mix2(1, 0.4, smooth(k, 0.95, 1.1))) * (0.55 + 0.45 * smooth(fade)), pxM = view[1] / (2 * Math.tan(c.fov / 2)), w02 = waves.map(([n, a, z, d]) => [SWEEP[n], lin2(k, a, z), d]);
        const bins = [[], [], [], [], [], [], [], [], [], [], [], []];
        let N2 = 0;
        const put = (s, i) => {
          const o2 = i * FL;
          data[o2] = s.x;
          data[o2 + 1] = s.y;
          data[o2 + 2] = s.z;
          data[o2 + 3] = s.yaw;
          data[o2 + 4] = s.seed;
          data[o2 + 5] = s.n;
          data[o2 + 6] = s.up;
          data[o2 + 7] = 0;
          data[o2 + 8] = s.tip;
        };
        const near = [];
        for (const s of S2) {
          const y2 = s.y + 1, w = VP[3] * s.x + VP[7] * y2 + VP[11] * s.z + VP[15];
          if (w < -0.6) continue;
          const m = 0.9 * pxM / Math.max(w, 0.3), X = VP[0] * s.x + VP[4] * y2 + VP[8] * s.z + VP[12], Y = VP[1] * s.x + VP[5] * y2 + VP[9] * s.z + VP[13];
          if (w > 0.8 && (Math.abs(X) - w) * view[0] * 0.5 > m * w || w > 0.8 && (Math.abs(Y) - w) * view[1] * 0.5 > m * 1.3 * w) continue;
          let n = 0, up = 0;
          for (const [f, p, d] of w02) {
            const q = clamp4((p * (1 + d) - clamp4(f(s.u, s.v, s.near, s) + s.late * (p > 0 && p < 1 ? 1 : 0))) / d);
            n += q;
            if (q > 0 && q < 1) up += Math.sin(q * Math.PI) * 0.15;
          }
          s.n = Math.min(n, list.length - 1);
          s.up = up;
          s.at = N2;
          put(s, N2++);
          const size = 0.6 * pxM / Math.max(w, 0.3), l = size > (small ? 316 : 190) ? 0 : size > (small ? 70 : 58) ? 1 : 2;
          if (l < 2) near.push(s);
          if (!(b && s === empty)) bins[l * 4 + s.who].push(s);
        }
        near.sort((p, q) => Math.hypot(p.x - c.eye[0], p.y + 1 - c.eye[1], p.z - c.eye[2]) - Math.hypot(q.x - c.eye[0], q.y + 1 - c.eye[1], q.z - c.eye[2]));
        let o = N2;
        const spans = bins.map((l) => {
          const a = o;
          for (const s of l) put(s, o++);
          return [a, l.length];
        }), sn = o;
        for (const s of near) put(s, o++);
        gl.bindBuffer(gl.ARRAY_BUFFER, inst);
        if (o * FL > data.length) throw new Error("stand: too many");
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, o * FL);
        const from = b ? ahead(5.5, 11, 3.2) : [0, 1, 0], seat = b ? ahead(0, 0.75) : [0, -99, 0], ax = from.map((v, i) => v - seat[i]), al = Math.hypot(...ax), U2 = { uVP: VP, uT: time, uEye: c.eye, uSeat: seat, uAxis: ax.map((v) => v / al), uHouse: house, uSpot: spot, uFade: fade * (still && b ? Math.min(1, Math.abs(k - 0.62) / 0.05) : 1), uVeil: veil, uBar: [view[1] - bar * 0.15, view[1] - bar * 1.7], uSweepP: SP, uSweepA: SA, uSweepC: SC };
        const roam = b ? 1 - smooth(k, 0.04, 0.22) : 1 - smooth(k, 0.2, 0.42);
        lamps.forEach((l, i) => {
          const r = l.r + l.dr * Math.sin(time * l.w + i * 2.1 + k * 5), a = l.a + l.da * Math.sin(time * l.w * 0.73 + i * 1.3 + k * 3), p = R0 + ROW * r, to = [p * Math.sin(a), rowY(Math.max(0, r)) + CARD_Y, R0 - p * Math.cos(a)], d = l.from.map((v, j) => v - to[j]), n = Math.hypot(...d);
          l.to = to;
          SP.set([...to, roam], i * 4);
          SA.set(d.map((v) => v / n), i * 3);
        });
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if (fade <= 0) return;
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
        gl.disable(gl.CULL_FACE);
        cards.use({ ...U2, uHome: HM, uPics: pics, uLogo: logo, uPic: new Float32Array([0, 1, 2, 3, 4, 5].map((i) => list[i] ?? -1)), uCrop: crops(aspect) });
        gl.bindVertexArray(M.card.v);
        at(0);
        if (!b) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 10, N2);
        else {
          const i = empty.at;
          if (i > 0) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 10, i);
          if (N2 - i - 1 > 0) {
            at(i + 1);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 10, N2 - i - 1);
          }
        }
        gl.enable(gl.CULL_FACE);
        people.use({ ...U2, uTop: TOPS, uNote: b ? [...ahead(-0.178, 0.8), lift] : [0, -99, 0, 0], uNoteR: b ? noteTurn() : ID3 });
        const go = (m, a, n) => {
          if (!n) return;
          gl.bindVertexArray(m.v);
          at(a);
          gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, n);
        };
        for (let l = 0; l < 3; l++) for (let w = 0; w < 4; w++) go(M[`p${w}l${l}`], ...spans[l * 4 + w]);
        go(M[small ? "s1" : "s0"], sn, Math.min(near.length, 60));
        if (near.length > 60) go(M.s1, sn + 60, near.length - 60);
        go(M.f, 0, N2);
        gl.disable(gl.CULL_FACE);
        if (spot > 0 || roam > 0) {
          gl.depthMask(false);
          gl.enable(gl.BLEND);
          gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
          gl.bindVertexArray(NONE);
          const shine = (o2) => {
            beam.use({ uVP: VP, uEye: c.eye, uVeil: veil, uFade: U2.uFade, ...o2 });
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          };
          if (roam > 0) for (const l of lamps) shine({ uFrom: l.from, uTo: l.to, uWide: [0.3, 2.9], uTint: l.c, uK: roam * l.k });
          if (spot > 0) shine({ uFrom: from, uTo: ahead(0.1, 0.15), uWide: [0.1, 1.15], uTint: [1, 0.72, 0.24], uK: spot * mix2(1, 0.3, smooth(k, 0.6, 0.95)) });
          gl.depthMask(true);
          if (spot > 0 && lift < 1) {
            over();
            const q = corners(lift, c.eye);
            leaf.use({ uVP: VP, uC: q.flat(), uT: note, uSize: [1.46, 1], uCut: 0.13, uDark: 0, uLogo: logo, uInk: 1, uGlow: mix2(0.35, 1, spot) * mix2(0.4, 1, fade), uAlpha: 1 });
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          }
          gl.disable(gl.BLEND);
        }
        gl.disable(gl.DEPTH_TEST);
        gl.bindVertexArray(null);
        cam.eye = c.eye;
      },
      // the same card once it has left the hall, drawn flat on the page: g takes it from where it was to the form
      grow({ g, view, to, cut: cut2 }) {
        const q = corners(1, cam.eye).map((p) => {
          const w2 = VP[3] * p[0] + VP[7] * p[1] + VP[11] * p[2] + VP[15];
          return [((VP[0] * p[0] + VP[4] * p[1] + VP[8] * p[2] + VP[12]) / w2 * 0.5 + 0.5) * view[0], (0.5 - (VP[1] * p[0] + VP[5] * p[1] + VP[9] * p[2] + VP[13]) / w2 * 0.5) * view[1]];
        });
        const e = g < 0.5 ? 4 * g * g * g : 1 - Math.pow(-2 * g + 2, 3) / 2, t = smooth(g, 0.06, 0.6) * Math.PI, face = Math.cos(t), tip = Math.sin(t), T2 = [[to[0], to[1]], [to[0] + to[2], to[1]], [to[0], to[1] + to[3]], [to[0] + to[2], to[1] + to[3]]];
        const C = q.map((p, i) => [mix2(p[0], T2[i][0], e), mix2(p[1], T2[i][1], e), 0]), mx = (C[0][0] + C[3][0]) / 2, my = (C[0][1] + C[3][1]) / 2, w = C[1][0] - C[0][0], h = C[2][1] - C[0][1];
        for (let i = 0; i < 4; i++) {
          const near = 1 + (i < 2 ? 1 : -1) * 0.16 * tip * (face >= 0 ? 1 : -1);
          C[i][0] = mx + (C[i][0] - mx) * near;
          C[i][1] = my + (C[i][1] - my) * Math.max(4e-3, Math.abs(face)) * near;
        }
        QM.set([2 / view[0], 0, 0, 0, 0, -2 / view[1], 0, 0, 0, 0, 0, 0, -1, 1, 0, 1]);
        gl.disable(gl.DEPTH_TEST);
        over();
        gl.bindVertexArray(NONE);
        const back3 = face < 0;
        leaf.use({ uVP: QM, uC: C.flat(), uT: note, uLogo: logo, uSize: [w, h], uCut: mix2(h * 0.13, cut2, e), uDark: back3 ? Math.max(1e-3, smooth(g, 0.5, 0.92)) : 0, uInk: back3 ? 1 - smooth(g, 0.62, 0.86) : 1, uGlow: back3 ? 1 + 1.6 * tip * tip * tip : 1 - 0.55 * tip, uAlpha: 1 });
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.disable(gl.BLEND);
        gl.bindVertexArray(null);
      }
    };
  }
  var PITCH, ROW, R0, ROWS, HW, HH, CARD_Y, CARD_Z, FL, rowY, HOME, EDGE, SWEEP, SHOWS, LIGHT, INST, PEOPLE_V, PEOPLE_F, CARD_V, CARD_F, BEAM_V, BEAM_F, LEAF_V, LEAF_F;
  var init_stand = __esm({
    "source:src\\js\\gl\\stand.js"() {
      init_mini();
      PITCH = 0.62;
      ROW = 0.92;
      R0 = 30;
      ROWS = 37;
      HW = 0.292;
      HH = 0.262;
      CARD_Y = 1.17;
      CARD_Z = 0.34;
      FL = 12;
      rowY = (r) => 0.38 * r + 6e-3 * r * r;
      HOME = { eye: [0, 9.2, 25.6], at: [0, 8.36, 0], fov: 26.4 };
      EDGE = 1.05;
      SWEEP = {
        toward: (x, y2, near) => near,
        across: (x, y2) => (x * 0.5 + 0.5) * 0.78 + (y2 * 0.5 + 0.5) * 0.22,
        seat: (x, y2, near, s) => Math.min(1, s.far / 26),
        out: (x, y2) => Math.min(1, Math.hypot(x * 0.82, y2 * 0.62)),
        up: (x, y2) => 0.5 + y2 * 0.42 + Math.abs(x) * 0.08
      };
      SHOWS = {
        a: { pics: [-1, 0, 1, 2, -1], waves: [["toward", 0.1, 0.34, 0.16], ["across", 0.46, 0.58, 0.22], ["out", 0.68, 0.8, 0.24], ["up", 0.9, 1.03, 0.3]] },
        b: { pics: [-1, 3, -1], waves: [["out", 0.02, 0.22, 0.24], ["seat", 0.56, 0.84, 0.22]] }
      };
      LIGHT = /* glsl */
      `
uniform vec3 uEye, uSeat, uAxis, uSweepA[3], uSweepC[3]; uniform vec4 uSweepP[3], uVeil; uniform vec2 uBar; uniform float uHouse, uSpot, uFade;
const vec3 KEY = vec3(-0.336, 0.529, 0.779), GOLD = vec3(1.0, 0.66, 0.16);
// one warm lamp finds the empty seat
float lamp(vec3 p) { vec3 d = p - uSeat; float t = dot(d, uAxis); vec3 q = d - uAxis * t; return exp(-pow(dot(q, q) * 2.3, 1.5)) * uSpot; }
// and before the picture is there, three stage lamps wander over the rows
vec3 sweep(vec3 p) { vec3 c = vec3(0.0); for (int i = 0; i < 3; i++) { vec3 d = p - uSweepP[i].xyz, q = d - uSweepA[i] * dot(d, uSweepA[i]); float r = dot(q, q) * 0.075; c += uSweepC[i] * exp(-r * r) * uSweepP[i].w; } return c; }
// the page's own ground shows through at the top and foot of the section
float veil() { return uFade * smoothstep(uVeil.x, uVeil.y, gl_FragCoord.y) * (1.0 - smoothstep(uVeil.z, uVeil.w, gl_FragCoord.y)); }
vec4 leave(vec3 c, vec3 p) { float f = 1.0 - exp(-max(distance(p, uEye) - 6.0, 0.0) * 0.0075); c = mix(c, vec3(0.060, 0.0030, 0.020) * (0.35 + 0.65 * uHouse), f); float m = veil(); return vec4(sqrt(max(c, 0.0)) * m * mix(0.30, 1.0, smoothstep(uBar.x, uBar.y, gl_FragCoord.y)), m); }`;
      INST = /* glsl */
      `
layout(location=3) in vec4 iA; layout(location=4) in vec4 iB; layout(location=5) in vec4 iC;
uniform mat4 uVP; uniform float uT;
vec3 turnY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }`;
      PEOPLE_V = /* glsl */
      `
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
      PEOPLE_F = /* glsl */
      `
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
      CARD_V = /* glsl */
      `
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
      CARD_F = /* glsl */
      `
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
      BEAM_V = /* glsl */
      `
uniform mat4 uVP; uniform vec3 uFrom, uTo, uEye; uniform vec2 uWide; out vec3 vQ; void main() { float v = float(gl_VertexID >> 1), x = float(gl_VertexID & 1) * 2.0 - 1.0; vec3 d = uTo - uFrom, m = uFrom + d * v, s = normalize(cross(d, uEye - m)); float w = mix(uWide.x, uWide.y, v); vQ = vec3(x * w, v, w); gl_Position = uVP * vec4(m + s * x * w, 1.0); }`;
      BEAM_F = /* glsl */
      `
in vec3 vQ; out vec4 o; uniform float uK, uFade; uniform vec3 uTint; uniform vec4 uVeil; void main() { float x = vQ.x / vQ.z, a = max(1.0 - x * x, 0.0); a *= uFade * smoothstep(uVeil.x, uVeil.y, gl_FragCoord.y) * (1.0 - smoothstep(uVeil.z, uVeil.w, gl_FragCoord.y)); o = vec4(uTint * a * abs(a) * mix(0.55, 0.16, vQ.y) * smoothstep(0.0, 0.05, vQ.y) * smoothstep(1.0, 0.86, vQ.y) * uK, 0.0); }`;
      LEAF_V = /* glsl */
      `
uniform mat4 uVP; uniform vec3 uC[4]; out vec2 vQ; void main() { vQ = vec2(gl_VertexID & 1, gl_VertexID >> 1); gl_Position = uVP * vec4(uC[gl_VertexID], 1.0); }`;
      LEAF_F = /* glsl */
      `
in vec2 vQ; out vec4 o; uniform sampler2D uT; uniform vec2 uSize; uniform float uCut, uDark, uInk, uGlow, uAlpha; uniform sampler2D uLogo;
void main() {
  vec2 L = vQ * uSize; float a = min(L.x + L.y - uCut, (uSize.x - L.x) + (uSize.y - L.y) - uCut), w = max(fwidth(a), 1e-4), k = clamp(a / w + 0.5, 0.0, 1.0) * uAlpha;
  vec4 t = texture(uT, vQ); vec3 paper = mix(vec3(1.0, 0.945, 0.86), vec3(1.0, 0.86, 0.60), clamp(vQ.y * 0.9 - vQ.x * 0.2, 0.0, 1.0)); vec3 c = mix(paper, t.rgb, t.a * uInk) * uGlow;
  if (uDark > 0.0) { vec2 lu = 0.5 + (vQ - 0.5) * vec2(1.0, 4.3956 * uSize.y / uSize.x) / 0.76, b = step(vec2(0.0), lu) * step(lu, vec2(1.0)); vec4 m = textureGrad(uLogo, lu, dFdx(lu), dFdy(lu)) * b.x * b.y * uInk;
    c = mix(mix(vec3(0.30, 0.030, 0.150), vec3(0.17, 0.020, 0.090), vQ.y), vec3(0.0980, 0.0392, 0.0667), uDark) * (1.0 - m.a) + m.rgb; c *= uGlow; }
  o = vec4(c * k, k);
}`;
    }
  });

  // source:src\js\gl\stand-load.js
  async function loadStand(G, stand, { tall, logo, calm }) {
    const { gl } = G, get = async (u) => {
      const r = await siteFetch(A0 + u, { priority: "low" });
      if (!r.ok) throw new Error(`${u} ${r.status}`);
      return r;
    }, T2 = tall ? "-tall" : "", shapes = get("stand.json").then((r) => r.json());
    const [bin, table, ...pics] = await Promise.all([
      Promise.all([get("stand.pack.gz"), shapes]).then(([r, t]) => unpack(r, t)),
      shapes,
      ...PICS.map(async ([n]) => createImageBitmap(await (await get(`${n}${T2}.webp`)).blob(), { colorSpaceConversion: "none", premultiplyAlpha: "none" })),
      document.fonts.load('700 100px "Stack Sans Notch"')
    ]);
    pics.length = PICS.length;
    const w = pics[0].width, h = pics[0].height, tex = gl.createTexture(), levels = 1 + Math.floor(Math.log2(Math.max(w, h)));
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, levels, gl.RGBA8, w, h, PICS.length);
    for (let l = 0; l < pics.length; l++) for (let y2 = 0; y2 < h; y2 += 160) {
      const n = Math.min(160, h - y2), part = await createImageBitmap(pics[l], 0, y2, w, n, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
      await calm();
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, y2, l, w, n, 1, gl.RGBA, gl.UNSIGNED_BYTE, part);
      part.close();
    }
    await calm();
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, p, v);
    if (G.aniso) gl.texParameterf(gl.TEXTURE_2D_ARRAY, G.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    pics.forEach((p) => p.close());
    await calm();
    const pa = w / h;
    const crop = (aspect) => PICS.flatMap(([, fy]) => {
      const x = Math.min(1, aspect / pa), y2 = Math.min(1, pa / aspect);
      return [x, y2, 0.5, y2 / 2 + (1 - y2) * fy];
    });
    stand.load(bin, table, tex, crop, tall, logo);
  }
  var A0, PICS;
  var init_stand_load = __esm({
    "source:src\\js\\gl\\stand-load.js"() {
      init_unpack();
      A0 = "/summit/assets/stand/";
      PICS = [["d2326", 0.36], ["d0181", 0.44], ["d0196", 0.4], ["d1255", 0.66]];
    }
  });

  // source:src\js\gl\flat.js
  function createFlat(G) {
    const { gl } = G;
    const va = gl.createVertexArray();
    const copy2 = program(
      G,
      FULL,
      /* glsl */
      `uniform sampler2D uA; uniform vec2 uView; out vec4 o; void main(){ o = texture(uA, gl_FragCoord.xy / uView); }`,
      "copy"
    );
    const ripple = program(
      G,
      FULL,
      /* glsl */
      `uniform sampler2D uA; uniform vec2 uView; uniform vec4 uRing; out vec4 o;
void main(){
  vec2 p = gl_FragCoord.xy, d = p - uRing.xy; float r = length(d), w = 0.055 * uView.y, k = (r - uRing.z) / w;
  vec2 b = d / max(r, 1.0) * exp(-k * k) * uRing.w * uView.y;
  o = vec4(texture(uA, (p - b) / uView).rgb, 1.0);
  o.rgb += (vec3(0.30, 0.03, 0.16) * exp(-k * k * 3.0) + vec3(0.35, 0.10, 0.24) * exp(-k * k * 60.0)) * uRing.w * 11.0;
}`,
      "ripple"
    );
    const photo = program(
      G,
      /* glsl */
      `
uniform vec3 uQ[${(PCOL + 1) * 2}];
uniform vec4 uCrop;
out vec2 vUv;
void main() {
  int c = gl_VertexID >> 1, r = gl_VertexID & 1;
  vec3 q = uQ[gl_VertexID];
  vUv = vec2(float(c) / ${PCOL}.0, float(r)) * uCrop.xy + uCrop.zw;
  gl_Position = vec4(q.xy * q.z, 0.0, q.z);
}`,
      /* glsl */
      `
uniform sampler2D uT; uniform float uAlpha, uVeil;
in vec2 vUv; out vec4 o;
${VEIL}
void main() { o = vec4(veil(texture(uT, vUv).rgb, uVeil), 1.0) * uAlpha; }`,
      "photo"
    );
    const over = () => {
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    };
    const strip = (n, inst) => {
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.bindVertexArray(va);
      if (inst) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, n, inst);
      else gl.drawArrays(gl.TRIANGLE_STRIP, 0, n);
      gl.disable(gl.BLEND);
    };
    return {
      first: [copy2, ripple],
      later: [photo],
      ripple(tex, view, ring) {
        gl.disable(gl.BLEND);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.CULL_FACE);
        ripple.use({ uA: tex, uView: view, uRing: ring });
        gl.bindVertexArray(va);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      copy(tex, view, blended = false) {
        if (blended) over();
        else gl.disable(gl.BLEND);
        gl.disable(gl.DEPTH_TEST);
        gl.disable(gl.CULL_FACE);
        copy2.use({ uA: tex, uView: view });
        gl.bindVertexArray(va);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.disable(gl.BLEND);
      },
      photo(tex, points, crop, alpha, veil = 0) {
        if (alpha < 1) over();
        else gl.disable(gl.BLEND);
        photo.use({ uT: tex, uQ: points, uCrop: crop, uAlpha: alpha, uVeil: veil });
        strip((PCOL + 1) * 2);
      }
    };
  }
  var FULL, PCOL;
  var init_flat = __esm({
    "source:src\\js\\gl\\flat.js"() {
      init_mini();
      init_crystal();
      FULL = /* glsl */
      `void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.0, 1.0); }`;
      PCOL = 24;
    }
  });

  // source:src\js\gl\solid.js
  function mesh(G, parts) {
    const walls = [], caps = [];
    const put = (L, x, y2, mx, my, nx, ny, s, part, kind) => L.push([x, y2, mx, my, nx, ny, s, part, kind]);
    parts.forEach(({ p, t, n: rings = [p.length / 2] }, k) => {
      let first = 0, n = 0;
      const inward = [];
      const P = (i) => {
        const j = (first + (i + n) % n) * 2;
        return [p[j], p[j + 1]];
      };
      const nor = (i) => {
        const a = P(i), b = P(i + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      };
      const inw = (i) => {
        const a = nor(i - 1), b = nor(i), d = 1 + a[0] * b[0] + a[1] * b[1];
        const m = Math.min(1 / Math.max(d, 0.2), 2.6);
        return [-(a[0] + b[0]) * m, -(a[1] + b[1]) * m];
      };
      const soft = (i, own) => {
        const a = nor(i - 1), b = nor(i);
        if (a[0] * b[0] + a[1] * b[1] < 0.86) return own;
        const l = Math.hypot(a[0] + b[0], a[1] + b[1]);
        return [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
      };
      for (n of rings) {
        let s = 0;
        for (let i = 0; i < n; i++) {
          inward.push(inw(i));
          const a = P(i), b = P(i + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]), own = nor(i), na = soft(i, own), nb = soft(i + 1, own), ma = inw(i), mb = inw(i + 1);
          const quad = (L, k0, k1) => {
            const v = [[a, ma, na, s, k0], [b, mb, nb, s + l, k0], [b, mb, nb, s + l, k1], [a, ma, na, s, k1]];
            for (const j of [0, 3, 2, 0, 2, 1]) {
              const q = v[j];
              put(L, ...q[0], ...q[1], ...q[2], q[3], k, q[4]);
            }
          };
          quad(walls, 3, 4);
          quad(caps, 1, 2);
          s += l;
        }
        first += n;
      }
      for (const i of t) put(caps, p[i * 2], p[i * 2 + 1], ...inward[i], 0, 0, 0, k, 0);
    });
    const all = [...walls, ...caps], pick = (f, n) => new Float32Array(all.flatMap((v) => v.slice(f, f + n)));
    return { ...vao(G, [[0, pick(0, 4), 4], [1, pick(4, 4), 4], [2, pick(8, 1), 1]]), walls: walls.length, count: all.length };
  }
  function track(keys) {
    const n = keys.length, m = keys[0].length - 1;
    const slope = keys.map((k, i) => {
      const a = keys[Math.max(0, i - 1)], b = keys[Math.min(n - 1, i + 1)], out = [];
      for (let j = 1; j <= m; j++) out.push(i === 0 || i === n - 1 ? 0 : (b[j] - a[j]) / (b[0] - a[0]));
      return out;
    });
    return (t) => {
      if (t <= keys[0][0]) return keys[0].slice(1);
      if (t >= keys[n - 1][0]) return keys[n - 1].slice(1);
      let i = 0;
      while (keys[i + 1][0] < t) i++;
      const a = keys[i], b = keys[i + 1], h = b[0] - a[0], s = (t - a[0]) / h, s2 = s * s, s3 = s2 * s, out = [];
      for (let j = 1; j <= m; j++) out.push((2 * s3 - 3 * s2 + 1) * a[j] + (s3 - 2 * s2 + s) * h * slope[i][j - 1] + (3 * s2 - 2 * s3) * b[j] + (s3 - s2) * h * slope[i + 1][j - 1]);
      return out;
    };
  }
  function createSolid(G, { small = false } = {}) {
    const solid2 = program(G, vert2, frag2, "solid"), wake = program(G, wakeV, wakeF, "wake"), head = program(G, headV, headF, "light"), rush = program(G, rushV, rushF, "rush");
    const r = rng2(27), count = small ? 150 : 320, seeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) seeds.set([r() * Math.PI * 2, 2.2 + Math.pow(r(), 0.7) * 9, r(), 0.45 + r() * 0.75], i * 4);
    return { solid: solid2, wake, head, rush, rushVa: vao(G, [[0, seeds, 4, 1]]), count, empty: G.gl.createVertexArray(), programs: [solid2, wake, head, rush] };
  }
  var MAX, vert2, frag2, LINE, TAIL, wakeV, wakeF, headV, headF, rushV, rushF;
  var init_solid = __esm({
    "source:src\\js\\gl\\solid.js"() {
      init_mini();
      init_crystal();
      MAX = 13;
      vert2 = /* glsl */
      `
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
      frag2 = /* glsl */
      `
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
      LINE = /* glsl */
      `
uniform mat4 uVP; uniform vec2 uView;
vec4 line(vec3 a, vec3 b, float along, float side, float w) {
  vec4 A = uVP * vec4(a, 1.0), B = uVP * vec4(b, 1.0);
  if (A.w < 0.06 || B.w < 0.06) return vec4(2.0, 2.0, 2.0, 1.0);
  vec2 d = (B.xy / B.w - A.xy / A.w) * uView; d = length(d) < 1e-3 ? vec2(1.0, 0.0) : normalize(d);
  vec4 P = along < 0.5 ? A : B;
  P.xy += vec2(-d.y, d.x) * side * w / uView * P.w;
  return P;
}`;
      TAIL = 56;
      wakeV = LINE + /* glsl */
      `
uniform vec3 uTr[${TAIL + 1}]; uniform float uWide;
out float vA, vX;
void main() {
  int i = gl_VertexID >> 1; float s = float(gl_VertexID & 1) * 2.0 - 1.0;
  int j = min(i, ${TAIL} - 1); float k = float(i) / ${TAIL}.0;
  vA = 1.0 - k; vX = s;
  gl_Position = line(uTr[j], uTr[j + 1], float(i - j), s, uWide * (0.30 + 0.70 * vA));
}`;
      wakeF = /* glsl */
      `
uniform float uK; in float vA, vX; out vec4 o;
void main() { float a = vX * vX, core = exp(-a * 34.0), soft = exp(-a * 5.0) * 0.20; a = min((core + soft) * pow(vA, 1.6) * uK, 1.0); o = vec4(mix(vec3(1.0, 0.79, 0.17), vec3(1.0, 0.90, 0.48), core * vA) * a, a); }`;
      headV = /* glsl */
      `
uniform mat4 uVP; uniform vec2 uView; uniform vec3 uAt; uniform float uSize; out vec2 vQ;
void main() { vQ = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0; vec4 p = uVP * vec4(uAt, 1.0); if (p.w < 0.06) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } p.xy += vQ * uSize / uView * p.w; p.z -= 0.002 * p.w; gl_Position = p; }`;
      headF = /* glsl */
      `
uniform float uK, uSoft; in vec2 vQ; out vec4 o;
void main() {
  float r = length(vQ), core = 1.0 - smoothstep(0.10 - 0.10 * uSoft, 0.16 + 0.30 * uSoft, r), soft = pow(max(1.0 - r, 0.0), 3.2) * 0.55;
  vec3 pale = vec3(1.0, 0.74, 0.87), mag = vec3(0.92, 0.04, 0.42), c = uK > 0.5 ? mix(pale, vec3(1.0, 0.95, 0.72), clamp(uK * 2.0 - 1.0, 0.0, 1.0)) : mix(mag, pale, uK * 2.0);
  o = vec4((c * core + mix(mag, vec3(1.0, 0.85, 0.30), smoothstep(0.45, 0.85, uK)) * soft) * uK, min((core + soft) * uK, 1.0));
}`;
      rushV = LINE + /* glsl */
      `
layout(location=0) in vec4 aS;           // angle, radius, depth, speed
uniform float uTime, uLen, uWide; out float vA, vX;
void main() {
  float e = float(gl_VertexID >> 1), s = float(gl_VertexID & 1) * 2.0 - 1.0;
  float z = fract(aS.z + uTime * aS.w) * 62.0 - 50.0;
  vec3 a = vec3(cos(aS.x) * aS.y * 1.5, sin(aS.x) * aS.y, z);
  vA = e * smoothstep(-50.0, -20.0, z) * (1.0 - smoothstep(6.0, 12.0, z)); vX = s;
  gl_Position = line(a - vec3(0.0, 0.0, uLen * (0.6 + aS.w)), a, e, s, uWide);
}`;
      rushF = /* glsl */
      `
uniform float uK; in float vA, vX; out vec4 o;
void main() { o = vec4(mix(vec3(0.70, 0.07, 0.34), vec3(1.0, 0.90, 0.95), vA * vA) * vA * exp(-vX * vX * 3.0) * uK, 0.0); }`;
    }
  });

  // source:src\js\gl\logo-outline.js
  var PARTS;
  var init_logo_outline = __esm({
    "source:src\\js\\gl\\logo-outline.js"() {
      PARTS = [{ "p": [-4.1125, 0.729, -3.3724, 0.729, -3.3724, 0.958, -4.3465, 0.958], "t": [2, 3, 0, 0, 1, 2] }, { "p": [-4.3713, -0.4108, -3.3717, -0.4108, -3.3717, -0.1852, -4.127, -0.1852, -4.127, 0.1716, -3.3717, 0.1716, -3.3717, 0.3967, -4.127, 0.3967, -4.3713, 0.6167], "t": [7, 8, 0, 1, 2, 3, 0, 1, 3, 4, 5, 6, 4, 6, 7, 0, 3, 4, 0, 4, 7] }, { "p": [-2.5867, 0.5347, -2.6741, 0.5577, -2.7892, 0.5672, -2.8454, 0.5646, -2.9, 0.5563, -2.952, 0.542, -3.0003, 0.5215, -3.044, 0.4948, -3.0821, 0.4615, -3.1136, 0.4215, -3.1375, 0.3746, -3.1528, 0.3206, -3.1586, 0.2593, -3.1561, 0.216, -3.1482, 0.1769, -3.1352, 0.1419, -3.1176, 0.1109, -3.096, 0.0835, -3.0706, 0.0598, -3.042, 0.0395, -3.0107, 0.0225, -2.9154, -0.0147, -2.8052, -0.0525, -2.7808, -0.0618, -2.7597, -0.0717, -2.7418, -0.0821, -2.7271, -0.0931, -2.7154, -0.1047, -2.7067, -0.1169, -2.7009, -0.1298, -2.6978, -0.1433, -2.6975, -0.1575, -2.6995, -0.1736, -2.7034, -0.1888, -2.7096, -0.2029, -2.7183, -0.2157, -2.7297, -0.227, -2.7441, -0.2366, -2.7618, -0.2444, -2.7829, -0.25, -2.8077, -0.2533, -2.8366, -0.2542, -2.9339, -0.2441, -3.0135, -0.2203, -3.0811, -0.1873, -3.1427, -0.1497, -3.1427, -0.3688, -3.0625, -0.4003, -2.955, -0.4246, -2.7926, -0.4346, -2.7424, -0.4316, -2.6932, -0.4226, -2.6461, -0.4073, -2.6021, -0.3856, -2.5622, -0.3575, -2.5273, -0.3228, -2.4986, -0.2814, -2.4769, -0.2332, -2.4635, -0.1782, -2.4591, -0.1161, -2.4637, -0.0646, -2.4755, -0.0217, -2.4929, 0.0137, -2.5143, 0.0425, -2.5381, 0.0657, -2.5629, 0.0842, -2.5869, 0.0989, -2.7088, 0.1481, -2.8036, 0.1781, -2.8202, 0.1837, -2.8385, 0.1905, -2.8574, 0.1989, -2.8758, 0.2093, -2.8926, 0.2222, -2.9064, 0.238, -2.9162, 0.2569, -2.9208, 0.2796, -2.9207, 0.2964, -2.9179, 0.3125, -2.9123, 0.3277, -2.9038, 0.3416, -2.8922, 0.354, -2.8774, 0.3648, -2.8593, 0.3738, -2.8376, 0.3806, -2.8124, 0.385, -2.7834, 0.3869, -2.7034, 0.3787, -2.634, 0.3548, -2.5718, 0.3204, -2.513, 0.2807, -2.513, 0.5049], "t": [44, 45, 46, 43, 44, 46, 43, 46, 47, 43, 47, 48, 42, 43, 48, 42, 48, 49, 41, 42, 49, 89, 90, 91, 88, 89, 91, 88, 91, 0, 88, 0, 1, 87, 88, 1, 87, 1, 2, 86, 87, 2, 86, 2, 3, 86, 3, 4, 41, 49, 50, 86, 4, 5, 41, 50, 51, 41, 51, 52, 86, 5, 6, 41, 52, 53, 86, 6, 7, 41, 53, 54, 86, 7, 8, 41, 54, 55, 86, 8, 9, 86, 9, 10, 41, 55, 56, 60, 61, 62, 59, 60, 62, 58, 59, 62, 57, 58, 62, 56, 57, 62, 56, 62, 63, 56, 63, 64, 56, 64, 65, 56, 65, 66, 56, 66, 67, 56, 67, 68, 10, 11, 12, 10, 12, 13, 10, 13, 14, 10, 14, 15, 10, 15, 16, 10, 16, 17, 10, 17, 18, 10, 18, 19, 10, 19, 20, 10, 20, 21, 10, 21, 22, 10, 22, 23, 56, 68, 69, 56, 69, 70, 56, 70, 71, 10, 23, 24, 56, 71, 72, 40, 41, 56, 39, 40, 56, 38, 39, 56, 37, 38, 56, 36, 37, 56, 35, 36, 56, 34, 35, 56, 33, 34, 56, 32, 33, 56, 31, 32, 56, 30, 31, 56, 29, 30, 56, 28, 29, 56, 28, 56, 72, 28, 72, 73, 10, 24, 25, 28, 73, 74, 10, 25, 26, 27, 28, 74, 26, 27, 74, 10, 26, 74, 10, 74, 75, 10, 75, 76, 10, 76, 77, 10, 77, 78, 10, 78, 79, 10, 79, 80, 10, 80, 81, 10, 81, 82, 10, 82, 83, 10, 83, 84, 10, 84, 85, 10, 85, 86] }, { "p": [-2.2958, -0.0589, -2.2933, -0.1148, -2.2856, -0.1679, -2.2725, -0.2176, -2.2536, -0.2633, -2.2286, -0.3045, -2.1972, -0.3407, -2.1468, -0.3792, -2.0861, -0.4085, -2.0166, -0.4289, -1.9397, -0.4409, -1.8567, -0.4448, -1.7824, -0.4406, -1.7144, -0.4277, -1.653, -0.4059, -1.5983, -0.375, -1.5508, -0.3347, -1.5182, -0.2947, -1.4919, -0.2479, -1.4723, -0.1952, -1.4601, -0.137, -1.4558, -0.0741, -1.4558, 0.5454, -1.6762, 0.5454, -1.6762, -0.0426, -1.6787, -0.0914, -1.6856, -0.1307, -1.6963, -0.1624, -1.71, -0.188, -1.7259, -0.2092, -1.7444, -0.2269, -1.7655, -0.2408, -1.7887, -0.2509, -1.8137, -0.2578, -1.8399, -0.2617, -1.8668, -0.2629, -1.8962, -0.2616, -1.9233, -0.2576, -1.9481, -0.2507, -1.9704, -0.2406, -1.9902, -0.2273, -2.0073, -0.2105, -2.019, -0.1942, -2.031, -0.1705, -2.0417, -0.1386, -2.0494, -0.0973, -2.0524, -0.0458, -2.0524, 0.5454, -2.2958, 0.5454], "t": [46, 47, 48, 46, 48, 0, 22, 23, 24, 21, 22, 24, 20, 21, 24, 46, 0, 1, 20, 24, 25, 19, 20, 25, 18, 19, 25, 45, 46, 1, 45, 1, 2, 45, 2, 3, 17, 18, 25, 45, 3, 4, 16, 17, 25, 15, 16, 25, 14, 15, 25, 13, 14, 25, 45, 4, 5, 45, 5, 6, 45, 6, 7, 45, 7, 8, 45, 8, 9, 11, 12, 13, 10, 11, 13, 9, 10, 13, 44, 45, 9, 43, 44, 9, 42, 43, 9, 41, 42, 9, 40, 41, 9, 40, 9, 13, 13, 25, 26, 13, 26, 27, 13, 27, 28, 13, 28, 29, 13, 29, 30, 13, 30, 31, 13, 31, 32, 13, 32, 33, 13, 33, 34, 13, 34, 35, 13, 35, 36, 13, 36, 37, 13, 37, 38, 13, 38, 39, 13, 39, 40] }, { "p": [-1.2533, -0.441, -1.0144, -0.441, -1.0144, -88e-4, -0.7402, -0.2769, -0.4522, 3e-3, -0.2244, 0.2044, -0.2244, 0.5462, -0.7402, 0.0368, -1.2533, 0.5453], "t": [5, 6, 7, 4, 5, 7, 3, 4, 7, 2, 3, 7, 2, 7, 8, 2, 8, 0, 0, 1, 2] }, { "p": [-0.466, -0.441, -0.2255, -0.441, -0.2255, 0.0639, -0.466, -0.1707], "t": [1, 2, 3, 0, 1, 3] }, { "p": [-0.1334, 0.2049, 0.3819, -0.2769, 0.6552, -88e-4, 0.6552, -0.441, 0.895, -0.441, 0.895, 0.5445, 0.3816, 0.0365, -0.1334, 0.5453], "t": [6, 7, 0, 6, 0, 1, 6, 1, 2, 5, 6, 2, 4, 5, 2, 2, 3, 4] }, { "p": [-0.1323, -0.441, 0.108, -0.441, 0.108, -0.1713, -0.1323, 0.0633], "t": [2, 3, 0, 0, 1, 2] }, { "p": [1.1333, -0.414, 1.3663, -0.414, 1.3663, 0.5451, 1.1333, 0.5451], "t": [3, 0, 1, 1, 2, 3] }, { "p": [1.5023, 0.3658, 1.7716, 0.3658, 1.7716, -0.4141, 2.0054, -0.4141, 2.0054, 0.3658, 2.2785, 0.3658, 2.2785, 0.5447, 1.5023, 0.5447], "t": [7, 0, 1, 6, 7, 1, 4, 5, 6, 4, 6, 1, 4, 1, 2, 2, 3, 4] }, { "p": [2.4503, 0.18, 2.5873, 0.18, 2.6195, 0.5547, 2.4192, 0.5547], "t": [1, 2, 3, 0, 1, 3] }, { "p": [3.5254, -0.2534, 3.0925, -0.2534, 3.3241, -0.0347, 3.3861, 0.0283, 3.4312, 0.0847, 3.453, 0.1197, 3.4693, 0.1535, 3.4801, 0.1862, 3.4893, 0.2346, 3.4924, 0.2833, 3.4894, 0.3277, 3.4807, 0.3689, 3.4661, 0.4068, 3.4456, 0.4415, 3.4199, 0.4728, 3.3895, 0.5003, 3.3545, 0.5242, 3.3147, 0.5444, 3.2555, 0.5648, 3.1901, 0.577, 3.1184, 0.5811, 3.0318, 0.5755, 2.9522, 0.5587, 2.8797, 0.5307, 2.8307, 0.5033, 2.7876, 0.4714, 2.7502, 0.435, 2.7186, 0.3941, 2.8883, 0.2847, 2.908, 0.3089, 2.9298, 0.3297, 2.9537, 0.347, 2.9796, 0.361, 3.0166, 0.3746, 3.0557, 0.3827, 3.0968, 0.3854, 3.1269, 0.3841, 3.154, 0.3803, 3.178, 0.3738, 3.199, 0.3647, 3.2169, 0.3531, 3.2294, 0.3415, 3.2397, 0.3284, 3.2477, 0.3137, 3.2534, 0.2974, 3.2568, 0.2796, 3.2579, 0.2603, 3.2559, 0.2362, 3.25, 0.2099, 3.2387, 0.1811, 3.2205, 0.1495, 3.1928, 0.1142, 3.1529, 0.0747, 2.7646, -0.2922, 2.7646, -0.4433, 3.5254, -0.4433], "t": [55, 0, 1, 54, 55, 1, 53, 54, 1, 52, 53, 1, 52, 1, 2, 52, 2, 3, 26, 27, 28, 51, 52, 3, 51, 3, 4, 25, 26, 28, 24, 25, 28, 23, 24, 28, 22, 23, 28, 21, 22, 28, 50, 51, 4, 20, 21, 28, 49, 50, 4, 49, 4, 5, 49, 5, 6, 48, 49, 6, 48, 6, 7, 48, 7, 8, 48, 8, 9, 48, 9, 10, 48, 10, 11, 48, 11, 12, 48, 12, 13, 48, 13, 14, 48, 14, 15, 48, 15, 16, 17, 18, 19, 17, 19, 20, 16, 17, 20, 47, 48, 16, 46, 47, 16, 45, 46, 16, 44, 45, 16, 43, 44, 16, 43, 16, 20, 42, 43, 20, 41, 42, 20, 40, 41, 20, 39, 40, 20, 38, 39, 20, 37, 38, 20, 36, 37, 20, 35, 36, 20, 34, 35, 20, 33, 34, 20, 32, 33, 20, 31, 32, 20, 30, 31, 20, 29, 30, 20, 20, 28, 29] }, { "p": [4.4099, 0.4126, 4.4099, 0.5634, 3.6034, 0.5634, 3.6034, 0.2101, 3.8104, 0.2101, 3.8104, 0.3738, 4.144, 0.3738, 3.7831, -0.442, 4.0361, -0.442], "t": [3, 4, 5, 2, 3, 5, 1, 2, 5, 1, 5, 6, 0, 1, 6, 8, 0, 6, 6, 7, 8] }];
    }
  });

  // source:src\js\gl\logo3d.js
  function canyon(s) {
    const k = smooth(s, 7.5, 17.5), hump = Math.pow(Math.sin(Math.PI * k), 2);
    return [mix2(V1, V2, k) + 0.05 * Math.sin(s * 0.42) * (1 - hump), 0.31 + 0.5 * hump + 0.03 * Math.sin(s * 0.6), -s];
  }
  function light(t) {
    if (t < TIMES.out) {
      const p = canyon(ride(Math.min(t, BURST)) + lead(Math.min(t, BURST)));
      p[1] -= 0.04;
      return p;
    }
    if (t < TIMES.line[0]) return flight(t);
    const k = lin2(t, ...TIMES.line);
    return [mix2(-4.4, 1.42, k * (2 - k) * 0.35 + k * 0.65), -0.817, 0.03];
  }
  function createLogo3d(G, kit) {
    const { gl } = G, { solid: solid2, wake, head, rush, rushVa, count: COUNT, empty } = kit, body = mesh(G, PARTS);
    const art = program(G, artV, artF, "logo art");
    const way2 = new Float32Array(9), part = new Float32Array(N * 4), spin = new Float32Array(N * 4), off = new Float32Array(N * 3), VP = new Float32Array(16), trail = new Float32Array((TAIL + 1) * 3);
    const set = (k, front, back3, lit, heat) => {
      part[k * 4] = front;
      part[k * 4 + 1] = back3;
      part[k * 4 + 2] = lit;
      part[k * 4 + 3] = heat;
    };
    const over = () => {
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    };
    function camera(t, home) {
      const Df = home.D / home.c, ex = -home.x / home.c, ey = -home.y / home.c, last2 = [ex, ey, Df, ex, ey, 0, 0, home.fov * 180 / Math.PI];
      const wide = Math.max(1, 1.45 / home.aspect);
      let s = null;
      if (t < 2.02) {
        const deep = ride(Math.min(t, BURST)), u = lin2(t, BURST + 0.05, 2.02), sIn = t < BURST ? deep : back(u);
        const a = canyon(sIn), l = t < BURST ? canyon(sIn + 1.6 + lead(t) * 0.35) : canyon(sIn + 6), b = canyon(sIn + 0.8);
        const jolt = t < BURST ? 0 : Math.exp(-(t - BURST) * 7) * 0.05;
        const k2 = smooth(t, BURST - 0.02, BURST + 0.16);
        s = [a[0] + jolt * Math.sin(t * 90), a[1] + 0.04 + jolt * Math.cos(t * 77), a[2], l[0], l[1] - 0.05, l[2], (a[0] - b[0]) * 1.5 + 0.1 * Math.sin(t * 2.4) * (1 - k2), mix2(mix2(70, 88, Math.pow(lin2(t, 0, BURST), 2)), 104, k2)];
        const j = smooth(t, 1.74, 2.02);
        if (j > 0) {
          const n = shots(t);
          s = s.map((v, i) => mix2(v, n[i], j));
        }
      } else s = shots(t);
      const home1 = lin2(t, 2.8, 3.86), k = home1 >= 1 ? 1 : 1 - Math.pow(1 - smooth(home1), 2.2);
      if (t > TIMES.slam && t < TIMES.slam + 0.4) {
        const q = Math.exp(-(t - TIMES.slam) * 11) * 0.09;
        s[0] += q * Math.sin(t * 95);
        s[1] += q * Math.cos(t * 83);
        s[6] += q * 0.1 * Math.sin(t * 70);
      }
      if (wide > 1.01 && t > 1.8) {
        const w = mix2(1, wide, smooth(t, 1.8, 2.5));
        for (let i = 0; i < 3; i++) s[i] = s[i + 3] + (s[i] - s[i + 3]) * (1 + (w - 1) * 0.5);
        s[7] = Math.min(104, s[7] * (1 + (w - 1) * 0.1));
      }
      return last2.map((v, i) => mix2(s[i], v, k));
    }
    return {
      first: [art],
      times: TIMES,
      light,
      // t: seconds into the opening, or Infinity once it is over. deep: how far the letters reach back again on the way out.
      draw({ t, home, view, tex, turn, tilt = [0, 0], slide = [0, 0, 0], deep = 0, run = 0, sweep = 9 }) {
        const playing = t < TIMES.end, slam = TIMES.slam;
        const cam = playing ? camera(t, home) : [-home.x / home.c, -home.y / home.c, home.D / home.c, -home.x / home.c, -home.y / home.c, 0, 0, home.fov * 180 / Math.PI];
        const eye = cam.slice(0, 3), at = cam.slice(3, 6), roll = cam[6];
        const P = perspective(cam[7] * Math.PI / 180, home.aspect, 0.04, 140), V = lookAt(eye, at, [Math.sin(roll), Math.cos(roll), 0]);
        mat4mul(VP, P, V);
        if (tilt[0] || tilt[1]) {
          const [a, b] = tilt, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
          const Rm = [ca, sa * sb, -sa * cb, 0, 0, cb, sb, 0, sa, -ca * sb, ca * cb, 0, ...slide, 1];
          mat4mul(VP, new Float32Array(VP), Rm);
        }
        const flat = playing ? smooth(t, slam + 0.02, slam + 0.3) : 1;
        const rest = -REST - deep;
        spin.fill(0);
        off.fill(0);
        for (let k = 0; k < N; k++) {
          const mid = k >= M1 && k <= M2B;
          if (!playing) {
            set(k, 0, rest, 1, k * 0.37 % 1);
            continue;
          }
          const tail = slam - 0.13 + Math.abs(k - 5.5) * 0.01, b = lin2(t, tail, tail + 0.13), back3 = b * b;
          const kick = b >= 1 ? Math.exp(-(t - tail - 0.13) * 12) * Math.sin((t - tail - 0.13) * 30) * 0.2 : 0;
          const flash = b >= 1 ? 1 + 0.9 * Math.exp(-(t - tail - 0.13) * 9) : 0;
          if (mid) {
            const w = t > TIMES.out - 0.03 ? 1 + Math.exp(-(t - TIMES.out + 0.03) * 6) : 0;
            set(k, kick, mix2(-FAR, rest, back3), 1, Math.max(w, flash));
            continue;
          }
          const h = lin2(t, HIT[k] - 0.42, HIT[k]), after = t - HIT[k];
          if (h <= 0) {
            set(k, 0, 0, 0, 0);
            off[k * 3 + 2] = 400;
            continue;
          }
          const far = Math.pow(1 - h, 1.25), side = k > M2B ? 1 : -1, ring = after > 0 ? Math.exp(-after * 15) * Math.sin(after * 38) * 0.22 : 0;
          off[k * 3] = side * far * 1.1;
          off[k * 3 + 1] = (k % 2 ? 0.9 : -0.7) * far;
          off[k * 3 + 2] = far * 13 - ring;
          spin.set([...MID[k], (k % 2 ? 1 : -1) * far * 1.9, side * far * 2.3], k * 4);
          const reach = after <= 0 ? -0.3 : mix2(-0.3, -FAR, Math.pow(lin2(after, 0, 0.34), 2));
          set(k, kick, mix2(reach, rest, back3), 1, Math.max(after > 0 ? 1 + 0.9 * Math.exp(-after * 8) : 1, flash));
        }
        const L = playing ? light(t) : [0, 0, 9], inside = playing ? 1 - smooth(t, 1.86, 2.1) : 0, hot = t - BURST;
        const seen2 = t < BURST + 0.02 || t > TIMES.out ? 1 : 0;
        const on = playing ? smooth(t, 0.05, 0.3) * seen2 * (1 - smooth(t, TIMES.line[1], TIMES.line[1] + 0.22)) : 0;
        const strength = on * (t < TIMES.out ? mix2(0.1, 1.5, smooth(t, 0.1, BURST)) : mix2(0.9, 0.5, smooth(t, 2.9, 3.2)));
        if (inside > 0) {
          const s0 = -eye[2] - 0.4, s1 = -L[2];
          for (let i = 0; i < 3; i++) {
            const p = canyon(mix2(s0, s1, i / 2));
            if (i === 1) {
              const a = canyon(s0), b = canyon(s1);
              p[0] = 2 * p[0] - (a[0] + b[0]) / 2;
              p[1] = 2 * p[1] - (a[1] + b[1]) / 2;
            }
            p[1] -= 0.1;
            way2.set(p, i * 3);
          }
        }
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.CULL_FACE);
        over();
        solid2.use({ uVP: VP, uPart: part, uOff: off, uSpin: spin, uWave: [eye[2] - blast(t), playing ? smooth(t, BURST, BURST + 0.06) * (1 - smooth(t, TIMES.out + 0.05, TIMES.out + 0.45)) * 1.25 : 0], uWay: way2, uSun: [...canyon(SEAT), hot > 0 ? Math.exp(-hot * 4.2) * 1.5 : 0], uBars: playing ? smooth(t, 0.3, 0.85) * 1.15 : 0, uIn: inside, uBev: playing ? 0.026 * (1 - flat) : 0, uT: tex, uFace: [0, 0, 0, 0], uEye: eye, uSpark: [...L, strength], uTurn: turn, uFlat: flat, uTime: playing ? t : run, uPulse: playing ? smooth(t, 0.5, 1.1) * (1 - flat) : clamp4(deep / 6), uFade: playing ? FAR : 3.2 + deep * 1.1 });
        gl.bindVertexArray(body.va);
        const n = flat >= 1 ? body.walls : body.count;
        gl.drawArrays(gl.TRIANGLES, 0, n);
        gl.disable(gl.CULL_FACE);
        gl.depthMask(false);
        if (playing) {
          gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE);
          const px1 = view[1] / 900, rk = smooth(t, 0.55, 1.2) * (1 - smooth(t, slam - 0.25, slam));
          if (rk > 0.01) {
            rush.use({ uVP: VP, uView: view, uTime: t * 1.15, uLen: 3.4, uWide: 1.7 * px1, uK: rk * 0.85 });
            gl.bindVertexArray(rushVa.va);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, COUNT);
          }
          if (on > 0) {
            const sL = -L[2], sE = -eye[2] + 0.7;
            for (let i = 0; i <= TAIL; i++) trail.set(t < TIMES.out ? ((p) => {
              p[1] -= 0.04;
              return p;
            })(canyon(mix2(sL, Math.max(sE, sL - 7), i / TAIL))) : light(Math.max(t < TIMES.out ? 0.05 : TIMES.out, t - i / TAIL * 0.42)), i * 3);
            gl.bindVertexArray(empty);
            wake.use({ uVP: VP, uView: view, uTr: trail, uWide: 13 * px1, uK: on });
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, (TAIL + 1) * 2);
            const w = VP[3] * L[0] + VP[7] * L[1] + VP[11] * L[2] + VP[15];
            head.use({ uVP: VP, uView: view, uAt: L, uSize: clamp4(70 / Math.max(w, 0.3), 26, 110) * px1 * 1.5, uK: on, uSoft: 0 });
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          }
          if (hot > 0 && hot < 0.6) {
            gl.bindVertexArray(empty);
            head.use({ uVP: VP, uView: view, uAt: canyon(SEAT), uSize: px1 * (260 + 5200 * Math.pow(hot / 0.6, 0.55)), uK: Math.min(1, hot / 0.03) * Math.exp(-hot * 5.2) * 1.25 * (1 - lin2(hot, 0.3, 0.6)), uSoft: 1 });
            gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
          }
        }
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(true);
        over();
        const line = playing ? lin2(t, ...TIMES.line) : 1;
        if (!playing || t > slam) {
          art.use({ uVP: VP, uT: tex, uSweep: sweep, uGlint: 0.5 + tilt[0] * 1.9, uLetters: flat, uLine: playing ? line >= 1 ? 1100 : 800 + light(t)[0] * 180 : 1100, uTag: playing ? smooth(t, 3.92, 4.35) : 1, uTop: playing ? smooth(t, 3.72, 4.1) : 1 });
          gl.bindVertexArray(empty);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        }
        gl.disable(gl.BLEND);
      }
    };
  }
  var N, FLAG, E, S, U, M1, M1B, M2, M2B, I, T, AP, TWO, SEVEN, FAR, REST, artV, artF, V1, V2, BURST, SEAT, ride, lead, TIMES, HIT, summit, flight, back, blast, shots, MID;
  var init_logo3d = __esm({
    "source:src\\js\\gl\\logo3d.js"() {
      init_mini();
      init_solid();
      init_logo_outline();
      N = PARTS.length;
      [FLAG, E, S, U, M1, M1B, M2, M2B, I, T, AP, TWO, SEVEN] = PARTS.map((_, i) => i);
      FAR = 46;
      REST = 0.17;
      artV = /* glsl */
      `
uniform mat4 uVP; out vec2 vQ;
void main() { vQ = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 1.16 - 0.08; gl_Position = uVP * vec4((vQ.x * 1600.0 - 800.0) / 180.0, (182.0 - vQ.y * 364.0) / 180.0, 0.0, 1.0); }`;
      artF = /* glsl */
      `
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
      V1 = -0.723;
      V2 = 0.397;
      BURST = 1.34;
      SEAT = 40;
      ride = (t) => 0.9 + 0.8 * t + 27.5 * Math.pow(clamp4(t / BURST), 2.5);
      lead = (t) => mix2(1.3, SEAT - ride(BURST), Math.pow(clamp4((t - 0.12) / (BURST - 0.12)), 1.7));
      TIMES = { burst: BURST, out: 2.02, slam: 3.16, line: [3.3, 3.78], page: 3.36, end: 5 };
      HIT = { [I]: 2.2, [U]: 2.27, [T]: 2.36, [S]: 2.43, [AP]: 2.5, [E]: 2.57, [TWO]: 2.64, [FLAG]: 2.76, [SEVEN]: 2.72 };
      summit = [(964.1 - 800) / 180, (182 - 80) / 180];
      flight = track([
        [TIMES.out, summit[0], summit[1] + 0.02, -0.4],
        [2.22, 2.2, 1.25, 0.9],
        [2.46, 4.7, 0.75, 0.9],
        [2.66, 5, -0.5, -1.4],
        [2.84, 1.2, 0.35, -3.6],
        [3, -3.4, 0.95, -1.4],
        [3.14, -5.3, 0.35, 0.6],
        [3.24, -5, -0.6, 0.35],
        [TIMES.line[0], -4.4, -0.817, 0.03]
      ]);
      back = (u) => ride(BURST) * (1 - Math.pow(u, 0.72 + 0.4 * u));
      blast = (t) => {
        const u = lin2(t, BURST, TIMES.out);
        return t < BURST ? 99 : 9 - 6.6 * smooth(u, 0, 0.3) - 7.6 * Math.pow(lin2(u, 0.4, 1), 1.4);
      };
      shots = track([
        [1.78, 0.42, 0.42, 0.9, 0.36, 0.26, -8, 0.05, 98],
        [2.06, 0.62, 0.3, 2.6, 0.3, 0.2, -6, 0.16, 92],
        [2.36, 1.25, -0.62, 3.9, 0.35, 0.1, -3.2, 0.1, 82],
        [2.72, -1.7, -1.05, 5.7, -0.05, 0.1, -2.2, -0.13, 66],
        [3.1, -1.9, -0.3, 8.8, -0.15, 0.02, -0.8, -0.05, 46]
      ]);
      MID = PARTS.map(({ p }) => {
        let a = 9, b = -9, c = 9, d = -9;
        for (let i = 0; i < p.length; i += 2) {
          a = Math.min(a, p[i]);
          b = Math.max(b, p[i]);
          c = Math.min(c, p[i + 1]);
          d = Math.max(d, p[i + 1]);
        }
        return [(a + b) / 2, (c + d) / 2];
      });
    }
  });

  // source:src\js\gl\days-outline.js
  var DAYS2;
  var init_days_outline = __esm({
    "source:src\\js\\gl\\days-outline.js"() {
      DAYS2 = [{ "p": [0.3027, 0.5, -0.2775, 0.5, -0.3823, -0.076, -0.1768, -0.0764, -0.1545, -0.0555, -0.1349, -0.0419, -0.1055, -0.0266, -0.0762, -0.0154, -0.0552, -98e-4, -0.0203, -42e-4, 77e-4, -26e-4, 0.0426, -4e-3, 0.0692, -84e-4, 0.0986, -0.0186, 0.1223, -0.034, 0.1335, -0.0452, 0.1507, -0.069, 0.1577, -0.0829, 0.1661, -0.1081, 0.1703, -0.1347, 0.1712, -0.1528, 0.1703, -0.1766, 0.1664, -0.199, 0.1601, -0.2199, 0.1545, -0.2339, 0.1461, -0.2493, 0.1391, -0.2591, 0.1195, -0.2801, 0.1083, -0.2889, 0.093, -0.2987, 0.0692, -0.3085, 0.051, -0.3127, 0.0287, -0.3155, -91e-4, -0.315, -0.0231, -0.3136, -0.0496, -0.3085, -0.0636, -0.3045, -0.0832, -0.2968, -0.1111, -0.2801, -0.1312, -0.2619, -0.1479, -0.2395, -0.1577, -0.2199, -0.1619, -0.2088, -0.1675, -0.1864, -0.1694, -0.1696, -0.1712, -0.1675, -0.3823, -0.1682, -0.38, -0.2088, -0.3744, -0.2409, -0.3702, -0.2563, -0.3618, -0.2815, -0.3562, -0.294, -0.3381, -0.3276, -0.3138, -0.3611, -0.3017, -0.3751, -0.2747, -0.4017, -0.2383, -0.4296, -0.195, -0.4548, -0.1601, -0.4702, -0.1181, -0.4842, -0.0958, -0.4898, -0.0496, -0.4972, -0.0133, -0.5, 0.0287, -0.5, 0.0678, -0.4972, 0.1181, -0.4888, 0.1405, -0.4832, 0.1838, -0.4678, 0.2146, -0.4525, 0.2481, -0.4315, 0.2663, -0.4175, 0.2826, -0.4031, 0.3027, -0.3821, 0.3236, -0.3555, 0.3432, -0.3234, 0.3572, -0.294, 0.3649, -0.2731, 0.3712, -0.2521, 0.3758, -0.2311, 0.38, -0.2032, 0.3823, -0.1668, 0.38, -0.1109, 0.3716, -0.062, 0.3576, -0.0172, 0.3506, -5e-4, 0.3353, 0.0289, 0.3185, 0.0541, 0.305, 0.0708, 0.2859, 0.0904, 0.2607, 0.1114, 0.2356, 0.1281, 0.2034, 0.1449, 0.1768, 0.1554, 0.1517, 0.1631, 0.1125, 0.1715, 0.079, 0.1761, 0.037, 0.1789, -35e-4, 0.1789, -0.0203, 0.1775, -0.0524, 0.1719, -0.0636, 0.1691, -0.0944, 0.158, -0.1167, 0.1468, -0.1433, 0.1305, -0.1447, 0.1309, -0.1097, 0.3169, -0.1083, 0.3239, -0.1069, 0.3246, 0.3027, 0.3252], "n": [109], "t": [107, 108, 0, 107, 0, 1, 1, 2, 3, 45, 46, 47, 45, 47, 48, 45, 48, 49, 45, 49, 50, 43, 44, 45, 43, 45, 50, 42, 43, 50, 42, 50, 51, 42, 51, 52, 42, 52, 53, 42, 53, 54, 42, 54, 55, 42, 55, 56, 42, 56, 57, 42, 57, 58, 42, 58, 59, 42, 59, 60, 1, 3, 4, 1, 4, 5, 1, 5, 6, 81, 82, 83, 80, 81, 83, 79, 80, 83, 78, 79, 83, 72, 73, 74, 72, 74, 75, 71, 72, 75, 71, 75, 76, 70, 71, 76, 69, 70, 76, 68, 69, 76, 67, 68, 76, 66, 67, 76, 65, 66, 76, 64, 65, 76, 63, 64, 76, 62, 63, 76, 61, 62, 76, 60, 61, 76, 60, 76, 77, 60, 77, 78, 100, 101, 102, 100, 102, 103, 84, 85, 86, 84, 86, 87, 84, 87, 88, 84, 88, 89, 84, 89, 90, 84, 90, 91, 84, 91, 92, 84, 92, 93, 84, 93, 94, 84, 94, 95, 84, 95, 96, 84, 96, 97, 83, 84, 97, 78, 83, 97, 78, 97, 98, 78, 98, 99, 99, 100, 103, 106, 107, 1, 105, 106, 1, 104, 105, 1, 104, 1, 6, 104, 6, 7, 104, 7, 8, 104, 8, 9, 104, 9, 10, 104, 10, 11, 104, 11, 12, 104, 12, 13, 41, 42, 60, 40, 41, 60, 39, 40, 60, 38, 39, 60, 37, 38, 60, 36, 37, 60, 35, 36, 60, 34, 35, 60, 33, 34, 60, 32, 33, 60, 31, 32, 60, 30, 31, 60, 30, 60, 78, 29, 30, 78, 28, 29, 78, 27, 28, 78, 26, 27, 78, 25, 26, 78, 24, 25, 78, 23, 24, 78, 22, 23, 78, 21, 22, 78, 20, 21, 78, 19, 20, 78, 18, 19, 78, 17, 18, 78, 16, 17, 78, 15, 16, 78, 15, 78, 99, 14, 15, 99, 13, 14, 99, 13, 99, 103, 13, 103, 104] }, { "p": [-0.0144, -0.5, 0.028, -0.5, 0.0663, -0.4973, 0.095, -0.4932, 0.1374, -0.4836, 0.1797, -0.4686, 0.2057, -0.4558, 0.2426, -0.433, 0.2604, -0.4194, 0.2836, -0.398, 0.3041, -0.3752, 0.3164, -0.3588, 0.3287, -0.3396, 0.3437, -0.3109, 0.3533, -0.2877, 0.3629, -0.2576, 0.3697, -0.2235, 0.3731, -0.192, 0.3738, -0.1633, 0.3729, -0.1387, 0.3688, -0.1046, 0.3633, -0.0786, 0.3579, -0.0595, 0.351, -0.0403, 0.3401, -0.0157, 0.3305, 21e-4, 0.3087, 0.0349, 0.2822, 0.0649, 0.2508, 0.0923, 0.2112, 0.1182, 0.1838, 0.1319, 0.1633, 0.1401, 0.1223, 0.1524, 0.095, 0.1579, 0.0622, 0.162, 0.0335, 0.1638, -7e-4, 0.1638, -0.0444, 0.1597, -0.0663, 0.1556, -0.0909, 0.1487, -0.1169, 0.1392, -0.1401, 0.1282, -0.1763, 0.1059, -0.1702, 0.1428, -0.1579, 0.1852, -0.1415, 0.2207, -0.1196, 0.2549, -0.1005, 0.2759, -0.0895, 0.2854, -0.0759, 0.295, -0.0472, 0.31, -0.0171, 0.3182, 21e-4, 0.3198, 0.0349, 0.3182, 0.0581, 0.3137, 0.0731, 0.3082, 0.0868, 0.3014, 0.1046, 0.2863, 0.12, 0.2645, 0.1269, 0.2508, 0.1337, 0.2317, 0.1387, 0.208, 0.3501, 0.2084, 0.3456, 0.2317, 0.3374, 0.2617, 0.3223, 0.3027, 0.3114, 0.326, 0.2964, 0.3519, 0.2795, 0.3765, 0.2617, 0.3984, 0.2317, 0.4285, 0.2125, 0.4435, 0.1893, 0.4585, 0.162, 0.4722, 0.1428, 0.4797, 0.1237, 0.4859, 0.095, 0.4927, 0.0663, 0.4973, 0.0321, 0.5, -0.0103, 0.5, -0.054, 0.4959, -0.095, 0.4877, -0.136, 0.474, -0.1702, 0.4576, -0.2016, 0.4376, -0.2344, 0.4103, -0.2617, 0.3806, -0.2754, 0.3629, -0.3014, 0.3219, -0.3191, 0.2863, -0.3383, 0.2358, -0.3519, 0.1866, -0.3601, 0.1469, -0.3674, 0.0964, -0.3729, 0.0253, -0.3738, -0.0362, -0.3715, -0.0991, -0.3661, -0.1538, -0.3565, -0.2071, -0.3456, -0.2481, -0.3278, -0.2959, -0.3087, -0.3342, -0.2895, -0.3642, -0.2649, -0.3943, -0.233, -0.4244, -0.2002, -0.4476, -0.1702, -0.464, -0.1401, -0.4763, -0.1032, -0.4873, -0.0663, -0.4948, -0.136, -0.0868, -0.1196, -0.0636, -0.0991, -0.0449, -0.0854, -0.0358, -0.069, -0.0276, -0.0444, -0.0194, -75e-4, -0.0139, 0.0212, -0.0139, 0.0362, -0.0153, 0.0554, -0.0185, 0.0704, -0.0226, 0.0854, -0.028, 0.0991, -0.0349, 0.1223, -0.0513, 0.1346, -0.0636, 0.1433, -0.0745, 0.1569, -0.1005, 0.1624, -0.1182, 0.1667, -0.1456, 0.1674, -0.1702, 0.1661, -0.1879, 0.1597, -0.2166, 0.1565, -0.2262, 0.1469, -0.2453, 0.1346, -0.2631, 0.1251, -0.274, 0.1087, -0.2882, 0.0923, -0.2991, 0.0759, -0.3073, 0.0554, -0.3141, 0.0431, -0.3169, 0.0198, -0.3196, -0.0116, -0.3191, -0.028, -0.3171, -0.0431, -0.3137, -0.0581, -0.3089, -0.0745, -0.3014, -0.0977, -0.2854, -0.11, -0.274, -0.1196, -0.2631, -0.1346, -0.2399, -0.1405, -0.2276, -0.146, -0.2112, -0.1515, -0.1825, -0.1524, -0.1647, -0.1517, -0.1442, -0.1497, -0.1278, -0.1462, -0.1128], "n": [110, 48], "t": [41, 42, 113, 40, 41, 113, 39, 40, 113, 38, 39, 113, 61, 62, 63, 61, 63, 64, 61, 64, 65, 61, 65, 66, 61, 66, 67, 61, 67, 68, 61, 68, 69, 61, 69, 70, 37, 38, 113, 36, 37, 113, 35, 36, 113, 34, 35, 113, 33, 34, 113, 112, 113, 42, 111, 112, 42, 110, 111, 42, 61, 70, 71, 61, 71, 72, 61, 72, 73, 32, 33, 113, 31, 32, 113, 61, 73, 74, 61, 74, 75, 61, 75, 76, 157, 110, 42, 30, 31, 113, 29, 30, 113, 103, 104, 105, 102, 103, 105, 101, 102, 105, 100, 101, 105, 99, 100, 105, 99, 105, 106, 98, 99, 106, 97, 98, 106, 96, 97, 106, 95, 96, 106, 94, 95, 106, 93, 94, 106, 93, 106, 107, 93, 107, 108, 93, 108, 109, 93, 109, 0, 93, 0, 1, 27, 28, 29, 26, 27, 29, 25, 26, 29, 84, 85, 86, 83, 84, 86, 82, 83, 86, 81, 82, 86, 80, 81, 86, 79, 80, 86, 78, 79, 86, 77, 78, 86, 76, 77, 86, 76, 86, 87, 76, 87, 88, 76, 88, 89, 76, 89, 90, 76, 90, 91, 76, 91, 92, 76, 92, 93, 3, 4, 5, 3, 5, 6, 3, 6, 7, 2, 3, 7, 1, 2, 7, 24, 25, 29, 23, 24, 29, 22, 23, 29, 21, 22, 29, 20, 21, 29, 19, 20, 29, 18, 19, 29, 17, 18, 29, 16, 17, 29, 15, 16, 29, 14, 15, 29, 13, 14, 29, 12, 13, 29, 11, 12, 29, 10, 11, 29, 9, 10, 29, 8, 9, 29, 7, 8, 29, 156, 157, 42, 155, 156, 42, 154, 155, 42, 60, 61, 76, 59, 60, 76, 58, 59, 76, 57, 58, 76, 56, 57, 76, 55, 56, 76, 54, 55, 76, 53, 54, 76, 52, 53, 76, 51, 52, 76, 50, 51, 76, 49, 50, 76, 49, 76, 93, 153, 154, 42, 29, 113, 114, 29, 114, 115, 29, 115, 116, 29, 116, 117, 29, 117, 118, 29, 118, 119, 29, 119, 120, 29, 120, 121, 29, 121, 122, 29, 122, 123, 29, 123, 124, 29, 124, 125, 29, 125, 126, 29, 126, 127, 7, 29, 127, 7, 127, 128, 7, 128, 129, 7, 129, 130, 7, 130, 131, 7, 131, 132, 1, 7, 132, 1, 132, 133, 1, 133, 134, 1, 134, 135, 1, 135, 136, 1, 136, 137, 1, 137, 138, 1, 138, 139, 1, 139, 140, 1, 140, 141, 1, 141, 142, 1, 142, 143, 1, 143, 144, 1, 144, 145, 1, 145, 146, 1, 146, 147, 1, 147, 148, 1, 148, 149, 93, 1, 149, 93, 149, 150, 93, 150, 151, 93, 151, 152, 93, 152, 153, 93, 153, 42, 93, 42, 43, 93, 43, 44, 93, 44, 45, 93, 45, 46, 93, 46, 47, 93, 47, 48, 48, 49, 93] }, { "p": [-0.1436, -0.5, 0.0721, -0.4993, 0.0731, -0.4221, 0.076, -0.3536, 0.0802, -0.2921, 0.086, -0.2364, 0.0964, -0.1621, 0.1057, -0.1121, 0.1243, -0.0336, 0.1336, -7e-4, 0.1464, 0.0393, 0.1707, 0.1021, 0.1843, 0.1321, 0.2136, 0.1879, 0.2307, 0.2164, 0.2693, 0.2721, 0.3064, 0.3174, 0.3464, 0.3593, 0.3464, 0.405, 0.345, 0.4057, 0.165, 0.4064, 0.165, 0.4993, 0.1636, 0.5, -0.3464, 0.4993, -0.3464, 0.3207, -0.345, 0.32, 0.0507, 0.3193, 0.0364, 0.2964, 0.0136, 0.255, -0.0121, 0.2021, -0.0264, 0.1693, -0.045, 0.1221, -0.0679, 0.055, -0.095, -0.0436, -0.1071, -0.0993, -0.1179, -0.1564, -0.1279, -0.2236, -0.1336, -0.2721, -0.1398, -0.3421, -0.1426, -0.3907, -0.145, -0.4793, -0.145, -0.4993], "n": [42], "t": [0, 1, 2, 22, 23, 24, 0, 2, 3, 16, 17, 18, 0, 3, 4, 0, 4, 5, 0, 5, 6, 40, 41, 0, 15, 16, 18, 0, 6, 7, 0, 7, 8, 40, 0, 8, 39, 40, 8, 38, 39, 8, 37, 38, 8, 36, 37, 8, 35, 36, 8, 34, 35, 8, 33, 34, 8, 32, 33, 8, 31, 32, 8, 30, 31, 8, 30, 8, 9, 30, 9, 10, 30, 10, 11, 29, 30, 11, 28, 29, 11, 27, 28, 11, 27, 11, 12, 27, 12, 13, 27, 13, 14, 27, 14, 15, 27, 15, 18, 26, 27, 18, 25, 26, 18, 20, 21, 22, 20, 22, 24, 19, 20, 24, 25, 18, 19, 19, 24, 25] }];
    }
  });

  // source:src\js\gl\days.js
  function route(small) {
    const by = (k, i, s) => small ? [k, 0.44 - 0.3 * s, 0.24 - 0.14 * s, AT[i] + 2.55 - 0.15 * s, 0.03, -0.38, AT[i], 0.03 - 0.03 * s, 58] : [k, 1 - 0.2 * s, 0.4 - 0.24 * s, AT[i] + 1.78 - 0.16 * s, -0.34 - 0.02 * s, -0.03, AT[i], 0.05 - 0.04 * s, 46];
    const mouth = (k, i) => [k, WAY[i], EYE, AT[i] + 0.42, WAY[i], EYE, AT[i] - 3, i ? -0.05 : 0.05, 84], back3 = (k, i) => [k, WAY[i], EYE, AT[i] - LONG[i] + 0.4, WAY[i] * 0.5, EYE + 0.05, AT[i + 1], i ? 0.05 : -0.05, 88];
    return track([
      [-0.3, ...by(0, 0, 0).slice(1).map((v, j) => v + [0.55, 0.3, 0.5, 0, 0.1, 0, 0.12, 6][j])],
      by(K.a0, 0, 0),
      by(K.a1, 0, 1),
      mouth(K.in1, 0),
      back3(K.out1, 0),
      by(K.b0, 1, 0),
      by(K.b1, 1, 1),
      mouth(K.in2, 1),
      back3(K.out2, 1),
      by(K.c0, 2, 0),
      by(K.c1, 2, 1),
      [1.32, ...by(0, 2, 1).slice(1).map((v, j) => v + [-0.35, -0.25, 0.1, 0, 0, 0, -0.05, 0][j])]
    ]);
  }
  // true while the crystals of the night scene are the first number
  let stoneFive = false;
  let dayRoutes = null;
  function dayCamera(k, aspect, small, dx = 0, dy = 0) {
    init_days();
    dayRoutes || (dayRoutes = [route(false), route(true)]);
    const s = dayRoutes[small ? 1 : 0](k), eye = s.slice(0, 3);
    eye[0] += dx;
    eye[1] += dy;
    return { eye, VP: mat4mul(new Float32Array(16), perspective(s[7] * Math.PI / 180, aspect, 0.03, 60), lookAt(eye, s.slice(3, 6), [Math.sin(s[6]), Math.cos(s[6]), 0])) };
  }
  // Places for stones on the crystal numeral of five.js, in its own coordinates over its height:
  // along its edge, over its face and back along its sides.
  function fivePoints(count, r) {
    const line = document.createElementNS("http://www.w3.org/2000/svg", "path"), n = 420, p = [], size = 0.0275 * Math.sqrt(2150 / count), out = [];
    line.setAttribute("d", window.summitFive.outline);
    const run = line.getTotalLength(), unit = (v) => [(v.x - 250) / 571, (350 - v.y) / 571];
    let area = 0;
    for (let i = 0; i < n; i++) p.push(unit(line.getPointAtLength(run * i / n)));
    p.forEach((a, i) => {
      const b = p[(i + 1) % n];
      area += a[0] * b[1] - b[0] * a[1];
    });
    const hand = Math.sign(area), edge = (d) => {
      const i = Math.floor(d * n) % n, a = p[i], b = p[(i + 1) % n], f = d * n - Math.floor(d * n), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, hand * (b[1] - a[1]) / l, -hand * (b[0] - a[0]) / l];
    };
    const within = (x, y) => {
      let k = false;
      for (let i = 0, j = n - 1; i < n; j = i++) if (p[i][1] > y !== p[j][1] > y && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) k = !k;
      return k;
    };
    const rimN = Math.round(count * 0.22), sideN = Math.round(count * 0.42), out3 = (nx, ny, loose) => Math.atan2(-nx, ny) + (r() - 0.5) * loose;
    for (let i = 0; i < rimN; i++) {
      const [x, y, nx, ny] = edge((i + 0.5) / rimN);
      out.push([x - nx * size * 0.42, y - ny * size * 0.42, 0, size * (0.62 + 0.34 * r()), out3(nx, ny, 0.9), 0.62 + 0.16 * r()]);
    }
    // the sides, where they can be seen, sinking into shadow
    for (let i = 0, tries = 0; i < sideN && tries < sideN * 30; tries++) {
      const [x, y, nx, ny] = edge(r()), z = -0.02 - 1.3 * Math.pow(r(), 1.4);
      if (nx * 0.16 + ny * 0.03 < 0.01 && r() > 0.06) continue;
      out.push([x - nx * size * 0.35, y - ny * size * 0.35, z, size * (0.95 + 0.75 * r()), out3(nx, ny, 1.1), 0.30 * Math.exp(z * 2.4) * (0.7 + 0.6 * r())]);
      i++;
    }
    // over the face, each new stone goes where there is most room
    while (out.length < count) {
      let best = null, most = -1;
      for (let q = 0; q < 7; ) {
        const x = (r() - 0.5) * 0.7, y = (r() - 0.5) * 1.02;
        if (!within(x, y)) continue;
        q++;
        let room = 9;
        for (const o of out) if (o[2] > -0.04) room = Math.min(room, (o[0] - x) ** 2 + (o[1] - y) ** 2);
        if (room > most) most = room, best = [x, y];
      }
      out.push([...best, -0.012 - 0.018 * r(), size * (0.95 + 0.75 * r()), (r() - 0.5) * 6.2, 0.25 + 0.27 * r()]);
    }
    return out;
  }
  function createDays(G, kit) {
    const { gl } = G, { solid: solid2, wake, head, rush, rushVa, count, empty } = kit, body = mesh(G, DAYS2);
    const part = new Float32Array(52), off = new Float32Array(39), spin = new Float32Array(52), way2 = new Float32Array(9), VP = new Float32Array(16), trail = new Float32Array((TAIL + 1) * 3);
    const lit = () => !document.documentElement.classList.contains("unlit");
    return {
      day: (k) => k > (lit() ? -0.012 : -0.12) && k < K.a1 + 0.035 ? 0 : k > K.b0 - 0.035 && k < K.b1 + 0.035 ? 1 : k > K.c0 - 0.035 ? 2 : -1,
      draw({ k, dy, view, aspect, turn, small, tex, time, ptr }) {
        // The crystals stand in for the first number, so this camera must not stray from theirs.
        const held = lit(), still = held ? Math.max(0, k) : k, sway = held ? smooth(k, 0.28, 0.34) : 1;
        if (held) dy = Math.min(0, dy);
        const through = (a, b) => smooth(k, a - 0.055, a - 5e-3) * (1 - smooth(k, b - 0.015, b + 0.03)), inside = Math.max(through(K.in1, K.out1), through(K.in2, K.out2));
        const seen3 = dayCamera(still, aspect, small, ptr[0] * 0.1 * (1 - inside) * sway, -ptr[1] * 0.07 * (1 - inside) * sway), eye = seen3.eye;
        VP.set(seen3.VP);
        for (let c = 0; c < 4; c++) VP[c * 4 + 1] -= 2 * dy * VP[c * 4 + 3];
        off.fill(0);
        for (let i = 0; i < 3; i++) {
          const d = eye[2] - AT[i], lit = 1 - smooth(d, 4.2, 6.5);
          part.set([0, -LONG[i], lit, i * 0.31], i * 4);
          off[i * 3 + 2] = d > 6.5 || d < -LONG[i] - 0.05 ? 900 : AT[i];
        }
        const L = lamp(k), px1 = view[1] / 900, w = VP[3] * L[0] + VP[7] * L[1] + VP[11] * L[2] + VP[15];
        const s0 = eye[2] - 0.4, s1 = L[2];
        for (let i = 0; i < 3; i++) way2.set([mix2(eye[0], L[0], i / 2), EYE - 0.1, mix2(s0, s1, i / 2)], i * 3);
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.CULL_FACE);
        gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        solid2.use({ uVP: VP, uPart: part, uOff: off, uSpin: spin, uWave: [0, 0], uWay: way2, uSun: [0, 0, 0, 0], uBars: 1.25, uIn: inside, uBev: 0.022, uT: tex, uFace: stoneFive && k < 0.33 ? [0.62, 0.012, 0.19, 1] : [1, 0.965, 0.98, 1], uEye: eye, uSpark: [...L, mix2(0.42, 1.2, inside)], uTurn: turn, uFlat: 0, uTime: time * 0.35 + k * 6, uPulse: 0.8, uFade: 7.5 });
        gl.bindVertexArray(body.va);
        gl.drawArrays(gl.TRIANGLES, 0, body.count);
        gl.disable(gl.CULL_FACE);
        gl.depthMask(false);
        gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
        if (inside > 0.01) {
          rush.use({ uVP: VP, uView: view, uTime: k * 9, uLen: 2.6, uWide: 1.6 * px1, uK: inside * 0.7 });
          gl.bindVertexArray(rushVa.va);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
        }
        gl.bindVertexArray(empty);
        for (let i = 0; i <= TAIL; i++) trail.set(lamp(k - i / TAIL * 0.055), i * 3);
        wake.use({ uVP: VP, uView: view, uTr: trail, uWide: 17 * px1, uK: 2 });
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, (TAIL + 1) * 2);
        head.use({ uVP: VP, uView: view, uAt: L, uSize: clamp4(70 / Math.max(w, 0.3), 30, 110) * px1 * (1.7 + 0.9 * smooth(k, 0.95, 1)), uK: 1, uSoft: 0 });
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.disable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.disable(gl.BLEND);
      }
    };
  }
  var AT, LONG, EYE, WAY, K, rim, over6, CUTS2, ends, fly, lamp;
  var init_days = __esm({
    "source:src\\js\\gl\\days.js"() {
      init_mini();
      init_solid();
      init_days_outline();
      AT = [0, -12, -24];
      LONG = [7, 7, 6];
      EYE = -0.15;
      WAY = [0, 5e-3, 0];
      K = { a0: 0, a1: 0.16, in1: 0.27, out1: 0.37, b0: 0.47, b1: 0.62, in2: 0.73, out2: 0.83, c0: 0.93, c1: 1 };
      rim = DAYS2[1].p;
      over6 = [];
      for (let i = 106; i >= 64; i--) over6.push([rim[i * 2] * 0.978, rim[i * 2 + 1] * 0.978]);
      CUTS2 = [[-0.05, K.a1 - 0.02, [[-0.36, 0.489], [0.409, 0.489]]], [K.b0 - 0.05, K.b1 - 0.02, over6], [K.c0 - 0.045, 0.99, [[-0.47, 0.489], [0.469, 0.489], [0.469, 0.254], [0.012, -0.482]]]].map(([a, b, p], i) => {
        const run = [0];
        for (let j = 1; j < p.length; j++) run.push(run[j - 1] + Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]));
        return { a, b, at(k) {
          const d = clamp4((k - a) / (b - a)) * run.at(-1);
          let j = 1;
          while (j < p.length - 1 && run[j] < d) j++;
          const t = (d - run[j - 1]) / (run[j] - run[j - 1]);
          return [mix2(p[j - 1][0], p[j][0], t), mix2(p[j - 1][1], p[j][1], t), AT[i] + 4e-3];
        } };
      });
      ends = ({ a, b, at }) => [[a, ...at(a)], [b, ...at(b)]];
      fly = track([
        [-0.3, -0.9, 1.7, 0.8],
        ...ends(CUTS2[0]),
        [K.a1 + 0.05, 0.02, EYE - 0.03, -0.2],
        [K.in1, 0, EYE - 0.05, -3],
        [K.out1, 0.05, EYE - 0.02, -10.4],
        ...ends(CUTS2[1]),
        [K.b1 + 0.05, 0, EYE - 0.03, AT[1] - 0.2],
        [K.in2, 0, EYE - 0.06, AT[1] - 3],
        [K.out2, 0.05, EYE, AT[2] + 1.4],
        ...ends(CUTS2[2])
      ]);
      lamp = (k) => (CUTS2.find((c) => k >= c.a && k <= c.b)?.at || fly)(k);
    }
  });

  // source:src\js\gl\film.js
  function createScreen(G) {
    const { gl } = G, va = gl.createVertexArray();
    const show = program(
      G,
      /* glsl */
      `
uniform vec2 uView; uniform vec4 uRect; out vec2 vUv;
void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1), p = uRect.xy + q * uRect.zw; vUv = q; gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0); }`,
      /* glsl */
      `
uniform sampler2D uT; uniform vec2 uTexel; uniform float uLift, uK, uTop, uFlash, uDeep, uWash; uniform vec4 uShade, uCrop, uTown, uSign; uniform float uWide, uHush; in vec2 vUv; out vec4 o;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  if (uWash > 0.0) { vec3 pale = vec3(1.0, 0.80, 0.90), l = uWash > 0.55 ? mix(pale, vec3(1.0, 0.94, 0.72), (uWash - 0.55) / 0.45) : mix(vec3(0.86, 0.02, 0.42), pale, uWash / 0.55); o = vec4(l * uWash, uWash * uWash * uWash); return; }  // light: pale gold at its fullest, magenta as it goes
  vec2 uv = vUv * uCrop.xy + uCrop.zw; vec3 c = texture(uT, uv).rgb;
  vec3 n = (texture(uT, uv + vec2(uTexel.x, 0.0)).rgb + texture(uT, uv - vec2(uTexel.x, 0.0)).rgb + texture(uT, uv + vec2(0.0, uTexel.y)).rgb + texture(uT, uv - vec2(0.0, uTexel.y)).rgb) * 0.25;
  c = clamp(c + (c - n) * (uTown.z > 0.0 ? 0.75 : 0.45), 0.0, 1.0);
  c = pow(c, vec3(uLift)) * uDeep;
  if (uTown.z > 0.0) {
    // the skyline over the logo. The towers in the middle come up to the brightness of the ones at the sides; now and then a pulse of
    // light runs through the windows, out from the logo; and the few lamps that would shine from right behind the letters stay low
    float up = 1.0 - smoothstep(uTown.w - 0.07, uTown.w + 0.03, vUv.y), side = (vUv.x - 0.5) / 0.32, r = length((vUv - vec2(0.5, uTown.w)) * vec2(uWide, 1.0)), w = (r - uTown.x) / 0.085;
    float low = min(c.r, min(c.g, c.b)), pane = smoothstep(0.035, 0.16, low);
    c *= 1.0 + up * uTown.z * exp(-side * side) * (0.62 + 0.38 * pane);
    c += c * up * pane * uTown.y * exp(-w * w);
    vec2 b = abs((vUv - uSign.xy) / uSign.zw); float hush = (1.0 - smoothstep(0.86, 1.10, b.x)) * (1.0 - smoothstep(0.55, 1.35, b.y)) * uHush, lum = dot(c, vec3(0.35, 0.45, 0.20));
    c *= mix(1.0, min(1.0, 0.085 / max(lum, 1e-3)) * 0.72, hush);
    c *= mix(0.55, 1.0, smoothstep(0.02, 0.15, vUv.y));             // the top of the sky is darker, under the menu
  }
  c = mix(c, vec3(0.055, 0.014, 0.032), uShade.w * smoothstep(uShade.x, uShade.y, vUv.y) * (1.0 - smoothstep(uShade.y, uShade.z, vUv.y)));   // behind the logo on a phone: near-black plum, fullest at the tagline
  c = mix(c, vec3(1.0, 0.93, 0.70), uFlash);
  c += (h(gl_FragCoord.xy) - 0.5) / 255.0;                     // half a step either way, so slow gradients do not band
  o = vec4(max(c, 0.0), 1.0) * uK * (uTop > 0.0 ? smoothstep(0.0, uTop, vUv.y) : 1.0);
}`,
      "film"
    );
    const over = () => {
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    };
    return {
      program: show,
      // rect: x, y, w, h on the canvas in its own pixels, y down
      draw(reel, view, rect, { k = 1, top = 0, flash = 0, deep = 1, wash = 0, shade = [0, 1, 2, 0], town = [0, 0, 0, 0], sign = [0, 0, 1, 1], hush = 0 } = {}) {
        if (!reel.tex || k <= 0) return;
        over();
        show.use({ uT: reel.tex, uView: view, uRect: rect, uCrop: [1, 1, 0, 0], uTexel: [1 / reel.w, 1 / reel.h], uLift: reel.lift, uK: k, uTop: top, uFlash: flash, uDeep: deep, uWash: wash, uShade: shade, uTown: town, uSign: sign, uHush: hush, uWide: reel.w / reel.h });
        gl.bindVertexArray(va);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.disable(gl.BLEND);
      },
      // a plain wash of light over everything
      wash(any, view, k) {
        if (k > 3e-3 && any.tex) this.draw(any, view, [0, 0, view[0], view[1]], { wash: k });
      }
    };
  }
  function createReel(G, clips) {
    const { gl } = G, held = {}, has = {};
    let tex = null, w = 16, h = 9, lift = 1, now = null, queue = [], running = true, dead = false, size = "", posterFor = 0, blank = false;
    const clean = (n) => n.replace("*", "");
    function player(url) {
      const v = document.createElement("video");
      v.muted = true;
      v.defaultMuted = true;
      v.playsInline = true;
      v.preload = "auto";
      v.setAttribute("playsinline", "");
      v.setAttribute("muted", "");
      v.disablePictureInPicture = true;
      v.src = url;
      const p = { v, fresh: false, seen: false };
      let up;
      p.ready = new Promise((go2) => {
        up = go2;
      });
      const hook = () => {
        p.seen = p.fresh = true;
        up();
        if (!dead) v.requestVideoFrameCallback(hook);
      };
      if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(hook);
      else p.poll = true;
      v.addEventListener("loadeddata", () => {
        if (p.poll) {
          p.seen = p.fresh = true;
          up();
        }
      }, { once: true });
      return p;
    }
    function load(name) {
      const sent = window.es27clip;
      return held[name] || (held[name] = (sent?.url === clips[name] ? sent.got : siteFetch(clips[name]).then((r) => {
        if (!r.ok) throw new Error(`${clips[name]} ${r.status}`);
        return r.blob();
      })).then(async (b) => {
        if (dead) return null;
        const url = URL.createObjectURL(b.type.startsWith("video") ? b : new Blob([b], { type: "video/mp4" })), c = { url, a: player(url), b: null };
        await Promise.race([c.a.ready, new Promise((r) => setTimeout(r, 2500))]);
        has[name] = c;
        return c;
      }).catch((e) => {
        if (e?.name !== "AbortError") console.warn(e);
        return null;
      }));
    }
    function take(p) {
      const { v } = p;
      if (!p.seen || v.readyState < 2) return false;
      if (p.poll ? v.currentTime === p.at : !p.fresh) return false;
      p.fresh = false;
      p.at = v.currentTime;
      if (!tex || size !== `${v.videoWidth}x${v.videoHeight}`) {
        if (tex) gl.deleteTexture(tex);
        tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
        w = v.videoWidth;
        h = v.videoHeight;
        size = `${w}x${h}`;
      }
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, v);
      lift = LIFT;
      posterFor++;
      blank = false;
      return true;
    }
    const go = (p) => {
      const r = p.v.play();
      if (r) r.catch((e) => {
        if (e?.name === "NotAllowedError") p.stuck = true;
      });
    };
    function start(name) {
      const loop2 = name.endsWith("*"), n = clean(name), c = has[n];
      if (!c) return false;
      if (loop2 && !c.b) c.b = player(c.url);
      if (now) now.p.v.pause();
      c.a.v.currentTime > 0 && (c.a.v.currentTime = 0);
      c.a.fresh = true;
      now = { name: n, loop: loop2, c, p: c.a };
      if (running) go(c.a);
      return true;
    }
    const self = {
      get tex() {
        return blank ? null : tex;
      },
      get w() {
        return w;
      },
      get h() {
        return h;
      },
      get lift() {
        return lift;
      },
      get name() {
        return now?.name || "";
      },
      get time() {
        return now ? now.p.v.currentTime : 0;
      },
      get left() {
        return now ? now.p.v.duration - now.p.v.currentTime : 0;
      },
      get moving() {
        return !!now && running;
      },
      get stuck() {
        return !!now?.p.stuck;
      },
      load,
      has: (n) => !!has[n],
      // a still picture to stand in until a clip is here. Whatever was on before it goes dark at once.
      async poster(url) {
        const id = ++posterFor;
        if (now) {
          now.p.v.pause();
          now = null;
          queue = [];
        }
        blank = true;
        const b = await siteFetch(url).then((r) => r.blob()).then((x) => createImageBitmap(x, { colorSpaceConversion: "none" })).catch(() => null);
        if (!b || dead) return false;
        if (id !== posterFor) {
          b.close();
          return false;
        }
        if (tex) gl.deleteTexture(tex);
        tex = imageTexture(G, b, { mips: false });
        w = b.width;
        h = b.height;
        size = "";
        lift = 1;
        blank = false;
        b.close();
        return true;
      },
      // show a clip's first frame and hold it
      cue(name) {
        const c = has[name];
        if (!c) return false;
        if (now) now.p.v.pause();
        now = { name, loop: false, c, p: c.a, held: true };
        c.a.fresh = true;
        return true;
      },
      play(...names) {
        queue = names;
        self.next();
      },
      next() {
        while (queue.length) {
          if (start(queue[0])) {
            queue.shift();
            return true;
          }
          load(clean(queue[0]));
          return false;
        }
        return false;
      },
      run(on) {
        if (on === running) return;
        running = on;
        if (!now || now.held) return;
        if (on) go(now.p);
        else now.p.v.pause();
      },
      // once a frame: change clips in time, and take the newest picture. True if there was one.
      tick() {
        if (dead) return false;
        if (!now) {
          if (queue.length) self.next();
          if (!now) return false;
        }
        const { v } = now.p, left = v.duration - v.currentTime;
        if (!now.held && running && (v.ended || left < 0.045)) {
          if (now.loop) {
            const c = now.c, o = now.p === c.a ? c.b : c.a;
            if (o.seen && o.v.readyState >= 2) {
              const was = now.p;
              o.fresh = true;
              now.p = o;
              go(o);
              setTimeout(() => {
                was.v.pause();
                was.v.currentTime = 0;
              }, 80);
            } else if (v.ended) {
              v.currentTime = 0;
              go(now.p);
            }
          } else if (queue.length) self.next();
        }
        return take(now.p);
      },
      lose() {
        dead = true;
        for (const n in has) {
          const c = has[n];
          for (const p of [c.a, c.b]) if (p) {
            p.v.pause();
            p.v.removeAttribute("src");
            p.v.load();
          }
          URL.revokeObjectURL(c.url);
        }
      }
    };
    return self;
  }
  var LIFT;
  var init_film = __esm({
    "source:src\\js\\gl\\film.js"() {
      init_mini();
      LIFT = 1 / 0.65;
    }
  });

  // source:src\js\gl\stones.js
  function turned(id, flip, { roll = 0, pitch = 0, yaw = 0 } = {}) {
    const [r, p, y2] = POSE[id];
    return qMul(qAxis(0, 0, 1, r + roll + (flip ? Math.PI : 0)), qMul(qAxis(1, 0, 0, p + pitch), qAxis(0, 1, 0, y2 + yaw)));
  }
  var IDS, POSE, HERO, HERO_SMALL;
  var init_stones = __esm({
    "source:src\\js\\gl\\stones.js"() {
      init_mini();
      IDS = ["capital-eleven", "reverse-shark-tank", "b-plan", "ui-ux-arena", "maze-of-markets", "fault-lines", "workshop", "ad-venture", "intelligent-investor"];
      POSE = {
        "capital-eleven": [-0.24, 0.22, 0.5],
        "b-plan": [0.16, 0.22, 0.62],
        "reverse-shark-tank": [-0.2, 0.2, 0.95],
        "ui-ux-arena": [0.1, 0.34, 0.5],
        "maze-of-markets": [-0.22, 0.52, 1.15],
        "fault-lines": [0.3, 0.16, 0.2],
        workshop: [-0.1, 0.2, 0.36],
        "ad-venture": [0.14, 0.24, 0.18],
        "intelligent-investor": [0.2, 0.3, 0.62]
      };
      HERO = [
        { id: "capital-eleven", x: 0.96, y: 0.9, s: 0.56, z: 0.12, roll: -0.37, yaw: -0.3 }
      ];
      HERO_SMALL = [
        { id: "capital-eleven", x: 0.5, y: 0.6, film: { tall: [0.4605, 0.607], wide: [0.1875, 0.725] }, s: 0.034, z: 0, roll: -0.2, yaw: 0.2 }
      ];
    }
  });

  // source:src\js\gl\stage.js
  var stage_exports = {};
  __export(stage_exports, {
    createStage: () => createStage
  });
  async function createStage(canvas2, { small = false, still = false, intro = true, first = () => false, seen: seen2 = {} } = {}) {
    let W = document.documentElement.clientWidth || 1280, H = canvas2.clientHeight || innerHeight || 720, scale = 1, quality = 1;
    const handheld = matchMedia("(hover: none)").matches, budget = () => small ? 133e4 : handheld ? 13e5 : 2e6;
    function pickScale() {
      return Math.min(devicePixelRatio || 1, 2, Math.sqrt(budget() / (W * H))) * quality;
    }
    scale = pickScale();
    canvas2.width = Math.round(W * scale);
    canvas2.height = Math.round(H * scale);
    const G = createGL(canvas2, { alpha: false, antialias: true, depth: true, stencil: false });
    if (!G) return null;
    const { gl } = G;
    const perf = new URLSearchParams(location.search).has("perf");
    const flat = createFlat(G);
    const stone = stoneProgram(G, 2);
    const lights2 = createLights(G), stand = createStand(G, { small });
    const kit = createSolid(G, { small }), logo = createLogo3d(G, kit), days = createDays(G, kit);
    const screen = createScreen(G);
    const early = [screen.program, ...flat.first, ...kit.programs, ...logo.first, lights2.program];
    [...early, stone].forEach((p) => p.begin());
    const nap2 = (ms = 8) => new Promise((r) => setTimeout(r, ms));
    const compiled = async (list) => {
      list.forEach((p) => p.begin());
      while (!list.every((p) => p.done)) await nap2();
      for (const p of list) {
        p.finish();
        await nap2(0);
      }
    };
    const bitmap = async (url, opts, sent) => {
      const r = await sent || await siteFetch(url);
      if (!r.ok) throw new Error(`${url} ${r.status}`);
      return createImageBitmap(await r.blob(), { colorSpaceConversion: "none", ...opts });
    };
    const logoArt = bitmap("/summit/assets/hero/logo-2400.webp", { premultiplyAlpha: "premultiply" }, window.es27art);
    const F = "/summit/assets/film/", upright = () => innerWidth / innerHeight <= 0.8, lean = !!navigator.connection?.saveData;
    const reels = {}, city = () => {
      const t = upright() ? "-tall" : "";
      if (!reels[t]) {
        const r = reels[t] = createReel(G, { idea: `${F}idea${t}.mp4`, rise: `${F}rise${t}.mp4`, city: `${F}city${t}.mp4` });
        r.still = `${F}city${t}.webp`;
      }
      return reels[t];
    };
    const ends2 = {}, ending = () => {
      const t = upright() ? "-tall" : "";
      if (!ends2[t]) {
        const r = ends2[t] = createReel(G, { dawn: `${F}dawn${t}.mp4`, day: `${F}day${t}.mp4` });
        r.still = `${F}day${t}.webp`;
        r.first = `${F}dawn${t}.webp`;
      }
      return ends2[t];
    };
    const bring = (r) => {
      if (!r.brought) {
        r.brought = true;
        r.poster(still || noFilm ? r.still : r.first).then(() => {
          dirty = true;
        });
      }
      return r;
    };
    let act = still || lean || !intro ? "city" : "idea", shown = -1, covered = false, noFilm = lean;
    if (act === "idea") city().load("idea").then(() => {
      if (act !== "city") city().load("rise");
    });
    const shapes = {};
    for (const id of IDS) shapes[id] = shape(G, id);
    let cut2 = false;
    let dead = false, aspect = 1, view = [1, 1];
    const A = target(G), C = target(G);
    const LOW = 0.6;
    let logoTex = null, photoTex = null, later2 = false;
    let P = null, lightKeys = null;
    const q = (s) => document.querySelector(s);
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height };
    };
    function measure() {
      W = document.documentElement.clientWidth || 1280;
      H = canvas2.clientHeight || innerHeight || 720;
      aspect = W / H;
      const b = (s) => box(q(s));
      const pin = innerHeight;
      P = {
        pin,
        hero: b(".hero"),
        night: b(".night"),
        l3: b(".lull--3"),
        events: b("#events"),
        speakers: b("#speakers"),
        brands: b("#speakers"),
        venue: b("#venue"),
        register: b("#register"),
        panel: b(".invitation"),
        faq: b("#register"),
        faqTitle: b("#register"),
        faqHead: b("#register-h"),
        end: b("#contact"),
        days: b(".days"),
        endPic: b("#contact"),
        flags: [...document.querySelectorAll(".flag__stone")].map((el) => ({ id: el.dataset.slot, hidden: !el.offsetParent, ...box(el) }))
      };
      const S2 = P.S = Math.max(pin, W / (upright() ? 9 / 16 : 16 / 9)), tall = upright(), hz = tall ? 0.335 : 0.36;
      P.tall = tall;
      P.filmAt = (u, v) => [W / 2 + (u - 0.5) * S2 * (tall ? 9 / 16 : 16 / 9), hz * pin + (v - hz) * S2];
      P.logoY = P.filmAt(0.5, P.signV = tall ? 0.388 : 0.455)[1];
      P.logoW = innerWidth*.65;
      P.shade = [-0.24, 0.075, 0.115].map((k, i) => (P.logoY + k * P.logoW + (i > 1 ? 60 : 0) - hz * pin) / S2 + hz);
      P.bottom = document.documentElement.scrollHeight - innerHeight;
      P.heroRun = Math.max(1, P.hero.h - pin) / HOLD;
      P.nightEnd = P.night.y + (document.documentElement.classList.contains("unlit") ? 0 : P.night.h);
      P.daysRun = Math.max(1, P.days.h - pin);
      P.l3Run = P.l3.h - pin;
      P.endS = small ? Math.min(P.pin * 0.8, W * 1.62) : Math.max(P.pin, W * 9 / 16);
      P.endB = P.end.y + P.end.h + 10*H;
      layLights();
    }
    function layLights() {
      const S2 = [];
      const add = (y2, x, I2, t, c = 0.04, s = 0, R = 1) => S2.push({ y: y2, x, I: I2, t, c, s, R });
      add(P.hero.y, 0.5, 0.8, [0.3, 0.02, 0.15], 0, 0, 1.12);
      add(P.hero.y + P.heroRun * 0.45, 0.5, 0.8, [0.3, 0.02, 0.15], 0, 0, 1.12);
      add(P.days.y - 0.6 * H, small ? 0.5 : 0.2, 0.1, RUBY, 0.01, 0, 1.1);
      add(P.days.y, small ? 0.5 : 0.7, 0.16, MAROON, 0, 0, 1.3);
      add(P.days.y + P.daysRun, small ? 0.5 : 0.7, 0.16, MAROON, 0, 0, 1.3);
      add(P.speakers.y, small ? 0.5 : 0.92, small ? 0.03 : 0.12, RUBY, 0.01, 0, 1);
      add(P.brands.y, 0.3, 0, MAROON, 0, 0, 1.5);
      add(P.venue.y, 0.6, 0, MAROON, 0);
      add(P.l3.y - 0.7 * H, 0.5, 0, MAROON, 0, 0, 1.4);
      add(P.l3.y + P.l3Run, 0.5, 0, MAROON, 0, 0, 1.4);
      add(P.register.y, small ? 0.5 : 0.7, 0.08, MAROON, 0.01, 0, 1.4);
      add(P.faq.y, 0.2, 0.06, MAROON, 0, 0, 1);
      add(P.end.y, 0.5, 0.2, MAROON, 0.01, 0, 1.3);
      S2.sort((a, b) => a.y - b.y);
      lightKeys = S2;
    }
    function setLights(y2) {
      let i = 0;
      while (i < lightKeys.length - 2 && lightKeys[i + 1].y < y2) i++;
      const a = lightKeys[i], b = lightKeys[i + 1], t = smooth(y2, a.y, b.y), m = (k) => mix2(a[k], b[k], t), L = lights2.L;
      L.uView = [W, H];
      L.uDPR = scale;
      L.uPool = [m("x") * W, (y2 < P.hero.y + P.heroRun * 0.6 ? 0.4 : 0.55) * H];
      L.uPoolR = 0.55 * H * m("R");
      const house = sweeping ? 0.34 * smooth(sweepT, 0, 0.9) + 0.66 * smooth(sweepT, OUT - 0.05, OUT + 0.35) : 1;
      L.uPoolI = m("I") * house;
      L.uCeil = m("c") * house;
      L.uShaft = m("s");
      L.uTint = [0, 1, 2].map((k) => mix2(a.t[k], b.t[k], t));
    }
    let rise = [];
    function resize() {
      measure();
      scale = pickScale();
      const w = Math.round(W * scale), h = Math.round(H * scale);
      if (canvas2.width !== w || canvas2.height !== h) {
        canvas2.width = w;
        canvas2.height = h;
      }
      view = [w, h];
      A.size(w, h);
      C.size(Math.round(w * LOW), Math.round(h * LOW));
      dirty = true;
    }
    const near = 0.02, far = 24;
    const VP0 = new Float32Array(16), VPY = new Float32Array(16), VPM = new Float32Array(16), VPS = new Float32Array(16), rot = new Float32Array(9), turn = [0, 1];
    function putStone(o) {
      const S2 = shapes[o.id], k = 1 - (o.z || 0), sc = o.raw || o.size * k;
      const pos = o.pos || [(o.x - W / 2) / H * k, (H / 2 - o.y) / H * k, (o.z || 0) * D];
      qMat3(rot, o.q);
      const e = [-pos[0], -pos[1], D - pos[2]];
      const cam = [0, 1, 2].map((a) => (rot[a * 3] * e[0] + rot[a * 3 + 1] * e[1] + rot[a * 3 + 2] * e[2]) / sc);
      const px = Math.max(0.05, D - pos[2]) / D / (H * scale * (o.res || 1)) / sc;
      const open = o.open || 0;
      stone.set({
        uPl: S2.planes,
        uNP: S2.np,
        uRot: rot,
        uPos: pos,
        uScale: sc,
        uCamL: cam,
        uIor: o.ior || 1.55,
        uLod: o.lod ?? 0.6,
        uPx: px,
        uBevel: Math.max(46e-4 / Math.max(1, sc * 1.4), px * 1.1),
        uBackZ: Math.min(-0.25, pos[2] - 0.35 * sc),
        uLight: (o.light ?? 1) * 1.3,
        uTurn: turn,
        uAlpha: 1,
        uGrade: 1,
        uGold: o.gold || 0,
        uTone: o.tone || 1,
        uAbs: o.abs || ABSORB.clear,
        uPortal: open
      });
      gl.bindVertexArray(S2.va);
      gl.drawArrays(gl.TRIANGLES, 0, S2.count);
    }
    function drawStones(list, crop) {
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      stone.use({ uA: A.tex, uB: photoTex || A.tex, uCrop: crop || [1, 1, 0, 0], uVP: VP0 });
      for (const o of list) if (o.raw || o.size > 4e-3) putStone(o);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
    }
    const OPEN = logo.times.end, OUT = logo.times.slam + 0.06, FROM = 0.18;
    let cityIn = 0;
    const grown = (i) => {
      if (!sweeping) return 1;
      const t = clamp4((sweepT - OUT - i * 0.022) / 1.35);
      return t >= 1 ? 1 : 1 - Math.pow(2, -9 * t);
    };
    let flyPower = 9;
    let hero = small ? HERO_SMALL : HERO;
    function flyPose(p) {
      const h = hero[0], e = io(lin2(p, 0, 0.3)), g = lin2(p, 0.28, 0.62), g2 = g * g * (1.6 - 0.6 * g);
      const [hx, hy] = h.film ? P.filmAt(...P.tall ? h.film.tall : h.film.wide) : [h.x * W, h.y * P.pin], s0 = h.s * ((h.film ? P.S : P.pin) / H), s1 = small ? 0.72 : 0.95;
      const sc = mix2(s0 * (1 - h.z), s1, e) * Math.pow(flyPower, g2);
      const x = mix2((hx / W - 0.5) * aspect * (1 - h.z), 0, e), y2 = mix2((0.5 - hy / H) * (1 - h.z), (0.5 - 0.45 * (P.pin / H)) * (1 - g2), e);
      const z = Math.min(mix2(h.z * D, 0, e), D - 0.32 - sc * 0.4);
      return { id: h.id, raw: sc, pos: [x, y2, z], q: turned(h.id, false, { roll: mix2(h.roll, 0.02 + 0.1 * g, e), yaw: h.yaw + e * 0.75 + g * 0.35, pitch: -0.1 * e }) };
    }
    function covers(o) {
      const S2 = shapes[o.id], m = qMat3(new Float32Array(9), o.q);
      const loc = (v) => [0, 1, 2].map((a) => m[a * 3] * v[0] + m[a * 3 + 1] * v[1] + m[a * 3 + 2] * v[2]);
      const eye = loc([-o.pos[0], -o.pos[1], D - o.pos[2]]).map((v) => v / o.raw);
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1]]) {
        const d = loc([sx * aspect * 0.515, sy * 0.515, -D]);
        let a = 0, b = 1e9;
        for (let i = 0; i < S2.np; i++) {
          const n = S2.planes.subarray(i * 4, i * 4 + 4), den = n[0] * d[0] + n[1] * d[1] + n[2] * d[2], c = n[3] - (n[0] * eye[0] + n[1] * eye[1] + n[2] * eye[2]);
          if (Math.abs(den) < 1e-9) {
            if (c < 0) return false;
          } else if (den > 0) b = Math.min(b, c / den);
          else a = Math.max(a, c / den);
        }
        if (a >= b || a <= 0) return false;
      }
      return true;
    }
    function tuneFly() {
      for (flyPower = 5; flyPower < 60; flyPower *= 1.15) if (covers(flyPose(0.6)) && covers(flyPose(0.575))) break;
    }
    const coverCrop = () => openCrop(aspect, isTall(aspect));
    const quad = new Float32Array((PCOL + 1) * 2 * 3);
    const project = (m, v) => {
      const w = m[3] * v[0] + m[7] * v[1] + m[11] * v[2] + m[15];
      return [(m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12]) / w, (m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13]) / w, w];
    };
    function photoAt(up) {
      for (let c = 0; c <= PCOL; c++) for (let r = 0; r < 2; r++) quad.set([c / PCOL * 2 - 1, (r ? -1 : 1) + up * 2, 1], (c * 2 + r) * 3);
      return quad;
    }
    const spun = {}, warm = Object.fromEntries(IDS.map((id) => [id, 0]));
    let warmTo = "";
    const spinOf = (id) => {
      if (!(id in spun)) return 0;
      const t = spun[id] / 1.5;
      if (t >= 1) {
        delete spun[id];
        return 0;
      }
      return Math.PI * 2 * (1 - Math.pow(1 - t, 4));
    };
    const glow = Object.fromEntries(IDS.map((id) => [id, 1])), glowTo = { ...glow };
    let arrived = 0, veiled = false, time = 0, dirty = true, lastY = -1, ptr = 0, ptrTo = 0, ptrY = 0, ptrYTo = 0, held = false, sweepT = 0, rush = 1, sweeping = !still && intro, vel = 0, ready = 0, moving = 0;
    const out = { heroText: 1, landed: -1, panel: false };
    function showOf(show, at, run, y2) {
      const top = at.y - y2, foot = at.y + at.h - y2;
      if (top > H || foot < 0) return null;
      const px = (v) => (H - v) * scale, soft = 0.3 * H;
      return { show, k: (y2 - at.y) / run, foot, g: 0, veil: [px(foot), px(foot - soft), px(top + soft), px(top)] };
    }
    function state(y2) {
      const s = { y: y2, stones: [], fly: null };
      s.p = lin2(y2, P.hero.y, P.hero.y + P.heroRun);
      const past = !later2 || !photoTex;
      if (past) s.p = Math.min(s.p, 0.31);
      s.logo = false && y2 < P.hero.y + P.hero.h;
      s.photo = false;
      if (s.logo) {
        const e = io(lin2(s.p, 0, 0.3)), up = Math.max(0, y2 - P.hero.y - P.heroRun);
        hero.forEach((h, i) => {
          if (!i || e >= 1) return;
          const sway = still ? 0 : 6 / H * (1 - e), dx = Math.sin(time * 0.42 + i * 2.1) * sway, dy = Math.cos(time * 0.35 + i * 1.3) * sway;
          const g = grown(i);
          const push = (1 + e * e * 4.2) * g, x = (0.5 + (h.x - 0.5) * push) * W + dx * H, yy = (0.45 + (h.y - 0.45) * push) * P.pin + dy * H - up;
          if (g > 0.01) s.stones.push({ id: h.id, x, y: yy, size: h.s * (P.pin / H) * (1 + e * 1.6) * (0.25 + 0.75 * g), z: h.z, q: turned(h.id, shapes[h.id].flip, { roll: h.roll, yaw: h.yaw + Math.sin(time * 0.21 + i) * 0.05 + e * 0.6 - (1 - g) * 4.2, pitch: (1 - g) * 2.4 }), light: 1.9 + (1 - g) * 1.4 });
        });
        const f = flyPose(s.p);
        f.light = mix2(small ? 1.5 : 2.1, 1, e);
        if (s.p < 0.31) f.pos[1] += (Math.cos(time * 0.35) * (4 / H) * (still ? 0 : 1) + up / H) * (1 - e) + up / H * e;
        f.open = lin2(s.p, 0.32, 0.56);
        f.ior = mix2(1.55, 1, smooth(s.p, 0.46, 0.62));
        const a = 1 - lin2(s.p, 0.3, 0.6);
        f.abs = ABSORB.clear.map((v) => v * a);
        const g0 = grown(0);
        if (g0 < 1) {
          f.raw *= 0.2 + 0.8 * g0;
          f.pos[0] *= g0;
          f.pos[1] = mix2(0.03, f.pos[1], g0);
          f.pos[2] *= g0;
          f.q = qMul(f.q, qAxis(0.3, 1, 0, (g0 - 1) * 3.4));
        }
        if (g0 > 0.01 && (!hero[0].film || s.p > 4e-3)) s.stones.push(f);
        s.fly = s.p > 0.3 ? f : null;
      }
      if (!small) {
        for (const f of P.flags) {
          const yy = f.y + f.h / 2 - y2;
          if (f.hidden || yy < -0.2 * H || yy > 1.2 * H) continue;
          s.stones.push({ id: f.id, x: f.x + f.w / 2, y: yy, size: f.w / H * (1.08 + 0.1 * warm[f.id]), z: 0, q: turned(f.id, shapes[f.id].flip, { yaw: (yy / H - 0.5) * 0.9 + spinOf(f.id) }), light: 2.1 + warm[f.id] * 0.9, gold: warm[f.id], tone: 0.66 });
        }
        const fy = P.faqHead.y + P.faqHead.h - y2;
        if (P.faqTitle && fy > -0.9 * H && y2 + H > P.faq.y) {
          const x = P.faqTitle.x, k = (y2 - P.faq.y) / H;
          s.stones.push({ id: "ui-ux-arena", x: x + 0.13 * H, y: fy + 0.2 * H, size: 0.18, z: 0, light: 2, tone: 0.72, q: turned("ui-ux-arena", false, { yaw: k * 0.4 }) });
          s.stones.push({ id: "fault-lines", x: x + 0.31 * H, y: fy + 0.27 * H - k * 0.03 * H, size: 0.11, z: 0, light: 2, tone: 0.72, q: turned("fault-lines", false, { yaw: k * -0.5, roll: 0.4 }) });
        }
      }
      s.show = stand.ready && (showOf("b", P.l3, P.l3Run, y2));
      s.end = false;
      if (act === "idea") {
        s.logo = false;
        s.fly = null;
        s.stones = [];
      }
      s.days = y2 > P.days.y - H && y2 < P.days.y + P.daysRun + H;
      s.timed = !still && (s.show || s.days || s.end || act === "idea" || s.logo);
      return s;
    }
    function scene(s, dt) {
      const { y: y2 } = s;
      straightCamera(VP0, { x: 0, y: 0, D, fovY: FOV, aspect, near, far });
      setLights(y2);
      if (s.photo) {
        flat.photo(photoTex, photoAt(y2 + H > P.nightEnd ? (y2 + H - P.nightEnd + 3) / H : 0), coverCrop(), 1);
        return;
      }
      if (act === "idea") {
        const r = city(), S2 = Math.max(P.pin, W / (P.tall ? 9 / 16 : 16 / 9)) * scale, w = S2 * (P.tall ? 9 / 16 : 16 / 9);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        if (shown < 0 && r.tex) {
          shown = time;
          covered = first();
        }
        screen.draw(r, view, [view[0] / 2 - w / 2, (P.pin * scale - S2) / 2, w, S2], { k: covered ? 1 : smooth(time - shown, 0, 0.45), flash: r.name === "idea" && r.moving ? Math.pow(1 - lin2(r.left, 0.02, 0.24), 2) : 0 });
        return;
      }
      const cityK = !s.logo || !city().tex ? 0 : act === "city" ? cityIn : act === "rise" ? 1 : city().name === "rise" ? smooth(sweepT, 2.66, 3.1) : 0;
      if (cityK < 1) lights2.draw();
      if (s.logo) {
        {
          const r = city(), up2 = Math.max(0, y2 - P.hero.y - P.heroRun), z = 1.012 + 0.3 * io(lin2(s.p, 0, 0.55)), S2 = P.S * z, w = S2 * (P.tall ? 9 / 16 : 16 / 9), hz = P.tall ? 0.335 : 0.36;
          const rect = [(W / 2 - w / 2 - ptr * 5e-3 * H) * scale, (hz * P.pin - hz * S2 - up2 + ptrY * 25e-4 * H) * scale, w * scale, S2 * scale];
          screen.draw(r, view, rect, { k: cityK, shade: [...P.shade, (P.tall ? 0.62 : 0) * (1 - lin2(s.p, 0.02, 0.3))], town: townNow(s.p), sign: [0.5, P.signV, P.logoW / w / 2, P.logoW / S2 * 0.1138], hush: landed() * (1 - smooth(s.p, 0.02, 0.22)) });
        }
        const up = Math.max(0, y2 - P.hero.y - P.heroRun), e = smooth(s.p, 0.02, 0.46), sway = still ? 0 : 1;
        const home = { x: 0, y: 0.5 - (P.logoY - up) / H, c: P.logoW * 180 / 1600 / H, D, aspect, fov: FOV };
        const settle2 = sweeping ? smooth(sweepT, OUT + 0.3, OPEN) : 1;
        const tilt = [(ptr * 0.3 + Math.sin(time * 0.38) * 0.07 * sway) * settle2 * (1 - e) + e * 0.92, (-ptrY * 0.2 + Math.cos(time * 0.29) * 0.045 * sway) * settle2 * (1 - e) - e * 0.2];
        logo.draw({ t: sweeping ? sweepT : Infinity, home, view, tex: logoTex, turn, tilt, slide: [-e * 1.6, e * 0.35, -e * 2.2], deep: e * 16, run: y2 / H * 2.4, sweep: 9 });
        if (sweeping && sweepT < 0.62) screen.wash(city(), view, Math.pow(1 - lin2(sweepT, FROM, 0.62), 1.8));
      }
      if (s.days) days.draw({ k: (y2 - P.days.y) / P.daysRun, dy: (P.days.y - y2 + clamp4(y2 - P.days.y, 0, P.daysRun)) / H, view, aspect, turn, small, tex: logoTex, time, ptr: [ptr, ptrY] });
      const dawn = s.end ? bring(ending()) : null;
      if (dawn?.tex) {
        const S2 = P.endS * scale, w = S2 * dawn.w / dawn.h;
        screen.draw(dawn, view, [view[0] / 2 - w / 2, (P.endB - y2) * scale - S2, w, S2], { top: small ? 0.3 : 0.24 });
      }
    }
    let litFor = 0;
    const landed = () => sweeping ? smooth(sweepT, logo.times.slam, logo.times.slam + 1.1) : 1;
    function townNow(p) {
      const t = still ? 9 : litFor % 10, k = 1 - smooth(p, 0.02, 0.26);
      return [mix2(0.05, 1.25, 1 - Math.pow(1 - lin2(t, 0, 2.6), 1.7)), 1.15 * smooth(t, 0, 0.25) * (1 - smooth(t, 1.5, 2.6)) * k, (P.tall ? 0.42 : 0.8) * mix2(0.35, 1, k) * Math.max(1e-3, landed()), P.tall ? 0.385 : 0.405];
    }
    function drawShow(o) {
      const { show, k, g } = o;
      if (arrived < 1) dirty = true;
      A.bind(true);
      stand.draw({ show, k, veil: o.veil, fade: arrived * (1 - smooth(g, 0.3, 0.95)), time, aspect, view, ptr: [ptr, ptrY], bar: 76 * scale, lift: show === "b" ? g > 0 ? 1 : lin2(k, 0.86, 1) : 0, still });
      A.resolve();
      toScreen();
    }
    const toScreen = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, view[0], view[1]);
    };
    let lowRes = false;
    function draw(s, dt) {
      if (s.show) {
        drawShow(s.show);
        scene(s, dt);
        flat.copy(A.tex, view, true);
        const { g } = s.show, a = P.panel;
        if (g > 0 && g < 1) stand.grow({ g, view, to: [a.x * scale, (a.y - s.y) * scale, a.w * scale, a.h * scale], cut: CUT * scale });
        return;
      }
      const crystals = cut2 && s.stones.length > 0 && !s.photo;
      const hit = sweeping && s.logo ? sweepT - logo.times.slam : -1, ring = hit > 0 && hit < 0.9 ? [view[0] / 2, view[1] - P.logoY * scale, (0.1 + 1.5 * (1 - Math.pow(1 - hit / 0.9, 2.2))) * view[1], 0.075 * Math.pow(1 - hit / 0.9, 1.8)] : null;
      if (crystals || ring) {
        const smooth4 = s.logo && s.p < 0.5;
        A.bind(smooth4);
        scene(s, dt);
        if (smooth4) A.resolve();
        A.mips();
        toScreen();
        if (ring) flat.ripple(A.tex, view, ring);
        else flat.copy(A.tex, view);
        if (s.fly && moving > 0) {
          lowRes = true;
          C.bind();
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
          drawStones(s.stones.map((o) => ({ ...o, res: LOW })), coverCrop());
          toScreen();
          flat.copy(C.tex, view, true);
        } else {
          lowRes = false;
          drawStones(s.stones, coverCrop());
        }
      } else {
        lowRes = false;
        toScreen();
        scene(s, dt);
      }
    }
    const gaps = [];
    let baseGap = 16.7, slow = 0, idle = 0, drew = false;
    function govern(dt) {
      if (drew && dt < 200) {
        gaps.push(dt);
        if (gaps.length > 90) gaps.shift();
      }
      if (gaps.length === 90 && idle > 400 && quality > 0.55) {
        const a = [...gaps].sort((x, y2) => x - y2);
        baseGap = Math.max(6, a[8]);
        slow = a[68] > Math.max(baseGap * 1.6, 21) ? slow + 1 : 0;
        gaps.length = 0;
        if (slow > 1) {
          slow = 0;
          quality *= 0.84;
          resizeBuffers();
        }
      }
    }
    function resizeBuffers() {
      scale = pickScale();
      const w = Math.round(W * scale), h = Math.round(H * scale);
      canvas2.width = w;
      canvas2.height = h;
      view = [w, h];
      A.size(w, h);
      C.size(Math.round(w * LOW), Math.round(h * LOW));
      dirty = true;
    }
    let meter = null;
    if (perf) {
      const T2 = gl.getExtension("EXT_disjoint_timer_query_webgl2"), el = document.createElement("pre");
      el.style.cssText = "position:fixed;left:8px;top:80px;z-index:999;margin:0;padding:8px;background:#000;color:#fff;font:13px/1.4 system-ui;pointer-events:none";
      document.body.append(el);
      const wait = [], gpu = [], ft = [];
      let last2 = 0;
      meter = {
        open() {
          if (!T2) return;
          const o = gl.createQuery();
          gl.beginQuery(T2.TIME_ELAPSED_EXT, o);
          wait.push(o);
        },
        close() {
          if (T2) gl.endQuery(T2.TIME_ELAPSED_EXT);
        },
        tick(now, dt) {
          ft.push(dt);
          if (ft.length > 240) ft.shift();
          while (wait.length && gl.getQueryParameter(wait[0], gl.QUERY_RESULT_AVAILABLE)) {
            const o = wait.shift();
            if (!gl.getParameter(T2.GPU_DISJOINT_EXT)) gpu.push(gl.getQueryParameter(o, gl.QUERY_RESULT) / 1e6);
            gl.deleteQuery(o);
            (window.__gpuAll || (window.__gpuAll = [])).push([gpu.at(-1), Math.round(scrollY)]);
            if (gpu.length > 240) gpu.shift();
          }
          window.__gpu = gpu;
          if (now - last2 < 400) return;
          last2 = now;
          const s = (a, k) => {
            const b = [...a].sort((x, y2) => x - y2);
            return (b[Math.min(b.length - 1, Math.floor(k * b.length))] || 0).toFixed(1);
          };
          el.textContent = `frame  median ${s(ft, 0.5)}  worst ${s(ft, 1)} ms
GPU    p95 ${s(gpu, 0.95)}  worst ${s(gpu, 1)} ms
${view[0]} x ${view[1]}`;
        }
      };
    }
    A.size(canvas2.width, canvas2.height);
    C.size(Math.round(canvas2.width * LOW), Math.round(canvas2.height * LOW));
    await Promise.all([compiled(early), logoArt.then((b) => {
      logoTex = imageTexture(G, b);
      b.close();
    })]);
    resize();
    tuneFly();
    [...flat.later, ...stand.programs].forEach((p) => p.begin());
    if (act === "idea") city().poster(`${F}idea${P.tall ? "-tall" : ""}.webp`);
    else if (still) standIn();
    async function finish() {
      await compiled([stone]);
      if (dead) return;
      A.bind(true);
      gl.clearColor(0, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      A.resolve();
      A.mips();
      C.bind();
      gl.clear(gl.COLOR_BUFFER_BIT);
      straightCamera(VP0, { x: 0, y: 0, D, fovY: FOV, aspect, near, far });
      flat.ripple(A.tex, [C.w, C.h], [0, 0, 1, 0]);
      drawStones(IDS.map((id) => ({ id, x: W / 2, y: H / 2, size: 0.1, q: [0, 0, 0, 1] })));
      toScreen();
      gl.flush();
      cut2 = true;
      dirty = true;
      const [pic] = await Promise.all([
        // the opening film has the line to itself until it is in, or until nobody is waiting for it any more
        Promise.resolve(window.es27clip?.got).catch(() => {
        }).then(() => bitmap(small ? "/summit/assets/photos/open-1280.webp" : "/summit/assets/photos/open-1920.webp", { premultiplyAlpha: "none" })),
        compiled(flat.later)
      ]);
      if (dead) return;
      const upload = async (src) => {
        const tex = gl.createTexture(), w = src.width, h = src.height, levels = Math.min(7, 1 + Math.floor(Math.log2(Math.max(w, h)))), N2 = Math.ceil(h / 171);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, w, h);
        for (let i = 0; i < N2; i++) {
          const y0 = Math.floor(i * h / N2), y1 = Math.floor((i + 1) * h / N2), part = await createImageBitmap(src, 0, y0, w, y1 - y0, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
          await calm();
          if (dead) return null;
          gl.bindTexture(gl.TEXTURE_2D, tex);
          gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
          gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y0, gl.RGBA, gl.UNSIGNED_BYTE, part);
          part.close();
        }
        await calm();
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.generateMipmap(gl.TEXTURE_2D);
        for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        if (G.aniso) gl.texParameterf(gl.TEXTURE_2D, G.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
        src.close();
        return tex;
      };
      const pt = await upload(pic);
      if (dead) return;
      photoTex = pt;
      later2 = true;
      dirty = true;
      seen2.ready?.();
      measure();
      for (const y2 of [P.hero.y + P.heroRun * 0.45]) {
        await calm();
        if (dead) return;
        const s = state(y2);
        A.bind();
        scene(s, 0);
        A.mips();
        C.bind();
        gl.clear(gl.COLOR_BUFFER_BIT);
        if (s.stones.length) drawStones(s.stones, coverCrop());
        gl.flush();
      }
      toScreen();
      dirty = true;
    }
    async function hall() {
      try {
        await compiled(stand.programs);
        await loadStand(G, stand, { tall: P.tall, logo: logoTex, calm });
        for (const y2 of [P.l3.y + P.l3Run]) {
          await calm();
          if (dead) return;
          drawShow(state(y2).show);
          stand.grow({ g: 0.5, view, to: [0, 0, 9, 9], cut: 1 });
          gl.flush();
        }
        dirty = true;
      } catch (e) {
        if (dead) return;
        console.error(e);
        seen2.nohall?.();
      }
    }
    let calmers = [];
    const calm = () => new Promise((r) => calmers.push(r));
    function standIn() {
      const r = city();
      if (r.shows !== r.still) {
        r.shows = r.still;
        r.poster(r.still).then(() => {
          dirty = true;
        });
      }
      cityIn = 1;
    }
    let askedAt = 0;
    const root3 = document.documentElement;
    function direct(s, step) {
      const r = city(), now = performance.now();
      if (!askedAt) askedAt = now;
      if (act === "idea") {
        time += step;
        if (r.name !== "idea" && r.has("idea")) r.play("idea");
        const playing = r.name === "idea";
        if (playing && r.time > 0.2) root3.classList.add("begun");
        if (rush > 1 || s.p > 0.02 || (playing ? r.left < 0.03 || r.stuck : now - askedAt > 2600)) {
          act = "fly";
          sweepT = Math.max(sweepT, FROM);
          r.cue("rise");
          r.load("city");
        }
      } else if (act === "fly") {
        if (r.name !== "rise") r.cue("rise");
        if (!sweeping || sweepT > logo.times.slam - 0.04) {
          if (r.name === "rise" && sweeping) {
            act = "rise";
            r.play("rise", "city*");
          } else act = "city";
        }
      } else if (!still) {
        if (act === "rise" && r.name !== "rise") {
          act = "city";
          if (r.name) cityIn = 1;
        }
        if (r.stuck) {
          noFilm = true;
          act = "city";
        }
        if (act === "city" && r.name !== "city") {
          if (r.shows !== r.still) {
            r.shows = r.still;
            r.poster(r.still);
          }
          if (!noFilm) {
            r.load("city");
            if (r.has("city") && r.tex) r.play("city*");
          }
        }
        if (act === "city" && cityIn < 1 && r.tex) cityIn = Math.min(1, cityIn + step / 0.7);
        if (act === "city" && cityIn >= 1 && s.logo) litFor += step;
        r.run(!!s.logo);
      }
      if (r.tick() && (s.logo || act === "idea")) dirty = true;
      const off = P.endB - P.endS - s.y - H;
      if (later2 && off < 4 * H) bring(ending());
      if (!still && !noFilm) {
        const dawn = ending();
        if (!dawn.asked && later2 && off < 2 * H) {
          dawn.asked = true;
          dawn.load("dawn").then(() => {
            if (!dawn.begun) dawn.cue("dawn");
            dawn.load("day");
          });
        }
        if (!dawn.begun && dawn.asked && dawn.has("dawn") && s.y + H > P.endB - P.endS * 0.42) {
          dawn.begun = true;
          dawn.play("dawn", "day*");
        }
        if (dawn.stuck) {
          noFilm = true;
          dawn.poster(dawn.still);
        }
        dawn.run(!!s.end);
        if (dawn.tick() && s.end) dirty = true;
      }
    }
    const api = {
      finish,
      hall,
      get hallReady() {
        return stand.ready;
      },
      get film() {
        return { act, city: city(), dawn: ending(), sweepT };
      },
      get live() {
        return ready > 0;
      },
      get P() {
        return P;
      },
      get H() {
        return H;
      },
      // a window can cross from the wide layout to the narrow one, or a tablet can be turned
      resize(narrow2 = small) {
        small = narrow2;
        hero = small ? HERO_SMALL : HERO;
        resize();
        tuneFly();
        const r = city();
        for (const k in reels) if (reels[k] !== r) reels[k].run(false);
        if (still) standIn();
      },
      remeasure() {
        measure();
        dirty = true;
      },
      // the night covers this canvas from edge to edge: there is nothing to draw
      veil(on) {
        veiled = on;
      },
      point(x, y2 = 0.5) {
        ptrTo = clamp4(x * 2 - 1, -1, 1);
        ptrYTo = clamp4(y2 * 2 - 1, -1, 1);
      },
      // for filming: the opening at exactly t seconds
      seek(t) {
        held = true;
        act = t < logo.times.slam ? "fly" : act === "idea" ? "rise" : act;
        sweeping = t < OPEN;
        sweepT = t;
        dirty = true;
        api.frame(performance.now(), 16, 0, 0);
        gl.finish();
      },
      look(t = litFor) {
        litFor = t;
        held = true;
        dirty = true;
        api.frame(performance.now(), 0, scrollY, 0);
        gl.finish();
      },
      // straight to the built logo; the city fades in behind it
      skipOpening() {
        if (!sweeping && act === "city") return;
        const was = act;
        sweeping = false;
        rush = 1;
        act = "city";
        if (was !== "rise") cityIn = 0;
        dirty = true;
      },
      hurry() {
        rush = 4;
      },
      // someone is already on their way down
      touch(id) {
        if (id === warmTo) return;
        warmTo = id;
        dirty = true;
        if (id && !still && !(id in spun)) spun[id] = 0;
      },
      dim(ids) {
        for (const id of IDS) glowTo[id] = ids.includes(id) ? 1 : 0.16;
        dirty = true;
      },
      still(on) {
        still = on;
        if (on) {
          sweeping = false;
          const was = act;
          act = "city";
          if (was === "idea" || !city().tex) standIn();
          cityIn = 1;
          city().run(false);
          for (const k in ends2) ends2[k].run(false);
        }
        dirty = true;
      },
      snap: (y2) => {
        dirty = true;
        api.frame(performance.now(), 16, y2, 0);
      },
      frame(now, dt, y2, v) {
        if (dead) return;
        const moved2 = Math.abs(y2 - lastY) > 0.05;
        idle = moved2 ? 0 : idle + dt;
        moving = moved2 ? 6 : moving - 1;
        govern(dt);
        drew = false;
        const step = Math.min(dt, 50) / 1e3;
        vel = mix2(vel, clamp4(v, -1.5, 1.5), 1 - Math.pow(1e-3, step));
        if (Math.abs(vel) < 2e-3) vel = 0;
        const pPrev = ptr + ptrY, follow = 1 - Math.pow(0.02, step);
        ptr = mix2(ptr, still ? 0 : ptrTo, follow);
        ptrY = mix2(ptrY, still ? 0 : ptrYTo, follow);
        const a = ptr * 0.14;
        turn[0] = Math.sin(a);
        turn[1] = Math.cos(a);
        let anim = vel !== 0;
        for (const id of IDS) if (Math.abs(glow[id] - glowTo[id]) > 4e-3) {
          glow[id] = mix2(glow[id], glowTo[id], still ? 1 : 1 - Math.pow(5e-4, step));
          anim = true;
        }
        for (const id in spun) {
          spun[id] += step;
          anim = true;
        }
        for (const id of IDS) {
          const to = id === warmTo ? 1 : 0;
          if (Math.abs(warm[id] - to) > 4e-3) {
            warm[id] = mix2(warm[id], to, still ? 1 : 1 - Math.pow(2e-3, step));
            anim = true;
          }
        }
        let s = state(y2);
        const was = act;
        direct(s, step, dt);
        if (was === "idea" && act !== was) s = state(y2);
        if (sweeping && !held && act !== "idea") {
          if (s.p > 0.02) rush = 4;
          sweepT += step * rush;
          if (sweepT > OPEN) sweeping = false;
          anim = true;
        }
        if (s.timed) time += step;
        if (s.show && arrived < 1) arrived = still ? 1 : Math.min(1, arrived + step / 0.6);
        const near2 = s.stones.length && Math.abs(ptr + ptrY - pPrev) > 6e-4;
        if (calmers.length && (!moved2 || !ready)) {
          const r = calmers.shift();
          r();
        }
        if (veiled) dirty = true;
        else if (dirty || moved2 || s.timed || anim || near2 || lowRes && moving <= 0) {
          meter?.open();
          draw(s, dt);
          meter?.close();
          drew = true;
          dirty = false;
          lastY = y2;
          if (act !== "idea" || shown >= 0 || now - askedAt > 1500) ready++;
        }
        meter?.tick(now, dt);
        const open = act !== "idea" && (!sweeping || sweepT > logo.times.page);
        if (open && !out.open) {
          out.open = true;
          seen2.open?.();
        }
        const heroText = 1 - lin2(s.p, 0, 0.1);
        if (heroText !== out.heroText) seen2.hero?.(out.heroText = heroText);
        const day2 = s.days ? days.day((y2 - P.days.y) / P.daysRun) : -1;
        if (day2 !== out.day) seen2.day?.(out.day = day2);
        let bits = 0;
        rise.forEach((at, i) => {
          if (y2 > at) bits |= 1 << i;
        });
        if (bits !== out.landed) seen2.landed?.(out.landed = bits, IDS);
        const say2 = s.show?.show === "b" ? smooth(s.show.k, 0.27, 0.37) * (1 - smooth(s.show.k, 0.52, 0.62)) : 0;
        if (say2 !== out.say) seen2.say?.(out.say = say2);
        const cap2 = s.show?.show === "a" ? smooth(s.show.k, 0.26, 0.36) * (1 - smooth(s.show.k, 0.9, 0.96)) : 0;
        if (cap2 !== out.cap) seen2.cap?.(out.cap = cap2);
        const waiting = stand.ready && y2 > P.l3.y - H && y2 < P.l3.y + P.l3Run + 0.63 * H;
        if (waiting !== out.panel) seen2.panel?.(out.panel = waiting);
      },
      lose() {
        dead = true;
        for (const k in reels) reels[k].lose();
        for (const k in ends2) ends2[k].lose();
        calmers.forEach((r) => r());
        calmers = [];
      }
    };
    document.addEventListener("focusin", ({ target: t }) => {
      const at = t.matches(":focus-visible") && t.closest(".flag, [data-stone-link]");
      api.touch(at ? at.dataset.stoneLink || at.id : "");
    });
    document.addEventListener("focusout", () => api.touch(""));
    return api;
  }
  var FOV, D, CUT, HOLD, io, MAROON, RUBY;
  var init_stage = __esm({
    "source:src\\js\\gl\\stage.js"() {
      init_mini();
      init_crystal();
      init_lights();
      init_stand();
      init_stand_load();
      init_flat();
      init_solid();
      init_logo3d();
      init_days();
      init_film();
      init_stones();
      init_night_frame();
      FOV = Math.PI / 6;
      D = 0.5 / Math.tan(FOV / 2);
      CUT = 28;
      HOLD = 0.68;
      io = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      MAROON = [0.353, 0.043, 0.192];
      RUBY = [0.765, 0.05, 0.345];
    }
  });

  // source:src\js\night.js
  init_night_frame();
  function initNight(el, { small = false, dark: dark2 }) {
    let cv = el.querySelector("[data-night-gl]");
    const pin = cv.parentElement;
    const words = el.querySelector(".say"), title = el.querySelector(".say__title"), who = el.querySelector(".night__who");
    const beats = [...el.querySelectorAll("[data-beat]")].map((n) => {
      const [from, to] = n.dataset.beat.split(" ").map(Number);
      return { n, from, to, on: false };
    });
    let begin = null, scene = null, wanted = false, gone = false, top = 0, unit = 1, tall = false, H = 1, p = 0, t0 = 0, on = false, lean = 0, leanTo = 0, waiting = [], shownK = -1, liftY = -1, foot = 0, box = null;
    function measure(shape2 = false) {
      {
        const w = pin.offsetWidth || 1, h = pin.offsetHeight || 1;
        box = [(who.offsetLeft + who.offsetWidth / 2) / w, 1 - (who.offsetTop + who.offsetHeight / 2) / h, (who.offsetWidth / 2 + 170) / w, (who.offsetHeight / 2 + 80) / h];
      }
      const r = el.getBoundingClientRect();
      H = pin.offsetHeight;
      top = r.top + scrollY + 1.1*H;   // and .85*H at the end, held over the first day
      unit = Math.max(1, (r.height - 2.95*H) / LAST);
      if (shape2 && scene) turned2(scene);
    }
    function turned2(old) {
      if (isTall(cv.clientWidth / cv.clientHeight) === tall) return false;
      show(false);
      const c = cv.cloneNode();
      scene = null;
      wanted = false;
      cv.replaceWith(c);
      cv = c;
      old.lose();
      listen();
      load();
      return true;
    }
    const show = (k) => {
      if (k !== on) {
        on = k;
        cv.classList.toggle("is-on", k);
      }
    };
    const calm = (wait = 260) => new Promise((r) => waiting.push({ r, at: performance.now(), wait }));
    async function load() {
      if (wanted || gone) return;
      wanted = true;
      try {
        const { createNight: createNight2 } = await Promise.resolve().then(() => (init_night(), night_exports));
        if (gone) return;
        const mine = cv;
        tall = isTall(cv.clientWidth / cv.clientHeight);
        const s = await createNight2(cv, { tall, small, calm });
        if (gone || mine !== cv) {
          s?.lose();
          return;
        }
        if (!s) {
          gone = true;
          dark2();
          return;
        }
        tryOut(s, mine);
      } catch (e) {
        console.error(e);
        if (!gone) {
          gone = true;
          dark2();
        }
      }
    }
    async function tryOut(s, mine) {
      try {
        if (!document.documentElement.classList.contains("chapter-open")) await new Promise((r) => {
          begin = r;
        });
        await s.warm();
        if (gone || mine !== cv) {
          s.lose();
          return;
        }
        for (let i = 0; i < 5; i++) {
          let c = 99;
          for (let j = 0; j < 4 && c > 9; j++) {
            await calm();
            if (gone || mine !== cv) {
              s.lose();
              return;
            }
            c = Math.min(c, await s.cost(j % 2 ? 6.2 : 9.9));
          }
          (s.tried || (s.tried = [])).push(+c.toFixed(1));
          if (c <= 10 || !s.ease()) break;
        }
        if (!turned2(s)) scene = s;
      } catch (e) {
        console.error(e);
        if (!gone) {
          gone = true;
          dark2();
        }
      }
    }
    const listen = () => {
      const c = cv;
      c.addEventListener("webglcontextlost", (e) => {
        e.preventDefault();
        if (!gone && c === cv) {
          gone = true;
          scene = null;
          show(false);
          dark2();
        }
      });
    };
    listen();
    el.addEventListener("focusin", (e) => {
      const b = beats.find((q) => q.n.contains(e.target));
      if (b && !b.on && el.querySelector(".is-on, .night__gl.is-on")) jump(top + (b.from + Math.min(0.6, (b.to - b.from) * 0.5)) * unit);
    });
    const gaps = [], rests = [];
    let bad = 0, rest = 17, drops = 0;
    function resting(dt) {
      rests.push(dt);
      if (rests.length > 40) {
        rests.sort((x, y2) => x - y2);
        rest = Math.max(6, Math.min(34, rests[20]));
        rests.length = 0;
      }
    }
    function govern(dt) {
      if (dt < 250) gaps.push(dt);
      if (gaps.length < 30) return;
      const a = gaps.splice(0).sort((x, y2) => x - y2), slow = a[20] / rest;
      bad = slow > 1.35 ? bad + 1 : 0;
      if (bad > (drops ? 3 : 1) && scene.ease()) {
        bad = 0;
        drops++;
      }
    }
    measure();
    let y0 = -1, still = 0;
    return {
      load,
      measure,
      get scene() {
        return scene;
      },
      get p() {
        return p;
      },
      get unit() {
        return unit;
      },
      point(x) {
        leanTo = clamp2(x * 2 - 1, -1, 1);
      },
      // returns true while the picture covers the whole screen
      frame(t, dt, y2, day2, covered) {
        if (Math.abs(y2 - y0) < 0.5) still += dt;
        else still = 0;
        y0 = y2;
        if (begin && (y2 > top - 4 * H || document.documentElement.classList.contains("chapter-open"))) {
          begin();
          begin = null;
        }
        if (waiting.length && (still > 60 || t - waiting[0].at > waiting[0].wait || y2 > top - 2 * H)) waiting.shift().r();
        const at = (y2 - top) / unit, inside = y2 >= top - .62*H && y2 < top + unit * LAST + .84*H;
        const goal = clamp2(at, 0, LAST), far = Math.abs(goal - p) > 1.2 || !on;
        p = far ? goal : p + (goal - p) * (1 - Math.exp(-Math.min(dt, 60) / 70));
        if (Math.abs(goal - p) < 5e-4) p = goal;
        for (const b of beats) {
          const k2 = inside && p >= b.from && p < b.to;
          if (k2 !== b.on) b.n.classList.toggle("is-on", b.on = k2);
        }
        const k = Math.round(clamp2((p - 8.7) / 0.9) * 500) / 500, lift = Math.round(sm2((p - 12.2) / 1.6) * 1000) / 1000;
        if (k !== shownK) {
          shownK = k;
          title.style.setProperty("--k", k);
          title.classList.toggle("is-up", k > 0);
        }
        if (lift !== liftY && inside) {
          liftY = lift;
          words.style.transform = lift ? `translateY(${-lift * 62}svh)` : "";
          words.style.opacity = lift ? 1 - sm2(lift * 1.25) : "";
          words.style.visibility = lift > 0.99 ? "hidden" : "";
        }
        // the still of the hall stands in for the hall only
        const still2 = p > 6.5 ? "none" : "";
        if (pin.style.backgroundImage !== still2) pin.style.backgroundImage = still2;
        if (!scene || !inside) {
          show(false);
          if (!waiting.length) resting(dt);
          return false;
        }
        // the finished numeral stands in front: nothing here can be seen
        if (covered) return true;
        t0 || (t0 = t);
        lean += (leanTo - lean) * (1 - Math.exp(-dt / 300));
        scene.draw(p, (t - t0) / 1e3 + 4, lean, foot, box, day2);
        show(true);
        if (!far) govern(dt);
        return y2 <= top + unit * LAST;
      },
      lose() {
        gone = true;
        scene?.lose();
        scene = null;
        show(false);
        begin?.();
        begin = null;
        waiting.forEach((w) => w.r());
        waiting = [];
      }
    };
  }

const LAST=17,clamp2=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),sm2=v=>{const x=clamp2(v);return x*x*(3-2*x)},jump=top=>scrollTo({top,behavior:'instant'});
const siteFetch=(...args)=>fetch(...args);
const root=document.documentElement, get=s=>document.querySelector(s);
const canvas=get('[data-stage]'),crowd=get('.night'),finale=get('.finale'),say=get('[data-say]');
const days=[...document.querySelectorAll('[data-day]')],stones=[...document.querySelectorAll('[data-stone-link]')];
const narrow=matchMedia('(max-width:999px)');
document.addEventListener('click',e=>{
 const link=e.target.closest('[data-programme]');
 if(!link||!window.summitProgramme)return;
 const row=get('.event-list [data-site="'+link.dataset.programme+'"]');
 if(row){e.preventDefault();window.summitProgramme(row)}
},true);
const five=window.summitFive;
let stage,night,stopped=false,prev=0,y0=0,bounds=[],still=0,down=0,behind=0;
function fallback(error){
 if(stopped)return;
 stopped=true;
 root.classList.remove('gl','live','told','landing');dispatchEvent(new Event('summit:layout'));
 crowd.style.opacity='';say.removeAttribute('style');canvas.style.display='none';
 five.frame(0,0,0);night?.lose();stage?.lose();
 if(error)console.warn('Static chapters enabled',error);
}
function measure(){
 if(stopped)return;
 stage?.remeasure();night?.measure();
 bounds=[get('.cinema'),finale].map(el=>{
 const box=el.getBoundingClientRect();return [box.top+scrollY,box.bottom+scrollY];
 });
}
// The auditorium's name rides over it on the way there.
let sign;
function nameHall(){
 const {p,view:c}=window.summitFlight||{};
 const k=c&&five.grounded?clamp2((p-.025)/.05)*(1-clamp2((p-.2)/.07)):0;
 if(!sign){if(!k)return;sign=document.createElement('div');sign.className='flight-name';sign.setAttribute('aria-hidden','true');sign.textContent='GP Birla Auditorium';get('.chapters').append(sign)}
 sign.style.opacity=k;
 if(!k)return;
 // over the middle of the roof
 const f=c.z/Math.max(.28,1+c.depth*c.targetY*Math.cos(c.yaw)),X=c.X+c.targetY*Math.sin(c.yaw)*f,Y=c.Y-(c.targetY*Math.cos(c.yaw)*c.slope+(13-c.targetZ)*c.up)*f;
 sign.style.transform='translate('+X.toFixed(1)+'px,'+(Y-24).toFixed(1)+'px) translate(-50%,-100%)';
}
const seen={
 day:n=>days.forEach((li,i)=>li.classList.toggle('is-on',i===n)),
 landed:(bits,ids)=>stones.forEach(a=>a.parentNode.classList.toggle('is-landed',!!(bits&(1<<ids.indexOf(a.dataset.stoneLink))))),
 ready:()=>root.classList.add('told'),
 say:k=>{if(!root.classList.contains('nohall'))say.style.opacity=k},
 nohall:()=>{root.classList.add('nohall');say.removeAttribute('style');measure()}
};
function tick(t){
 if(stopped)return;
 try{
 const y=scrollY,h=innerHeight,dt=Math.min(75,t-prev||16);
 const ease=v=>{const x=clamp2(v);return x*x*(3-2*x)};
 const [start,end]=bounds[1], dateTop=stage.P.days.y;
 // The crystals are the first number. The solid scene takes over only as the
 // camera flies in between them; without them it takes over as the day begins.
 const forming=!root.classList.contains('unlit'),unit=night?.unit||h/2,set=stoneFive=!!night?.scene;
 const dayK=(y-dateTop)/stage.P.daysRun;
 const dissolve=!forming?ease((y-dateTop+.82*h)/(.78*h)):set?ease((dayK-.262)/.034):ease((y-dateTop+.68*unit)/(.6*unit));
 const under=!forming?dissolve:set?ease((dayK-.2)/.03):ease((y-dateTop+.95*unit)/(.2*unit));
 days[0]?.closest('.days').style.setProperty('--come',forming?ease((y-dateTop+.1*unit)/(.3*unit)):1);
 const dates=under*ease((bounds[0][1]-y-.08*h)/(.86*h));
 const hall=ease((y-start+.89*h)/(.95*h))*ease((end-y-.15*h)/(.95*h));
 // once the three crystal numerals have loaded, the days are a journey through them and the solid scene is not needed
 const riding=forming&&night?five.riding:0;
 const opacity=Math.max(riding===1?0:dates,hall);
 canvas.style.opacity=opacity;
 const progress=y/Math.max(1,stage.P.hero.h);
 const photoMix=forming?ease((progress-.6)/.5):1;
 crowd.style.opacity=photoMix*(1-dissolve);

 night?.frame(t,dt,y,dayK,five.cover);
 // the crystals settle into the amber 5; from there the camera goes through it to the 6, and through that to the 7
 if(forming&&night){
 const at=night.p;
 if(at>.5||dayK>-1&&dayK<1)five.load();
 // After the 7 the camera drops to the campus and rises into the event map. The page makes room for
 // that once it can be shown, while the visitor rests somewhere above it.
 still=y===y0?still+dt:0;
 if(five.grounded&&still>90&&y+h<=bounds[0][1]&&!root.classList.contains('landing')){
 root.classList.add('landing');dispatchEvent(new Event('summit:layout'));
 }
 const route=window.summitDescent,path=route?.landing?route:null,to=path?clamp2((y-path.from)/(path.to-path.from)):0;
 down=to===0||Math.abs(to-down)>.3||Math.abs(to-down)<.0002?to:down+(to-down)*(1-Math.exp(-dt/85));
 // on a narrow screen the words would cross the number on their way up
 days[0].closest('.days__pin').style.opacity=path&&narrow.matches?1-ease((down-.03)/.09):'';
 const map=path&&window.venueMap.auditorium();
 if(route&&y>route.end-2*h&&y<route.end+h)five.load();
 if(route&&five.grounded)behind=Math.min(1,behind+dt/700);
 // the campus stays behind the programme and leaves with it, as the flight to the hall begins
 // the auditorium's painter waits underneath until both stand before the same door
 const flight=window.summitFlight||{p:0};
 const leave=route&&y<route.end+4*h?1-ease((flight.p-.34)/.085):0,late=route&&!path&&five.grounded&&y>route.end-.45*h,
 come=late?ease((y-route.end+.45*h)/(.4*h))*ease(behind):path?1:0;
 window.venueMap?.bare(five.grounded?come:0);
 window.summitCovered=five.grounded&&come===1&&leave===1;
 if(late){
 const map=window.venueMap.auditorium();
 five.frame(dt,1,1,come*leave,0,1,{x:route.x,y:route.y+route.end-Math.min(y,route.end+route.over),base:map.base,pose:map.pose,flight:flight.view&&flight});
 }else five.frame(dt,ease((at-15.05)/1.8),dayK,Math.max(1-ease((dayK-.186)/.02),riding)*(path?leave:dayK>1?dates*(route&&five.grounded?ease((route.end-.45*h-y)/(.12*h)):1):1),
 path?0:Math.max(0,y-dateTop-stage.P.daysRun),path&&down>0?down:null,path&&{x:path.x,y:path.y-Math.min(path.over,Math.max(0,y-path.end)),base:map.base,pose:map.pose,flight:flight.view&&flight});
 }else five.frame(dt,0,0);
 nameHall();
 stage.veil(opacity<.001);
 stage.frame(t,dt,y,(y-y0)/h/Math.max(.008,dt/1000)*.12);
 if(stage.live)root.classList.add('live');
 y0=y;prev=t;requestAnimationFrame(tick)
 }catch(error){fallback(error)}
}
async function start(){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||location.protocol==='file:'||!window.WebGL2RenderingContext)return;
 init_stage();
 root.classList.add('gl','chapter-open');
 canvas.addEventListener('webglcontextlost',()=>fallback());
 const timer=setTimeout(()=>{if(!stage)fallback()},16000);
 try{
 const s=await createStage(canvas,{small:narrow.matches,intro:false,seen});
 clearTimeout(timer);
 if(!s||stopped){s?.lose();fallback();return}
 stage=s;s.skipOpening();
 night=initNight(crowd,{small:narrow.matches,dark:()=>{root.classList.add('unlit');night=null;measure()}});
 measure();requestAnimationFrame(tick);
 const ro=new ResizeObserver(()=>measure());
 for(const el of document.querySelectorAll('.cinema,.section,#register,#seats,#hero'))ro.observe(el);
 addEventListener('resize',()=>{if(!stopped){s.resize(narrow.matches);night?.measure(true);measure()}});
 addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){s.point(e.clientX/innerWidth,e.clientY/innerHeight);night?.point(e.clientX/innerWidth)}},{passive:true});
 document.addEventListener('pointerover',e=>s.touch(e.target.closest('[data-stone-link]')?.dataset.stoneLink||''));
 await s.finish();await night?.load();await s.hall();
 }catch(error){fallback(error)}
}
start().catch(fallback);
})();
