/* GLSL for the grains. Every grain lies on a moving sheet, on the word, or on its way between
   them. Light is worked out from the sheet it lies on, so the folds read as silk or a dune. */

/** Dark magenta space: one soft light, and slow, wide haze with no hard shapes in it. */
export const SPACE = /* glsl */ `
  uniform vec2 uCore;
  uniform float uAspect;
  uniform float uTime;
  uniform vec4 uAir;       // core strength, haze strength, core size, haze size
  uniform float uWide;
  uniform vec4 uQuiet;     // dark for the text: x from, x to, how dark, how much of it applies
  vec3 space(vec2 uv) {
    vec2 p = (uv - uCore) * vec2(uAspect, 1.0);
    vec2 q = p * 2.1 + vec2(uTime * 0.03, 0.0);
    float drift = sin(q.x * 1.3 + 1.2 * sin(q.y * 1.7 + uTime * 0.05)) * 0.5 + sin(q.y * 2.3 - q.x * 0.9 + 1.4 * sin(q.x * 1.1 + 2.0)) * 0.5;
    p.x /= uWide;
    float r = length(p);
    float haze = exp(-pow(r / uAir.w, 1.6)) * (0.62 + 0.30 * drift);
    float core = exp(-pow(r / uAir.z, 1.5));
    vec3 col = vec3(0.0024, 0.0010, 0.0026);
    col += vec3(0.215, 0.006, 0.105) * haze * uAir.y;
    col += vec3(0.95, 0.035, 0.37) * core * uAir.x;
    return col * mix(1.0, mix(uQuiet.z, 1.0, smoothstep(uQuiet.x, uQuiet.y, uv.x)), uQuiet.w);
  }
`;

