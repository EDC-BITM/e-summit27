/* GLSL for the notes and the air around them. */

export const AIR = /* glsl */ `
  uniform vec2 uCore;      // where the light sits on screen, 0..1
  uniform float uAspect;
  uniform float uTime;
  uniform vec4 uAir;       // core strength, haze strength, core size, haze size
  uniform float uWide;
  uniform vec4 uQuiet;     // dark for the text: x from, x to, how dark, how much of it applies

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }
  float value(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x),
               mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
  }
  float cloud(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += a * value(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= 0.5; }
    return s;
  }
  /** The night itself: a hot magenta-pink core, wine haze in slow clouds, near-black at the edges. */
  vec3 air(vec2 uv) {
    vec2 p = (uv - uCore) * vec2(uAspect, 1.0);
    vec2 q = p * 1.7 + vec2(uTime * 0.02, -uTime * 0.03);
    p.x /= uWide;
    float r = length(p);
    float bend = cloud(q + 3.1);
    float c = cloud(q * 1.25 + bend * 1.9);
    float smoke = smoothstep(0.22, 0.8, c);
    float haze = exp(-pow(r / uAir.w, 2.0)) * (0.14 + 1.45 * smoke * smoke);
    float core = exp(-pow(r / uAir.z, 1.4)) * (0.62 + 0.7 * smoke);
    vec3 col = vec3(0.0021, 0.0009, 0.0021);
    col += vec3(0.32, 0.007, 0.105) * haze * uAir.y;
    col += vec3(1.0, 0.045, 0.31) * core * uAir.x;
    col += vec3(1.0, 0.30, 0.50) * exp(-pow(r / (uAir.z * 0.45), 1.5)) * uAir.x * 0.6;
    col *= mix(1.0, mix(uQuiet.z, 1.0, smoothstep(uQuiet.x, uQuiet.y, uv.x)), uQuiet.w);
    return col;
  }
`;

