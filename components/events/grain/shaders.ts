/* GLSL for the grains. Every grain lies on a moving sheet, on the word, or on its way between
   them. Light is worked out from the sheet it lies on, so the folds read as silk or a dune. Grains are matte: nothing sparkles. */

const CURVE = /* glsl */ `
  /** The curve the finished picture goes through, backwards, so a colour can be asked for by name. */
  vec3 toShow(vec3 y) {
    y = clamp(y, 0.0, 0.985);
    vec3 a = 2.51 - 2.43 * y, b = 0.59 * y - 0.03;
    return (b + sqrt(b * b + 0.56 * a * y)) / (2.0 * a);
  }
`;

/** Dark magenta space: one soft light, and slow, wide haze with no hard shapes in it. */
export const SPACE = /* glsl */ `
  ${CURVE}  uniform vec2 uCore;
  uniform float uAspect;
  uniform float uTime;
  uniform vec4 uAir;       // core strength, haze strength, core size, haze size
  uniform float uWide;
  uniform vec4 uQuiet;     // dark for the text: x from, x to, how dark, how much of it applies
  uniform float uFirst;    // strength of the hero's light
  uniform vec4 uSecond;    // the closing line's light: place, size, strength
  uniform vec3 uGlow;      // the colour of all of it
  vec3 space(vec2 uv) {
    vec2 p = (uv - uCore) * vec2(uAspect, 1.0);
    vec2 q = p * 2.1 + vec2(uTime * 0.03, 0.0);
    float drift = sin(q.x * 1.3 + 1.2 * sin(q.y * 1.7 + uTime * 0.05)) * 0.5 + sin(q.y * 2.3 - q.x * 0.9 + 1.4 * sin(q.x * 1.1 + 2.0)) * 0.5;
    p.x /= uWide;
    float r = length(p);
    float haze = exp(-pow(r / uAir.w, 1.6)) * (0.62 + 0.30 * drift);
    float core = exp(-pow(r / uAir.z, 1.5));
    vec3 col = uGlow * 0.62 * haze * uAir.y;
    col += uGlow * 1.8 * core * uAir.x;
    col *= uFirst * mix(1.0, mix(uQuiet.z, 1.0, smoothstep(uQuiet.x, uQuiet.y, uv.x)), uQuiet.w);
    float s = length((uv - uSecond.xy) * vec2(uAspect, 1.0)) / uSecond.z;
    // Wide and low, with a long way out, so that it has no edge.
    col += uGlow * (0.16 * exp(-pow(s * 0.72, 1.5)) * (0.9 + 0.2 * drift)) * uSecond.w;
    return toShow(col);
  }
`;

