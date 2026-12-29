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
  uniform vec4 uSecond;    // the panel's light: place, size, strength
  uniform float uBehind;   // the soft light behind an object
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
    col += uGlow * (0.16 * exp(-pow(s * 0.72, 1.5)) * (0.9 + 0.2 * drift) + 0.70 * exp(-pow(s * 1.1, 1.5)) * uBehind) * uSecond.w;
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
  uniform mat4 uPart[10];  // where each part of the object is right now
  uniform int uBends;      // what else happens to it: 1 hourglass, 2 pen, 3 bull, 4 shark, 5 crane
  uniform vec4 uBend;
  uniform vec3 uDust;      // the way loose grains drift off it
  // ---- The closing line ----
  uniform float uLeave;    // 0 all still on the last object, 1 all of them off it; follows the scroll
  uniform float uClose;    // 0 a loose sheet below, 1 all on the line; follows the scroll too
  uniform float uDrift;    // 0 to 1 as they are blown off the line again
  uniform highp sampler2D uLineAt;
  uniform highp sampler2D uLineNormal;
  uniform mat3 uLineTurn;
  uniform float uLineSize;
  uniform float uLineWide; // half the width of the line
  uniform vec3 uLineSlot;  // middle of the line, seen from the hero
  // ---- Simple fades instead of flying grains (see transition.ts) ----
  uniform float uFade;     // 1 with fades
  uniform float uShown;    // how much of the ribbon or the object is seen
  /** How much of this one grain is seen. */
  float seen = 1.0;

  struct Grain {
    vec3 p, n;
    float scale;
    float inWord;  // locked together with its neighbours
    float gone, solid;
    float panel;   // 0 in the hero, 1 in the panel
    float tone;    // 0 body, 1 detail, 2 key detail; plus up to 0.2 for how open its place is
    float made;    // how much it belongs to an object
    float stray;   // 1 for loose dust near an object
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

  mat2 spun(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

  /** What an object does besides moving its parts. part counts from the model; along is 0 to 1 on a drawn line. */
  void bend(inout Grain g, int part, float along) {
    if (uBends == 1) {
      float top = uBend.x;
      if (part == 2) {
        // The product: everything above the height it has reached so far lies on top.
        if (g.p.y > top) { g.p.y = top; g.n = vec3(0.0, 1.0, 0.0); }
      } else if (part == 3) {
        // The stream: down to whatever has grown below it.
        float foot = min(top, -0.34);
        float time = uBend.z > 0.5 ? uBend.y : uFlap;
        float fall = fract((0.09 - g.p.y) / 0.52 + time * 0.9);
        g.p.y = 0.09 - fall * (0.09 - foot);
        g.p.xz *= 0.8 + 0.5 * aRand.y + 0.3 * sin(fall * 40.0 + time * 9.0) * aRand.z;
      }
    } else if (uBends == 2) {
      if (part == 1) g.scale *= step(along, uBend.x);
    } else if (uBends == 3) {
      if (part == 0) {
        // Breath: the barrel widens a little.
        float barrel = smoothstep(-0.75, -0.35, g.p.x) * smoothstep(0.42, 0.05, g.p.x) * smoothstep(-0.12, 0.06, g.p.y);
        g.p.yz *= 1.0 + 0.014 * uBend.z * barrel;
        // The head goes down from the shoulders on; the raised front leg stays out of it.
        float leg = smoothstep(-0.03, -0.10, g.p.y + max(g.p.x - 0.62, 0.0) * 2.0);
        float w = smoothstep(0.26, 0.66, g.p.x + 0.25 * max(g.p.y - 0.2, 0.0)) * (1.0 - leg);
        mat2 m = spun(-uBend.x * w);
        vec2 neck = vec2(0.36, 0.22);
        g.p.xy = neck + m * (g.p.xy - neck);
        g.n.xy = m * g.n.xy;
        // The raised front leg paws the ground: from the shoulder, and more from the knee.
        float paw = step(g.p.z, -0.03) * step(0.33, g.p.x) * smoothstep(0.02, -0.10, g.p.y) * step(w, 0.5);
        m = spun(0.17 * uBend.y * paw);
        g.p.xy = vec2(0.50, 0.02) + m * (g.p.xy - vec2(0.50, 0.02));
        g.n.xy = m * g.n.xy;
        float knee = paw * smoothstep(-0.10, -0.22, g.p.y);
        m = spun(0.42 * uBend.y * knee);
        g.p.xy = vec2(0.60, -0.14) + m * (g.p.xy - vec2(0.60, -0.14));
        g.n.xy = m * g.n.xy;
      } else {
        // The tail swings from its root, the tuft a little later.
        float far = length(g.p.xy - vec2(-0.74, 0.33));
        g.p.z += 0.42 * far * far * uBend.w + 0.10 * far * sin(uFlap * 1.15 - far * 4.0) * abs(uBend.w);
        g.p.x += 0.05 * far * uBend.w;
      }
    } else if (uBends == 4) {
      if (part == 0) {
        // One long wave runs from the head to the tail and grows on its way.
        float u = 0.62 - g.p.x;
        float grow = 0.016 + 0.052 * max(u, 0.0) * max(u, 0.0);
        float a = uBend.x - u * 2.6;
        g.p.z += uBend.y * grow * sin(a);
        float slope = uBend.y * (grow * 2.6 * cos(a) - 0.104 * max(u, 0.0) * sin(a));
        g.n = unit(vec3(g.n.x - slope * g.n.z, g.n.y, g.n.z + slope * g.n.x));
      } else {
        // The pilot fish follow a little late, each with its own quick tail.
        float who = g.p.y > -0.335 ? 0.0 : g.p.x < 0.56 ? 1.0 : 2.0;
        float late = uBend.x - 1.3 - who * 0.6;
        g.p += uBend.y * vec3(0.016 * sin(late * 0.7), 0.014 * sin(late + who), 0.03 * sin(late) + 0.006 * sin(late * 4.0 - g.p.x * 30.0));
      }
    } else if (uBends == 5 && part == 1) {
      // The load: its rope gets longer, the beam goes down with it.
      g.p.y -= uBend.x * clamp((0.76 - g.p.y) / 0.27, 0.0, 1.0);
    }
  }

  /** A grain's seat on the current object. */
  void seatOn(inout Grain g) {
    vec4 seat = texelFetch(uShapeAt, cell(), 0);
    vec4 face = texelFetch(uShapeNormal, cell(), 0);
    int what = int(seat.w);
    int part = what / 4;
    float inside = fract(seat.w);
    g.p = seat.xyz; g.n = face.xyz; g.scale = abs(face.w); g.inWord = 1.0; g.made = 1.0;
    bool line = uBends == 2 && part == 1;
    g.tone = ((what & 1) > 0 ? 2.0 : (what & 2) > 0 ? 1.0 : 0.0) + 0.2 * (line ? 1.0 : inside);
    g.stray = 0.0;
    if (uBends > 0) bend(g, part, inside);
    mat4 m = uPart[part];
    g.p = (m * vec4(g.p, 1.0)).xyz;
    vec3 n = mat3(m) * g.n;
    // A part that has not come yet is nowhere.
    g.scale *= smoothstep(0.0, 0.05, length(n));
    g.n = unit(uShapeTurn * unit(n + g.n * 1e-4));
    g.p = uShapeTurn * g.p * uShapeSize + uHover;
    // One in four of the loose ones drifts off, close behind the object, all on the same wind. The rest stay on it.
    if (uFade > 0.5) g.scale *= step(0.0, face.w);
    else if (face.w < 0.0 && aRand.w < 0.25) {
      float age = fract(aRand.x * 7.0 + uFlap * 0.09);
      float go = age * age;
      vec3 side = vec3(-uDust.y, uDust.x, 0.0);
      g.p += (uDust * (0.42 * go * (0.5 + 0.8 * aRand.z)) + side * (0.05 * sin(g.p.x * 3.0 + g.p.y * 2.0 + uFlap * 0.5) * age + 0.22 * (aRand.y - 0.5) * go)) * uShapeSize;
      g.scale *= 0.7 - 0.6 * age;
      g.inWord = 1.0 - smoothstep(0.0, 0.05, age);
      g.stray = 1.0 - g.inWord;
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
    g.gone = 1.0; g.solid = 0.0; g.panel = 1.0; g.stray = 0.0; g.line = 0.0;
    float v = combed(aRand.x, aOrder);
    vec3 r = (aRand.xyz - 0.5) * 2.0;
    float loose = pow(aRand.w, 7.0);
    if (uSolid > 0.5) seatOn(g);
    else {
      float u = clamp(aOrder + 0.02 * sin(uFlap * 0.2), 0.0, 1.0);
      g.p = calm(u, v);
      g.n = unit(cross(calm(u + 0.006, v) - g.p, calm(u, v + 0.05) - g.p));
      g.p += (g.n * r.z * 0.012 + r * 0.10 * loose) * uShapeSize;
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
      s += (sn * r.z * 0.02 + r * 0.14 * loose) * uShapeSize;
      g.p = mix(mix(start, s, off), g.p, on);
      g.n = unit(mix(mix(fromN.xyz, sn, off), g.n, on) + vec3(0.0, 0.0, 1e-3));
      g.scale = mix(mix(speed.w, 1.0, off), g.scale, on);
      float was = fromN.w * (1.0 - smoothstep(0.0, 0.4, off));
      float is = g.made * smoothstep(0.8, 1.0, on);
      if (was > is) { g.tone = from.w; g.stray = 0.0; }
      g.inWord = max(was * (1.0 - smoothstep(0.0, 0.05, off)), g.inWord * smoothstep(0.96, 1.0, on));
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

  /** The sheet that waits in the middle and spreads out across the window, before it closes up into letters. */
  vec3 wide(float u, float v) {
    float t = uFlap * 0.22;
    float turn = 0.7 + 0.9 * sin(u * 3.6 + 0.6 + t);
    float open = mix(0.5, 1.05, soft(uClose * 1.5));
    vec3 c = vec3(u * open, 0.13 * sin(u * 3.4 + 0.8 + t), 0.16 * cos(u * 4.1 + t));
    float w = 0.06 + 0.10 * (1.0 - u * u * 0.8);
    return (c + vec3(0.0, cos(turn), sin(turn)) * v * w + vec3(0.0, -sin(turn), cos(turn)) * 0.018 * sin(v * 5.0 + u * 15.0 - uFlap * 0.8)) * uLineWide;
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
    g = Grain(uLineTurn * seat.xyz * uLineSize + away * (1.0 - k), unit(uLineTurn * face.xyz), 1.0, smoothstep(0.96, 1.0, k), 1.0, 0.0, 1.0, seat.w, smoothstep(0.8, 1.0, k), 0.0, 1.0);
    seen = smoothstep(0.0, 0.7, b);
    float d = clamp((uDrift - 0.30 * (0.5 + 0.5 * clamp(g.p.x / uLineWide, -1.0, 1.0)) - 0.10 * aRand.w) / 0.60, 0.0, 1.0);
    g.p += vec3(0.05, 0.02 * r.y, 0.0) * d * d * min(uLineWide, 5.0);
    seen *= 1.0 - smoothstep(0.0, 1.0, d);
    g.scale = smoothstep(0.0, 0.3, seen);
  }

  /** Off the last object, to the middle, out to both sides, and into the line. */
  void place(out Grain g) {
    if (uFade > 0.5) {
      if (uLeave > 0.5) settle(g);
      else {
        seen = uShown;
        onStage(g);
        g.scale *= step(0.004, seen);
      }
      return;
    }
    float a = clamp((uLeave - 0.40 * aOrder - 0.06 * aRand.w) / 0.54, 0.0, 1.0);
    if (a <= 0.0) { onStage(g); return; }
    vec4 seat = texelFetch(uLineAt, cell(), 0);
    vec4 face = texelFetch(uLineNormal, cell(), 0);
    Grain to = Grain(uLineTurn * seat.xyz * uLineSize, unit(uLineTurn * face.xyz), 1.0, 1.0, 1.0, 0.0, 1.0, seat.w, 1.0, 0.0, 1.0);
    float b = clamp((uClose - 0.12 - 0.30 * aOrder - 0.05 * aRand.w) / 0.53, 0.0, 1.0);
    // Some never join the letters: they blow past behind them, as in the opening.
    float stays = step(fract(aRand.x * 57.0 + aRand.y * 13.0), 0.10);
    if (a >= 1.0 && b >= 1.0 && stays < 0.5) {
      g = to;
      // A few keep streaming off the finished line, as they do off the opening word.
      if (aRand.z > 0.988) {
        float age = fract(aRand.x * 7.0 + uFlap * 0.4);
        g.p += vec3(1.2 * age, 0.3 * age * sin(seat.x * 2.0 + uFlap) + 0.25 * age * age, 0.5 * age) * uLineSize;
        g.scale = 1.0 - 0.8 * age;
        g.inWord = 1.0 - smoothstep(0.0, 0.06, age);
      }
    } else {
      onStage(g);
      vec3 apart = uSlot * g.panel - uLineSlot;
      float k = soft(a);
      float u = clamp(to.p.x / uLineWide + 0.14 * (fract(aRand.y * 31.0) - 0.5), -1.0, 1.0);
      float v = combed(aRand.x, aOrder);
      vec3 r = (aRand.xyz - 0.5) * 2.0;
      if (stays > 0.5) u = fract(u * 0.5 + 0.5 + uFlap * 0.02) * 2.0 - 1.0;
      vec3 s = wide(u, v * (1.0 + 2.4 * stays * soft(b)));
      vec3 sn = unit(cross(wide(u + 0.01, v) - s, wide(u, v + 0.05) - s));
      s += (sn * r.z * 0.006 + r * 0.10 * pow(aRand.w, 6.0)) * uLineWide;
      s.z -= 0.14 * stays * soft(b) * uLineWide;
      // Falls off the object, sweeps in to the middle, and leaves it towards its own side.
      float x = a * a * (3.0 - 2.0 * a) * 0.4 + a * 0.6;
      vec3 p = arc(g.p + apart, vec3(0.10, -0.20, 0.35) * uLineWide, s, vec3(s.x * 1.2, -0.1 * uLineWide, -0.3 * uLineWide), x);
      p += (0.03 + 0.03 * r) * sin(3.14159 * x) * sin(aOrder * 19.0 + x * 5.0) * uLineWide;
      float land = soft(b) * (1.0 - stays);
      vec3 off = p - to.p;
      float curl = 1.1 * land;
      off.yz = mat2(cos(curl), sin(curl), -sin(curl), cos(curl)) * off.yz;
      p = to.p + off * (1.0 - land);
      to.p = p - apart * (1.0 - k);
      to.n = unit(mix(mix(g.n, sn, smoothstep(0.0, 0.4, x)), to.n, smoothstep(0.4, 1.0, land)) + vec3(0.0, 0.0, 1e-3));
      to.scale = mix(mix(g.scale, 1.0, smoothstep(0.0, 0.3, a)), 1.0, land);
      float was = g.made * (1.0 - smoothstep(0.0, 0.22, a));
      float is = smoothstep(0.80, 1.0, land);
      if (was > is) { to.tone = g.tone; to.stray = g.stray; }
      to.made = max(was, is);
      to.inWord = max(g.inWord * (1.0 - smoothstep(0.0, 0.04, a)), smoothstep(0.96, 1.0, land));
      if (stays > 0.5) to.scale *= smoothstep(1.0, 0.85, abs(u)) * mix(1.0, step(0.45, aRand.y), soft(b));
      to.panel = g.panel;
      to.line = k;
      g = to;
    }
    if (uDrift > 0.0) {
      // The wind takes the line from left to right, as it takes the opening word.
      float d = clamp((uDrift - 0.34 * (0.5 + 0.5 * clamp(to.p.x / uLineWide, -1.0, 1.0)) - 0.06 * aRand.x - 0.05 * wave3(g.p * 1.4)) / 0.52, 0.0, 1.0);
      float go = d * d * (3.0 - 2.0 * d);
      float roll = wave3(vec3(seat.xy * 0.8 - vec2(uDrift * 4.0, 0.0), uDrift * 2.0));
      g.p += (vec3(0.42 * go + 0.10 * roll * d, 0.09 * roll * d + 0.12 * go * (aRand.y - 0.1), 0.18 * go * aRand.z)) * min(uLineWide, 5.0);
      g.scale *= 1.0 - smoothstep(0.35, 1.0, d);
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
    bool casts = g.line < 0.5 && (g.made < 0.5 || g.inWord > 0.5) && g.scale > 0.3 && all(greaterThan(at.xy, vec2(0.01))) && all(lessThan(at.xy, vec2(0.99)));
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
  ${CURVE}
  uniform vec3 uSize;        // size of a grain in the hero, on the object, and on the closing line
  uniform float uPixels;     // pixels per unit at distance one
  uniform float uKeep;
  uniform vec4 uClear[14];   // text: right edge, top, bottom, left edge (clip space)
  uniform float uClearOn[14];
  uniform vec2 uClearSoft[14];
  uniform float uClearAhead[14];   // how much of the box is only there for loose grains
  uniform int uClearCount;
  uniform float uLeast;      // the smallest grain on an object, in pixels
  uniform vec4 uMark;        // phones: the logo (right edge, top, bottom, left edge)
  uniform float uMarkOn;
  uniform float uSlide;      // how far below its place the text may still be, on its way up (not the title)
  // From here on, the first of each pair is for the hero and the second for the panel.
  uniform vec2 uShift[3];    // (the third is the closing line's) how far the picture is slid, so that both are seen straight on
  uniform mat4 uShadowMatrix[2];
  uniform sampler2D uShadow;
  uniform vec3 uKey[2];
  uniform float uFog;
  uniform sampler2D uAirMap;
  uniform vec3 uRamp[9];     // shade, middle and lit: objects, ribbons, words
  uniform vec3 uHot;
  uniform float uBright;     // so that all objects look equally bright
  uniform float uSpare;      // how much light the key detail needs before it turns bright
  varying vec3 vColour;
  varying float vPixels;
  varying float vCut;

  float lit(vec3 p, vec3 n, float spin, bool panel) {
    vec3 s = ((panel ? uShadowMatrix[1] : uShadowMatrix[0]) * vec4(p + n * (panel ? 0.03 + 0.05 * (1.0 - clamp(dot(n, uKey[1]) * 1.3, 0.0, 1.0)) : 0.05), 1.0)).xyz;
    if (any(lessThan(s.xy, vec2(0.01))) || any(greaterThan(s.xy, vec2(0.99)))) return 1.0;
    s.x = (s.x + (panel ? 1.0 : 0.0)) * 0.5;
    vec2 texel = 1.0 / vec2(textureSize(uShadow, 0));
    float open = 0.0;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 2.3999632 + spin;
      open += step(s.z - 0.0022, textureLod(uShadow, s.xy + vec2(cos(a), sin(a)) * sqrt(float(i) + 0.4) * (panel ? 3.4 : 1.3) * texel, 0.0).r);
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
    return powder(3, day * (0.78 + 0.22 * sin(along)) * (0.8 + 0.4 * aRand.x));
  }

  /** Letters: even fronts, a little deeper towards the foot, and dark walls that give them their depth. */
  vec3 letterColour(vec3 n, vec3 key, float wall, float height) {
    float day = mix(0.78 + 0.22 * height, 0.06 + 0.42 * pow(clamp(dot(n, key) * 0.7 + 0.3, 0.0, 1.0), 1.4), wall);
    return powder(6, day);
  }

  vec3 heroColour(Grain g, vec3 V) {
    // Sand blowing over the letters should not turn them dull.
    float shade = mix(lit(g.p, g.n, aRand.x * TAU * (1.0 - g.inWord), false), 1.0, g.solid * (aSeat.w < 1.5 ? 0.8 : 0.6 * smoothstep(0.0, 0.15, uGust)));
    vec3 col = ribbonColour(g.n, V, uKey[0], shade, aSeat.x * 17.0 + aSeat.y * 9.0 + 2.0 * sin(aSeat.y * 5.0));
    if (aSeat.w > -0.5) col = mix(col, letterColour(g.n, uKey[0], step(1.5, aSeat.w), smoothstep(-1.2, 0.5, position.y)) * mix(0.55, 1.0, shade), g.solid);
    return toShow(col * own());
  }

  /** One matte finish for every object, and the same silk in between. */
  vec3 panelColour(Grain g, vec3 V) {
    float shade = lit(g.p, g.n, aRand.x * TAU * (1.0 - g.inWord), true);
    vec3 col = ribbonColour(g.n, V, uKey[1], shade, aOrder * 15.0 + 3.0 * aRand.y);
    if (g.made > 0.0) {
      float kind = floor(g.tone + 0.001);
      // One wide, soft light from the upper left, like a window: it reaches round, fades slowly, and leaves no shine.
      float day = 1.6 * pow(0.5 + 0.5 * dot(g.n, uKey[1]), 3.0) * mix(0.36, 1.0, shade);
      // How open its place is: corners and creases lie in soft shadow.
      float open = clamp((g.tone - kind) * 5.0, 0.0, 1.0);
      day *= mix(0.12, 1.0, open * open) * uBright;
      // Never quite reaches full strength, so the light side keeps its shape too.
      day = 1.0 - exp(-1.7 * day);
      vec3 body = powder(0, kind == 1.0 ? day * 0.16 : day);
      if (kind == 2.0) body = mix(uRamp[1] * 0.9, uHot, smoothstep(uSpare, 0.74 + 0.5 * uSpare, day));
      col = mix(col, body * mix(1.0, 0.5, g.stray), g.made);
    }
    return toShow(col * mix(own(), 1.0, 0.4 * g.made));
  }

  /** The closing line: the same letters, in the same light, as the opening word. */
  vec3 lineColour(Grain g, vec3 V) {
    const vec3 KEY = vec3(-0.488, 0.781, 0.390);
    vec3 col = ribbonColour(g.n, V, KEY, 1.0, aOrder * 15.0 + 3.0 * aRand.y);
    // The ones that never join it stay behind it in every way.
    col *= mix(0.6, 1.0, g.made);
    col = mix(col, letterColour(g.n, KEY, step(0.5, g.tone), smoothstep(-0.9, 0.3, g.p.y / uLineSize)), g.made);
    return toShow(col * own());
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

    // Phones: the ribbon thins out and dims behind the site's logo.
    float dim = 1.0;
    if (uMarkOn > 0.0 && g.panel < 1.0) {
      vec2 o = max(max(uMark.wz - at, at - uMark.xy), 0.0);
      float far = smoothstep(0.0, 1.0, length(o / vec2(0.42, 0.16)));
      float some = uMarkOn * (1.0 - g.panel);
      scale *= mix(1.0, smoothstep(aRand.y * 0.75, aRand.y * 0.75 + 0.25, far), some);
      dim = mix(1.0, 0.25 + 0.75 * far, some);
    }

    vec3 V = unit(cameraPosition - g.p);
    // The far side of an object stays out of the way.
    if (g.panel > 0.5 && g.inWord > 0.5 && dot(g.n, V) < -0.05) scale = 0.0;
    if (g.inWord < 0.5 && dot(g.n, V) < 0.0) g.n = -g.n;

    vec3 col = vec3(0.0);
    if (g.panel < 1.0) col += heroColour(g, V) * (1.0 - g.panel);
    if (g.panel > 0.0 && g.line < 1.0) col += panelColour(g, V) * g.panel * (1.0 - g.line);
    if (g.line > 0.0) col += lineColour(g, V) * g.panel * g.line;

    if (uFade > 0.5 && uFlow < 0.5 && uLeave < 0.5) {
      // As the hero scrolls away, its ribbon still ends where it did in the hero, and does not reach down to the events.
      float foot = smoothstep(uNarrow < 1.0 ? -0.6 : -0.88, uNarrow < 1.0 ? -0.16 : -0.4, at.y - uShift[0].y);
      seen *= mix(1.0, foot, smoothstep(0.0, 0.12, uShift[0].y));
    }

    vec3 there = textureLod(uAirMap, at * 0.5 + 0.5, 0.0).rgb;
    col = mix(col, there, (1.0 - exp(-pow(depth * uFog, 2.0))) * (1.0 - g.panel));

    // Fine powder. On an object every grain has the same size, so the surface stays smooth.
    float size = mix(0.78 + 0.44 * aRand.w, 1.0, g.panel * g.inWord * (1.0 - g.line));
    float word = 1.0 + 0.75 * step(g.gone, 0.0) * (1.0 - g.inWord);
    float loose = mix(word, aSeat.w > 0.5 ? 1.25 : 1.45, g.solid);
    size *= mix(uSize.x * loose, mix(uSize.y, uSize.z, step(0.5, g.line)), g.panel * g.made) * step(lot(), uKeep) / sqrt(uKeep);
    float px = size * scale * uPixels / depth;
    px = min(px, uPixels * 0.0032) * smoothstep(0.7, 2.2, depth);
    // Smaller than a pixel: keep the pixel, lose the light.
    float least = 1.25;
    // On a small object the grains still have to close up.
    px = max(px, (g.line > 0.5 ? max(uLeast, 2.0) : uLeast) * scale * g.made * g.inWord);
    vCut = step(0.25, px);
    col = mix(there, col, clamp(px / least, 0.0, 1.0) * dim);
    if (uFade > 0.5 && seen < 1.0) col = fading(there, col, seen);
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
