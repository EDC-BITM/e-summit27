/* LineSpiral — Vanilla WebGL2 port of the React Bits <LineSpiral /> component.
   Mounts onto a container element and renders a multi-layer glowing 3D spiral tunnel. */

export interface LineSpiralOptions {
  colors?: string[];
  colorSpread?: number;
  colorSpeed?: number;
  lines?: number;
  layers?: number;
  twist?: number;
  direction?: "clockwise" | "counterclockwise";
  speed?: number;
  spin?: number;
  thickness?: number;
  warp?: number;
  streaks?: number;
  depth?: number;
  blur?: number;
  glow?: number;
  brightness?: number;
  grain?: number;
  fade?: number;
  variation?: number;
  opacity?: number;
  intro?: boolean;
  mouseInteraction?: boolean;
  mouseStrength?: number;
  clickBurst?: boolean;
  lightMode?: boolean;
  paused?: boolean;
  dpr?: number;
}

interface PausableContainer extends HTMLElement {
  _setPaused?: (paused: boolean) => void;
}

interface ProgramJob {
  program: WebGLProgram;
  vertex: WebGLShader;
  fragment: WebGLShader;
}

interface LinkedProgram {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

interface SpiralTarget {
  texture: WebGLTexture | null;
  framebuffer: WebGLFramebuffer | null;
  width: number;
  height: number;
}

interface SpiralTargets {
  key: string;
  scene: SpiralTarget;
  levels: Array<{ a: SpiralTarget; b: SpiralTarget }>;
}

const MAX_COLORS = 8;
const MAX_PULSES = 3;
const MAX_LAYERS = 4;
const MAX_RENDER_DIM = 2400;
const BLOOM_LEVELS = 4;
const INTRO_SECONDS = 2.4;
const PULSE_SECONDS = 2.2;
const DEFAULT_COLORS = ["#f2f5ff", "#7fb2ff", "#2f6bff"];

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const SCENE = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform vec2 uLook;
uniform float uFocal;
uniform float uTravel;
uniform float uSpin;
uniform float uTwist;
uniform float uLines;
uniform float uLayers;
uniform float uWidth;
uniform float uWarp;
uniform float uWave;
uniform float uReach;
uniform float uBlur;
uniform float uSpread;
uniform float uHue;
uniform float uStreaks;
uniform float uStreakPhase;
uniform float uSeed;
uniform vec3 uColors[${MAX_COLORS}];
uniform float uColorCount;
uniform vec4 uPulses[${MAX_PULSES}];
uniform vec4 uCursor;
uniform vec2 uDrag;
uniform float uIntro;
uniform float uIntroHead;
out vec4 outColor;

const float TAU = 6.28318530718;

vec3 tint(float t) {
  float x = fract(t) * uColorCount;
  float i = floor(x);
  float f = x - i;
  f = f * f * (3.0 - 2.0 * f);
  int a = int(i);
  int b = int(mod(i + 1.0, uColorCount));
  return mix(uColors[a], uColors[b], f);
}

float hash(float n) {
  return fract(sin(n * 12.9898 + uSeed * 78.233) * 43758.5453);
}

vec3 strand(float k, float d, float layer, float depth, float halfWidth, float edge, float lz) {
  float id = mod(k, uLines) + layer * 13.0;
  float h1 = hash(id);
  float h2 = hash(id + 41.0);
  halfWidth *= 0.7 + 0.6 * hash(id + 7.0);
  float w = max(halfWidth, edge * 0.5);
  float t = clamp((w + edge - d) / (2.0 * edge), 0.0, 1.0);
  float body = t * t * (3.0 - 2.0 * t) * min(1.0, halfWidth / w);
  if (body <= 0.0) return vec3(0.0);
  body *= 1.0 - 0.35 * smoothstep(0.0, w + edge, d);
  float world = depth + uTravel;
  float band = pow(0.5 + 0.5 * sin(world * 1.1 + h1 * TAU + uStreakPhase), 6.0);
  float streak = mix(1.0, 0.3 + 2.6 * band, uStreaks);
  float strength = 0.35 + 0.65 * h2;
  float front = uIntro - h1 * 0.4;
  float reveal = smoothstep(front - 0.3, front, lz);
  float head = exp(-pow((lz - front) / 0.12, 2.0)) * uIntroHead;
  vec3 tone = tint(world * 0.06 * uSpread + uHue + h1 * 0.12);
  return tone * body * (strength * streak * reveal + head * 2.5);
}

float pulses(float lz) {
  float lift = 0.0;
  for (int k = 0; k < ${MAX_PULSES}; k++) {
    vec4 pulse = uPulses[k];
    if (pulse.w <= 0.0) continue;
    float band = lz - pulse.x;
    lift += pulse.y * exp(-band * band / 0.05);
  }
  return lift;
}

void main() {
  float px = 1.0 / uRes.y;
  vec2 screen = (gl_FragCoord.xy - 0.5 * uRes) * px;
  vec2 toCursor = screen - uCursor.xy;
  float spot = dot(toCursor, toCursor);
  float near = exp(-spot / 0.04);
  vec2 uv = screen - toCursor * uCursor.w * near - uDrag * exp(-spot / 0.08) - uLook;
  float r = max(length(uv), 1e-3);
  float angle = atan(uv.y, uv.x);
  float lr = log(r);
  float wave = uWarp * (0.55 * sin(lr * 1.9 + uWave) + 0.3 * sin(lr * 3.7 - uWave * 1.37 + 2.1));
  float slope = uWarp * (1.045 * cos(lr * 1.9 + uWave) + 1.11 * cos(lr * 3.7 - uWave * 1.37 + 2.1));
  float cursor = 1.0 + uCursor.z * near;
  vec3 light = vec3(0.0);
  for (int i = 0; i < ${MAX_LAYERS}; i++) {
    float layer = float(i);
    if (layer >= uLayers) break;
    float share = layer / max(uLayers - 1.0, 1.0);
    float radius = pow(1.8, layer);
    float depth = radius * uFocal / r;
    float far = 1.0 - smoothstep(uReach * 0.12, uReach, depth);
    if (far <= 0.0) continue;
    float lz = log(depth);
    float twist = uTwist * mix(1.0, 1.3, share);
    float bend = slope - twist;
    float gap = r * TAU / (uLines * sqrt(1.0 + bend * bend)) / px;
    float dense = smoothstep(2.5, 7.0, gap);
    float spin = uSpin * mix(1.0, 0.5, share) + hash(layer + 91.0) * TAU;
    float phase = (angle - twist * lz - spin - wave) * uLines / TAU;
    float nearest = floor(phase + 0.5);
    float offset = phase - nearest;
    float halfWidth = uWidth * r / radius / px;
    float soft = uBlur * 0.016 * max(log(1.6 / depth), 0.0) / px;
    float edge = sqrt(soft * soft + 0.36);
    float lift = pulses(lz);
    float weight = far * dense * mix(1.0, 0.55, share) * cursor;
    vec3 lit = strand(nearest, abs(offset) * gap, layer, depth, halfWidth, edge, lz);
    lit += strand(nearest + sign(offset), (1.0 - abs(offset)) * gap, layer, depth, halfWidth, edge, lz);
    light += (lit * (1.0 + lift) + vec3(dot(lit, vec3(0.3333))) * lift * 0.8) * weight;
  }
  outColor = vec4(light, 1.0);
}`;

const DOWN = `#version 300 es
precision highp float;
uniform sampler2D uSource;
uniform vec2 uTexel;
uniform float uExposure;
out vec4 outColor;
vec3 pick(vec2 at) {
  vec3 c = texture(uSource, at).rgb * uExposure;
  float peak = max(max(c.r, c.g), c.b);
  return c * smoothstep(0.3, 1.4, peak);
}
void main() {
  vec2 uv = gl_FragCoord.xy * 2.0 * uTexel;
  vec3 c = pick(uv + vec2(-0.5, -0.5) * uTexel);
  c += pick(uv + vec2(0.5, -0.5) * uTexel);
  c += pick(uv + vec2(-0.5, 0.5) * uTexel);
  c += pick(uv + vec2(0.5, 0.5) * uTexel);
  outColor = vec4(c * 0.25, 1.0);
}`;

const SHRINK = `#version 300 es
precision highp float;
uniform sampler2D uSource;
uniform vec2 uTexel;
out vec4 outColor;
void main() {
  vec2 uv = gl_FragCoord.xy * 2.0 * uTexel;
  vec3 c = texture(uSource, uv + vec2(-0.5, -0.5) * uTexel).rgb;
  c += texture(uSource, uv + vec2(0.5, -0.5) * uTexel).rgb;
  c += texture(uSource, uv + vec2(-0.5, 0.5) * uTexel).rgb;
  c += texture(uSource, uv + vec2(0.5, 0.5) * uTexel).rgb;
  outColor = vec4(c * 0.25, 1.0);
}`;

const BLUR = `#version 300 es
precision highp float;
uniform sampler2D uSource;
uniform vec2 uStep;
uniform vec2 uSize;
out vec4 outColor;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  vec3 c = texture(uSource, uv).rgb * 0.2270270;
  c += texture(uSource, uv + uStep * 1.3846154).rgb * 0.3162162;
  c += texture(uSource, uv - uStep * 1.3846154).rgb * 0.3162162;
  c += texture(uSource, uv + uStep * 3.2307692).rgb * 0.0702703;
  c += texture(uSource, uv - uStep * 3.2307692).rgb * 0.0702703;
  outColor = vec4(c, 1.0);
}`;

const UP = `#version 300 es
precision highp float;
uniform sampler2D uSource;
uniform sampler2D uBase;
uniform vec2 uSize;
out vec4 outColor;
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  outColor = vec4(texture(uBase, uv).rgb + texture(uSource, uv).rgb, 1.0);
}`;

const COMPOSITE = `#version 300 es
precision highp float;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uRes;
uniform float uExposure;
uniform float uGlow;
uniform float uGrain;
uniform float uFade;
uniform float uFrame;
uniform float uLightMode;
uniform float uOpacity;
out vec4 outColor;