const PLACE = /* glsl */ `
  attribute vec3 aNormal;
  attribute vec4 aSeat;    // place along (0..1), place across (0..1), ribbon, face (-1 loose, 0 front, 1 outline, 2 wall)
  attribute vec4 aRand;
  uniform float uClock;    // distance the wind has blown
  uniform float uSettled;  // uClock when the gust began
  uniform float uFlap;     // time for the folds
  uniform float uBuild;    // seconds since the start
  uniform float uGust;     // seconds since the gust, negative before it
  uniform float uWordy;
  uniform float uWordSize;
  uniform float uSpread;
  uniform float uNarrow;   // squeezes the opening ribbons into a tall screen
  uniform vec3 uPath[6];
  attribute float aOrder;  // place in the resting ribbon
  // ---- The closing line ----
  uniform float uLeave;    // 0 the hero's ribbon, 1 the closing line; the grains are only ever one of them
  uniform float uClose;    // 0 nothing yet, 1 all on the line; follows the scroll
  uniform float uDrift;    // 0 to 1 as they are blown off the line again
  uniform highp sampler2D uLineAt;
  uniform highp sampler2D uLineNormal;
  uniform mat3 uLineTurn;
  uniform float uLineSize;
  uniform float uLineWide; // half the width of the line
  uniform float uShown;    // how much of the ribbon is seen
  /** How much of this one grain is seen. */
  float seen = 1.0;

  struct Grain {
    vec3 p, n;
    float scale;
    float inWord;  // locked together with its neighbours
    float gone, solid;
    float wall;    // 1 on the side of a letter of the line
    float made;    // how much it belongs to the line
    float line;    // 1 with the closing line, 0 in the hero
  };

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

  /** Chance that has nothing to do with a grain's place. */
  float lot() { return fract(aRand.y * 91.7 + aRand.z * 37.3); }
  ivec2 cell() {
    int width = textureSize(uLineAt, 0).x;
    return ivec2(gl_VertexID % width, gl_VertexID / width);
  }
  void inHero(out Grain o) {
    vec3 p, n; float scale, inWord, gone, solid;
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
      a += m * g.z * 0.025 + (g * 0.40 + unit(du) * -0.45) * loose;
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
    if (member && aRand.z > 0.985) {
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
      float u = clamp(home + 0.03 * (1.0 - exp(-t * 0.1)) + 0.022 * sin(t * 0.22), 0.0, 1.0);
      u = clamp(u - 0.16 * (1.0 - gone) * (member ? 1.0 : 0.0), 0.0, 1.0);
      float v = combed(aSeat.w < -0.5 ? aRand.x : fract(aSeat.y + 0.13 * aRand.x), u);
      vec3 b = rest(u, v);
      vec3 du = rest(u + 0.006, v) - b;
      vec3 dv = rest(u, v + 0.05) - b;
      vec3 m = unit(cross(du, dv));
      b += (m * g.z * 0.02 + (g * 0.24 - unit(du) * 0.3) * loose) * uSpread;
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
    o = Grain(p, n, scale, inWord, gone, solid, 0.0, 0.0, 0.0);
  }

  /** The closing line comes together out of the dark around it, and is gone again before the page's own text comes. */
  void settle(out Grain g) {
    vec4 seat = texelFetch(uLineAt, cell(), 0);
    vec4 face = texelFetch(uLineNormal, cell(), 0);
    float b = clamp((uClose - 0.34 * fract(aRand.x * 57.0 + aRand.y * 13.0)) / 0.66, 0.0, 1.0);
    float k = 1.0 - (1.0 - b) * (1.0 - b) * (1.0 - b);
    vec3 r = (aRand.xyz - 0.5) * 2.0;
    // From nearby and a little behind, so that no faint grain ever lies in front of a letter.
    vec3 away = vec3(r.x * 0.20, r.y * 0.13 + 0.02 * sin(uFlap * 0.3 + aRand.x * TAU), -0.04 - 0.16 * aRand.z) * uLineWide;
    g = Grain(uLineTurn * seat.xyz * uLineSize + away * (1.0 - k), unit(uLineTurn * face.xyz), 1.0, smoothstep(0.96, 1.0, k), 1.0, 0.0, seat.w, smoothstep(0.8, 1.0, k), 1.0);
    seen = smoothstep(0.0, 0.7, b);
    float d = clamp((uDrift - 0.30 * (0.5 + 0.5 * clamp(g.p.x / uLineWide, -1.0, 1.0)) - 0.10 * aRand.w) / 0.60, 0.0, 1.0);
    g.p += vec3(0.05, 0.02 * r.y, 0.0) * d * d * min(uLineWide, 5.0);
    seen *= 1.0 - smoothstep(0.0, 1.0, d);
    g.scale = smoothstep(0.0, 0.3, seen);
  }

  void place(out Grain g) {
    if (uLeave > 0.5) settle(g);
    else {
      seen = uShown;
      inHero(g);
      g.scale *= step(0.004, seen);
    }
  }
`;

/** Shadows, in the hero only: the line has none. */
export const CASTER_VERTEX = /* glsl */ `
  ${PLACE}
  uniform mat4 uShadowMatrix;
  uniform float uDot;
  void main() {
    Grain g;
    place(g);
    vec3 at = (uShadowMatrix * vec4(g.p, 1.0)).xyz;
    bool casts = g.line < 0.5 && g.scale > 0.3 && all(greaterThan(at.xy, vec2(0.01))) && all(lessThan(at.xy, vec2(0.99)));
    gl_Position = casts ? vec4(at * 2.0 - 1.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = uDot;
  }
`;

