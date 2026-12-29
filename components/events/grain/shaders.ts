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
  uniform float uFirst;    // strength of the hero's light
  uniform vec4 uSecond;    // the panel's light: place, size, strength
  uniform float uBehind;   // the soft light behind the key
  vec3 space(vec2 uv) {
    vec2 p = (uv - uCore) * vec2(uAspect, 1.0);
    vec2 q = p * 2.1 + vec2(uTime * 0.03, 0.0);
    float drift = sin(q.x * 1.3 + 1.2 * sin(q.y * 1.7 + uTime * 0.05)) * 0.5 + sin(q.y * 2.3 - q.x * 0.9 + 1.4 * sin(q.x * 1.1 + 2.0)) * 0.5;
    p.x /= uWide;
    float r = length(p);
    float haze = exp(-pow(r / uAir.w, 1.6)) * (0.62 + 0.30 * drift);
    float core = exp(-pow(r / uAir.z, 1.5));
    vec3 col = vec3(0.215, 0.006, 0.105) * haze * uAir.y;
    col += vec3(0.95, 0.035, 0.37) * core * uAir.x;
    col *= uFirst * mix(1.0, mix(uQuiet.z, 1.0, smoothstep(uQuiet.x, uQuiet.y, uv.x)), uQuiet.w);
    float s = length((uv - uSecond.xy) * vec2(uAspect, 1.0)) / uSecond.z;
    col += (vec3(0.092, 0.0026, 0.036) * exp(-pow(s, 1.7)) * (0.9 + 0.2 * drift)
      + vec3(0.20, 0.010, 0.058) * exp(-pow(s * 1.9, 1.6)) * uBehind) * uSecond.w;
    return col + vec3(0.0024, 0.0010, 0.0026);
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
  attribute float aOrder;  // place in the resting ribbon, and so in every object from its base up
  // ---- The panel ----
  uniform float uFlow;     // 0 all in the hero, 1 all in the panel; follows the scroll
  uniform vec3 uGates[2];  // top and bottom of the gap between the two columns
  uniform float uGateWide;
  uniform vec3 uSlot;      // middle of the panel's free space, seen from the hero
  uniform float uMove;     // seconds since the grains were sent to a new object
  uniform float uSolid;    // 1 for an object, 0 for the calm ribbon
  uniform highp sampler2D uShapeAt;
  uniform highp sampler2D uShapeNormal;
  uniform highp sampler2D uFromAt;     // where every grain was at that moment, and what it was
  uniform highp sampler2D uFromNormal;
  uniform highp sampler2D uFromSpeed;
  uniform mat3 uShapeTurn;
  uniform vec3 uHover;
  uniform float uShapeSize;
  uniform int uMoves;      // how the object's parts move: 1 candles, 2 blueprint, 3 fin, 4 phone, 5 billboard, 6 gavel
  uniform float uDone;     // how far its one-time act is
  // ---- The closing line ----
  uniform float uClose;    // 0 all still with the last object, 1 all on the line; follows the scroll
  uniform float uDrift;    // 0 to 1 as they leave the line again
  uniform highp sampler2D uLineAt;
  uniform highp sampler2D uLineNormal;
  uniform mat3 uLineTurn;
  uniform float uLineSize;
  uniform float uLineWide; // half the width of the line
  uniform vec3 uLineSlot;  // middle of the line, seen from the hero
  uniform vec2 uSwim;      // the fin: how far along, and how far it is turned; the gavel: how far up, and the age of the ring

  struct Grain {
    vec3 p, n;
    float scale;
    float inWord;  // locked together with its neighbours
    float gone, solid;
    float panel;   // 0 in the hero, 1 in the panel
    float tone;    // -3 to -2 a lamp, -1 to 0 a lit board, 0 white, 1 pink (up to 1.5 deeper), 2 wine, 2.5 shine, 3 to 4 along the flame
    float made;    // how much it belongs to an object
    float edge;
    float line;    // 1 with the closing line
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
    int width = textureSize(uFromAt, 0).x;
    return ivec2(gl_VertexID % width, gl_VertexID / width);
  }
  float soft(float x) { x = clamp(x, 0.0, 1.0); return x * x * x * (x * (x * 6.0 - 15.0) + 10.0); }

  /** The water round the fin: rings, a slow swell, and the two arms of the wake. y is the foam, z the dark of a trough. */
  vec3 water(vec2 p) {
    vec2 q = p - vec2(uSwim.x, 0.0);
    float r = length(q * vec2(0.72, 1.0));
    float ring = sin(12.0 * r - uFlap * 1.5 + 0.6 * sin(p.x * 3.0 + p.y * 2.0));
    float h = 0.030 * ring * exp(-0.7 * r) * smoothstep(0.08, 0.35, r);
    float b = q.x - 0.05;
    float d = abs(q.y) - (0.10 + 0.34 * b);
    float arm = exp(-d * d / 0.0045) * exp(-0.45 * max(b, 0.0)) * smoothstep(0.0, 0.22, b);
    h += 0.085 * arm + 0.014 * sin(p.x * 6.0 + p.y * 3.0 - uFlap * 2.0);
    float hug = 1.0 - smoothstep(0.0, 0.05, length(vec2(max(abs(q.x + 0.11) - 0.55, 0.0), abs(q.y) - 0.13 * (1.0 - smoothstep(-0.5, 0.45, q.x)))));
    float calmer = smoothstep(1.15, 0.6, length(p));
    return vec3(h * calmer, max(max(arm, hug), smoothstep(0.86, 1.0, ring) * smoothstep(0.85, 0.4, r) * 0.6), 1.0 - 0.85 * smoothstep(-0.3, 1.0, ring) * smoothstep(1.2, 0.3, r));
  }

  /** The moving parts of an object, before it is turned to its place. */
  void act(inout Grain g, int part) {
    if (uMoves == 1) {
      // Before it grows the line already ends a little higher than the candle before: it never dips.
      float foot = -0.13, lower = 0.40;
      if (part == 1) g.p.y = foot + (g.p.y - foot) * (1.0 - (1.0 - uDone) * lower / 1.08);
      else g.p.y -= lower * (1.0 - uDone) * (part == 3 ? 1.0 : pow(clamp((g.p.x - 0.5) / 0.5, 0.0, 1.0), 1.35));
    } else if (uMoves == 2) {
      g.p.y = mix(-0.53, g.p.y, max(uDone, 0.015));
    } else if (uMoves == 3) {
      if (part == 1) {
        float c = cos(uSwim.y), s = sin(uSwim.y);
        g.p.xz = mat2(c, -s, s, c) * g.p.xz + vec2(uSwim.x, 0.0);
        g.n.xz = mat2(c, -s, s, c) * g.n.xz;
      } else {
        vec3 h = water(g.p.xz);
        float e = 0.02;
        if (g.n.y > 0.9) {
          // Steeper than it is, so that the light picks out every ring.
          g.n = unit(vec3(h.x - water(g.p.xz + vec2(e, 0.0)).x, e * 0.6, h.x - water(g.p.xz + vec2(0.0, e)).x));
          if (h.y > 0.42 + 0.36 * aRand.y) g.tone = 0.0;
          else g.tone = 1.0 + 0.49 * h.z;
        }
        g.p.y += h.x;
        // Near the shore the grains come loose: they float up, wander and get finer.
        float r = length(g.p.xz);
        float free = smoothstep(0.62, 1.18, r + 0.22 * (aRand.y - 0.5));
        g.p += free * vec3(0.05 * sin(uFlap * 0.5 + aRand.x * TAU), 0.10 * aRand.z * aRand.z, 0.05 * cos(uFlap * 0.4 + aRand.w * TAU));
        g.inWord = 1.0 - smoothstep(0.25, 0.6, free);
        g.scale = 1.0 - 0.55 * free;
      }
    } else if (uMoves == 4) {
      // The outer layers slide into the middle one, until they touch.
      vec3 apart = vec3(-0.92, 0.04, -0.30);
      if (part == 1) g.p -= apart * uDone;
      else if (part == 3) g.p += (apart + vec3(0.0, 0.0, 0.105)) * uDone;
      // One phone is narrower than three layers, so it comes a little closer.
      g.p = g.p * (1.0 + 0.16 * uDone) + vec3(0.0, 0.05 * uDone, 0.0);
    } else if (uMoves == 5) {
      // Five lamps, one after the other. Each lights its own part of the board; all of them light all of it.
      if (part == 1) {
        float i = floor(g.p.x / 0.46 + 2.5);
        g.tone = -2.0 - smoothstep(0.0, 0.08, uDone - 0.04 - i * 0.16);
      } else if (part == 3) {
        // The lit board throws pink light on its posts, most of it right below the board.
        g.tone = 0.3 + 0.19 * smoothstep(0.80, 1.0, uDone) * smoothstep(-1.0, -0.26, g.p.y);
      } else {
        float all = 0.0;
        for (int k = 0; k < 5; k++) {
          float on = smoothstep(0.0, 0.10, uDone - 0.05 - float(k) * 0.16);
          float x = (g.p.x - (float(k) - 2.0) * 0.46) / (0.16 + 0.30 * (0.70 - g.p.y));
          all += on * exp(-x * x * 1.6) * (0.85 - 0.45 * (0.70 - g.p.y));
        }
        // All lit: hot pink at the top left falls softly to deep magenta, and a slow band of light passes across.
        float full = smoothstep(0.80, 1.0, uDone);
        float fall = 1.0 - 0.78 * smoothstep(-0.25, 1.15, (g.p.x + 1.1) / 2.2 * 0.45 + (0.69 - g.p.y) / 0.9 * 0.65);
        float band = g.p.x + 0.45 * (g.p.y - 0.24) - mix(-1.9, 2.6, fract(uFlap * 0.13 + 0.83));
        g.tone = -clamp(mix(all, fall + 0.34 * exp(-band * band * 7.0), full), 0.004, 1.4);
      }
    } else if (uMoves == 6) {
      if (part == 1) {
        // It is drawn at the top of its swing, 0.5 up.
        float a = 0.5 - uSwim.x, c = cos(a), s = sin(a);
        vec2 hand = vec2(1.12, -0.12);
        g.p.xy = hand + mat2(c, s, -s, c) * (g.p.xy - hand);
        g.n.xy = mat2(c, s, -s, c) * g.n.xy;
      } else {
        // The ring: out fast, slower and slower, a little up, and gone.
        float age = uSwim.y;
        float live = step(0.0, age) * step(age, 1.0);
        age = clamp(age, 0.0, 1.0);
        float out1 = 1.0 - pow(1.0 - age, 3.0);
        vec2 way = normalize(g.p.xz - vec2(-0.42, 0.0));
        float far = 0.44 + 0.16 * aRand.x * aRand.x;
        g.p.xz += way * out1 * far;
        g.p.y += out1 * (0.08 + 0.18 * aRand.z) - 0.10 * age * age;
        g.scale = live * (1.0 - smoothstep(0.25 + 0.4 * aRand.y, 1.0, age)) * 1.3;
        g.inWord = 0.0;
      }
    }
  }

  /** A grain's seat on the current object. */
  void seatOn(inout Grain g) {
    vec4 seat = texelFetch(uShapeAt, cell(), 0);
    vec4 face = texelFetch(uShapeNormal, cell(), 0);
    g.p = seat.xyz; g.n = face.xyz; g.edge = face.w;
    int part = int(seat.w / 8.0);
    g.tone = seat.w - 8.0 * float(part); g.scale = 1.0; g.inWord = 1.0; g.made = 1.0;
    if (part > 0) act(g, part);
    if (g.tone > 2.9) {
      // The flame streams from the engine: full near the mouth, then one thin trail.
      float far = step(0.72, aRand.w);
      float age = fract(g.tone + uFlap * mix(0.9, 0.5, far));
      g.tone = 3.0 + age * 0.999;
      float wide = mix(0.15 + 0.05 * sin(age * 3.0) - 0.13 * age * age, 0.05 * (1.0 - 0.5 * age), far);
      g.p = vec3(seat.x * wide, -0.69 - mix(0.52 * age * (1.2 - 0.65 * length(seat.xz)), 0.60 * age, far), seat.z * wide);
      g.p.xz += (0.03 + 0.03 * far) * age * vec2(sin(age * 9.0 - uFlap * 3.0), cos(age * 7.0 - uFlap * 2.4));
      g.inWord = 0.0;
      g.scale = step(age * age * 1.05, aRand.y) * (1.35 - 0.7 * age);
    }
    g.p = uShapeTurn * g.p * uShapeSize + uHover;
    g.n = unit(uShapeTurn * g.n);
    if (g.edge > 1.5) {
      g.edge = 0.0;
      // A few drift off the edges, behind the object, all on the same wind.
      float age = fract(aRand.x * 7.0 + uFlap * 0.16);
      float go = age * age;
      g.p += vec3(0.62 * go, 0.10 * sin(g.p.x * 3.0 + g.p.y * 2.0 + uFlap * 0.5) * age + 0.24 * go, -0.30 * age) * uShapeSize;
      g.scale = 1.0 - 0.8 * age;
      g.inWord = 1.0 - smoothstep(0.0, 0.05, age);
    }
  }

  /** The calm ribbon for events that have no object yet. */
  vec3 calm(float u, float v) {
    float t = uFlap * 0.16;
    vec3 c = vec3(mix(-1.12, 1.08, u), 0.24 * sin(u * 4.7 - 0.5 + t) - 0.05 * sin(u * 8.0 - t * 1.3), 0.26 * cos(u * 4.2 + 0.8 + t * 0.8));
    float turn = 0.55 + 1.05 * sin(u * 5.0 + 0.9 + t);
    float w = 0.09 + 0.25 * pow(sin(3.14159 * clamp(u * 0.94 + 0.03, 0.0, 1.0)), 0.8);
    float fold = 0.06 * sin(v * 3.4 + u * 13.0 - uFlap * 0.4) + 0.025 * sin(v * 8.0 - u * 24.0 - uFlap * 0.6);
    return (c + vec3(0.12 * sin(turn), cos(turn), sin(turn)) * v * w + vec3(0.0, -sin(turn), cos(turn)) * fold) * uShapeSize;
  }
  /** One full round of the panel on the way to the next object; every grain is at the foot when it lands. */
  vec3 swirl(float t, float v) {
    float a = -1.57 + 11.8 * (t - 0.52 - 0.24 * aOrder);
    float turn = 0.7 + 0.5 * sin(a);
    vec3 c = vec3(cos(a) * 0.76, sin(a) * 0.60, sin(a) * 0.30);
    return (c + (vec3(0.0, 1.0, 0.0) * cos(turn) + vec3(cos(a), 0.0, 0.7 * sin(a)) * sin(turn)) * v * (0.05 + 0.13 * sin(3.14159 * aOrder))
      + 0.03 * vec3(0.0, sin(v * 5.0 + a * 4.0), 0.0)) * uShapeSize;
  }

  /** The panel, t seconds after the grains were sent on their way. */
  void inPanel(float t, out Grain g) {
    g.gone = 1.0; g.solid = 0.0; g.panel = 1.0; g.edge = 0.0; g.line = 0.0;
    float v = combed(aRand.x, aOrder);
    vec3 r = (aRand.xyz - 0.5) * 2.0;
    float loose = pow(aRand.w, 7.0);
    if (uSolid > 0.5) seatOn(g);
    else {
      float u = clamp(aOrder + 0.02 * sin(uFlap * 0.2), 0.0, 1.0);
      g.p = calm(u, v);
      g.n = unit(cross(calm(u + 0.006, v) - g.p, calm(u, v + 0.05) - g.p));
      g.p += (g.n * r.z * 0.012 + r * 0.22 * loose) * uShapeSize;
      g.scale = smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.92, u);
      g.tone = 0.0; g.inWord = 0.0; g.made = 0.0;
    }
    if (t < 0.9) {
      vec4 from = texelFetch(uFromAt, cell(), 0);
      vec4 fromN = texelFetch(uFromNormal, cell(), 0);
      vec4 speed = texelFetch(uFromSpeed, cell(), 0);
      // Leaves from the left side to the right; lands from the base up.
      float side = clamp(from.x / uShapeSize * 0.55 + 0.5, 0.0, 1.0);
      float off = soft((t - 0.10 * side - 0.03 * aRand.x) / 0.22);
      float land = 0.61 + 0.23 * aOrder + 0.04 * aRand.y;
      float on = soft((t - land + 0.24) / 0.24);
      vec3 start = from.xyz + speed.xyz * 0.09 * (1.0 - exp(-t / 0.09));
      vec3 s = swirl(t, v);
      vec3 sn = unit(cross(swirl(t + 0.01, v) - s, swirl(t, v + 0.05) - s));
      s += (sn * r.z * 0.02 + r * 0.25 * loose) * uShapeSize;
      g.p = mix(mix(start, s, off), g.p, on);
      g.n = unit(mix(mix(fromN.xyz, sn, off), g.n, on) + vec3(0.0, 0.0, 1e-3));
      g.scale = mix(mix(speed.w, 1.0, off), g.scale, on);
      float was = fromN.w * (1.0 - smoothstep(0.0, 0.4, off));
      float is = g.made * smoothstep(0.8, 1.0, on);
      if (was > is) { g.tone = from.w; g.edge = 0.0; }
      g.inWord = max(was * step(from.w, 2.9) * (1.0 - smoothstep(0.0, 0.05, off)), g.inWord * smoothstep(0.96, 1.0, on));
      g.made = max(was, is);
    }
  }

  vec3 arc(vec3 a, vec3 ta, vec3 b, vec3 tb, float x) {
    float y = x * x, z = y * x;
    return (2.0 * z - 3.0 * y + 1.0) * a + (z - 2.0 * y + x) * ta + (3.0 * y - 2.0 * z) * b + (z - y) * tb;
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
      float u = clamp(home + 0.03 * (1.0 - exp(-t * 0.1)) + 0.022 * sin(t * 0.22), 0.0, 1.0);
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
    o = Grain(p, n, scale, inWord, gone, solid, 0.0, 0.0, 0.0, 0.0, 0.0);
  }

  /** Hero, panel, and everything between them. */
  void onStage(out Grain g) {
    if (uFlow >= 1.0) { inPanel(uMove, g); return; }
    inHero(g);
    if (uFlow <= 0.0) return;
    // Lowest first, the ribbon runs down between the columns and into the panel.
    float q = clamp((uFlow - 0.01 - 0.47 * aOrder - 0.05 * aRand.w) / 0.47, 0.0, 1.0);
    if (q <= 0.0) return;
    Grain to;
    inPanel(uMove, to);
    float v = combed(aRand.x, aOrder);
    float turn = 0.5 + 1.1 * sin(q * 7.0 + aOrder * 9.0);
    vec3 across = vec3(cos(turn), 0.0, sin(turn));
    vec3 lane = across * v * uGateWide * vec3(1.0, 1.0, 2.5);
    vec3 thread = vec3(-sin(turn) * 0.8, 0.25, cos(turn) * 0.8);
    float reach = length(uGates[1] - uGates[0]);
    if (q < 0.46) {
      float x = q / 0.46;
      x = x * x * (2.0 - x);
      // Gathers wide at the top and narrows on the way in, at the speed it will fall with.
      lane *= 1.0 + 5.0 * (1.0 - x);
      g.p = arc(g.p, vec3(-0.8, -0.6, 0.0), uGates[0] + lane, vec3(0.0, -reach * 2.9, 0.0), x);
      g.n = unit(mix(g.n, thread, smoothstep(0.1, 0.9, x)) + vec3(0.0, 0.0, 1e-3));
      g.scale = mix(g.scale, 1.0, x);
    } else if (q < 0.62) {
      g.p = mix(uGates[0], uGates[1], (q - 0.46) / 0.16) + lane;
      g.n = unit(thread);
      g.scale = 1.0;
    } else {
      float x = (q - 0.62) / 0.38;
      float k = soft(x);
      x = 1.0 - pow(1.0 - x, 1.5);
      vec3 p = arc(uGates[1] + lane, vec3(0.0, -reach * 1.55, 0.0), uSlot + to.p, vec3(-0.9, 0.7, 0.0) * uShapeSize, x);
      to.p = p - uSlot * k;
      to.n = unit(mix(thread, to.n, smoothstep(0.4, 1.0, x)) + vec3(0.0, 0.0, 1e-3));
      to.scale = mix(1.0, to.scale, smoothstep(0.6, 1.0, x));
      to.made *= smoothstep(0.86, 1.0, x);
      to.inWord *= smoothstep(0.985, 1.0, x);
      to.panel = k;
      g = to;
    }
  }

  /** The sheet that spreads out across the window, before it closes up into letters. */
  vec3 wide(float u, float v) {
    float t = uFlap * 0.22;
    float turn = 0.7 + 0.9 * sin(u * 3.6 + 0.6 + t);
    vec3 c = vec3(u * 1.05, 0.13 * sin(u * 3.4 + 0.8 + t), 0.16 * cos(u * 4.1 + t));
    float w = 0.06 + 0.10 * (1.0 - u * u * 0.8);
    return (c + vec3(0.0, cos(turn), sin(turn)) * v * w + vec3(0.0, -sin(turn), cos(turn)) * 0.018 * sin(v * 5.0 + u * 15.0 - uFlap * 0.8)) * uLineWide;
  }

  /** From wherever the last object left them, to the middle, out to both sides, and into the line. */
  void place(out Grain g) {
    float q = clamp((uClose - 0.01 - 0.36 * aOrder - 0.05 * aRand.w) / 0.58, 0.0, 1.0);
    if (q <= 0.0) { onStage(g); return; }
    vec4 seat = texelFetch(uLineAt, cell(), 0);
    vec4 face = texelFetch(uLineNormal, cell(), 0);
    Grain to = Grain(uLineTurn * seat.xyz * uLineSize, unit(uLineTurn * face.xyz), 1.0, 1.0, 1.0, 0.0, 1.0, seat.w, 1.0, face.w, 1.0);
    if (q >= 1.0) g = to;
    else {
      onStage(g);
      vec3 apart = uSlot * g.panel - uLineSlot;
      float k = soft(q / 0.64);
      float u = clamp(to.p.x / uLineWide, -1.0, 1.0);
      float v = combed(aRand.x, aOrder);
      vec3 r = (aRand.xyz - 0.5) * 2.0;
      vec3 s = wide(u, v);
      vec3 sn = unit(cross(wide(u + 0.01, v) - s, wide(u, v + 0.05) - s));
      s += (sn * r.z * 0.006 + r * 0.10 * pow(aRand.w, 6.0)) * uLineWide;
      // Falls off the object, sweeps in to the middle, and leaves it towards its own side.
      float x = min(q / 0.70, 1.0);
      x = x * x * (3.0 - 2.0 * x) * 0.4 + x * 0.6;
      vec3 p = arc(g.p + apart, vec3(-0.12, -0.55, 0.5) * uLineWide, s, vec3(s.x * 1.7, 0.0, -0.3 * uLineWide), x);
      p += (0.03 + 0.03 * r) * sin(3.14159 * x) * sin(aOrder * 19.0 + x * 5.0) * uLineWide;
      float land = soft((q - 0.56) / 0.44);
      vec3 off = p - to.p;
      float curl = 1.1 * land;
      off.yz = mat2(cos(curl), sin(curl), -sin(curl), cos(curl)) * off.yz;
      p = to.p + off * (1.0 - land);
      to.p = p - apart * (1.0 - k);
      to.n = unit(mix(mix(g.n, sn, smoothstep(0.0, 0.4, x)), to.n, smoothstep(0.4, 1.0, land)) + vec3(0.0, 0.0, 1e-3));
      to.scale = mix(mix(g.scale, 1.0, smoothstep(0.0, 0.2, q)), 1.0, land);
      float was = g.made * (1.0 - smoothstep(0.0, 0.16, q));
      float is = smoothstep(0.80, 1.0, land);
      if (was > is) { to.tone = g.tone; to.edge = 0.0; }
      to.made = max(was, is);
      to.inWord = max(g.inWord * step(g.tone, 2.9) * (1.0 - smoothstep(0.0, 0.03, q)), smoothstep(0.96, 1.0, land));
      to.panel = g.panel;
      to.line = k;
      g = to;
    }
    if (uDrift > 0.0) {
      // Letter by letter they come loose, rise a little on the same wind, and thin out.
      float d = clamp((uDrift - 0.30 * aRand.x - 0.22 * (0.5 + 0.5 * wave3(g.p * 1.4))) / 0.48, 0.0, 1.0);
      float go = d * d * (3.0 - 2.0 * d);
      g.p += vec3(0.16 * go, 0.05 * sin(g.p.x * 2.4 + uFlap * 0.5) * d + 0.13 * go * (0.4 + aRand.y), 0.14 * go * aRand.z) * min(uLineWide, 5.0);
      g.scale *= 1.0 - smoothstep(0.25, 1.0, d);
      g.inWord *= 1.0 - smoothstep(0.0, 0.08, d);
      g.made *= 1.0 - smoothstep(0.0, 0.5, d);
    }
  }