float h31(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}

float feather(float x, float w) {
  if (w <= 0.0) return 1.0;
  float t = clamp(min(x, 1.0 - x) / w, 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec3 c = texture(uScene, uv).rgb * uExposure + texture(uBloom, uv).rgb * uGlow;
  vec3 col = 1.0 - exp(-c);
  col *= feather(uv.x, uFade * 0.34) * feather(uv.y, uFade * 0.44);
  float top = max(max(col.r, col.g), col.b);
  float noise = h31(vec3(floor(gl_FragCoord.xy), uFrame)) - 0.5;
  if (uLightMode > 0.5) {
    vec3 hue = col / max(top, 1e-3);
    float lum = dot(hue, vec3(0.2126, 0.7152, 0.0722));
    vec3 ink = clamp(hue * (0.42 / max(lum, 0.22)), 0.0, 1.0);
    ink = mix(ink, vec3(0.11, 0.12, 0.16), clamp(1.0 - (top - min(min(col.r, col.g), col.b)) * 3.0, 0.0, 1.0) * 0.85);
    float alpha = clamp(top * 1.4 - 0.05, 0.0, 1.0) * 0.95;
    alpha = clamp(alpha + noise * uGrain * alpha, 0.0, 1.0);
    outColor = vec4(ink * alpha, alpha) * uOpacity;
    return;
  }
  col = clamp(col + noise * uGrain * (0.25 + col), 0.0, 1.0);
  outColor = vec4(col, max(max(col.r, col.g), col.b)) * uOpacity;
}`;

const PROGRAMS = {
  scene: {
    source: SCENE,
    uniforms: [
      "uRes",
      "uLook",
      "uFocal",
      "uTravel",
      "uSpin",
      "uTwist",
      "uLines",
      "uLayers",
      "uWidth",
      "uWarp",
      "uWave",
      "uReach",
      "uBlur",
      "uSpread",
      "uHue",
      "uStreaks",
      "uStreakPhase",
      "uSeed",
      "uColors",
      "uColorCount",
      "uPulses",
      "uCursor",
      "uDrag",
      "uIntro",
      "uIntroHead",
    ],
  },
  down: { source: DOWN, uniforms: ["uSource", "uTexel", "uExposure"] },
  shrink: { source: SHRINK, uniforms: ["uSource", "uTexel"] },
  blur: { source: BLUR, uniforms: ["uSource", "uStep", "uSize"] },
  up: { source: UP, uniforms: ["uSource", "uBase", "uSize"] },
  composite: {
    source: COMPOSITE,
    uniforms: ["uScene", "uBloom", "uRes", "uExposure", "uGlow", "uGrain", "uFade", "uFrame", "uLightMode", "uOpacity"],
  },
} as const;
type ProgramName = keyof typeof PROGRAMS;
const NAMES = Object.keys(PROGRAMS) as ProgramName[];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function num(value: unknown, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

function startProgram(gl: WebGL2RenderingContext, source: string): ProgramJob | null {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, source);
  const program = vertex && fragment ? gl.createProgram() : null;
  if (!vertex || !fragment || !program) {
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    return null;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  return { program, vertex, fragment };
}

function finishProgram(gl: WebGL2RenderingContext, job: ProgramJob, names: readonly string[]): LinkedProgram | null {
  const linked = gl.getProgramParameter(job.program, gl.LINK_STATUS);
  if (!linked && !gl.isContextLost()) {
    [job.vertex, job.fragment].forEach((shader) => {
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(shader));
      }
    });
  }
  gl.deleteShader(job.vertex);
  gl.deleteShader(job.fragment);
  if (!linked) {
    gl.deleteProgram(job.program);
    return null;
  }
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  names.forEach((name) => {
    uniforms[name] = gl.getUniformLocation(job.program, name);
  });
  return { program: job.program, uniforms };
}

function buildSettings(opts?: LineSpiralOptions) {
  const o = opts || {};
  const palette = (Array.isArray(o.colors) && o.colors.length ? o.colors : DEFAULT_COLORS)
    .slice(0, MAX_COLORS)
    .map(String);
  return {
    colors: palette,
    colorSpread: clamp(num(o.colorSpread, 1), 0, 6),
    colorSpeed: num(o.colorSpeed, 0.15),
    lines: Math.round(clamp(num(o.lines, 5), 1, 24)),
    layers: Math.round(clamp(num(o.layers, 3), 1, MAX_LAYERS)),
    twist: clamp(num(o.twist, 1), -3, 3),
    turn: o.direction === "counterclockwise" ? 1 : -1,
    speed: num(o.speed, 1),
    spin: num(o.spin, 0.2),
    thickness: clamp(num(o.thickness, 1), 0.1, 6),
    warp: clamp(num(o.warp, 0.5), 0, 2),
    streaks: clamp(num(o.streaks, 0.6), 0, 1),
    depth: clamp(num(o.depth, 1), 0.2, 3),
    blur: clamp(num(o.blur, 0.35), 0, 2),
    glow: clamp(num(o.glow, 0.6), 0, 3),
    brightness: Math.max(0, num(o.brightness, 1)),
    grain: clamp(num(o.grain, 0), 0, 1),
    fade: clamp(num(o.fade, 0), 0, 1),
    variation: num(o.variation, 0),
    opacity: clamp(num(o.opacity, 1), 0, 1),
    intro: o.intro !== undefined ? o.intro : true,
    mouseInteraction: o.mouseInteraction !== undefined ? o.mouseInteraction : true,
    mouseStrength: clamp(num(o.mouseStrength, 1), 0, 3),
    clickBurst: o.clickBurst !== undefined ? o.clickBurst : true,
    lightMode: Boolean(o.lightMode),
    paused: Boolean(o.paused),
    dpr: o.dpr,
  };
}

function mountLineSpiral(container: PausableContainer | null, options?: LineSpiralOptions): (() => void) | null {
  if (!container) return null;
  container.classList.add("line-spiral-container");

  const canvas = document.createElement("canvas");
  canvas.className = "line-spiral-canvas";
  canvas.setAttribute("aria-hidden", "true");
  container.appendChild(canvas);

  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "default",
  });
  if (!gl) {
    canvas.remove();
    return null;
  }
  const glCtx = gl;

  const s = buildSettings(options);
  const parallel = glCtx.getExtension("KHR_parallel_shader_compile") as { COMPLETION_STATUS_KHR: number } | null;
  const floatTargets = Boolean(glCtx.getExtension("EXT_color_buffer_float"));
  const jobs: Partial<Record<ProgramName, ProgramJob>> = {};
  const programs: Partial<Record<ProgramName, LinkedProgram>> = {};
  let broken = false;

  NAMES.forEach((name) => {
    const job = startProgram(glCtx, PROGRAMS[name].source);
    if (!job) broken = true;
    else jobs[name] = job;
  });

  function finishAll() {
    NAMES.forEach((name) => {
      const job = jobs[name];
      if (!job) return;
      delete jobs[name];
      const done = finishProgram(glCtx, job, PROGRAMS[name].uniforms);
      if (done) programs[name] = done;
      else broken = true;
    });
    return !broken;
  }
  if (!parallel) finishAll();

  const vao = glCtx.createVertexArray();
  const probe = document.createElement("canvas");
  probe.width = 1;
  probe.height = 1;
  const probeContext = probe.getContext("2d", { willReadFrequently: true });
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const colorData = new Float32Array(MAX_COLORS * 3);
  const pulseData = new Float32Array(MAX_PULSES * 4);
  const state = {
    travel: 2,
    spin: 0,
    hue: 0,
    wave: 0,
    streak: 0,
    clock: 0,
    frame: 0,
    intro: s.intro && !reduce && !s.paused ? 0 : INTRO_SECONDS + 2,
    width: 1,
    height: 1,
    paletteKey: "",
    colorCount: 1,
    targets: null as SpiralTargets | null,
    pointer: { x: 0, y: 0, inside: false, placed: false },
    look: { x: 0, y: 0, vx: 0, vy: 0 },
    cursor: { x: 0, y: 0, glow: 0, energy: 0 },
    trail: { x: 0, y: 0 },
    drag: { x: 0, y: 0 },
    surge: 0,
    pulses: [] as Array<{ start: number }>,
  };
  let raf = 0;
  let last = 0;
  let visible = true;
  let alive = true;
  let lost = false;

  function toRgb(value: string): [number, number, number] {
    if (!probeContext || !value) return [1, 1, 1];
    const css = /^[0-9a-f]{3,8}$/i.test(value) ? "#" + value : value;
    probeContext.clearRect(0, 0, 1, 1);
    probeContext.fillStyle = "#000000";
    probeContext.fillStyle = css;
    probeContext.fillRect(0, 0, 1, 1);
    const data = probeContext.getImageData(0, 0, 1, 1).data;
    return [data[0] / 255, data[1] / 255, data[2] / 255];
  }

  function syncPalette() {
    const key = s.colors.join("|");
    if (key === state.paletteKey) return;
    state.paletteKey = key;
    colorData.fill(0);
    s.colors.forEach((color, index) => {
      colorData.set(toRgb(color), index * 3);
    });
    state.colorCount = s.colors.length;
  }

  function makeTarget(width: number, height: number): SpiralTarget {
    const texture = glCtx.createTexture();
    glCtx.bindTexture(glCtx.TEXTURE_2D, texture);
    glCtx.texImage2D(
      glCtx.TEXTURE_2D,
      0,
      floatTargets ? glCtx.RGBA16F : glCtx.RGBA8,
      width,
      height,
      0,
      glCtx.RGBA,
      floatTargets ? glCtx.HALF_FLOAT : glCtx.UNSIGNED_BYTE,
      null
    );
    glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_MIN_FILTER, glCtx.LINEAR);
    glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_MAG_FILTER, glCtx.LINEAR);
    glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_WRAP_S, glCtx.CLAMP_TO_EDGE);
    glCtx.texParameteri(glCtx.TEXTURE_2D, glCtx.TEXTURE_WRAP_T, glCtx.CLAMP_TO_EDGE);
    const framebuffer = glCtx.createFramebuffer();
    glCtx.bindFramebuffer(glCtx.FRAMEBUFFER, framebuffer);
    glCtx.framebufferTexture2D(glCtx.FRAMEBUFFER, glCtx.COLOR_ATTACHMENT0, glCtx.TEXTURE_2D, texture, 0);
    glCtx.clearColor(0, 0, 0, 1);
    glCtx.clear(glCtx.COLOR_BUFFER_BIT);
    glCtx.bindFramebuffer(glCtx.FRAMEBUFFER, null);
    return { texture, framebuffer, width, height };
  }

  function freeTarget(target: SpiralTarget) {
    glCtx.deleteTexture(target.texture);
    glCtx.deleteFramebuffer(target.framebuffer);
  }

  function freeTargets() {
    if (!state.targets) return;
    freeTarget(state.targets.scene);
    state.targets.levels.forEach((level) => {
      freeTarget(level.a);
      freeTarget(level.b);
    });
    state.targets = null;
  }

  function syncTargets() {
    const w = canvas.width;
    const h = canvas.height;
    const key = w + "x" + h;
    if (state.targets && state.targets.key === key) return;
    freeTargets();
    const levels: Array<{ a: SpiralTarget; b: SpiralTarget }> = [];
    let lw = w;
    let lh = h;
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      lw = Math.max(1, Math.round(lw / 2));
      lh = Math.max(1, Math.round(lh / 2));
      levels.push({ a: makeTarget(lw, lh), b: makeTarget(lw, lh) });
    }
    state.targets = { key, scene: makeTarget(w, h), levels };
  }

  function draw(program: LinkedProgram, target: SpiralTarget | null, width: number, height: number) {
    glCtx.bindFramebuffer(glCtx.FRAMEBUFFER, target ? target.framebuffer : null);
    glCtx.viewport(0, 0, width, height);
    glCtx.useProgram(program.program);
    glCtx.drawArrays(glCtx.TRIANGLES, 0, 3);
  }

  function bind(unit: number, texture: WebGLTexture | null) {
    glCtx.activeTexture(glCtx.TEXTURE0 + unit);
    glCtx.bindTexture(glCtx.TEXTURE_2D, texture);
  }

  function render() {
    const scene = programs.scene;
    const down = programs.down;
    const shrink = programs.shrink;
    const blur = programs.blur;
    const up = programs.up;
    const composite = programs.composite;
    if (!scene || !down || !shrink || !blur || !up || !composite || broken || lost) return;
    syncPalette();
    syncTargets();
    if (!state.targets) return;
    const targets = state.targets;
    const w = canvas.width;
    const h = canvas.height;
    glCtx.disable(glCtx.BLEND);
    glCtx.bindVertexArray(vao);

    const reach = 12 * s.depth;
    const seed = Math.abs(Math.round(s.variation));
    const u = scene.uniforms;
    glCtx.useProgram(scene.program);
    glCtx.uniform2f(u.uRes, w, h);
    glCtx.uniform2f(u.uLook, state.look.x, state.look.y);
    glCtx.uniform1f(u.uFocal, 0.9);
    glCtx.uniform1f(u.uTravel, state.travel + (seed % 37) * 1.7);
    glCtx.uniform1f(u.uSpin, (state.spin + (seed % 17) * 0.37) * s.turn);
    glCtx.uniform1f(u.uTwist, s.twist * 2.6 * s.turn);
    glCtx.uniform1f(u.uLines, s.lines);
    glCtx.uniform1f(u.uLayers, s.layers);
    glCtx.uniform1f(u.uWidth, 0.0075 * s.thickness);
    glCtx.uniform1f(u.uWarp, s.warp * 0.4);
    glCtx.uniform1f(u.uWave, state.wave + (seed % 23) * 0.61);
    glCtx.uniform1f(u.uReach, reach);
    glCtx.uniform1f(u.uBlur, s.blur * (s.lightMode ? 0.3 : 1));
    glCtx.uniform1f(u.uSpread, s.colorSpread);
    glCtx.uniform1f(u.uHue, state.hue + (seed % 11) * 0.09);
    glCtx.uniform1f(u.uStreaks, s.streaks);
    glCtx.uniform1f(u.uStreakPhase, state.streak + (seed % 13) * 0.83);
    glCtx.uniform1f(u.uSeed, (seed % 29) * 0.173);
    glCtx.uniform3fv(u.uColors, colorData);
    glCtx.uniform1f(u.uColorCount, state.colorCount);
    pulseData.fill(0);
    state.pulses.forEach((pulse, index) => {
      const age = state.clock - pulse.start;
      const life = 1 - age / PULSE_SECONDS;
      pulseData[index * 4] = Math.log(reach) - age * 1.9;
      pulseData[index * 4 + 1] = 6 * life * life;
      pulseData[index * 4 + 3] = 1;
    });
    glCtx.uniform4fv(u.uPulses, pulseData);
    const lens = state.cursor.glow * Math.min(0.3, 0.12 * s.mouseStrength);
    const lift = state.cursor.glow * s.mouseStrength * (0.25 + 0.45 * state.cursor.energy);
    glCtx.uniform4f(u.uCursor, state.cursor.x, state.cursor.y, lift, lens);
    glCtx.uniform2f(u.uDrag, state.drag.x, state.drag.y);
    const ramp = clamp(state.intro / INTRO_SECONDS, 0, 1);
    const eased = 1 - Math.pow(1 - ramp, 3);
    const done = ramp >= 1;
    glCtx.uniform1f(u.uIntro, done ? -20 : Math.log(reach) + 0.4 - eased * (Math.log(reach) + 1.6));
    glCtx.uniform1f(u.uIntroHead, done ? 0 : 1 - eased);
    draw(scene, targets.scene, w, h);

    const exposure = 2.6 * s.brightness;
    let source = targets.scene;
    targets.levels.forEach((level, index) => {
      const passProg = index === 0 ? down : shrink;
      glCtx.useProgram(passProg.program);
      bind(0, source.texture);
      glCtx.uniform1i(passProg.uniforms.uSource, 0);
      glCtx.uniform2f(passProg.uniforms.uTexel, 1 / source.width, 1 / source.height);
      if (index === 0) glCtx.uniform1f(passProg.uniforms.uExposure, exposure);
      draw(passProg, level.a, level.a.width, level.a.height);
      glCtx.useProgram(blur.program);
      glCtx.uniform1i(blur.uniforms.uSource, 0);
      glCtx.uniform2f(blur.uniforms.uSize, level.a.width, level.a.height);
      bind(0, level.a.texture);
      glCtx.uniform2f(blur.uniforms.uStep, 1 / level.a.width, 0);
      draw(blur, level.b, level.a.width, level.a.height);
      bind(0, level.b.texture);
      glCtx.uniform2f(blur.uniforms.uStep, 0, 1 / level.a.height);
      draw(blur, level.a, level.a.width, level.a.height);
      source = level.a;
    });
    for (let i = targets.levels.length - 2; i >= 0; i--) {
      const level = targets.levels[i];
      glCtx.useProgram(up.program);
      bind(0, targets.levels[i + 1].a.texture);
      bind(1, level.a.texture);
      glCtx.uniform1i(up.uniforms.uSource, 0);
      glCtx.uniform1i(up.uniforms.uBase, 1);
      glCtx.uniform2f(up.uniforms.uSize, level.b.width, level.b.height);
      draw(up, level.b, level.b.width, level.b.height);
      const swap = level.a;
      level.a = level.b;
      level.b = swap;
    }

    const cu = composite.uniforms;
    glCtx.useProgram(composite.program);
    bind(0, targets.scene.texture);
    bind(1, targets.levels[0].a.texture);
    glCtx.uniform1i(cu.uScene, 0);
    glCtx.uniform1i(cu.uBloom, 1);
    glCtx.uniform2f(cu.uRes, w, h);
    glCtx.uniform1f(cu.uExposure, exposure);
    glCtx.uniform1f(cu.uGlow, s.glow * (s.lightMode ? 0.06 : 0.6));
    glCtx.uniform1f(cu.uGrain, s.grain);
    glCtx.uniform1f(cu.uFade, s.fade);
    glCtx.uniform1f(cu.uFrame, state.frame % 977);
    glCtx.uniform1f(cu.uLightMode, s.lightMode ? 1 : 0);
    glCtx.uniform1f(cu.uOpacity, s.opacity);
    draw(composite, null, w, h);
    glCtx.bindVertexArray(null);
  }

  function resize() {
    if (!container) return;
    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const base = Math.min(s.dpr || window.devicePixelRatio || 1, 2);
    const longest = Math.max(width, height) * base;
    const ratio = longest > MAX_RENDER_DIM ? (base * MAX_RENDER_DIM) / longest : base;
    const pixelWidth = Math.max(1, Math.round(width * ratio));
    const pixelHeight = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    state.width = width;
    state.height = height;
    render();
  }

  function pending() {
    return NAMES.filter((name) => jobs[name]);
  }

  function compiling() {
    return NAMES.some((name) => {
      const job = jobs[name];
      return Boolean(job && parallel && !glCtx.getProgramParameter(job.program, parallel.COMPLETION_STATUS_KHR));
    });
  }

  function ready() {
    if (broken) return false;
    if (!pending().length) return true;
    if (!parallel || compiling()) return false;
    return finishAll();
  }

  function frame(now: number) {
    raf = 0;
    if (!container || !alive || !visible || document.hidden || lost || s.paused || container.style.visibility === "hidden") return;
    if (!ready()) {
      if (!broken && pending().length) raf = requestAnimationFrame(frame);
      return;
    }
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    last = now;
    const moving = !s.paused && !reduce;
    const pointer = state.pointer;
    const look = state.look;
    const cursor = state.cursor;
    const trail = state.trail;
    const drag = state.drag;
    if (moving) {
      state.clock += dt;
      state.frame += 1;
      state.intro += dt;
      state.surge *= Math.exp(-dt / 0.5);
      const ramp = clamp(state.intro / INTRO_SECONDS, 0, 1);
      const pace = s.speed * (0.4 + 0.6 * ramp * ramp) * (1 + state.surge * 3);
      state.travel += dt * pace * 1.6;
      state.spin += dt * s.spin * (1 + state.surge * 2);
      state.hue += dt * s.colorSpeed * 0.1;
      state.wave += dt * (0.45 + Math.abs(s.speed) * 0.2);
      state.streak += dt * (0.8 + state.surge * 2);
      state.pulses = state.pulses.filter((pulse) => state.clock - pulse.start < PULSE_SECONDS);
    } else if (state.intro < INTRO_SECONDS) {
      state.intro = INTRO_SECONDS + 2;
    }

    const active = s.mouseInteraction && pointer.inside && !reduce;
    const aspect = state.width / state.height;
    const px = (pointer.x / state.width - 0.5) * aspect;
    const py = 0.5 - pointer.y / state.height;
    const drift = moving ? 0.025 : 0;
    const goalX = Math.sin(state.clock * 0.21) * drift * aspect;
    const goalY = Math.sin(state.clock * 0.17 + 1.3) * drift;
    const glowGoal = active ? 1 : 0;

    if (dt > 0) {
      look.vx += (24 * (goalX - look.x) - 9 * look.vx) * dt;
      look.vy += (24 * (goalY - look.y) - 9 * look.vy) * dt;
      look.x += look.vx * dt;
      look.y += look.vy * dt;
      if (active) {
        const follow = 1 - Math.exp(-dt / 0.06);
        const stepX = (px - cursor.x) * follow;
        const stepY = (py - cursor.y) * follow;
        cursor.x += stepX;
        cursor.y += stepY;
        const spd = Math.hypot(stepX, stepY) / dt;
        cursor.energy += (Math.min(1, spd * 0.8) - cursor.energy) * (1 - Math.exp(-dt / 0.25));
      } else {
        cursor.energy *= Math.exp(-dt / 0.4);
      }
      const lag = 1 - Math.exp(-dt / 0.22);
      trail.x += (cursor.x - trail.x) * lag;
      trail.y += (cursor.y - trail.y) * lag;
      const limit = 0.032 * Math.min(s.mouseStrength, 2) * cursor.glow;
      const pullX = (cursor.x - trail.x) * 0.7;
      const pullY = (cursor.y - trail.y) * 0.7;
      const pull = Math.hypot(pullX, pullY);
      const scale = pull > limit ? limit / pull : 1;
      drag.x = pullX * scale;
      drag.y = pullY * scale;
      cursor.glow += (glowGoal - cursor.glow) * (1 - Math.exp(-dt / 0.3));
    }
    render();
    const settling =
      Math.hypot(look.vx, look.vy) > 0.0005 ||
      Math.hypot(goalX - look.x, goalY - look.y) > 0.0005 ||
      Math.hypot(cursor.x - trail.x, cursor.y - trail.y) > 0.0005 ||
      cursor.energy > 0.002 ||
      Math.abs(glowGoal - cursor.glow) > 0.002;
    if (moving || settling) raf = requestAnimationFrame(frame);
    else last = 0;
  }

  function wake() {
    if (!container) return;
    if (!raf && alive && visible && !document.hidden && !lost && !s.paused && container.style.visibility !== "hidden") {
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

  function locate(event: PointerEvent) {
    if (!container) return { x: 0, y: 0, inside: false };
    const rect = container.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    return { x, y, inside: x >= 0 && y >= 0 && x <= rect.width && y <= rect.height };
  }

  function onPointerMove(event: PointerEvent) {
    if (!container || s.paused || container.style.visibility === "hidden") return;
    const spot = locate(event);
    const pointer = state.pointer;
    if (spot.inside && !pointer.placed) {
      state.cursor.x = (spot.x / Math.max(state.width, 1) - 0.5) * (state.width / Math.max(state.height, 1));
      state.cursor.y = 0.5 - spot.y / Math.max(state.height, 1);
      if (state.cursor.glow < 0.05) {
        state.trail.x = state.cursor.x;
        state.trail.y = state.cursor.y;
      }
    }
    pointer.x = spot.x;
    pointer.y = spot.y;
    pointer.inside = spot.inside;
    pointer.placed = spot.inside;
    wake();
  }

  function onPointerDown(event: PointerEvent) {
    if (!s.mouseInteraction || !s.clickBurst || event.button !== 0 || reduce || s.paused) return;
    if (event.target instanceof Element && event.target.closest('a, button, input, textarea, select, label, [role="button"]')) {
      return;
    }
    const spot = locate(event);
    if (!spot.inside) return;
    state.surge = Math.min(1.5, state.surge + 1);
    state.pulses.push({ start: state.clock });
    while (state.pulses.length > MAX_PULSES) state.pulses.shift();
    wake();
  }

  function onPointerLeave() {
    state.pointer.inside = false;
    state.pointer.placed = false;
    wake();
  }

  function onVisibility() {
    last = 0;
    wake();
  }

  function onLost(event: Event) {
    event.preventDefault();
    lost = true;
    cancelAnimationFrame(raf);
    raf = 0;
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

  window.addEventListener("pointermove", onPointerMove, { passive: true });
  window.addEventListener("pointerdown", onPointerDown);
  document.documentElement.addEventListener("pointerleave", onPointerLeave);
  document.addEventListener("visibilitychange", onVisibility);
  canvas.addEventListener("webglcontextlost", onLost);
  resize();
  wake();

  return function destroy() {
    alive = false;
    cancelAnimationFrame(raf);
    resizeObserver.disconnect();
    intersection.disconnect();
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerdown", onPointerDown);
    document.documentElement.removeEventListener("pointerleave", onPointerLeave);
    document.removeEventListener("visibilitychange", onVisibility);
    canvas.removeEventListener("webglcontextlost", onLost);
    if (!glCtx.isContextLost()) {
      glCtx.deleteVertexArray(vao);
      freeTargets();
      NAMES.forEach((name) => {
        const program = programs[name];
        if (program) glCtx.deleteProgram(program.program);
      });
    }
    const loseExt = glCtx.getExtension("WEBGL_lose_context");
    if (loseExt && !canvas.isConnected) loseExt.loseContext();
    canvas.remove();
  };
}

export { mountLineSpiral };