/** Shared by the picture and the shadow map, so both see the same notes. */
export const NOTE_PLACE = /* glsl */ `
  attribute vec4 aSeed;
  attribute vec4 aMore;
  attribute vec2 aRole;    // x: word edge 0..1, -1 loose, -2 passes right by the lens. y: place in the queue
  uniform float uClock;    // distance the wind has blown
  uniform float uFlap;     // time for turning and fluttering
  uniform float uBuild;    // seconds since the start
  uniform float uGust;     // seconds since the gust, negative before it
  uniform float uWordy;    // 0..1, for the scene as a whole
  uniform vec2 uSheet;
  uniform float uFlySize;
  uniform float uWordSize;
  uniform float uSettled;  // uClock when the gust began
  uniform vec3 uPath[6];   // the curve the flock rests on
  uniform float uSpread;
  uniform float uKeep;     // share of notes in use
  uniform mat4 uEye;
  uniform vec2 uLensTan;

  const float TAU = 6.2831853;

  /** Two opposite directions can cancel out; never divide by nothing. */
  vec3 unit(vec3 v) { return v / max(length(v), 1e-4); }

  vec4 qAxis(vec3 axis, float a) { return vec4(axis * sin(a * 0.5), cos(a * 0.5)); }
  vec4 qMul(vec4 a, vec4 b) { return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz)); }
  vec3 qTurn(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
  vec4 qFromZ(vec3 d) { return normalize(vec4(-d.y, d.x, 0.0, 1.0 + d.z + 1e-4)); }

  /** Smooth currents. Neighbours get nearly the same push, so the notes move as a flock. */
  vec3 wind(vec3 p, float t) {
    return vec3(
      sin(p.y * 0.62 + t * 0.43) + 0.5 * sin(p.z * 1.21 - t * 0.31 + 1.7),
      sin(p.z * 0.55 + t * 0.37 + 2.1) + 0.5 * sin(p.x * 1.07 + t * 0.29),
      sin(p.x * 0.58 - t * 0.41 + 4.2) + 0.5 * sin(p.y * 1.13 + t * 0.33 + 0.6));
  }
  /** A round, dense-in-the-middle scatter from flat random numbers. */
  vec3 puff(vec4 s) {
    float r = sqrt(-2.0 * log(max(s.x, 0.0015)));
    float z = s.y * 2.0 - 1.0;
    float a = s.z * TAU;
    return r * 0.62 * vec3(sqrt(1.0 - z * z) * cos(a), z, sqrt(1.0 - z * z) * sin(a));
  }

  /** Rising column: ribbons of notes climbing around the light. */
  vec3 rising(float t, out float scale) {
    float loose = step(0.76, aMore.x);
    float u = fract(aSeed.w + t * (0.022 + 0.012 * aMore.y));
    float arm = floor(aMore.z * 3.0);
    float a = arm * TAU / 3.0 + u * TAU * 1.55 + t * 0.12;
    float R = mix(1.5, 8.6, pow(u, 1.15)) + 0.5 * sin(u * 9.0 + arm * 2.0);
    vec3 p = vec3(cos(a) * R, mix(-6.4, 7.6, u) + 0.5 * sin(a + arm), sin(a) * R - 2.6);
    float thick = mix(0.42, 1.0, u) * (0.55 + 0.8 * pow(0.5 + 0.5 * sin(u * 15.0 + arm * 1.9), 1.5));
    p += puff(aSeed) * thick * vec3(1.0, 1.1, 1.0);
    // The rest fill the air, far behind the light.
    vec3 q = vec3((aSeed.x - 0.5) * 30.0, (aSeed.y - 0.5) * 17.0, mix(6.5, -36.0, pow(aSeed.z, 0.7)));
    q.xy *= mix(0.6, 1.75, aSeed.z);
    // They circle with everything else, more slowly the further out they are.
    float w = t * 0.05;
    q.xz = mat2(cos(w), sin(w), -sin(w), cos(w)) * (q.xz + vec2(0.0, 6.0)) - vec2(0.0, 6.0);
    p = mix(p, q, loose);
    p += wind(p, uFlap) * 0.42;
    scale = mix(smoothstep(0.0, 0.05, u) * smoothstep(1.0, 0.94, u), 1.0, loose);
    return p;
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

  /** Resting flock: three strands that part and meet along one long curve, plus a light scatter. */
  vec3 resting(float t, out float scale) {
    float s = fract(aSeed.w + t * 0.008);
    vec3 c = pathAt(s);
    vec3 along = unit(pathAt(min(s + 0.02, 1.0)) - pathAt(max(s - 0.02, 0.0)));
    vec3 side = normalize(vec3(-along.y, along.x, 0.0001));
    float turn = s * 5.5 + 0.6;
    vec3 across = side * cos(turn) * 0.9 + vec3(0.0, 0.0, 1.0) * sin(turn) + side * 0.4;
    float body = 0.22 + 0.78 * pow(sin(3.14159 * clamp(s * 0.94 + 0.03, 0.0, 1.0)), 0.8);
    float strand = floor(aMore.z * 3.0) - 1.0;
    float apart = strand * (1.05 + 0.6 * sin(s * 8.0 + strand * 1.3)) + 0.14 * sin(s * 23.0 + strand * 2.0);
    vec3 g = puff(aSeed);
    float stray = step(0.70, aMore.x);
    vec3 p = c + (across * apart + g * mix(0.14, 1.25, stray * aSeed.y + 0.12 * aMore.w)) * uSpread * body;
    // A few hang far back as points of light.
    float back = step(0.95, aMore.x);
    vec3 q = c + vec3((aSeed.x - 0.25) * 9.0, (aSeed.y - 0.5) * 7.0, -9.0 - 16.0 * aSeed.z);
    p = mix(p, q, back);
    p += wind(p * 1.1, uFlap) * 0.11 * uSpread;
    scale = mix(smoothstep(0.0, 0.07, s) * smoothstep(1.0, 0.86, s), 1.0, back);
    return p;
  }

  /** Off at a rush, then a long soft landing. */
  float rush(float x) {
    x = clamp(x, 0.0, 1.0);
    float a = x * x * (3.0 - 2.0 * x);
    return 1.0 - pow(1.0 - a, 2.3);
  }

  void placeNote(out vec3 world, out vec3 worldNormal, out vec3 centre, out float inWord, out float gone) {
    float sA, sB;
    vec3 fly = rising(uClock, sA);
    vec3 rest = resting(uClock - uSettled, sB);
    vec3 wp = instanceMatrix[3].xyz * uWordSize;
    bool member = aRole.x > -0.5;
    // The wind blows left to right, so the word fills and empties in waves from the left.
    float across = member ? instanceMatrix[3].x * 0.1 + 0.5 : aMore.y;
    float w = member ? rush((uBuild - 0.36 - 0.24 * across - 0.14 * aMore.x) / 0.54) : 0.0;
    gone = rush((uGust - 0.09 * (1.0 - across) - 0.08 * aSeed.x) / 0.62);

    // Into the word on a tightening curl, not a straight line.
    vec3 off = fly - wp;
    float curlIn = w * 1.5;
    off.xz = mat2(cos(curlIn), sin(curlIn), -sin(curlIn), cos(curlIn)) * off.xz;
    vec3 base = wp + off * (1.0 - w);
    // Even at rest in the word, notes breathe with the wind.
    base += wind(wp * 1.6, uFlap * 1.6) * 0.012 * w * uWordSize;
    // Out of it lifted by the gust.
    // On the way they part into three streams that ripple like cloth, with air between them.
    float lift = sin(3.14159 * gone);
    float stream = floor(aMore.z * 3.0) - 1.0;
    float ripple = sin(aSeed.w * 8.0 - uGust * 7.0 + stream * 0.9);
    vec3 fan = vec3((aMore.w - 0.4) * 0.8, stream * 1.95 + ripple * 0.6 + (aSeed.y - 0.5) * 0.4, stream * 1.3 + ripple * 0.5);
    centre = mix(base, rest, gone) + fan * lift * mix(0.35, 1.0, uWordSize);

    inWord = w * (1.0 - smoothstep(0.0, 0.35, gone));
    float scale = mix(sA, sB, gone);
    // The loose ones come from everywhere; they thin out while they find the curve.
    if (!member) scale *= 1.0 - 0.9 * lift;
    scale *= 1.0 - 0.48 * lift;
    // Nothing loose may drift in front of the finished word.
    if (!member) scale *= 1.0 - uWordy * (1.0 - gone) * smoothstep(-0.8, -0.2, fly.z) * (1.0 - smoothstep(1.5, 2.1, abs(fly.y)));

    float size = mix((0.62 + 0.95 * aMore.w * aMore.w) * mix(scale, max(scale, w), w * (1.0 - gone)) * uFlySize, (1.0 + 0.3 * aMore.w) * uWordSize, inWord);

    if (aRole.x < -1.5) {
      // A handful pass right by the lens, near the edges of the frame.
      float f = fract(aSeed.w + uClock * 0.05);
      float depth = mix(7.5, 1.5, f);
      float a = aRole.y * TAU;
      vec2 at = vec2(cos(a), sin(a)) * mix(0.62, 1.02, f) / max(abs(cos(a)), abs(sin(a)));
      vec4 e = uEye * vec4(at * uLensTan * depth, -depth, 1.0);
      centre = e.xyz;
      size = (1.15 + 0.5 * aMore.w) * smoothstep(0.0, 0.2, f) * smoothstep(1.0, 0.93, f) * (1.0 - uWordy) * (1.0 - smoothstep(0.0, 0.2, uGust)) * 1.3 * mix(0.35, 1.0, uWordSize);
      inWord = 0.0;
    }
    size *= 1.0 - smoothstep(uKeep - 0.05, uKeep, aRole.x < -1.5 ? 0.0 : aRole.y) * step(uKeep, 0.999);

    // Flying notes lean with the current; each also turns at its own pace.
    vec3 lean = unit(wind(centre * 0.8 + 5.0, uFlap * 0.7) + vec3(0.0, 0.0, 0.35));
    vec3 axis = unit(aMore.yzw - 0.5 + vec3(0.001, 0.0, 0.0));
    float own = mix(0.45, 2.6, aSeed.y * aSeed.y);
    vec4 fq = qMul(qFromZ(lean), qAxis(axis, own * sin(uFlap * (0.5 + 0.9 * aMore.w) + aMore.y * TAU) + aSeed.z * own * 2.0));

    // Curl the flat sheet, and carry the normal with it.
    float curl = mix((aMore.y - 0.5) * 2.0 + 0.35 * sign(aMore.y - 0.5) + 0.3 * sin(uFlap * 1.3 + aSeed.x * TAU), 0.28 + (aMore.y - 0.5) * 0.5, inWord);
    float dir = (aMore.z - 0.5) * 1.3 + inWord * 1.2;
    float ca = cos(dir), sa = sin(dir);
    float along = position.x * ca + position.y * sa;
    float twist = (aSeed.x - 0.5) * mix(0.9, 0.3, inWord);
    vec3 v = vec3(position.xy * uSheet, position.z);
    v.z += (curl * along * along + twist * position.x * position.y) * uSheet.x;
    vec2 slope = vec2(2.0 * curl * along * ca + twist * position.y, (2.0 * curl * along * sa + twist * position.x) * uSheet.x / uSheet.y);
    vec3 n = normalize(vec3(normal.xy - slope * normal.z, normal.z + dot(normal.xy, slope)));
    v *= size;

    vec3 flyV = qTurn(fq, v), flyN = qTurn(fq, n);
    mat3 m = mat3(instanceMatrix);
    world = centre + mix(flyV, m * v, inWord);
    worldNormal = unit(mix(flyN, m * n, inWord) + vec3(0.0, 0.0, 1e-3));
  }
`;