`;

/** Shadows: the hero's grains fill the left half of the map, the panel's the right half. */
export const CASTER_VERTEX = /* glsl */ `
  ${PLACE}
  uniform mat4 uShadowMatrix[2];
  uniform vec2 uDot;
  void main() {
    Grain g;
    place(g);
    bool panel = g.panel > 0.5;
    vec3 at = ((panel ? uShadowMatrix[1] : uShadowMatrix[0]) * vec4(g.p, 1.0)).xyz;
    // Loose grains near an object would only leave specks on it.
    bool casts = g.line < 0.5 && (g.made < 0.5 || g.inWord > 0.5) && g.scale > 0.3 && g.tone < 2.9 && all(greaterThan(at.xy, vec2(0.01))) && all(lessThan(at.xy, vec2(0.99)));
    gl_Position = casts ? vec4(at.x - (panel ? 0.0 : 1.0), at.y * 2.0 - 1.0, at.z * 2.0 - 1.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
    gl_PointSize = mix(uDot.x, uDot.y, g.panel * g.made);
  }
`;

/** Writes down where every grain is, and how fast it moves, one pixel per grain. */
export const CAPTURE_VERTEX = /* glsl */ `
  ${PLACE}
  flat varying vec4 vAt;
  flat varying vec4 vNormal;
  flat varying vec4 vSpeed;
  void main() {
    Grain g, h;
    inPanel(uMove, g);
    inPanel(max(uMove - 0.016, 0.0), h);
    vAt = vec4(g.p, g.tone);
    vNormal = vec4(g.n, g.made);
    vSpeed = vec4(uMove > 0.016 && uMove < 0.9 ? (g.p - h.p) / 0.016 : vec3(0.0), g.scale);
    vec2 grid = vec2(textureSize(uFromAt, 0));
    gl_Position = vec4((vec2(cell()) + 0.5) / grid * 2.0 - 1.0, 0.0, 1.0);
    gl_PointSize = 1.0;
  }
`;
export const CAPTURE_FRAGMENT = /* glsl */ `
  flat varying vec4 vAt;
  flat varying vec4 vNormal;
  flat varying vec4 vSpeed;
  layout(location = 0) out vec4 outAt;
  layout(location = 1) out vec4 outNormal;
  layout(location = 2) out vec4 outSpeed;
  void main() { outAt = vAt; outNormal = vNormal; outSpeed = vSpeed; }
`;

export const GRAIN_VERTEX = /* glsl */ `
  ${PLACE}
  uniform vec3 uSize;        // size of a grain in the hero, on the object, and on the closing line
  uniform float uPixels;     // pixels per unit at distance one
  uniform float uKeep;
  uniform vec4 uClear[14];   // text: right edge, top, bottom, left edge (clip space)
  uniform float uClearOn[14];
  uniform vec2 uClearSoft[14];
  uniform float uClearAhead[14];   // how much of the box is only there for loose grains
  uniform int uClearCount;
  uniform float uSlide;      // how far below its place the text may still be, on its way up (not the title)
  // From here on, the first of each pair is for the hero and the second for the panel.
  uniform vec2 uShift[3];    // (the third is the closing line's) how far the picture is slid, so that both are seen straight on
  uniform mat4 uShadowMatrix[2];
  uniform sampler2D uShadow;
  uniform vec3 uKey[2];
  uniform vec3 uKeyColour;
  uniform vec3 uAmbient;
  uniform vec3 uLight;
  uniform float uLightPower;
  uniform float uBack;       // the soft light behind the key
  uniform float uFog;
  uniform sampler2D uAirMap;
  uniform vec3 uTints[4];
  varying vec3 vColour;
  varying float vPixels;
  varying float vTurn;
  varying float vCut;
  varying float vWhole;

  const vec3 HOT = vec3(1.0, 0.041, 0.198);   // #ff397b
  const vec3 STONE = vec3(0.90, 0.80, 0.80);
  const vec3 DARK = vec3(0.060, 0.006, 0.026);

  float lit(vec3 p, vec3 n, float spin, bool panel) {
    vec3 s = ((panel ? uShadowMatrix[1] : uShadowMatrix[0]) * vec4(p + n * (panel ? 0.03 + 0.05 * (1.0 - clamp(dot(n, uKey[1]) * 1.3, 0.0, 1.0)) : 0.05), 1.0)).xyz;
    if (any(lessThan(s.xy, vec2(0.01))) || any(greaterThan(s.xy, vec2(0.99)))) return 1.0;
    s.x = (s.x + (panel ? 1.0 : 0.0)) * 0.5;
    vec2 texel = 1.0 / vec2(textureSize(uShadow, 0));
    float open = 0.0;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 2.3999632 + spin;
      open += step(s.z - 0.0022, textureLod(uShadow, s.xy + vec2(cos(a), sin(a)) * sqrt(float(i) + 0.4) * (panel ? 2.2 : 1.3) * texel, 0.0).r);
    }
    return open / 8.0;
  }

  /** The curve the finished picture goes through, and back again, so a colour can be asked for by name. */
  float shownAs(float x) { return x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14); }
  vec3 toShow(vec3 y) {
    y = clamp(y, 0.0, 0.985);
    vec3 a = 2.51 - 2.43 * y, b = 0.59 * y - 0.03;
    return (b + sqrt(b * b + 0.56 * a * y)) / (2.0 * a);
  }

  vec3 toneOf(float tone) {
    return tone < 0.5 ? STONE : tone < 1.5 ? mix(HOT, vec3(0.20, 0.004, 0.036), max(tone - 1.0, 0.0) * 2.0) : tone < 2.2 ? DARK : vec3(0.95, 0.84, 0.86);
  }

  /** The hero's light: silk, dune and crystal word. */
  vec3 heroColour(Grain g, vec3 V, vec3 H, vec3 facet, float flash, float star) {
    // Colour runs in bands along the cloth, broken up grain by grain.
    float band = 0.5 + 0.5 * sin(aSeat.x * 17.0 + aSeat.y * 9.0 + aSeat.z * 2.0 + 2.0 * sin(aSeat.y * 5.0));
    float pick = mix(aRand.x, band, 0.42);
    if (aSeat.w > -0.5) pick = mix(pick, aSeat.w > 1.5 ? 0.62 + 0.38 * aRand.x : aRand.x * 0.55, g.solid);
    vec3 tint = pick < 0.44 ? uTints[0] : pick < 0.62 ? uTints[1] : pick < 0.86 ? uTints[2] : uTints[3];
    tint *= 0.85 + 0.3 * aRand.w;
    // The fronts are one even, warm white stone, a little pinker towards the foot.
    float front = g.solid * step(-0.5, aSeat.w) * step(aSeat.w, 1.5);
    tint = mix(tint, mix(uTints[1], uTints[0], smoothstep(-1.2, 0.5, position.y)) * (0.92 + 0.16 * aRand.w), front);

    // Sand blowing over the letters should not turn them dull.
    float shade = mix(lit(g.p, g.n, aRand.x * TAU * (1.0 - g.inWord), false), 1.0, g.solid * (aSeat.w < 1.5 ? 0.8 : 0.6 * smoothstep(0.0, 0.15, uGust)));
    float key = pow(clamp(dot(g.n, uKey[0]) * 0.78 + 0.22, 0.0, 1.0), 1.5) * mix(0.08, 1.0, shade);
    vec3 col = tint * uKeyColour * key;
    // Shade is never grey: it fills with the magenta of the space around it.
    col += (tint * 0.75 + vec3(0.25, 0.05, 0.14)) * uAmbient * (0.65 + 0.35 * g.n.y);
    // The pink light behind: through thin sheets, and round every edge that turns away.
    vec3 to = uLight - g.p;
    float fall = uLightPower / (1.0 + dot(to, to) * 0.03);
    float rim = pow(1.0 - abs(dot(g.n, V)), 3.0);
    float behind = max(dot(g.n, unit(to)), 0.0);
    col += vec3(1.0, 0.09, 0.34) * fall * (rim * 0.5 + behind * mix(0.30, 0.8, g.inWord)) * (0.35 + 0.65 * tint.b);
    // A soft sheen on the crest of each fold.
    col += tint * uKeyColour * pow(max(dot(g.n, H), 0.0), 26.0) * 0.55 * shade * (1.0 - 0.6 * g.inWord);
    // Polished: a broad reflection lies across the letters and slides as the camera moves.
    float gleam = position.x * 0.55 + position.y * 0.9 - V.x * 5.0 + g.n.x * 2.5 + g.n.y * 1.5;
    col += front * uKeyColour * vec3(0.30, 0.235, 0.25) * pow(0.5 + 0.5 * sin(gleam * 1.6), 5.0);
    col *= mix(0.80 + 0.40 * fract(aRand.z * 57.0) + 0.25 * dot(facet, uKey[0]), 0.92 + 0.16 * fract(aRand.z * 57.0) + 0.10 * dot(facet, uKey[0]), front);
    // The pink of the ribbon is the page's own pink.
    float hot = step(0.62, pick) * step(pick, 0.86) * (1.0 - g.inWord);
    col = mix(col, toShow(HOT * shownAs(col.r)), 0.8 * hot);
    col += mix(vec3(1.0, 0.72, 0.80), vec3(1.0, 0.95, 0.92), aRand.x) * flash * mix(0.25, 1.0, shade) * mix(1.4, 17.0, star);
    // Pink light on pink grains drifts to red; keep it pink.
    col.b = max(col.b, col.r * mix(0.40, 0.05, hot));
    return col;
  }

  /** The panel's light: one polished finish for every object, and the same silk in between. */
  vec3 panelColour(Grain g, vec3 V, vec3 H, vec3 facet, float flash, float star) {
    float pick = mix(aRand.x, 0.5 + 0.5 * sin(aOrder * 15.0 + 3.0 * aRand.y), 0.4);
    vec3 silk = (pick < 0.46 ? vec3(0.95, 0.84, 0.80) : pick < 0.62 ? vec3(0.95, 0.50, 0.64) : pick < 0.87 ? HOT : DARK * 1.6) * (0.75 + 0.4 * aRand.w);
    vec3 tint = mix(silk, toneOf(g.tone), g.made);
    if (g.tone > 0.3 && g.tone < 0.5) tint = mix(tint, vec3(1.0, 0.10, 0.30), 0.8 * g.made * (g.tone - 0.3) / 0.19);
    float shade = g.line > 0.5 ? 1.0 : lit(g.p, g.n, aRand.x * TAU * (1.0 - g.inWord), true);
    float face = dot(g.n, uKey[1]);
    float day = smoothstep(-0.25, 1.0, face) * mix(0.10, 1.0, shade);
    // White is close to full strength everywhere, so it needs a steeper fall into the shade to look round.
    if (g.tone < 0.1) day = mix(day, pow(day, 1.65) * 1.08, g.made);
    else if (g.tone < 0.5) day = mix(day, min(1.0, day * 1.45), g.made);
    // The fronts of the closing line are read, not admired: one even warm white, a little pinker at the foot.
    if (g.line > 0.5 && g.tone < 0.5) day = mix(day, 1.0 + 0.12 * g.n.y + 0.10 * aRand.w - 0.05, g.made);
    float dark = g.tone > 1.5 ? 1.0 : 0.0;
    // Shade is never grey: it is the magenta of the space around.
    vec3 col = tint * mix(vec3(0.21, 0.055, 0.115), vec3(1.0), day);
    col += vec3(0.060, 0.005, 0.030) * (0.6 + 0.4 * g.n.y) * (1.0 - 0.7 * dark * g.made);
    // Polish: a wide soft sheen and a tight one inside it.
    float nh = max(dot(g.n, H), 0.0);
    col += (0.11 * pow(nh, 14.0) + 0.30 * pow(nh, 70.0)) * shade * mix(vec3(1.0, 0.92, 0.92), tint * 1.4, g.tone > 0.5 ? 0.85 : 0.35) * mix(0.8, 1.0 - 0.9 * dark, g.made);
    // Pink light from behind runs round every edge that turns away.
    float rim = pow(1.0 - max(dot(g.n, V), 0.0), 3.0);
    col += vec3(1.0, 0.045, 0.24) * rim * (0.30 + 0.75 * uBack) * (0.5 + 0.5 * max(-face, 0.0));
    if (g.tone > 2.3 && g.tone < 2.9) col = mix(col, vec3(0.90, 0.76, 0.80), g.made);
    if (g.tone > 2.9) {
      float age = g.tone - 3.0;
      vec3 fire = mix(mix(vec3(0.98, 0.86, 0.84), HOT, smoothstep(0.02, 0.36, age)), HOT * 0.35, smoothstep(0.45, 1.0, age));
      col = mix(col, fire * (0.75 + 0.35 * aRand.w), g.made);
    }
    if (g.tone < -1.5) col = mix(col, mix(vec3(0.16, 0.03, 0.07) * (0.5 + day), mix(vec3(1.0, 0.30, 0.45), vec3(1.0, 0.92, 0.88), smoothstep(0.1, 0.75, dot(g.n, V))), -g.tone - 2.0), g.made);
    else if (g.tone < 0.0) {
      // Unlit wine, deep magenta, the page's pink, and a little lighter where the band passes.
      float b = -g.tone;
      vec3 board = mix(HOT * (0.08 + 0.08 * day), vec3(0.27, 0.003, 0.085), smoothstep(0.0, 0.3, b));
      board = mix(board, HOT, smoothstep(0.25, 1.0, b));
      col = mix(col, mix(board, vec3(1.0, 0.24, 0.42), smoothstep(1.0, 1.4, b)), g.made);
    }
    // Loose grains differ from each other; on an object only the edges glitter.
    col *= mix(0.82 + 0.36 * fract(aRand.z * 57.0) + 0.2 * dot(facet, uKey[1]), 0.97 + 0.04 * fract(aRand.z * 57.0) + 0.02 * dot(facet, uKey[1]), g.inWord);
    // Dim pink drifts to red; keep it pink. Full strength is exactly the page's pink.
    col.b = max(col.b, col.r * mix(0.24, 0.198, smoothstep(0.02, 0.3, col.r)));
    // Neither the pink light nor the glow may push the page's pink towards purple.
    if (g.tone > 0.5 && (g.tone < 1.5 || g.tone > 2.9)) col /= mix(1.0, max(col.r, 1.0), g.made);
    if (g.tone > 0.5 && g.tone < 1.5) col = mix(col, vec3(col.r, max(col.g, col.r * 0.041), min(col.b, col.r * 0.17 + col.g * 0.75)), g.made);
    float glint = mix(1.0, 0.8 * g.edge, g.inWord) * mix(0.25, 1.0, shade) * (1.0 - dark * g.made);
    return toShow(col) + vec3(1.0, 0.86, 0.88) * flash * mix(0.8, 11.0, star) * glint;
  }

  void main() {
    Grain g;
    place(g);
    vec4 view = viewMatrix * vec4(g.p, 1.0);
    gl_Position = projectionMatrix * view;
    gl_Position.xy += mix(mix(uShift[0], uShift[1], g.panel), uShift[2], g.line) * gl_Position.w;
    // The closing line has the panel's light and finish.
    g.panel = max(g.panel, g.line);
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
      float edge = length(o / vec2(0.05, mix(uClearSoft[i].x * (1.0 - 0.45 * g.panel), uClearSoft[i].y, g.made)));
      scale *= mix(1.0, smoothstep(0.15 + 0.7 * aRand.y, 0.3 + 0.7 * aRand.y, edge), uClearOn[i]);
    }

    vec3 V = unit(cameraPosition - g.p);
    // The far side of an object stays out of the way.
    if (g.panel > 0.5 && g.inWord > 0.5 && dot(g.n, V) < -0.05) scale = 0.0;
    if (g.inWord < 0.5 && dot(g.n, V) < 0.0) g.n = -g.n;

    // Each grain is a tiny crystal with its own facet, slowly turning.
    float own = uFlap * (0.5 + 1.6 * aRand.y) + aRand.z * TAU;
    vec3 facet = unit(g.n + 0.85 * vec3(sin(own), cos(own * 0.83 + aRand.x * TAU), sin(own * 0.61 + aRand.w * TAU)));
    float star = step(0.95, aRand.y);
    vec3 col = vec3(0.0);
    float flash = 0.0;
    if (g.panel < 1.0) {
      vec3 H = unit(uKey[0] + V);
      flash = pow(max(dot(facet, H), 0.0), 70.0);
      col += heroColour(g, V, H, facet, flash, star) * (1.0 - g.panel);
    }
    if (g.panel > 0.0) {
      vec3 H = unit(uKey[1] + V);
      flash = pow(max(dot(facet, H), 0.0), 70.0) * mix(1.0, g.edge, g.inWord);
      col += panelColour(g, V, H, facet, flash, star) * g.panel;
    }

    vec3 there = textureLod(uAirMap, at * 0.5 + 0.5, 0.0).rgb;
    col = mix(col, there, (1.0 - exp(-pow(depth * uFog, 2.0))) * (1.0 - g.panel));

    float medium = step(0.80, aRand.x * 0.999);
    float size = mix(0.72 + 0.42 * aRand.w, 1.25 + 0.75 * aRand.w, medium * (1.0 - 0.6 * g.inWord));
    size = mix(size, 1.1 + 1.5 * min(flash * 1.4, 1.0), star);
    // On an object every grain has the same size, so the surface stays smooth.
    size = mix(size, 1.0, g.panel * g.inWord);
    float word = 1.0 + 0.75 * step(g.gone, 0.0) * (1.0 - g.inWord);
    float loose = mix(word, aSeat.w > 0.5 ? 1.25 : 1.45, g.solid);
    size *= mix(uSize.x * loose, mix(uSize.y, uSize.z, step(0.5, g.line)), g.panel * g.made) * step(lot(), uKeep) / sqrt(uKeep);
    float px = size * scale * uPixels / depth;
    px = min(px, uPixels * 0.0032) * smoothstep(0.7, 2.2, depth);
    // Smaller than a pixel: keep the pixel, lose the light.
    float least = 1.25;
    // On a small object the grains still have to close up.
    px = max(px, (g.line > 0.5 ? 2.4 : 3.8) * scale * g.made * g.inWord);
    vCut = step(0.25, px);
    col = mix(there, col, clamp(px / least, 0.0, 1.0));
    vWhole = g.inWord * (1.0 - star * (1.0 - g.panel));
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
