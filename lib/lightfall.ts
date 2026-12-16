/* Lightfall — Vanilla WebGL2 port of the React Bits <Lightfall /> component.
   Mounts onto a container element and renders falling glowing streaks in a 3D tunnel. */

export interface LightfallOptions {
  colors?: string[];
  backgroundColor?: string;
  speed?: number;
  streakCount?: number;
  streakWidth?: number;
  streakLength?: number;
  glow?: number;
  density?: number;
  twinkle?: number;
  zoom?: number;
  backgroundGlow?: number;
  headGlow?: number;
  depth?: number;
  bloom?: number;
  opacity?: number;
  mouseInteraction?: boolean;
  mouseStrength?: number;
  mouseRadius?: number;
  mouseDampening?: number;
  lens?: number;
  holdToWarp?: boolean;
  intro?: boolean;
  fade?: number;
  lightMode?: boolean;
  paused?: boolean;
  dpr?: number;
}

interface PausableContainer extends HTMLElement {
  _setPaused?: (paused: boolean) => void;
}

interface LinkedProgram {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

interface RenderTarget {
  texture: WebGLTexture | null;
  framebuffer: WebGLFramebuffer | null;
  width: number;
  height: number;
}

const MAX_COLORS = 8;
const BLOOM_LEVELS = 4;
const INTRO_SECONDS = 2.6;
const WARP_SPEED = 9;
const TAU = Math.PI * 2;

const VERTEX = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const STREAKS = `#version 300 es
precision highp float;
uniform vec2 uView;
uniform float uZoom;
uniform float uPhase;
uniform float uTwinkleClock;
uniform float uRings;
uniform vec3 uColors[8];
uniform int uColorCount;
uniform int uStreakCount;
uniform int uColumns;
uniform float uWidth;
uniform float uTail;
uniform float uTwinkle;
uniform float uHead;
uniform float uDepth;
uniform vec4 uMouse;
uniform vec3 uLens;
uniform float uLightMode;
uniform float uEncode;
out vec4 outColor;

const vec3 CAMERA = vec3(0.0, -0.8888889, -0.2222222);
const float TAU = 6.28318530718;
const float SPACING = 0.005;
const float REACH = 0.32;

uint scramble(uint x) {
  x ^= x >> 16;
  x *= 0x7feb352du;
  x ^= x >> 15;
  x *= 0x846ca68bu;
  x ^= x >> 16;
  return x;
}

float unit(uint x) {
  return float(x & 0xffffu) / 65535.0;
}

float stroke(float d, float w) {
  float s = max(0.75 * w, 0.55);
  return 0.75 * w / s * exp(-0.5 * d * d / (s * s));
}

float orb(float d, float r) {
  float s = max(0.6 * r, 0.7);
  float e = 0.6 * r / s;
  return e * e * exp(-0.5 * d * d / (s * s));
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  vec2 screen = (2.0 * frag - uView) / uView.x;
  vec2 p = screen;
  mat2 warp = mat2(1.0);
  if (uLens.z > 0.0) {
    vec2 o = p - uLens.xy;
    float e = uLens.z * exp(-dot(o, o) / (REACH * REACH));
    p -= o * e;
    warp = mat2(1.0 - e) + outerProduct(o, o) * (2.0 * e / (REACH * REACH));
  }

  vec3 dir = vec3(p, uZoom);
  vec3 exits = (1.0 - CAMERA * sign(dir)) / max(abs(dir), vec3(1e-6));
  float u = min(exits.x, min(exits.y, exits.z));
  for (int i = 0; i < 5; i++) {
    vec3 h = CAMERA + u * dir;
    vec3 h2 = h * h;
    u -= (dot(h2, h2) - 1.0) / (4.0 * dot(dir, h2 * h));
  }
  vec3 hit = CAMERA + u * dir;
  vec3 normal = hit * hit * hit;
  float facing = dot(normal, dir);
  vec3 stepX = u * (vec3(1.0, 0.0, 0.0) - dir * (normal.x / facing));
  vec3 stepY = u * (vec3(0.0, 1.0, 0.0) - dir * (normal.y / facing));
  float ring = hit.y * hit.y + hit.z * hit.z;
  float theta = atan(hit.z, hit.y);
  mat2 jacobian = mat2(
    stepX.x,
    (hit.y * stepX.z - hit.z * stepX.y) / ring,
    stepY.x,
    (hit.y * stepY.z - hit.z * stepY.y) / ring
  ) * warp * (2.0 / uView.x);

  vec2 gradX = vec2(jacobian[0][0], jacobian[1][0]);
  vec2 gradTheta = vec2(jacobian[0][1], jacobian[1][1]);
  float scale = max(length(gradX), 1e-8);
  float det = max(abs(gradX.x * gradTheta.y - gradX.y * gradTheta.x), 1e-12);
  float along = scale / det;
  float skew = dot(gradX, gradTheta) / det;
  float spacing = SPACING / scale;
  float detail = smoothstep(1.6, 3.2, spacing);
  if (detail <= 0.0) {
    outColor = vec4(0.0, 0.0, 0.0, 1.0);
    return;
  }
  float halfWidth = min(uWidth / scale, 0.2 * spacing);
  float headRadius = min(2.0 * uWidth / scale, 0.35 * spacing);
  float headReach = 4.0 * max(0.6 * headRadius, 0.7);
  float edge = uColumns > 1 ? 1.0 : 0.5;
  float period = TAU / uRings;
  float fog = exp(-max(u * length(dir) - 0.6, 0.0) * 1.6 * uDepth);

  float boost = 1.0;
  if (uMouse.z > 0.0) {
    vec2 m = screen - uMouse.xy;
    boost += 2.0 * uMouse.z * exp(-dot(m, m) / max(uMouse.w * uMouse.w, 1e-4));
  }

  int count = max(uColorCount, 1);
  vec3 total = vec3(0.0);
  for (int layer = 0; layer < 16; layer++) {
    if (layer >= uStreakCount) break;
    float x = hit.x + float(layer) * SPACING / 8.0;
    float nearest = floor(x / SPACING + 0.5);
    float side = x >= nearest * SPACING ? 1.0 : -1.0;
    for (int k = 0; k < 2; k++) {
      if (k >= uColumns) break;
      float column = nearest + side * float(k);
      float across = (x - column * SPACING) / scale;
      uint seed = scramble(uint(int(column) + 65536) + uint(layer) * 0x9e3779b9u);
      uint next = scramble(seed);
      float hue = unit(seed >> 16);
      float delta = theta - uPhase * (1.0 + floor(unit(seed) * 16.0) / 16.0) - unit(next) * period;
      delta -= period * floor(delta / period + 0.5);
      float ahead = delta * along - across * skew;
      if (abs(ahead) > headReach && (delta > 0.0 || -delta * uTail > 3.2)) continue;
      float behind = max(-delta, 0.0);
      float fall = exp(-uTail * behind) * (1.0 - smoothstep(0.5, 0.95, behind / (0.5 * period)));
      fall *= 1.0 - smoothstep(1.2, 3.2, uTail * behind);
      float reach = length(vec2(across, ahead));
      float trail = stroke(ahead > 0.0 ? reach : abs(across), halfWidth * mix(0.4, 1.0, fall)) * fall;
      float glint = orb(reach, headRadius) * mix(3.0, 1.8, uLightMode);
      float weight = mix(1.5, 1.0 + sin(uTwinkleClock + 7.0 * hue + 4.0), uTwinkle);
      weight *= 1.0 - smoothstep(0.72 * edge, edge, abs(across) / spacing);
      vec3 color = uColors[min(int(hue * float(count)), count - 1)];
      vec3 hot = mix(color, vec3(1.0), uHead * (1.0 - uLightMode));
      total += (trail * color + glint * hot) * weight;
    }
  }

  outColor = vec4(total * fog * boost * detail * uEncode, 1.0);
}`;

const DOWNSAMPLE = `#version 300 es
precision highp float;
uniform sampler2D uSource;
uniform vec2 uTarget;
uniform vec2 uTexel;
uniform float uLimit;
out vec4 outColor;

void main() {
  vec2 uv = gl_FragCoord.xy / uTarget;
  vec3 color = texture(uSource, uv - uTexel).rgb;
  color += texture(uSource, uv + uTexel).rgb;
  color += texture(uSource, uv + vec2(uTexel.x, -uTexel.y)).rgb;
  color += texture(uSource, uv + vec2(-uTexel.x, uTexel.y)).rgb;
  outColor = vec4(min(color * 0.25, vec3(uLimit)), 1.0);
}`;

const BLUR = `#version 300 es
precision highp float;
uniform sampler2D uSource;
uniform vec2 uTarget;
uniform vec2 uStep;
out vec4 outColor;

void main() {
  vec2 uv = gl_FragCoord.xy / uTarget;
  vec3 color = texture(uSource, uv).rgb * 0.181862;
  color += (texture(uSource, uv + uStep * 1.423135).rgb + texture(uSource, uv - uStep * 1.423135).rgb) * 0.284316;
  color += (texture(uSource, uv + uStep * 3.326702).rgb + texture(uSource, uv - uStep * 3.326702).rgb) * 0.106598;
  color += (texture(uSource, uv + uStep * 5.242989).rgb + texture(uSource, uv - uStep * 5.242989).rgb) * 0.018156;
  outColor = vec4(color, 1.0);
}`;

const COMPOSITE = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform sampler2D uBloom0;
uniform sampler2D uBloom1;
uniform sampler2D uBloom2;
uniform sampler2D uBloom3;
uniform vec2 uView;
uniform float uDecode;
uniform float uGlow;
uniform float uBloom;
uniform float uPresence;
uniform float uOpacity;
uniform float uFade;
uniform float uLightMode;
uniform vec3 uTopColor;
uniform float uTopGlow;
out vec4 outColor;

float smootherstep01(float t) {
  t = clamp(t, 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uView;
  vec3 light = texelFetch(uScene, ivec2(gl_FragCoord.xy), 0).rgb;
  if (uBloom > 0.0) {
    vec3 halo = texture(uBloom0, uv).rgb * 0.42;
    halo += texture(uBloom1, uv).rgb * 0.3;
    halo += texture(uBloom2, uv).rgb * 0.18;
    halo += texture(uBloom3, uv).rgb * 0.1;
    light += halo * uBloom * (uLightMode > 0.5 ? 0.2 : 1.0);
  }
  light *= uDecode * uGlow * uPresence;

  if (uLightMode < 0.5 && uTopGlow > 0.0) {
    float aspect = uView.x / uView.y;
    vec2 q = vec2((uv.x - 0.5) * aspect, 1.04 - uv.y);
    float spread = 0.34 * max(aspect, 0.75);
    float core = exp(-q.x * q.x / (spread * spread) - q.y * q.y / 0.06);
    float halo = exp(-q.x * q.x / (3.6 * spread * spread) - q.y * q.y / 0.18);
    light += uTopColor * uTopGlow * (core * 0.85 + halo * 0.3) * uPresence;
  }

  vec3 lit = max(light, 0.0);
  vec3 mapped = sqrt(1.0 - exp(-1.3 * lit * lit / (lit + 0.025)));
  float peak = max(mapped.r, max(mapped.g, mapped.b));

  float mask = uOpacity;
  float edge = uFade * 0.5;
  if (edge > 0.0) {
    mask *= smootherstep01(uv.x / edge) * smootherstep01((1.0 - uv.x) / edge);
    mask *= smootherstep01(uv.y / edge) * smootherstep01((1.0 - uv.y) / edge);
  }
  float grain = (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;

  if (uLightMode > 0.5) {
    float coverage = clamp(smoothstep(0.0, 0.5, peak) * mask * 0.94 + grain, 0.0, 1.0);
    vec3 chroma = sqrt(clamp(lit / max(max(lit.r, max(lit.g, lit.b)), 1e-6), 0.0, 1.0));
    chroma = pow(chroma, vec3(1.35));
    chroma /= max(max(chroma.r, max(chroma.g, chroma.b)), 1e-4);
    float saturation = 1.0 - min(chroma.r, min(chroma.g, chroma.b));
    chroma = mix(vec3(0.3), chroma, smoothstep(0.08, 0.35, saturation));
    outColor = vec4(chroma * coverage, coverage);
  } else {
    vec3 color = clamp(mapped + grain, 0.0, 1.0) * mask;
    outColor = vec4(color, max(color.r, max(color.g, color.b)));
  }
}`;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function compile(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  console.error(gl.getShaderInfoLog(shader));
  gl.deleteShader(shader);
  return null;
}

function link(gl: WebGL2RenderingContext, fragmentSource: string): LinkedProgram | null {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, 0, "aPosition");
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(program, i);
    if (info) uniforms[info.name.replace(/\[0\]$/, "")] = gl.getUniformLocation(program, info.name);
  }
  return { program, uniforms };
}

function buildSettings(opts?: LightfallOptions) {
  const o = opts || {};
  return {
    colors: (Array.isArray(o.colors) && o.colors.length ? o.colors : ["#ffffff"]).slice(0, MAX_COLORS).map(String),
    backgroundColor: String(o.backgroundColor || "#94a3b8"),
    speed: o.speed !== undefined ? o.speed : 0.3,
    streakCount: Math.round(clamp(o.streakCount !== undefined ? o.streakCount : 2, 1, 16)),
    streakWidth: Math.max(0.05, o.streakWidth !== undefined ? o.streakWidth : 0.8),
    streakLength: Math.max(0.05, o.streakLength !== undefined ? o.streakLength : 1),
    glow: Math.max(0, o.glow !== undefined ? o.glow : 1),
    density: o.density !== undefined ? o.density : 0.6,
    twinkle: clamp(o.twinkle !== undefined ? o.twinkle : 0.3, 0, 1),
    zoom: Math.max(0.1, o.zoom !== undefined ? o.zoom : 3),
    backgroundGlow: Math.max(0, o.backgroundGlow !== undefined ? o.backgroundGlow : 0.1),
    headGlow: clamp(o.headGlow !== undefined ? o.headGlow : 0.6, 0, 1),
    depth: Math.max(0, o.depth !== undefined ? o.depth : 0.5),
    bloom: Math.max(0, o.bloom !== undefined ? o.bloom : 0.35),
    opacity: clamp(o.opacity !== undefined ? o.opacity : 1, 0, 1),
    mouseInteraction: o.mouseInteraction !== undefined ? o.mouseInteraction : true,
    mouseStrength: Math.max(0, o.mouseStrength !== undefined ? o.mouseStrength : 0.4),
    mouseRadius: Math.max(0.01, o.mouseRadius !== undefined ? o.mouseRadius : 0.45),
    mouseDampening: Math.max(0, o.mouseDampening !== undefined ? o.mouseDampening : 0.15),
    lens: clamp(o.lens !== undefined ? o.lens : 0.5, 0, 1),
    holdToWarp: o.holdToWarp !== undefined ? o.holdToWarp : true,
    intro: o.intro !== undefined ? o.intro : true,
    fade: clamp(o.fade !== undefined ? o.fade : 0, 0, 1),
    lightMode: Boolean(o.lightMode),
    paused: Boolean(o.paused),
    dpr: o.dpr,
  };
}

function mountLightfall(container: PausableContainer | null, options?: LightfallOptions): (() => void) | null {
  if (!container) return null;
  container.classList.add("lightfall-container");

  const canvas = document.createElement("canvas");
  canvas.className = "lightfall-canvas";
  canvas.setAttribute("aria-hidden", "true");
  container.appendChild(canvas);

  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "high-performance",
  });
  if (!gl) {
    canvas.remove();
    return null;
  }
  const glCtx = gl;

  const floatTargets = Boolean(glCtx.getExtension("EXT_color_buffer_float"));
  const streakProgram = link(glCtx, STREAKS);
  const downProgram = link(glCtx, DOWNSAMPLE);
  const blurProgram = link(glCtx, BLUR);
  const compositeProgram = link(glCtx, COMPOSITE);
  if (!streakProgram || !downProgram || !blurProgram || !compositeProgram) {
    canvas.remove();
    return null;
  }
  const sp = streakProgram;
  const dp = downProgram;
  const bp = blurProgram;
  const cp = compositeProgram;

  const buffer = glCtx.createBuffer();
  const vao = glCtx.createVertexArray();
  glCtx.bindVertexArray(vao);
  glCtx.bindBuffer(glCtx.ARRAY_BUFFER, buffer);
  glCtx.bufferData(glCtx.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), glCtx.STATIC_DRAW);
  glCtx.enableVertexAttribArray(0);
  glCtx.vertexAttribPointer(0, 2, glCtx.FLOAT, false, 0, 0);

  const format = floatTargets ? glCtx.RGBA16F : glCtx.RGBA8;
  const encode = floatTargets ? 1 : 0.25;
  function createTarget(): RenderTarget {
    return { texture: null, framebuffer: glCtx.createFramebuffer(), width: 0, height: 0 };
  }
  const scene = createTarget();
  const levels: Array<[RenderTarget, RenderTarget]> = Array.from({ length: BLOOM_LEVELS }, () => [
    createTarget(),
    createTarget(),
  ]);

  function allocate(target: RenderTarget, width: number, height: number) {
    if (target.texture && target.width === width && target.height === height) return;
    if (target.texture) glCtx.deleteTexture(target.texture);
    target.texture = glCtx.createTexture();
    target.width = width;
    target.height = height;
    glCtx.bindTexture(glCtx.TEXTURE_2D, target.texture);
    glCtx.texStorage2D(glCtx.TEXTURE_2D, 1, format, width, height);
    glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_MIN_FILTER, glCtx.LINEAR);
    glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_MAG_FILTER, glCtx.LINEAR);
    glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_WRAP_S, glCtx.CLAMP_TO_EDGE);
    glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_WRAP_T, glCtx.CLAMP_TO_EDGE);
    glCtx.bindFramebuffer(glCtx.FRAMEBUFFER, target.framebuffer);
    glCtx.framebufferTexture2D(glCtx.FRAMEBUFFER, glCtx.COLOR_ATTACHMENT0, glCtx.TEXTURE_2D, target.texture, 0);
  }

  function pass(target: RenderTarget | null, program: LinkedProgram) {
    glCtx.bindFramebuffer(glCtx.FRAMEBUFFER, target ? target.framebuffer : null);
    glCtx.viewport(0, 0, target ? target.width : canvas.width, target ? target.height : canvas.height);
    glCtx.useProgram(program.program);
    return program.uniforms;
  }

  function bind(unit: number, texture: WebGLTexture | null) {
    glCtx.activeTexture(glCtx.TEXTURE0 + unit);
    glCtx.bindTexture(glCtx.TEXTURE_2D, texture);
  }

  const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const colorCache = new Map<string, [number, number, number]>();
  function toRgb(value: string): [number, number, number] {
    const cached = colorCache.get(value);
    if (cached) return cached;
    let rgb: [number, number, number] = [1, 1, 1];
    if (probe) {
      probe.clearRect(0, 0, 1, 1);
      probe.fillStyle = "#ffffff";
      probe.fillStyle = value;
      probe.fillRect(0, 0, 1, 1);
      const data = probe.getImageData(0, 0, 1, 1).data;
      rgb = [data[0] / 255, data[1] / 255, data[2] / 255];
    }
    colorCache.set(value, rgb);
    return rgb;
  }
  function toLinear(value: string) {
    return toRgb(value).map((c) => c * c);
  }

  const s = buildSettings(options);
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const palette = new Float32Array(MAX_COLORS * 3);
  const pointer = { x: 0, y: 0, inside: false, held: false };
  const state = {
    travel: 0,
    intro: s.intro && !reduce ? 0 : 1,
    mouseX: 0,
    mouseY: 0,
    lensX: 0,
    lensY: 0,
    touch: 0,
    warp: 0,
  };
  let raf = 0;
  let last = 0;
  let visible = true;

  function render() {
    if (!container) return;
    const width = canvas.width;
    const height = canvas.height;
    const cssWidth = Math.max(1, container.clientWidth);
    const cssHeight = Math.max(1, container.clientHeight);
    glCtx.bindVertexArray(vao);
    allocate(scene, width, height);
    levels.forEach((pair, index) => {
      const lw = Math.max(1, Math.round(cssWidth / Math.pow(2, index + 1)));
      const lh = Math.max(1, Math.round(cssHeight / Math.pow(2, index + 1)));
      allocate(pair[0], lw, lh);
      allocate(pair[1], lw, lh);
    });

    const intro = state.intro;
    const presence = Math.min(1, intro * 2.2);
    const stretch = 1 + 5 * Math.pow(1 - intro, 2) + 2.5 * state.warp;
    const rings = Math.max(1, Math.floor(TAU * Math.max(s.density, 0.05) + 0.5));
    const period = TAU / rings;
    const clock = 9 + state.travel;

    const list = s.colors.map(toLinear);
    palette.fill(0);
    for (let i = 0; i < MAX_COLORS; i++) {
      palette.set(list[Math.min(i, list.length - 1)], i * 3);
    }

    const toScreenX = (value: number) => (2 * value - width) / width;
    const toScreenY = (value: number) => (2 * value - height) / width;

    const r = pass(scene, sp);
    glCtx.uniform2f(r.uView, width, height);
    glCtx.uniform1f(r.uZoom, s.zoom);
    glCtx.uniform1f(r.uPhase, clock % (16 * period));
    glCtx.uniform1f(r.uTwinkleClock, clock % TAU);
    glCtx.uniform1f(r.uRings, rings);
    glCtx.uniform3fv(r.uColors, palette);
    glCtx.uniform1i(r.uColorCount, list.length);
    glCtx.uniform1i(r.uStreakCount, s.streakCount);
    glCtx.uniform1i(r.uColumns, s.streakWidth > 1 ? 2 : 1);
    glCtx.uniform1f(r.uWidth, 5e-4 * s.streakWidth);
    glCtx.uniform1f(r.uTail, 19 / (s.streakLength * stretch));
    glCtx.uniform1f(r.uTwinkle, s.twinkle);
    glCtx.uniform1f(r.uHead, s.headGlow);
    glCtx.uniform1f(r.uDepth, s.depth);
    glCtx.uniform4f(
      r.uMouse,
      toScreenX(state.mouseX),
      toScreenY(state.mouseY),
      s.mouseInteraction ? s.mouseStrength * state.touch : 0,
      s.mouseRadius
    );
    glCtx.uniform3f(
      r.uLens,
      toScreenX(state.lensX),
      toScreenY(state.lensY),
      s.mouseInteraction ? 0.5 * s.lens * state.touch : 0
    );
    glCtx.uniform1f(r.uLightMode, s.lightMode ? 1 : 0);
    glCtx.uniform1f(r.uEncode, encode);
    glCtx.drawArrays(glCtx.TRIANGLES, 0, 3);

    if (s.bloom > 0) {
      let source = scene;
      levels.forEach((pair) => {
        const front = pair[0];
        const back = pair[1];
        const d = pass(front, dp);
        bind(0, source.texture);
        glCtx.uniform1i(d.uSource, 0);
        glCtx.uniform2f(d.uTarget, front.width, front.height);
        glCtx.uniform2f(d.uTexel, 1 / source.width, 1 / source.height);
        glCtx.uniform1f(d.uLimit, 4 * encode);
        glCtx.drawArrays(glCtx.TRIANGLES, 0, 3);

        let b = pass(back, bp);
        bind(0, front.texture);
        glCtx.uniform1i(b.uSource, 0);
        glCtx.uniform2f(b.uTarget, back.width, back.height);
        glCtx.uniform2f(b.uStep, 1 / front.width, 0);
        glCtx.drawArrays(glCtx.TRIANGLES, 0, 3);

        b = pass(front, bp);
        bind(0, back.texture);
        glCtx.uniform1i(b.uSource, 0);
        glCtx.uniform2f(b.uTarget, front.width, front.height);
        glCtx.uniform2f(b.uStep, 0, 1 / back.height);
        glCtx.drawArrays(glCtx.TRIANGLES, 0, 3);
        source = front;
      });
    }

    const c = pass(null, cp);
    bind(0, scene.texture);
    glCtx.uniform1i(c.uScene, 0);
    levels.forEach((pair, index) => {
      bind(index + 1, pair[0].texture);
      glCtx.uniform1i(c["uBloom" + index], index + 1);
    });
    glCtx.uniform2f(c.uView, width, height);
    glCtx.uniform1f(c.uDecode, 1 / encode);
    glCtx.uniform1f(c.uGlow, s.glow);
    glCtx.uniform1f(c.uBloom, s.bloom);
    glCtx.uniform1f(c.uPresence, presence);
    glCtx.uniform1f(c.uOpacity, s.opacity);
    glCtx.uniform1f(c.uFade, s.fade);
    glCtx.uniform1f(c.uLightMode, s.lightMode ? 1 : 0);
    glCtx.uniform3fv(c.uTopColor, toLinear(s.backgroundColor));
    glCtx.uniform1f(c.uTopGlow, s.backgroundGlow);
    glCtx.drawArrays(glCtx.TRIANGLES, 0, 3);
    for (let unit = BLOOM_LEVELS; unit >= 0; unit--) bind(unit, null);
  }

  function frame(now: number) {
    raf = 0;
    if (!container || !visible || document.hidden || s.paused || container.style.visibility === "hidden") return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;
    if (!s.intro || reduce) state.intro = 1;
    else if (state.intro < 1) state.intro = Math.min(1, state.intro + dt / INTRO_SECONDS);

    const holding = s.holdToWarp && pointer.held && pointer.inside && !reduce;
    state.warp += ((holding ? 1 : 0) - state.warp) * (1 - Math.exp(-dt * (holding ? 2.2 : 1.6)));
    const rush = WARP_SPEED * Math.pow(1 - state.intro, 2) + 6 * state.warp;
    const running = !s.paused && !reduce;
    if (running) state.travel += dt * 0.1 * s.speed * (1 + rush);

    const ratio = canvas.width / Math.max(1, container.clientWidth);
    const targetX = pointer.x * ratio;
    const targetY = (container.clientHeight - pointer.y) * ratio;
    const engaged = s.mouseInteraction && pointer.inside && !reduce;
    if (engaged && state.touch < 0.01) {
      state.mouseX = targetX;
      state.mouseY = targetY;
      state.lensX = targetX;
      state.lensY = targetY;
    }
    const follow = s.mouseDampening > 0 ? 1 - Math.exp(-dt / s.mouseDampening) : 1;
    state.mouseX += (targetX - state.mouseX) * follow;
    state.mouseY += (targetY - state.mouseY) * follow;
    const lensFollow = 1 - Math.exp(-dt * 6);
    state.lensX += (targetX - state.lensX) * lensFollow;
    state.lensY += (targetY - state.lensY) * lensFollow;
    state.touch += ((engaged ? 1 : 0) - state.touch) * (1 - Math.exp(-dt * (engaged ? 4 : 2)));

    render();

    const settling = state.intro < 1 || state.warp > 0.001 || Math.abs((engaged ? 1 : 0) - state.touch) > 0.002;
    if ((running && s.speed !== 0) || settling) raf = requestAnimationFrame(frame);
    else last = 0;
  }

  function wake() {
    if (!container) return;
    if (!raf && visible && !document.hidden && !s.paused && container.style.visibility !== "hidden") {
      raf = requestAnimationFrame(frame);
    }
  }

  container._setPaused = (paused: boolean) => {
    const next = Boolean(paused);
    if (s.paused === next) return;
    s.paused = next;
    if (next) {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      last = 0;
    } else {
      last = 0;
      wake();
    }
  };

  function resize() {
    if (!container) return;
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const ratio = Math.min(s.dpr || window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(width * ratio));
    canvas.height = Math.max(1, Math.round(height * ratio));
    render();
    wake();
  }

  function locate(event: PointerEvent) {
    if (!container) return { x: 0, y: 0, inside: false };
    const rect = container.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    return { x, y, inside: x >= 0 && y >= 0 && x <= rect.width && y <= rect.height };
  }

  function onPointerMove(event: PointerEvent) {
    if (!container || s.paused || container.style.visibility === "hidden") return;
    const point = locate(event);
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.inside = point.inside;
    wake();
  }

  function onPointerDown(event: PointerEvent) {
    if (!container || s.paused || container.style.visibility === "hidden") return;
    const point = locate(event);
    if (!point.inside) return;
    pointer.x = point.x;
    pointer.y = point.y;
    pointer.inside = true;
    pointer.held = true;
    wake();
  }

  function onPointerUp() {
    pointer.held = false;
    wake();
  }

  function onPointerLeave() {
    pointer.inside = false;
    pointer.held = false;
    wake();
  }

  function onVisibility() {
    last = 0;
    wake();
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  const intersection = new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);
    if (visible) {
      last = 0;
      wake();
    }
  });
  intersection.observe(container);

  function onLeave() {
    onPointerLeave();
  }

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerdown", onPointerDown, { passive: true });
  window.addEventListener("pointerup", onPointerUp, { passive: true });
  window.addEventListener("pointercancel", onPointerUp, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  document.addEventListener("visibilitychange", onVisibility);
  resize();

  return function destroy() {
    cancelAnimationFrame(raf);
    resizeObserver.disconnect();
    intersection.disconnect();
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("pointercancel", onPointerUp);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    document.removeEventListener("visibilitychange", onVisibility);
    [scene, ...levels.flat()].forEach((target) => {
      if (target.texture) glCtx.deleteTexture(target.texture);
      glCtx.deleteFramebuffer(target.framebuffer);
    });
    [sp, dp, bp, cp].forEach((item) => {
      glCtx.deleteProgram(item.program);
    });
    glCtx.deleteBuffer(buffer);
    glCtx.deleteVertexArray(vao);
    const loseExt = glCtx.getExtension("WEBGL_lose_context");
    if (loseExt && !canvas.isConnected) loseExt.loseContext();
    canvas.remove();
  };
}

export { mountLightfall };