const PLACE = /* glsl */ `
  attribute vec3 aNormal;
  attribute vec4 aSeat;    // place along (0..1), place across (0..1), ribbon, face (-1 loose, 0 front, 1 outline, 2 wall)
  attribute vec4 aRand;
  uniform float uClock;    // distance the wind has blown
  uniform float uSettled;  // uClock when the gust began
  uniform float uFlap;     // time for folds and glitter
  uniform float uBuild;    // seconds since the start
  uniform float uGust;     // seconds since the gust, negative before it
  uniform float uWordy;
  uniform float uWordSize;
  uniform float uSpread;
  uniform float uNarrow;   // squeezes the opening ribbons into a tall screen
  uniform vec3 uPath[6];

  const float TAU = 6.2831853;
  vec3 unit(vec3 v) { return v / max(length(v), 1e-5); }

  /** Off at a rush, then a long soft landing. */
  float rush(float x) {
    x = clamp(x, 0.0, 1.0);
    float a = x * x * (3.0 - 2.0 * x);
    return 1.0 - pow(1.0 - a, 2.2);
  }
  float wave3(vec3 p) {
    return sin(p.x * 1.7 + 1.3 * sin(p.y * 1.3 + p.z)) * 0.5 + sin(p.y * 2.9 + p.x * 1.1 + 1.7 * sin(p.z * 1.9)) * 0.32 + sin(p.x * 5.3 - p.y * 4.1) * 0.18;
  }

  /** The opening's ribbons: long sheets sweeping from the far left to the near right. */
  vec3 sweep(float u, float v, float k) {
    float a = k * 2.2 + 0.4;
    float t = uClock * 0.05;
    vec3 c = vec3(
      mix(-8.2, 9.0, u) * uNarrow,
      1.35 - k * 2.5 + 1.25 * sin(u * 4.4 + a + t) + 0.4 * sin(u * 9.0 - a - t * 2.0),
      mix(-3.5, 4.6, u) * (1.0 - 0.45 * k) + 1.6 * cos(u * 5.0 + a * 1.4 + t * 0.7) - k * 1.2);
    // Mostly turned to face us, rolling over now and then to show an edge.
    float turn = 0.3 + 0.95 * sin(u * 5.6 + a * 1.7 + t * 1.2);
    vec3 wide = vec3(0.22 * sin(turn * 0.7), cos(turn), sin(turn));
    vec3 up = vec3(0.0, -sin(turn), cos(turn));
    float w = 1.6 + 0.45 * sin(u * 6.0 + a * 2.0);
    float fold = 0.34 * sin(v * 2.6 + u * 13.0 - uClock * 0.16 + a) + 0.15 * sin(v * 6.0 - u * 21.0 - uClock * 0.23);
    return c + wide * v * w + up * fold;
  }

  vec3 pathAt(float s) {
    float x = clamp(s, 0.0, 0.9999) * 5.0;
    int i = int(x);
    float f = x - float(i);
    vec3 b = uPath[i], c = uPath[i + 1];
    vec3 a = i > 0 ? uPath[i - 1] : 2.0 * b - c;
    vec3 d = i < 4 ? uPath[i + 2] : 2.0 * c - b;
    return 0.5 * (2.0 * b + (c - a) * f + (2.0 * a - 5.0 * b + 4.0 * c - d) * f * f + (3.0 * b - a - 3.0 * c + d) * f * f * f);
  }
  /** The one ribbon beside the title. */
  vec3 rest(float u, float v) {
    vec3 c = pathAt(u);
    vec3 along = unit(pathAt(min(u + 0.02, 1.0)) - pathAt(max(u - 0.02, 0.0)));
    vec3 side = unit(vec3(-along.y, along.x, 0.0));
    float turn = 0.5 + 1.15 * sin(u * 5.2 + 0.5 + uFlap * 0.10);
    vec3 wide = side * cos(turn) + vec3(0.0, 0.0, 1.0) * sin(turn);
    vec3 up = cross(along, wide);
    float w = (0.22 + 0.80 * pow(sin(3.14159 * clamp(u * 0.92 + 0.04, 0.0, 1.0)), 0.8)) * (1.0 + 0.2 * sin(u * 11.0));
    float fold = 0.17 * sin(v * 3.4 + u * 15.0 - uFlap * 0.55) + 0.07 * sin(v * 8.0 - u * 26.0 - uFlap * 0.8);
    return c + (wide * v * w + up * fold) * uSpread;
  }

  /** Grains gather in fine lines along the flow, like sand combed by wind. */
  float combed(float v, float u) {
    float n = 9.0;
    v += 0.8 * sin(v * TAU * n + 3.0 * sin(u * 7.0) + aSeat.z) / (TAU * n);
    float m = 31.0;
    v += 0.6 * sin(v * TAU * m + 5.0 * sin(u * 5.0)) / (TAU * m);
    return v * 2.0 - 1.0;
  }

  void place(out vec3 p, out vec3 n, out float scale, out float inWord, out float gone, out float solid) {
    bool member = aSeat.w > -0.5;
    vec3 g = (aRand.xyz - 0.5) * 2.0;
    // Most lie right on the sheet; some lift off it and trail as dust.
    float loose = pow(aRand.w, 7.0);
    float w = member ? rush((uBuild - 0.36 - 0.26 * aSeat.x - 0.10 * aRand.y) / 0.52) : 0.0;
    float front = member ? 0.19 * aSeat.x + 0.045 * wave3(position * 2.2) + 0.04 + 0.11 * aRand.x : 0.12 * aRand.y;
    gone = uGust < 0.0 ? 0.0 : rush((uGust - front) / 0.38);
    vec3 word = position * uWordSize;

    p = word; n = aNormal; scale = 1.0; solid = 1.0;
    if (w < 1.0 && gone < 1.0) {
      float u = fract(aSeat.x * 0.9 + 0.1 * aRand.x + uClock * 0.012);
      float v = combed(aSeat.y, u);
      vec3 a = sweep(u, v, aSeat.z);
      vec3 du = sweep(u + 0.006, v, aSeat.z) - a;
      vec3 dv = sweep(u, v + 0.05, aSeat.z) - a;
      vec3 m = unit(cross(du, dv));
      a += m * g.z * 0.025 + (g * 0.75 + unit(du) * -0.8) * loose;
      // Loose ribbons keep blowing, behind the word.
      a.z -= uWordy * (member ? 0.0 : 5.5);
      float ends = smoothstep(0.0, 0.06, u) * smoothstep(1.0, 0.94, u);
      // Into the letters on a tightening curl.
      vec3 off = a - word;
      float curl = w * 1.3;
      off.xz = mat2(cos(curl), sin(curl), -sin(curl), cos(curl)) * off.xz;
      p = word + off * (1.0 - w);
      p.y += 0.5 * sin(3.14159 * w) * sin(aSeat.x * 9.0 + 1.0) * uWordSize;
      n = unit(mix(m, aNormal, smoothstep(0.55, 0.95, w)) + vec3(0.0, 0.0, 1e-3));
      scale = mix(ends, 1.0, w);
      solid = w;
    }
    inWord = w;
    // A few keep streaming off the finished word.
    if (member && aRand.z > 0.94) {
      float age = fract(aRand.x * 7.0 + uFlap * 0.55);
      float go = w * w * age * (1.0 - gone);
      p += vec3(1.5 * go, 0.35 * go * sin(position.x * 2.0 + uFlap) + 0.25 * go * go, 0.5 * go) * uWordSize;
      scale *= 1.0 - 0.75 * age * w * (1.0 - gone);
      inWord *= 1.0 - smoothstep(0.0, 0.06, go);
    }
    if (gone > 0.0) {
      float t = uClock - uSettled;
      // The ribbon passes right where the last letters stand, so they melt into it. The first ones,
      // with the longest way to go, become its two ends. All of them slide along it as they land.
      float end = step(aRand.z, 0.45);
      float home = member ? 0.42 + (1.0 - aSeat.x) * mix(0.58, -0.42, end) + 0.10 * (aRand.x - 0.5) : aRand.y;
      float u = fract(clamp(home, 0.001, 0.999) + t * 0.006);
      u = clamp(u - 0.16 * (1.0 - gone) * (member ? 1.0 : 0.0), 0.0, 1.0);
      float v = combed(aSeat.w < -0.5 ? aRand.x : fract(aSeat.y + 0.13 * aRand.x), u);
      vec3 b = rest(u, v);
      vec3 du = rest(u + 0.006, v) - b;
      vec3 dv = rest(u, v + 0.05) - b;
      vec3 m = unit(cross(du, dv));
      b += (m * g.z * 0.02 + (g * 0.55 - unit(du) * 0.6) * loose) * uSpread;
      // First along the wind over the letters still standing, then up into the ribbon.
      float lift = sin(3.14159 * gone);
      vec3 q = mix(p, b, vec3(gone, gone * gone, gone));
      float roll = wave3(vec3(position.xy * 0.8 - vec2(uGust * 5.0, 0.0), uGust * 2.0));
      q += vec3(0.25 * roll + 1.5 * (aRand.w - 0.35) * aSeat.x, -0.35 + 0.55 * roll + 1.3 * (aRand.y - 0.5) * aSeat.x, 0.7 + 0.7 * roll) * lift * uWordSize;
      p = q;
      n = unit(mix(n, m, smoothstep(0.1, 0.7, gone)) + vec3(0.0, 0.0, 1e-3));
      scale = mix(scale, smoothstep(0.0, 0.10, u) * smoothstep(1.0, 0.90, u), gone);
      inWord *= 1.0 - smoothstep(0.0, 0.3, gone);
      solid *= 1.0 - gone;
    }
    // The end of a sheet frays instead of stopping.
    scale *= mix(1.0, step(aRand.y, 1.4 - 1.1 * smoothstep(0.8, 1.0, abs(aSeat.y * 2.0 - 1.0))), 1.0 - inWord);
  }
`;