export const NOTE_VERTEX = /* glsl */ `
  ${NOTE_PLACE}
  attribute vec3 aTint;
  uniform vec4 uClear[12]; // text to stay away from: right edge, top, bottom, left edge (clip space)
  uniform int uClearCount;
  uniform float uClearEdge;
  uniform float uSweep;    // 0..1, how much the notes make way for the text
  uniform float uBehind;   // 1 on phones: notes may pass behind text, but only as a dim shadow of themselves
  uniform mat4 uShadowMatrix;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vTint;
  varying vec2 vSheet;
  varying vec3 vShadow;
  varying float vDepth;
  varying float vEdge;
  varying float vWordly;
  varying float vRim;
  varying float vMidZ;
  varying float vPoint;
  varying float vDim;
  uniform float uGlint;    // 1 when drawing only the points of light

  void main() {
    vec3 world, n, centre;
    float inWord, gone;
    placeNote(world, n, centre, inWord, gone);
    vec4 mid = viewMatrix * vec4(centre, 1.0);
    vDepth = -mid.z;
    // Far away a note becomes a round point of light, facing us.
    vPoint = smoothstep(18.0, 25.0, vDepth) * (1.0 - inWord);
    vec4 view = viewMatrix * vec4(world, 1.0);
    if (uGlint > 0.5) {
      vec2 square = position.xy * 2.0;
      vec2 disc = square * sqrt(1.0 - 0.5 * square.yx * square.yx);
      float r = length(world - centre) > 0.0001 ? uSheet.x * uFlySize * (0.34 + 0.72 * aMore.w * aMore.w) * sqrt(vPoint) : 0.0;
      view.xyz = mid.xyz + vec3(disc * r, 0.0);
      vSheet = disc * 0.5 + 0.5;
    } else {
      view.xyz = mix(view.xyz, mid.xyz, vPoint);
      vSheet = position.xy + 0.5;
    }
    vDepth = -view.z;
    vWorld = world;
    vNormal = n;
    vTint = aTint;
    vMidZ = centre.z / uWordSize;
    vRim = 1.0 - abs(normal.z);
    vEdge = max(aRole.x, 0.0);
    vWordly = inWord;
    vShadow = (uShadowMatrix * vec4(world, 1.0)).xyz;
    gl_Position = projectionMatrix * view;
    vDim = 0.0;

    if (uSweep > 0.0 && aRole.x > -1.5) {
      vec4 c = projectionMatrix * mid;
      vec2 at = c.xy / c.w;
      vec2 reach = uSheet.x * uFlySize * 0.85 * vec2(projectionMatrix[0][0], projectionMatrix[1][1]) / c.w;
      // On wide screens every note ends up beside the text; until it is there it may pass behind, dimmed.
      float settled = uBehind > 0.5 ? 0.0 : smoothstep(0.45, 1.0, gone);
      if (uBehind < 0.5) {
        // One soft edge just right of the text column, so the dark arrives as a single slope of light.
        float column = -1.0;
        for (int i = 0; i < 12; i++) {
          if (i >= uClearCount) break;
          if (uClear[i].w < -0.4) column = max(column, uClear[i].x);
        }
        vDim = (1.0 - smoothstep(column - 0.12, column + 0.3, at.x)) * uSweep * (1.0 - settled);
      } else {
        for (int i = 0; i < 12; i++) {
          if (i >= uClearCount) break;
          vec4 b = uClear[i];
          vec2 o = max(max(vec2(b.w, b.z) - reach - at, at - vec2(b.x, b.y) - reach), 0.0);
          vDim = max(vDim, 1.0 - smoothstep(0.0, 0.07, length(o)));
        }
        vDim *= uSweep;
      }
      if (uBehind < 0.5) {
        // Slide the whole note sideways until it is clear of the text beside it.
        float wall = uClearEdge;
        for (int i = 0; i < 12; i++) {
          if (i >= uClearCount) break;
          vec4 b = uClear[i];
          float beside = smoothstep(b.z - reach.y - 0.16, b.z - reach.y, at.y) * (1.0 - smoothstep(b.y + reach.y, b.y + reach.y + 0.16, at.y));
          wall = max(wall, mix(uClearEdge, b.x, beside));
        }
        wall += reach.x;
        float soft = 0.09;
        float free = wall + soft * log(1.0 + exp(clamp((at.x - wall) / soft, -30.0, 30.0)));
        float push = (free - at.x) * settled;
        gl_Position.x += push * gl_Position.w;
        // Once the gust has passed, whatever had to be pushed far was not meant to be here.
        float extra = smoothstep(0.10 + 0.2 * aSeed.x, 0.2 + 0.2 * aSeed.x, free - at.x) * smoothstep(0.9, 1.0, gone);
        vec4 there = c; there.x += push * c.w;
        gl_Position = mix(gl_Position, there, extra);
      }
    }
  }
`;