export const GRAIN_VERTEX = /* glsl */ `
  ${PLACE}
  ${CURVE}
  uniform vec2 uSize;        // size of a grain in the hero and on the closing line
  uniform float uPixels;     // pixels per unit at distance one
  uniform float uKeep;
  uniform vec4 uClear[14];   // text: right edge, top, bottom, left edge (clip space)
  uniform float uClearOn[14];
  uniform vec2 uClearSoft[14];
  uniform float uClearAhead[14];   // how much of the box is only there for loose grains
  uniform int uClearCount;
  uniform float uLeast;      // the smallest grain on the line, in pixels
  uniform vec4 uMark;        // phones: the logo (right edge, top, bottom, left edge)
  uniform float uMarkOn;
  uniform float uSlide;      // how far below its place the text may still be, on its way up (not the title)
  uniform vec2 uShift[2];    // how far the picture is slid for the hero and for the line, so that both are seen straight on
  uniform mat4 uShadowMatrix;
  uniform sampler2D uShadow;
  uniform vec3 uKey;
  uniform float uFog;
  uniform sampler2D uAirMap;
  uniform vec3 uRamp[9];     // shade, middle and lit: ribbons, the opening word, the closing line
  varying vec3 vColour;
  varying float vPixels;
  varying float vCut;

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

  /** Matte powder: its colour depends on nothing but how much light it gets. */
  vec3 powder(int from, float day) {
    day = clamp(day, 0.0, 1.0) * 2.0;
    return day < 1.0 ? mix(uRamp[from], uRamp[from + 1], day) : mix(uRamp[from + 1], uRamp[from + 2], day - 1.0);
  }
  /** Between two colours as the eye sees them, so that a fade is even and keeps its hue. */
  vec3 asSeen(vec3 c) { return pow((c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), vec3(1.0 / 2.2)); }
  vec3 fading(vec3 from, vec3 to, float much) { return toShow(pow(mix(asSeen(from), asSeen(to), much), vec3(2.2))); }

  /** No two grains are quite the same, but they never change. */
  float own() { return 0.92 + 0.16 * fract(aRand.z * 57.0); }

  vec3 ribbonColour(vec3 n, vec3 V, vec3 key, float shade, float along) {
    float day = pow(clamp(dot(n, key) * 0.62 + 0.38, 0.0, 1.0), 1.5) * mix(0.3, 1.0, shade);
    // The crest of a fold catches a little more, like the ridge of a dune; the colour runs in soft bands.
    day += 0.34 * pow(max(dot(n, unit(key + V)), 0.0), 9.0) * shade;
    return powder(0, day * (0.78 + 0.22 * sin(along)) * (0.8 + 0.4 * aRand.x));
  }

  /** Letters: even fronts, a little deeper towards the foot, and dark walls that give them their depth. */
  vec3 letterColour(int from, vec3 n, vec3 key, float wall, float height) {
    float day = mix(0.78 + 0.22 * height, 0.06 + 0.42 * pow(clamp(dot(n, key) * 0.7 + 0.3, 0.0, 1.0), 1.4), wall);
    return powder(from, day);
  }

  vec3 heroColour(Grain g, vec3 V) {
    // Sand blowing over the letters should not turn them dull.
    float shade = mix(lit(g.p, g.n, aRand.x * TAU * (1.0 - g.inWord)), 1.0, g.solid * (aSeat.w < 1.5 ? 0.8 : 0.6 * smoothstep(0.0, 0.15, uGust)));
    vec3 col = ribbonColour(g.n, V, uKey, shade, aSeat.x * 17.0 + aSeat.y * 9.0 + 2.0 * sin(aSeat.y * 5.0));
    if (aSeat.w > -0.5) col = mix(col, letterColour(3, g.n, uKey, step(1.5, aSeat.w), smoothstep(-1.2, 0.5, position.y)) * mix(0.55, 1.0, shade), g.solid);
    return toShow(col * own());
  }

  /** The closing line: the same letters, in the same light, as the opening word, in a deeper magenta. */
  vec3 lineColour(Grain g, vec3 V) {
    const vec3 KEY = vec3(-0.488, 0.781, 0.390);
    vec3 col = ribbonColour(g.n, V, KEY, 1.0, aOrder * 15.0 + 3.0 * aRand.y);
    // On their way they stay behind the ones that are there.
    col *= mix(0.6, 1.0, g.made);
    col = mix(col, letterColour(6, g.n, KEY, step(0.5, g.wall), smoothstep(-0.9, 0.3, g.p.y / uLineSize)), g.made);
    return toShow(col * own());
  }

  void main() {
    Grain g;
    place(g);
    vec4 view = viewMatrix * vec4(g.p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_Position.xy += mix(uShift[0], uShift[1], g.line) * gl_Position.w;
    float depth = -view.z;
    float scale = g.scale;

    // Nothing crosses the text.
    vec2 at = gl_Position.xy / gl_Position.w;
    for (int i = 0; i < 14; i++) {
      if (i >= uClearCount) break;
      vec4 b = uClear[i];
      b.y -= max(uClearAhead[i], 0.0) * g.made;
      b.z -= min(uClearAhead[i], 0.0) * g.made;
      vec2 o = max(max(vec2(b.w, b.z - (i < 2 ? 0.0 : uSlide)) - at, at - vec2(b.x, b.y)), 0.0);
      float edge = length(o / vec2(0.05, mix(uClearSoft[i].x * (1.0 - 0.45 * g.line), uClearSoft[i].y, g.made)));
      scale *= mix(1.0, smoothstep(0.15 + 0.7 * aRand.y, 0.3 + 0.7 * aRand.y, edge), uClearOn[i]);
    }

    // Phones: the ribbon thins out and dims behind the site's logo.
    float dim = 1.0;
    if (uMarkOn > 0.0 && g.line < 1.0) {
      vec2 o = max(max(uMark.wz - at, at - uMark.xy), 0.0);
      float far = smoothstep(0.0, 1.0, length(o / vec2(0.42, 0.16)));
      float some = uMarkOn * (1.0 - g.line);
      scale *= mix(1.0, smoothstep(aRand.y * 0.75, aRand.y * 0.75 + 0.25, far), some);
      dim = mix(1.0, 0.25 + 0.75 * far, some);
    }

    vec3 V = unit(cameraPosition - g.p);
    // The far side of the letters stays out of the way.
    if (g.line > 0.5 && g.inWord > 0.5 && dot(g.n, V) < -0.05) scale = 0.0;
    if (g.inWord < 0.5 && dot(g.n, V) < 0.0) g.n = -g.n;

    vec3 col = g.line > 0.5 ? lineColour(g, V) : heroColour(g, V);

    if (uLeave < 0.5) {
      // As the hero scrolls away, its ribbon still ends where it did in the hero, and does not reach down to the events.
      float foot = smoothstep(uNarrow < 1.0 ? -0.6 : -0.88, uNarrow < 1.0 ? -0.16 : -0.4, at.y - uShift[0].y);
      seen *= mix(1.0, foot, smoothstep(0.0, 0.12, uShift[0].y));
    }

    vec3 there = textureLod(uAirMap, at * 0.5 + 0.5, 0.0).rgb;
    col = mix(col, there, (1.0 - exp(-pow(depth * uFog, 2.0))) * (1.0 - g.line));

    // Fine powder.
    float size = 0.78 + 0.44 * aRand.w;
    float word = 1.0 + 0.75 * step(g.gone, 0.0) * (1.0 - g.inWord);
    float loose = mix(word, aSeat.w > 0.5 ? 1.25 : 1.45, g.solid);
    size *= mix(uSize.x * loose, uSize.y, g.line * g.made) * step(lot(), uKeep) / sqrt(uKeep);
    float px = size * scale * uPixels / depth;
    px = min(px, uPixels * 0.0032) * smoothstep(0.7, 2.2, depth);
    // Smaller than a pixel: keep the pixel, lose the light.
    float least = 1.25;
    // In small letters the grains still have to close up.
    px = max(px, uLeast * scale * g.made * g.inWord);
    vCut = step(0.25, px);
    col = mix(there, col, clamp(px / least, 0.0, 1.0) * dim);
    if (seen < 1.0) col = fading(there, col, seen);
    vColour = clamp(col, 0.0, 30.0);
    vPixels = max(px, least);
    gl_PointSize = vCut > 0.5 ? vPixels : 0.0;
    if (vCut < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
`;

export const GRAIN_FRAGMENT = /* glsl */ `
  varying vec3 vColour;
  varying float vPixels;
  varying float vCut;
  void main() {
    // A soft round speck.
    float cover = vPixels > 2.0 ? clamp((1.0 - length(gl_PointCoord * 2.0 - 1.0)) * vPixels * 0.5 + 0.5, 0.0, 1.0) : 1.0;
    if (cover < 0.05) discard;
    gl_FragColor = vec4(vColour, cover);
  }
`;