export const CASTER_VERTEX = /* glsl */ `
  ${PLACE}
  uniform float uDot;
  void main() {
    vec3 p, n; float s, w, g, k;
    place(p, n, s, w, g, k);
    gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    gl_PointSize = s > 0.3 ? uDot : 0.0;
  }
`;

export const GRAIN_VERTEX = /* glsl */ `
  ${PLACE}
  uniform float uSize;       // size of a grain in the scene
  uniform float uPixels;     // pixels per unit at distance one
  uniform float uKeep;
  uniform vec4 uClear[12];   // text: right edge, top, bottom, left edge (clip space)
  uniform float uClearOn[12];
  uniform int uClearCount;
  uniform float uSlide;      // how far below its place the text may still be, on its way up (not the title)
  uniform mat4 uShadowMatrix;
  uniform sampler2D uShadow;
  uniform vec3 uKey;
  uniform vec3 uKeyColour;
  uniform vec3 uAmbient;
  uniform vec3 uLight;
  uniform float uLightPower;
  uniform float uFog;
  uniform sampler2D uAirMap;
  uniform vec3 uTints[4];
  varying vec3 vColour;
  varying float vPixels;
  varying float vTurn;
  varying float vCut;
  varying float vWhole;

  float lit(vec3 p, vec3 n, float spin) {
    vec3 s = (uShadowMatrix * vec4(p + n * 0.05, 1.0)).xyz;
    if (any(lessThan(s.xy, vec2(0.01))) || any(greaterThan(s.xy, vec2(0.99)))) return 1.0;
    vec2 texel = 1.0 / vec2(textureSize(uShadow, 0));
    float open = 0.0;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 2.3999632 + spin;
      open += step(s.z - 0.0022, textureLod(uShadow, s.xy + vec2(cos(a), sin(a)) * sqrt(float(i) + 0.4) * 1.3 * texel, 0.0).r);
    }
    return open / 8.0;
  }

  void main() {
    vec3 p, n; float scale, inWord, gone, solid;
    place(p, n, scale, inWord, gone, solid);
    vec4 view = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * view;
    float depth = -view.z;

    // Nothing crosses the text.
    vec2 at = gl_Position.xy / gl_Position.w;
    for (int i = 0; i < 12; i++) {
      if (i >= uClearCount) break;
      vec4 b = uClear[i];
      vec2 o = max(max(vec2(b.w, b.z - (i < 2 ? 0.0 : uSlide)) - at, at - vec2(b.x, b.y)), 0.0);
      float edge = length(o * vec2(1.0, 0.7)) / 0.05;
      scale *= mix(1.0, smoothstep(0.15 + 0.7 * aRand.y, 0.3 + 0.7 * aRand.y, edge), uClearOn[i]);
    }

    vec3 V = unit(cameraPosition - p);
    if (inWord < 0.5 && dot(n, V) < 0.0) n = -n;
    vec3 H = unit(uKey + V);

    // Colour runs in bands along the cloth, broken up grain by grain.
    float band = 0.5 + 0.5 * sin(aSeat.x * 17.0 + aSeat.y * 9.0 + aSeat.z * 2.0 + 2.0 * sin(aSeat.y * 5.0));
    float pick = mix(aRand.x, band, 0.42);
    if (aSeat.w > -0.5) pick = mix(pick, aSeat.w > 1.5 ? 0.62 + 0.38 * aRand.x : aRand.x * 0.55, solid);
    vec3 tint = pick < 0.44 ? uTints[0] : pick < 0.62 ? uTints[1] : pick < 0.86 ? uTints[2] : uTints[3];
    tint *= 0.85 + 0.3 * aRand.w;
    // The fronts are one even, warm white stone, a little pinker towards the foot.
    float front = solid * step(-0.5, aSeat.w) * step(aSeat.w, 1.5);
    tint = mix(tint, mix(uTints[1], uTints[0], smoothstep(-1.2, 0.5, position.y)) * (0.92 + 0.16 * aRand.w), front);

    // Sand blowing over the letters should not turn them dull.
    float shade = mix(lit(p, n, aRand.x * TAU * (1.0 - inWord)), 1.0, solid * (aSeat.w < 1.5 ? 0.8 : 0.6 * smoothstep(0.0, 0.15, uGust)));
    float face = dot(n, uKey);
    float key = pow(clamp(face * 0.78 + 0.22, 0.0, 1.0), 1.5) * mix(0.08, 1.0, shade);
    vec3 col = tint * uKeyColour * key;
    // Shade is never grey: it fills with the magenta of the space around it.
    col += (tint * 0.75 + vec3(0.25, 0.05, 0.14)) * uAmbient * (0.65 + 0.35 * n.y);
    // The pink light behind: through thin sheets, and round every edge that turns away.
    vec3 to = uLight - p;
    float fall = uLightPower / (1.0 + dot(to, to) * 0.03);
    float rim = pow(1.0 - abs(dot(n, V)), 3.0);
    float behind = max(dot(n, unit(to)), 0.0);
    col += vec3(1.0, 0.09, 0.34) * fall * (rim * 0.5 + behind * mix(0.30, 0.8, inWord)) * (0.35 + 0.65 * tint.b);
    // A soft sheen on the crest of each fold.
    col += tint * uKeyColour * pow(max(dot(n, H), 0.0), 26.0) * 0.55 * shade * (1.0 - 0.6 * inWord);

    // Each grain is a tiny crystal with its own facet, slowly turning.
    float own = uFlap * (0.5 + 1.6 * aRand.y) + aRand.z * TAU;
    vec3 facet = unit(n + 0.85 * vec3(sin(own), cos(own * 0.83 + aRand.x * TAU), sin(own * 0.61 + aRand.w * TAU)));
    float flash = pow(max(dot(facet, H), 0.0), 70.0) * mix(0.25, 1.0, shade);
    float star = step(0.95, aRand.y);
    // Polished: a broad reflection lies across the letters and slides as the camera moves.
    float gleam = position.x * 0.55 + position.y * 0.9 - V.x * 5.0 + n.x * 2.5 + n.y * 1.5;
    col += front * uKeyColour * vec3(0.30, 0.235, 0.25) * pow(0.5 + 0.5 * sin(gleam * 1.6), 5.0);
    col *= mix(0.80 + 0.40 * fract(aRand.z * 57.0) + 0.25 * dot(facet, uKey), 0.92 + 0.16 * fract(aRand.z * 57.0) + 0.10 * dot(facet, uKey), front);
    col += mix(vec3(1.0, 0.72, 0.80), vec3(1.0, 0.95, 0.92), aRand.x) * flash * mix(1.4, 17.0, star);

    // Pink light on pink grains drifts to red; keep it pink.
    col.b = max(col.b, col.r * 0.40);
    vec3 there = textureLod(uAirMap, at * 0.5 + 0.5, 0.0).rgb;
    col = mix(col, there, 1.0 - exp(-pow(depth * uFog, 2.0)));

    float medium = step(0.80, aRand.x * 0.999);
    float size = mix(0.72 + 0.42 * aRand.w, 1.25 + 0.75 * aRand.w, medium * (1.0 - 0.6 * inWord));
    size = mix(size, 1.1 + 1.5 * min(flash * 1.4, 1.0), star);
    size *= uSize * mix(1.0 + 0.75 * step(gone, 0.0) * (1.0 - inWord), aSeat.w > 0.5 ? 1.25 : 1.45, solid) * step(aRand.z, uKeep) / sqrt(uKeep);
    float px = size * scale * uPixels / depth;
    px = min(px, uPixels * 0.0032) * smoothstep(0.7, 2.2, depth);
    // Smaller than a pixel: keep the pixel, lose the light.
    float least = 1.25;
    vCut = step(0.25, px);
    col = mix(there, col, clamp(px / least, 0.0, 1.0));
    vWhole = inWord * (1.0 - star);
    vColour = clamp(col, 0.0, 30.0);
    vPixels = max(px, least);
    vTurn = aRand.w * TAU + uFlap * (aRand.x - 0.5) * 1.4;
    gl_PointSize = vCut > 0.5 ? vPixels : 0.0;
    if (vCut < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
`;