export const NOTE_FRAGMENT = /* glsl */ `
  uniform sampler2D uAirMap;
  uniform vec3 uKey;
  uniform vec3 uKeyColour;
  uniform vec3 uAmbient;
  uniform vec3 uLight;       // the pink light behind everything
  uniform float uLightPower;
  uniform float uFog;
  uniform vec2 uScreen;
  uniform sampler2D uShadow;
  varying vec3 vWorld;
  varying vec3 vNormal;
  varying vec3 vTint;
  varying vec2 vSheet;
  varying vec3 vShadow;
  varying float vDepth;
  varying float vEdge;
  varying float vWordly;
  varying float vRim;
  varying float vMidZ;
  varying float vPoint;
  varying float vDim;
  uniform float uGlint;

  float hash21(vec2 p) {
    p = fract(p * vec2(234.34, 435.345));
    p += dot(p, p + 34.23);
    return fract(p.x * p.y);
  }
  float value(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1, 0)), f.x),
               mix(hash21(i + vec2(0, 1)), hash21(i + vec2(1, 1)), f.x), f.y);
  }

  float lit() {
    vec3 s = vShadow;
    if (any(lessThan(s.xy, vec2(0.0))) || any(greaterThan(s.xy, vec2(1.0)))) return 1.0;
    vec2 texel = 1.0 / vec2(textureSize(uShadow, 0));
    float turn = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float open = 0.0;
    for (int i = 0; i < 6; i++) {
      float r = sqrt((float(i) + 0.5) / 6.0) * 4.0;
      float a = float(i) * 2.3999632 + turn;
      open += step(s.z - 0.0009, texture2D(uShadow, s.xy + vec2(cos(a), sin(a)) * r * texel).r);
    }
    return open / 6.0;
  }

  void main() {
    vec3 there = texture2D(uAirMap, gl_FragCoord.xy / uScreen).rgb;
    vec3 col = vec3(0.0);

    if (uGlint < 0.5) {
      vec3 V = normalize(cameraPosition - vWorld);
      vec3 n = vNormal / max(length(vNormal), 1e-4);
      if (dot(n, V) < 0.0) n = -n;
      vec3 toLight = uLight - vWorld;
      float far = length(toLight);
      vec3 L = toLight / far;
      float power = uLightPower / (1.0 + far * far * 0.018);

      // Paper is never perfectly even: long soft fibres, seen most with light behind them.
      float fibre = value(vSheet * vec2(9.0, 26.0) + vTint.xy * 91.0);
      vec3 paper = vTint * (0.95 + 0.1 * fibre);
      // Pink light on pink paper would multiply down to red. Coloured sheets get whiter light instead.
      float strong = 1.0 - min(vTint.g, vTint.b) / max(vTint.r, 0.001);
      vec3 tone = mix(vec3(1.0, 0.13, 0.36), vec3(1.0, 0.8, 0.85), smoothstep(0.45, 0.9, strong));

      float shade = lit();
      col = paper * uKeyColour * max(dot(n, uKey) * 0.85 + 0.15, 0.0) * mix(mix(0.22, 0.34, vWordly), 1.0, shade);
      col += paper * mix(uAmbient, vec3(uAmbient.r), smoothstep(0.45, 0.9, strong)) * (0.75 + 0.35 * n.y);

      vec3 pink = tone * power;
      float behind = max(-dot(n, L), 0.0);
      float facing = max(dot(n, L), 0.0);
      // In the word only the notes near an edge have light behind them; the rest are stacked too deep.
      float side = smoothstep(0.55, 0.25, abs(n.z)) * vWordly;
      float reach = mix(1.0, max(0.02 + 0.2 * vEdge * vEdge * vEdge, side), vWordly);
      vec3 through = paper * mix(vec3(1.0, 1.9, 1.25), vec3(1.0, 1.2, 1.1), vWordly);
      float glare = pow(max(dot(-V, L), 0.0), 10.0);
      col += pink * 2.0 * through * (behind * (0.62 + 0.5 * fibre) + glare * 0.5) * reach;
      col += paper * pink * facing * mix(0.7, 0.5, vWordly);
      // The sides of the letters run back into the light.
      col += paper * vec3(1.0, 0.16, 0.5) * side * power * 0.5 * smoothstep(0.6, -0.5, vMidZ);
      // Cut edges catch the light.
      col += tone * power * vRim * 0.55 * reach * mix(0.35, 1.0, vTint.g);
      col.b = clamp(col.b, col.r * 0.25, max(col.r * 0.62, col.g));
      float lost = 1.0 - exp(-pow(vDepth * uFog, 1.6));
      col = mix(col, there * 1.1, lost);
      col = mix(col, there * 1.4 + col * 0.05, vDim);
    }

    if (uGlint > 0.5) {
      // Added on top of the haze: a small bright middle in a soft round glow.
      float r = length(vSheet - 0.5) * 2.0;
      float glow = pow(max(1.0 - r, 0.0), 2.2) + 1.5 * exp(-r * r * 26.0);
      col = mix(vTint, vec3(1.0, 0.3, 0.55), 0.45) * glow * vPoint * (1.0 - vDim) * mix(0.35, 1.0, fract(vTint.r * 917.0)) * smoothstep(62.0, 22.0, vDepth);
    }
    gl_FragColor = vec4(clamp(col, 0.0, 40.0), clamp(vDepth, 0.05, 95.0));
  }
`;