export const GRAIN_FRAGMENT = /* glsl */ `
  varying vec3 vColour;
  varying float vPixels;
  varying float vTurn;
  varying float vCut;
  varying float vWhole;
  void main() {
    float cover = 1.0;
    float glint = 1.0;
    if (vPixels > 2.6) {
      // A broken splinter: four uneven cuts, and one ridge where two facets meet.
      vec2 q = gl_PointCoord * 2.0 - 1.0;
      float c = cos(vTurn), s = sin(vTurn);
      q = mat2(c, s, -s, c) * q;
      float k = fract(vTurn * 3.7);
      float d = max(max(dot(q, vec2(0.98, 0.17)) - 0.62, dot(q, vec2(-0.42, 0.91)) - 0.46 - 0.3 * k),
                    max(dot(q, vec2(-0.87, -0.5)) - 0.66 + 0.2 * k, dot(q, vec2(0.34, -0.94)) - 0.82));
      // Packed in the word, the splinters lock together without gaps.
      cover = max(clamp(0.5 - d * vPixels * 0.5, 0.0, 1.0), smoothstep(0.5, 1.0, vWhole) * clamp((1.0 - length(q)) * vPixels * 0.5 + 0.5, 0.0, 1.0));
      if (cover < 0.05) discard;
      glint = mix(1.0, q.x * 0.6 + q.y > 0.08 ? 1.35 : 0.66, smoothstep(2.6, 4.5, vPixels) * (1.0 - 0.75 * vWhole));
    }
    gl_FragColor = vec4(vColour * glint, cover);
  }
`;
