/* The grain storm: fine matte powder that spells the word and then rests as a ribbon. One set of
   GPU points; all movement and light is worked out in the vertex shader. */

import {
  BufferAttribute,
  BufferGeometry,
  DepthTexture,
  GLSL3,
  HalfFloatType,
  LinearFilter,
  Matrix3,
  Matrix4,
  Mesh,
  NearestFilter,
  NoBlending,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { placeLetters } from "./letters";
import { buildLine, LETTER, type Closing, type Line } from "./line";
import { readPalette } from "./palette";
import type { Panel } from "./panel";
import { createGrainPicture } from "./picture";
import { createQuality } from "./quality";
import { CAPTURE_FRAGMENT, CAPTURE_VERTEX, CASTER_VERTEX, GRAIN_FRAGMENT, GRAIN_VERTEX, SPACE } from "./shaders";
import { stanceOf, type ShapeName } from "./objects";
import { LEAN, loadShape, MOST_PARTS, SHAPE_TEXTURE_WIDTH, sorted, turned, type Cloud } from "./shapes";
import { ease, grainMoment, GUST_AT, TITLE_AT } from "./timeline";
import { FADE } from "./transition";

export type Box = { left: number; right: number; top: number; bottom: number };

const PHONE_WIDTH = 860;
const DEVICE = {
  desktop: { grains: 120_000, ratio: 2, size: 0.0135, shadow: 1024, least: 1.8 },
  phone: { grains: 30_000, ratio: 2, size: 0.0098, shadow: 512, least: 2.9 },
};
const MOST_PIXELS = 4_500_000;
const WORD_WIDTH = 10;
/** Share of the grains that build the word. The rest stay in the ribbons behind it. */
const IN_WORD = 0.86;
/** The word is laid down in three bands. The outer two travel as the halves of one wide ribbon. */
const BANDS = 3;
const MAX_CLEAR = 14;
/** The page's text rises this many pixels into place. */
const SLIDE = 44;

/** The ribbon beside the title, in screen terms (-1..1), with depth. It flows from first to last. */
const PATHS = {
  desktop: [[0.36, -1.08, 0.2], [0.62, -0.7, 0.8], [0.78, -0.18, 0.2], [0.46, 0.2, -0.4], [0.62, 0.64, 0.2], [1.3, 0.92, 0.6]],
  // Between the numbers and the line-up, up the free right side, and out over the title.
  phone: [[-1.35, -0.19, -0.3], [0.25, -0.16, 0.1], [0.95, 0.2, 0], [0.82, 0.72, 0.3], [-0.2, 0.86, 0.1], [-1.35, 0.78, -0.4]],
};
/** Seconds from one object to the next. */
const MOVE = 0.9;
/** The most the grains may hurry when the page jumps, in whole trips from hero to panel per second. */
const HURRY = 3.6;
/** Back up it goes faster, and it sets off early: the hero must not wait for its ribbon. */
const HURRY_HOME = 9;
const FORESIGHT = 0.12;
/** The same between the last object and the closing line, and how it stands: turned a little, so that its depth shows. */
const HURRY_CLOSE = 1.9;
/** The last object breaks up much faster, and the finished line is blown away in this many seconds. */
const HURRY_LEAVE = 4.2;
const BLOWN_IN = 1;
const LINE_TURN = { x: 0.2, y: -0.08, rise: 0.5 };
/** The line waits here in the window until the page brings its place up to it. */
const LINE_WAITS = 0.78;
/** Size of a grain on the line, compared with the distance to its neighbours. */
const LINE_GRAIN = 1.25;
/** Milliseconds before a failed download is tried again. */
const TRY_AGAIN = 8000;
/** Size of a grain on an object, compared with the distance to its neighbours. */
const SHAPE_GRAIN = 2.15;
/** With fades: seconds for the old object to go and for the new one to come, and how far that one moves up. */
const FADE_OUT = 0.18;
const FADE_IN = 0.3;
const RISE = 8;
/** An event must stay the active one this long before its object comes: on a fast scroll only the last one does. */
const CALM_FOR = 0.15;
/** The panel is in place this many pixels early, and has left its place this many pixels further up. */
const [IN_PLACE, OUT_OF_PLACE] = [12, 50];
/** The page's own closing text comes and goes in this many seconds, never together with the grains. */
const [TEXT_IN, TEXT_OUT] = [0.35, 0.15];
/** How fast the closing line may gather, in whole lines per second. */
const GATHER = 1.1;
const EYE = 13;
const TALL = EYE * Math.tan((15 * Math.PI) / 180);

export type Subject = ShapeName | "ribbon";

function randomFrom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 0..1 by order, so grains end up evenly spread however unevenly the values lie. */
function ranks(values: Float32Array) {
  const order = new Uint32Array(values.length).map((_, i) => i).sort((a, b) => values[a] - values[b]);
  const out = new Float32Array(values.length);
  order.forEach((i, rank) => (out[i] = (rank + 0.5) / values.length));
  return out;
}

export async function createGrains(host: HTMLElement, options: {
  textBoxes: (withPin: boolean) => Box[];
  panel?: () => Panel | null;
  /** The end of the page, for a picture this high. */
  closing?: (height: number) => Closing | null;
  /** Phones: where the strip shows its part of the picture. */
  strip?: HTMLCanvasElement;
  /** Phones: the site's logo over the hero, which the ribbon stays clear of. */
  mark?: () => Box | null;
  onTitle?: () => void;
  /** How much of the real closing line should be seen: all of it whenever the grains do not spell it. */
  onLine?: (seen: number, grains: boolean) => void;
}) {
  const phone = host.clientWidth <= PHONE_WIDTH;
  const device = phone ? DEVICE.phone : DEVICE.desktop;
  const total = device.grains;
  const random = randomFrom(27);
  const palette = readPalette(host);

  const family = getComputedStyle(host).getPropertyValue("--font-inter") || "Inter, sans-serif";
  await document.fonts.load(`900 40px ${family}`, "EVENTS");

  const renderer = new WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.autoClear = false;
  host.appendChild(renderer.domElement);
  const camera = new PerspectiveCamera(30, 1, 0.3, 80);

  // ---- Grains ----
  const members = Math.round(total * IN_WORD);
  const letters = placeLetters("EVENTS", family, WORD_WIDTH, members, random);
  const position = new Float32Array(total * 3);
  const normal = new Float32Array(total * 3);
  const seat = new Float32Array(total * 4);
  const rand = new Float32Array(total * 4).map(random);
  position.set(letters.at);
  normal.set(letters.normal);
  // Each ribbon is laid down as one band of the word, in order, so the ribbons stay whole as they land.
  const along = ranks(letters.face.map((_, i) => letters.at[i * 3] + (random() - 0.5) * 0.5));
  const down = ranks(letters.face.map((_, i) => letters.at[i * 3 + 1] + (random() - 0.5) * 0.25));
  for (let i = 0; i < total; i++) {
    if (i < members) {
      const band = Math.min(BANDS - 1, Math.floor(down[i] * BANDS));
      const across = down[i] * BANDS - band;
      seat.set([along[i], band === 1 ? across : (across + band / 2) / 2, band % 2, letters.face[i]], i * 4);
    } else {
      seat.set([random(), random(), random() < 0.8 ? 1 : 0, -1], i * 4);
    }
  }
  const dust = new BufferGeometry();
  dust.setAttribute("position", new BufferAttribute(position, 3));
  dust.setAttribute("aNormal", new BufferAttribute(normal, 3));
  dust.setAttribute("aSeat", new BufferAttribute(seat, 4));
  dust.setAttribute("aRand", new BufferAttribute(rand, 4));
  // Where each grain rests along the ribbon (the same sum as in the shader), in order.
  const order = sorted(total, (i) => {
    const a = seat[i * 4];
    if (i >= members) return rand[i * 4 + 1];
    return 0.42 + (1 - a) * (rand[i * 4 + 2] <= 0.45 ? -0.42 : 0.58) + 0.1 * (rand[i * 4] - 0.5);
  });
  const rank = new Float32Array(total);
  order.forEach((i, k) => (rank[i] = (k + 0.5) / total));
  dust.setAttribute("aOrder", new BufferAttribute(rank, 1));

  // ---- Shared values ----
  const size = new Vector2();
  const core = new Vector2();
  const light = new Vector3();
  const key = new Vector3();
  const heroLight = new Vector3();
  const sun = new OrthographicCamera(-1, 1, 1, -1, 4, 40);
  const shadow = new WebGLRenderTarget(device.shadow * 2, device.shadow);
  shadow.depthTexture = new DepthTexture(device.shadow * 2, device.shadow);
  /** Two notebooks of where every grain was: one is read while the other is written. */
  const notebook = () =>
    new WebGLRenderTarget(SHAPE_TEXTURE_WIDTH, Math.ceil(total / SHAPE_TEXTURE_WIDTH), {
      count: 3, type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, depthBuffer: false,
    });
  const notes = [notebook(), notebook()];
  // Fades never write in them, but their size also tells every grain where to look up its seat.
  if (FADE) renderer.initRenderTarget(notes[0]);
  const airMap = new WebGLRenderTarget(4, 4, { type: HalfFloatType, minFilter: LinearFilter, depthBuffer: false });

  const air = {
    uCore: { value: core },
    uAspect: { value: 1 },
    uTime: { value: 0 },
    uAir: { value: new Vector4() },
    uWide: { value: 1 },
    uQuiet: { value: new Vector4() },
    uFirst: { value: 1 },
    uSecond: { value: new Vector4(0, 0, 1, 0) },
    uBehind: { value: 0 },
    uGlow: { value: palette.glow },
  };
  const place = {
    uClock: { value: 0 },
    uSettled: { value: 0 },
    uFlap: { value: 0 },
    uBuild: { value: 0 },
    uGust: { value: -1 },
    uWordy: { value: 0 },
    uWordSize: { value: 1 },
    uSpread: { value: 1 },
    uNarrow: { value: phone ? 0.5 : 1 },
    uPath: { value: Array.from({ length: 6 }, () => new Vector3()) },
    uFlow: { value: 0 },
    uGates: { value: [new Vector3(), new Vector3()] },
    uGateWide: { value: 0.1 },
    uSlot: { value: new Vector3() },
    uMove: { value: MOVE },
    uSolid: { value: 0 },
    uShapeAt: { value: null as Texture | null },
    uShapeNormal: { value: null as Texture | null },
    uFromAt: { value: (notes[0]?.textures[0] ?? null) as Texture | null },
    uFromNormal: { value: (notes[0]?.textures[1] ?? null) as Texture | null },
    uFromSpeed: { value: (notes[0]?.textures[2] ?? null) as Texture | null },
    uShapeTurn: { value: new Matrix3() },
    uHover: { value: new Vector3() },
    uShapeSize: { value: 1 },
    uPart: { value: Array.from({ length: MOST_PARTS }, () => new Matrix4()) },
    uBends: { value: 0 },
    uBend: { value: new Vector4() },
    uDust: { value: new Vector3(1, 0, 0) },
    uLeave: { value: 0 },
    uClose: { value: 0 },
    uDrift: { value: 0 },
    uLineAt: { value: null as Texture | null },
    uLineNormal: { value: null as Texture | null },
    uLineTurn: { value: new Matrix3() },
    uLineSize: { value: 1 },
    uLineWide: { value: 1 },
    uLineSlot: { value: new Vector3() },
    uFade: { value: FADE ? 1 : 0 },
    uShown: { value: 1 },
  };
  const look = {
    uSize: { value: new Vector3(device.size, 1, 1) },
    uShift: { value: [new Vector2(), new Vector2(), new Vector2()] },
    uPixels: { value: 1 },
    uKeep: { value: 1 },
    uClear: { value: Array.from({ length: MAX_CLEAR }, () => new Vector4()) },
    uClearOn: { value: new Array<number>(MAX_CLEAR).fill(0) },
    /** How softly the grains thin out above and below each text: loose ones, and those on an object. */
    uClearSoft: { value: Array.from({ length: MAX_CLEAR }, () => new Vector2(0.07, 0.07)) },
    uClearAhead: { value: new Array<number>(MAX_CLEAR).fill(0) },
    uLeast: { value: device.least },
    uClearCount: { value: 0 },
    uSlide: { value: 0 },
    uMark: { value: new Vector4(-9, -9, -9, -9) },
    uMarkOn: { value: 0 },
    uShadowMatrix: { value: [new Matrix4(), new Matrix4()] },
    uShadow: { value: shadow.depthTexture },
    uKey: { value: [key, new Vector3(-0.68, 0.62, 0.40).normalize()] },
    uFog: { value: 0 },
    uAirMap: { value: airMap.texture },
    uRamp: { value: palette.ramps },
    uHot: { value: palette.hot },
    uBright: { value: 1 },
    uSpare: { value: 0 },
  };
  const powder = new ShaderMaterial({
    uniforms: { ...place, ...look },
    vertexShader: GRAIN_VERTEX,
    fragmentShader: GRAIN_FRAGMENT,
    blending: NoBlending,
    alphaToCoverage: true,
  });
  const caster = new ShaderMaterial({
    uniforms: { ...place, uShadowMatrix: look.uShadowMatrix, uDot: { value: new Vector2(2.5, 3.6) } },
    vertexShader: CASTER_VERTEX,
    fragmentShader: `void main() { gl_FragColor = vec4(1.0); }`,
  });

  const writer = new ShaderMaterial({
    uniforms: place,
    vertexShader: CAPTURE_VERTEX,
    fragmentShader: CAPTURE_FRAGMENT,
    glslVersion: GLSL3,
    blending: NoBlending,
    depthTest: false,
    depthWrite: false,
  });

  const haze = new FullScreenQuad(
    new ShaderMaterial({
      uniforms: air,
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `varying vec2 vUv; ${SPACE} void main() { gl_FragColor = vec4(space(vUv), 1.0); }`,
      depthTest: false,
      depthWrite: false,
    })
  );
  const picture = createGrainPicture(renderer, palette.ground);
  const sky = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: { uAirMap: look.uAirMap },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform sampler2D uAirMap; void main() { gl_FragColor = vec4(texture2D(uAirMap, vUv).rgb, 1.0); }`,
      depthWrite: false,
      depthTest: false,
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  const grains = new Points(dust, powder);
  grains.frustumCulled = false;
  const scene = new Scene();
  scene.add(sky, grains);

  // ---- Size and layout ----
  let ratio = 0;
  let width = 0;
  let height = 0;
  const setRatio = (next: number) => {
    const { clientWidth, clientHeight } = renderer.domElement;
    if (next === ratio && width === clientWidth && height === clientHeight) return;
    ratio = next;
    width = clientWidth;
    height = clientHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    renderer.getDrawingBufferSize(size);
    picture.setSize(size.x, size.y);
    airMap.setSize(size.x >> 2, size.y >> 2);
  };
  // ---- What the panel shows ----
  let subject: Subject = "ribbon";
  let wanted: Subject = "ribbon";
  let disposed = false;
  const shapes = new Map<ShapeName, Cloud>();
  const loading = new Map<ShapeName, Promise<void>>();
  const stop = new AbortController();
  /** When a download failed, so that it is not asked for again on every frame. */
  const failed = new Map<ShapeName, number>();
  /** Fetches an object, once. If that fails, the calm ribbon stays, and it is tried again after a while. */
  const load = (name: ShapeName) => {
    if (shapes.has(name)) return Promise.resolve();
    const known = loading.get(name);
    if (known) return known;
    if (performance.now() - (failed.get(name) ?? -Infinity) < TRY_AGAIN) return Promise.resolve();
    const work = loadShape(name, !phone, total, order, random, stop.signal)
      .then((cloud) => {
        if (disposed) {
          cloud.at.dispose();
          cloud.normal.dispose();
          return;
        }
        renderer.initTexture(cloud.at);
        renderer.initTexture(cloud.normal);
        shapes.set(name, cloud);
        quality.settle();
        // A held picture does not come back by itself.
        if (still && wanted === name) {
          finish();
          draw();
        }
      })
      .catch(() => void failed.set(name, performance.now()))
      .finally(() => loading.delete(name));
    loading.set(name, work);
    return work;
  };
  // ---- The closing line ----
  let closing: Closing | null = null;
  let line: Line | null = null;
  let lineWork: ReturnType<typeof buildLine> | null = null;
  let leave = 0;
  let close = 0;
  let drift = 0;
  let shown = -1;
  // ---- With fades ----
  /** What the grains are at the moment. They are only ever one of these. */
  let role: "hero" | "panel" | "line" = "hero";
  /** 0 to 1 as it fades in, the same for its last few pixels up, and how much the scroll leaves of the hero's ribbon. */
  let faded = 1;
  let arrived = 1;
  let ribbon = 1;
  /** Seconds since the wanted object changed; how much of the page's own closing text is seen; the light behind an object. */
  let wantedFor = 9;
  let text = 0;
  let behind = 0;
  /** What the grains should be, where the page is now. */
  const roleAt = (goal: number): typeof role => {
    if (!panel) return "hero";
    if (held !== null) return held ? "panel" : "hero";
    if (closing?.gone()) return "line";
    const missing = panel.top * (1 - Math.min(1, goal * 1.02));
    return missing < (role === "panel" ? OUT_OF_PLACE : IN_PLACE) ? "panel" : "hero";
  };
  /** Takes on another role, unseen. False while its object or its letters are not there yet. */
  const become = (next: typeof role) => {
    if (next === "panel") {
      if (wanted === "ribbon") return false;
      if (!shapes.has(wanted)) {
        void load(wanted);
        return false;
      }
      send(wanted);
    }
    if (next === "line" && !lineReady()) return false;
    role = next;
    close = drift = 0;
    return true;
  };
  const fade = (dt: number, goal: number) => {
    wantedFor += dt;
    const next = roleAt(goal);
    const right = next === role && (role !== "panel" || wanted === subject);
    if (right) faded = Math.min(1, faded + dt / FADE_IN);
    else {
      faded = Math.max(0, faded - dt / FADE_OUT);
      if (faded === 0 && (next !== "panel" || wantedFor > CALM_FOR)) become(next);
    }
    if (right || faded === 0) arrived = faded;
    if (role === "panel" && right && faded === 1) built += dt;

    // The closing line: grains, then nothing, then the page's own text; and the same way back.
    const ready = lineReady();
    if (next === "line" && !ready) lineMore();
    const said = !!closing?.said();
    const mine = role === "line" && next === "line";
    if (!ready) text = 1;
    else if (mine && said && drift === 1) text = Math.min(1, text + dt / TEXT_IN);
    else text = Math.max(0, text - dt / TEXT_OUT);
    if (mine) {
      const to = text > 0 && !said ? close : closing!.goal();
      const step = (to - close) * (1 - Math.exp(-dt * 9));
      close += Math.min(dt * GATHER, Math.max(-dt * GATHER * 1.6, step));
      if (Math.abs(to - close) < 0.0005) close = to;
      const pace = (dt / BLOWN_IN) * (closing!.ending() ? 2 : 1.2);
      // Nothing to clear away if the visitor jumped right past the line.
      if (said) drift = close < 0.05 ? 1 : Math.min(1, drift + pace);
      else if (text === 0) drift = Math.max(0, drift - pace);
    }
    const off = next === "line" && ready ? 1 : 0;
    leave += Math.min(dt / 0.7, Math.max(-dt / 0.35, off - leave));
    behind += ((next === "line" ? 0 : 0.55) - behind) * (1 - Math.exp(-dt * 7));
  };
  const lineKey = () => closing?.lines.join("|") ?? "";
  /** One more step of the line, like an object. */
  const lineMore = () => {
    if (!closing || line?.key === lineKey()) return;
    lineWork ??= buildLine(closing.lines, family, total, order, random);
    const next = lineWork.next();
    quality.settle();
    if (!next.done) return;
    lineWork = null;
    line?.at.dispose();
    line?.normal.dispose();
    line = next.value;
    renderer.initTexture(line.at);
    renderer.initTexture(line.normal);
    place.uLineAt.value = line.at;
    place.uLineNormal.value = line.normal;
    fitLine();
  };
  const lineReady = () => !!panel && !still && !!closing && line?.key === lineKey();
  const fitLine = () => {
    if (!closing || !line) return;
    place.uLineSize.value = (closing.letter / LETTER) * ((2 * TALL) / height);
    place.uLineWide.value = line.reach * place.uLineSize.value;
    look.uSize.value.z = LINE_GRAIN * line.step * place.uLineSize.value;
  };
  let move = MOVE;
  /** Seconds since the current object was finished. */
  let built = 0;
  let still = false;
  /** Held by the preview and by reduced motion; otherwise the scroll decides. */
  let held: number | null = null;
  let flow = 0;
  const lean = new Vector2();
  const leanTo = new Vector2();
  let open = notes.length - 1;

  /** Sends every grain to a new object, from wherever it is right now. */
  const send = (next: Subject) => {
    if (notes.length && !FADE) {
      const page = notes[open];
      grains.material = writer;
      sky.visible = false;
      pose();
      renderer.setRenderTarget(page);
      renderer.render(scene, camera);
      sky.visible = true;
      place.uFromAt.value = page.textures[0];
      place.uFromNormal.value = page.textures[1];
      place.uFromSpeed.value = page.textures[2];
      open = 1 - open;
    }
    subject = next;
    move = still || FADE ? MOVE : 0;
    built = 0;
    const cloud = next === "ribbon" ? null : shapes.get(next);
    place.uSolid.value = cloud ? 1 : 0;
    if (cloud) {
      place.uShapeAt.value = cloud.at;
      place.uShapeNormal.value = cloud.normal;
    }
    fit();
  };
  /** The wanted object, ready at once. */
  const finish = () => {
    if (wanted !== "ribbon" && !shapes.has(wanted)) void load(wanted);
    else if (wanted !== subject) send(wanted);
  };
  /** The size of the object in the free space. */
  const fit = () => {
    if (!panel) return;
    const cloud = subject === "ribbon" ? null : shapes.get(subject);
    // One size for all of them, so that nothing jumps when they change.
    place.uShapeSize.value = ((Math.min(panel.height, panel.width * 1.08) * 0.455) / height) * 2 * TALL;
    middle.set(0, 0);
    scaleTo = 0.945;
    if (cloud) {
      const { free } = panel;
      const { left, right, top, bottom } = cloud.bounds;
      const pixel = (2 * TALL) / height;
      const big = Math.min((free.right - free.left) / (right - left), (free.bottom - free.top) / (top - bottom));
      scaleTo = (big * pixel) / place.uShapeSize.value;
      middle.set(
        (free.left + free.right) / 2 - panel.x - (big * (left + right)) / 2,
        panel.y - (free.top + free.bottom) / 2 - (big * (top + bottom)) / 2
      ).multiplyScalar(pixel);
    }
    // Where they lie very close, smaller grains keep the finest gaps open.
    const near = cloud?.step ?? 0.008;
    look.uSize.value.y = SHAPE_GRAIN * (subject === "ribbon" ? 1 : (stanceOf(subject).grain ?? 1)) * (near < 0.0032 ? 0.78 : 1) * near * scaleTo * place.uShapeSize.value;
  };
  let scaleTo = 1;
  /** From the middle of the panel to the object's own middle. */
  const middle = new Vector2();
  /** How the object stands at this moment. */
  const pose = () => {
    place.uMove.value = move;
    place.uFlap.value = flap;
    if (subject === "ribbon") return;
    const cloud = shapes.get(subject);
    if (!cloud) return;
    const stance = stanceOf(subject);
    const t = still ? 99 : built;
    const calm = still ? 0 : ease(0, FADE ? 2 : 1.2, built);
    // Comes up the last few pixels as it fades in.
    const below = FADE && !still ? RISE * (1 - arrived) ** 2 * ((2 * TALL) / height) : 0;
    const slow = FADE ? 0.6 : 1;
    place.uShapeTurn.value.setFromMatrix4(turned(stance, lean.x * LEAN.x, lean.y * LEAN.y)).multiplyScalar(scaleTo);
    const bob = calm * slow * (stance.hover ?? 0) * place.uShapeSize.value * scaleTo;
    place.uHover.value.set(middle.x + 0.4 * Math.sin(built * 0.9 * slow) * bob, middle.y - below + Math.sin(built * 1.35 * slow) * bob, 0);
    // Its own quiet movement, once it is there.
    place.uPart.value.forEach((matrix) => matrix.identity());
    place.uBends.value = stance.bends ?? 0;
    place.uDust.value.set(...stance.dust);
    const { parts, middles, line } = cloud;
    (FADE ? (stance.quiet ?? stance.move) : stance.move)?.({ t, calm, bend: place.uBend.value, middles, line, part: (name, matrix) => place.uPart.value[parts.indexOf(name)]?.copy(matrix) });
    // The light swings round to where this object wants it.
    look.uKey.value[1].lerp(new Vector3(...stance.light).normalize(), still ? 1 : ease(0.2, 0.9, move)).normalize();
    const near = still ? 1 : ease(0.2, 0.9, move);
    look.uBright.value += ((stance.bright ?? 1) - look.uBright.value) * near;
    look.uSpare.value += ((stance.spare ?? 0) - look.uSpare.value) * near;
  };

  /** Where the canvas starts and whether it sticks. The page itself never moves. */
  const putCanvas = () => {
    if (panel && !still) host.dataset.at = "page";
    else if (panel?.strip) delete host.dataset.at;
    else if (panel && held === 1) {
      host.style.setProperty("--evx-panel-top", `${panel.top}px`);
      host.style.setProperty("--evx-panel-end", `${panel.end ?? 0}px`);
      host.dataset.at = "panel";
    } else delete host.dataset.at;
  };

    let limit = device.ratio;
  let panel: Panel | null = null;
  const clip = (b: Box, gap: number) =>
    new Vector4(
      ((b.right + gap) / width) * 2 - 1,
      1 - ((b.top - gap) / height) * 2,
      1 - ((b.bottom + gap) / height) * 2,
      ((b.left - gap) / width) * 2 - 1
    );
  /** Text to keep clear of, where it is with the page at the top (or with the panel stuck). */
  type Keep = { box: Vector4; with: "page" | "pin" | "edge" | "close"; on: "early" | "late" | "flow" };
  let keep: Keep[] = [];
  /** Phones: below this the events are seen, above it the strip is. */
  let stripFoot = 9;
  const layout = () => {
    const { clientWidth, clientHeight } = renderer.domElement;
    setRatio(Math.min(limit, Math.sqrt(MOST_PIXELS / (clientWidth * clientHeight))));
    camera.aspect = width / height;
    air.uAspect.value = camera.aspect;

    const tall = 13 * Math.tan((15 * Math.PI) / 180);
    const wide = tall * camera.aspect;
    (phone ? PATHS.phone : PATHS.desktop).forEach(([x, y, z], i) => place.uPath.value[i].set(x * wide, y * tall, z));
    place.uSpread.value = phone ? 0.34 : Math.min(1, wide / 5.57);
    place.uWordSize.value = Math.min(1, wide / 5.75);
    if (phone) heroLight.set(wide * 0.75, tall * 0.62, -3);
    else heroLight.set(wide * 0.66, 0.5, -3);
    air.uQuiet.value.set(phone ? -1 : 0.25, phone ? 1.6 : 0.68, 0.1, 0);

    panel = options.panel?.() ?? null;
    closing = panel ? (options.closing?.(height) ?? null) : null;
    if (!panel) flow = leave = close = drift = 0;
    stripFoot = panel?.strip ? 1 - (panel.strip / height) * 2 : 9;
    if (options.strip) {
      const { strip } = options;
      strip.hidden = !panel?.strip;
      strip.width = Math.round(width * ratio);
      strip.height = Math.round((panel?.strip ?? 0) * ratio);
    }
    fitLine();

    const top = host.parentElement?.getBoundingClientRect().top ?? 0;
    const gap = phone ? 3 : 12;
    const mark = phone ? options.mark?.() : null;
    if (mark) look.uMark.value.copy(clip(mark, 4));
    const boxes = options.textBoxes(!panel);
    keep = boxes.map((b, i) => ({
      box: clip({ ...b, top: b.top - top, bottom: b.bottom - top }, gap),
      with: "page",
      on: i < 2 ? "early" : "late",
    }));
    if (panel) {
      const { pin, chapters, gutter } = panel;
      keep.push(
        { box: clip(pin, 2), with: "pin", on: "flow" },
        { box: clip(chapters, 2), with: "page", on: "flow" },
        { box: clip({ left: 0, right: width, top: height, bottom: height * 2 }, 0), with: "edge", on: "flow" }
      );
      const at = (x: number, y: number, to: Vector3) => to.set(((x / width) * 2 - 1) * wide, (1 - (y / height) * 2) * tall, 0);
      at(gutter.x, gutter.top, place.uGates.value[0]);
      at(gutter.x, gutter.bottom, place.uGates.value[1]);
      place.uGateWide.value = ((gutter.width * 0.27) / width) * 2 * wide;
    }
    if (closing) {
      // The buttons under the line. The box is moved to where they are, so only its size counts here.
      const { left, right, top: a, bottom: b } = closing.buttons();
      keep.push({ box: clip({ left, right, top: 0, bottom: b - a }, 6), with: "close", on: "flow" });
    }
    keep = keep.slice(-MAX_CLEAR);
    look.uClearCount.value = keep.length;
    fit();
    putCanvas();
  };
  const aimSun = (which: 0 | 1, from: Vector3, middle: Vector3, reach: number) => {
    sun.left = sun.bottom = -reach;
    sun.right = sun.top = reach;
    sun.updateProjectionMatrix();
    sun.position.copy(middle).addScaledVector(from, 20);
    sun.lookAt(middle);
    sun.updateMatrixWorld();
    look.uShadowMatrix.value[which]
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(sun.projectionMatrix)
      .multiply(sun.matrixWorldInverse);
  };

  // ---- One moment ----
  let time = 0;
  let gust = -1;
  let clock = 9;
  let flap = 9;
  let waiting = false;
  /** For a visitor who goes straight to the resting ribbon: seconds since it came up. */
  let restingFor = -1;
  let titled = false;
  let wantGrains = 1;

  /** Where the text was in the last picture, and where it is now. */
  let movedBy: number[] = [];
  const nowBy: number[] = [];
  /** The page moves on by one step before a picture is shown. How far, if the scroll goes on as it did. */
  let lead = 0;
  let step = 0;
  let scrolledTo = 0;
  const foresee = () => {
    const now = renderer.domElement.getBoundingClientRect().top - (host.parentElement?.getBoundingClientRect().top ?? 0);
    const next = now - scrolledTo;
    scrolledTo = now;
    // The smaller of the last two steps, so that a jump or a sudden stop is not mistaken for speed.
    lead = next * step > 0 ? Math.sign(next) * Math.min(Math.abs(next), Math.abs(step)) : 0;
    step = next;
  };
  /** Slides hero and panel to where the page has them, and reads how far the visitor is between them. */
  const follow = () => {
    const canvas = renderer.domElement.getBoundingClientRect().top;
    const root = host.parentElement?.getBoundingClientRect().top ?? 0;
    const scrolled = canvas - root;
    ending = Math.min(1, Math.max(0, -canvas / 80));
    const soon = scrolled + lead;
    let pinned = panel ? panel.offset() - canvas : 0;
    if (panel && lead && Math.min(scrolled, soon) < panel.top) pinned = Math.max(0, panel.top - soon);
    const up = (px: number) => (px / height) * 2;
    const heroUp = panel ? Math.min(soon, panel.top * 1.1) : 0;
    look.uShift.value[0].set(0, up(heroUp));
    if (panel) {
      look.uShift.value[1].set((panel.x / width) * 2 - 1, 1 - up(panel.y + pinned));
      const [hero, slot] = look.uShift.value;
      place.uSlot.value.set((slot.x - hero.x) * TALL * camera.aspect, (slot.y - hero.y) * TALL, 0);
    }
    if (closing) {
      const { x, y } = closing.middle();
      const at = look.uShift.value[2].set((x / width) * 2 - 1, 1 - up(Math.min(y - canvas, height * LINE_WAITS)));
      const [hero] = look.uShift.value;
      place.uLineSlot.value.set((at.x - hero.x) * TALL * camera.aspect, (at.y - hero.y) * TALL, 0);
    }
    const buttons = closing ? -up(closing.buttons().top - canvas) : 0;
    keep.forEach(({ box, with: held, on }, i) => {
      const by = held === "close" ? buttons : !panel || held === "edge" ? 0 : held === "pin" ? -up(pinned) : up(soon);
      // On a fast scroll the text moves on before this picture is shown: clear the way ahead of it too.
      const ahead = Math.max(-0.6, Math.min(0.6, (by - (movedBy[i] ?? by)) * 1.2));
      nowBy[i] = by;
      look.uClear.value[i].set(box.x, box.y + by + Math.max(0, ahead), box.z + by + Math.min(0, ahead), box.w);
      const more = Math.abs(ahead);
      if (held === "page" && on === "flow") look.uClear.value[i].y = Math.min(look.uClear.value[i].y, stripFoot);
      look.uClearSoft.value[i].set((on === "flow" ? (stripFoot < 9 ? 0.06 : 0.34) : 0.07) + more, on === "flow" ? 0.012 : 0.07 + more);
      // Objects move with the text and keep their distance by themselves; only loose grains need the extra room.
      look.uClearAhead.value[i] = on === "flow" ? ahead : 0;
    });
    return panel ? Math.min(1, Math.max(0, scrolled / (panel.top * 1.02))) : 0;
  };

  const compose = (goal: number) => {
    const { mood, shot, word, hero } = grainMoment(time, gust);
    camera.position.set(...shot.eye);
    camera.fov = shot.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(...shot.look);
    camera.updateMatrixWorld();
    look.uPixels.value = size.y / (2 * Math.tan((shot.fov * Math.PI) / 360));

    light.set(...mood.light).lerp(heroLight, hero);
    const seen = light.clone().project(camera);
    const [heroShift, slotShift] = look.uShift.value;
    core.set((seen.x + heroShift.x) * 0.5 + 0.5, (seen.y + heroShift.y) * 0.5 + 0.5);
    air.uFirst.value = 1 - ease(0.1, 0.95, flow);
    if (panel) {
      air.uSecond.value.set(slotShift.x * 0.5 + 0.5, slotShift.y * 0.5 + 0.5, (0.36 * panel.height) / height, ease(0.25, 1, flow));
      if (leave > 0 && closing) {
        const k = ease(0, 1, leave);
        const at = look.uShift.value[2];
        const there = new Vector4(at.x * 0.5 + 0.5, at.y * 0.5 + 0.5, phone ? 0.24 : 0.42, 0.7 + 0.5 * close - 0.4 * drift);
        if (FADE) {
          // One light goes out before the other comes up; it never travels.
          const { value } = air.uSecond;
          if (leave > 0.5) value.copy(there);
          value.w *= leave > 0.5 ? ease(0.5, 1, leave) : 1 - ease(0, 0.5, leave);
        } else air.uSecond.value.lerp(there, k);
      }
      air.uBehind.value = FADE ? (still ? 0.55 * place.uSolid.value : behind) : 0.55 * place.uSolid.value * (1 - leave);
    }
    air.uTime.value = flap;
    air.uAir.value.set(...mood.air);
    air.uWide.value = mood.wide;
    if (phone) {
      const s = 1 - 0.38 * (1 - hero);
      air.uAir.value.multiply(new Vector4(0.8, 0.8, s, s));
      air.uWide.value *= 0.62 + 0.38 * hero;
    }
    air.uQuiet.value.w = ease(0, 0.45, gust);

    place.uClock.value = clock;
    place.uFlap.value = flap;
    place.uBuild.value = time;
    place.uGust.value = gust;
    place.uWordy.value = word * (1 - ease(0, 0.25, gust));
    keep.forEach(({ on }, i) => {
      look.uClearOn.value[i] = on === "early" ? ease(0, 0.2, gust) : on === "late" ? ease(0.14, 0.36, gust) : ease(0, 0.1, Math.max(flow, goal));
    });
    look.uMarkOn.value = phone ? ease(0, 0.5, gust) : 0;
    look.uSlide.value = gust < 0 ? 0 : ((SLIDE * 2) / height) * (1 - ease(0.35, 0.95, gust));
    look.uFog.value = mood.fog;

    key.set(...mood.key).normalize();
    aimSun(0, key, new Vector3((phone ? 0 : 3) * hero, 0, 0), mood.reach);
    const reach = place.uShapeSize.value * Math.max(1.3, scaleTo * 1.3) + middle.length();
    if (panel) aimSun(1, look.uKey.value[1], new Vector3(), reach);

    const f = picture.finish;
    const mix = (a: number, b: number) => a + (b - a) * flow;
    f.uEdges.value = mix(mood.edges, 1);
    f.uFade.value = restingFor >= 0 ? ease(0, 0.9, restingFor) : 1;
    f.uFloor.value.set(...(phone ? [2 - 1.42 * hero, 3 - 2.2 * hero] : [2 - 1.3 * hero, 3 - 2.06 * hero]));
    // The hero fades into the page at its foot; that line moves out of the way as the ribbon runs down.
    f.uFloor.value.addScalar(flow * 4);
    // Where the line-up ends, the canvas ends too: fade into the page before that edge.
    if (panel && ending > 0) f.uFloor.value.set(0.8 + 0.25 * (1 - ending), 1 + 0.25 * (1 - ending));
  };

  /** The strip is a window onto the picture behind it, so an object can never slip out of it. */
  const ground = `#${palette.ground.getHexString()}`;
  const showStrip = (from: number) => {
    const out = panel?.strip && options.strip?.getContext("2d");
    if (!out) return;
    const { width: w, height: h } = out.canvas;
    out.fillStyle = ground;
    out.fillRect(0, 0, w, h);
    const top = Math.round(from * ratio);
    if (top < size.y && top > -h) out.drawImage(renderer.domElement, 0, top, w, h, 0, 0, w, h);
  };
  const draw = () => {
    foresee();
    if (still && panel?.strip) {
      // Nothing moves, so the strip gets its picture once, and then the hero gets its own.
      finish();
      const offset = panel.offset;
      panel.offset = () => renderer.domElement.getBoundingClientRect().top;
      paint(1);
      showStrip(0);
      panel.offset = offset;
      paint(0);
      return;
    }
    paint(held);
    if (panel?.strip) showStrip(panel.offset() - renderer.domElement.getBoundingClientRect().top);
  };
  const paint = (held: number | null) => {
    const goal = follow();
    movedBy = [...nowBy];
    if (held !== null) flow = held;
    else if (jump) flow = goal;
    if (FADE) {
      if (held !== null) {
        role = held ? "panel" : "hero";
        if (still) faded = arrived = 1;
      } else if (jump) {
        // The page is already somewhere: be there at once, or fade in as soon as the object has arrived.
        const next = roleAt(goal);
        const there = next === role || become(next);
        faded = arrived = there ? 1 : 0;
        leave = role === "line" ? 1 : 0;
        if (role === "line") {
          close = closing!.goal();
          drift = text = closing!.said() ? 1 : 0;
        }
      }
      const gone = panel ? Math.min(1, goal * 1.02) : 0;
      ribbon = 1 - ease(0.06, 0.72, gone);
    } else if (jump && lineReady()) {
      leave = closing!.leave();
      close = closing!.goal();
      drift = closing!.said() ? 1 : 0;
    }
    jump = false;
    place.uLeave.value = still ? 0 : FADE ? (role === "line" ? 1 : 0) : leave;
    place.uClose.value = still ? 0 : close;
    place.uShown.value = still ? 1 : faded * (role === "hero" ? ribbon : 1);
    place.uDrift.value = drift;
    if (close > 0 && closing) {
      const settle = ease(0.35, 1, close);
      // It straightens up as it goes, so that the page's own text comes up in exactly the same place.
      const turn = 1 - ease(0, 0.3, drift);
      const m = new Matrix4().makeRotationX((LINE_TURN.x + LINE_TURN.rise * (1 - settle) + lean.y * LEAN.y * 0.6) * turn);
      m.multiply(new Matrix4().makeRotationY((LINE_TURN.y + lean.x * LEAN.x * 0.5) * turn));
      place.uLineTurn.value.setFromMatrix4(m);
    }
    // The real line stands in whenever the grains do not spell it.
    const seen = Math.round((lineReady() ? (FADE ? ease(0, 1, text) : ease(0.16, 0.62, drift)) : 1) * 100) / 100;
    if (seen !== shown) options.onLine?.((shown = seen), lineReady());
    place.uFlow.value = FADE ? (role === "panel" ? 1 : 0) : flow;
    pose();
    compose(goal);

    renderer.setRenderTarget(airMap);
    haze.render(renderer);
    sky.visible = false;
    grains.material = caster;
    renderer.setRenderTarget(shadow);
    renderer.clear();
    renderer.render(scene, sun);
    sky.visible = true;
    grains.material = powder;
    renderer.setRenderTarget(picture.scene);
    renderer.clear();
    renderer.render(scene, camera);
    picture.render();
  };

  let jump = false;
  /** How fast the visitor is going back up, in whole trips per second (zero or less). */
  let speed = 0;
  let before = 0;
  /** 0 to 1 as the end of the line-up comes up. */
  let ending = 0;
  const change = (dt: number) => {
    if (!panel) return;
    if (!FADE && wanted !== subject) {
      // An early visitor: the ribbon stands in until the object has arrived.
      if (wanted !== "ribbon" && !shapes.has(wanted)) {
        void load(wanted);
        if (subject !== "ribbon") send("ribbon");
      } else send(wanted);
    }
    // Follows the scroll closely, but never tears across the screen when the page jumps.
    const goal = follow();
    speed += (Math.min(0, (goal - before) / Math.max(dt, 0.004)) - speed) * (1 - Math.exp(-dt * 30));
    before = goal;
    const home = Math.min(1, -speed / 1.5);
    const by = (Math.max(0, goal + speed * FORESIGHT * home) - flow) * (1 - Math.exp(-dt * (14 + 16 * home)));
    flow += Math.min(dt * HURRY, Math.max(-dt * HURRY_HOME, by));
    if (Math.abs(goal - flow) < 0.0005 && home < 0.01) flow = goal;
    if (FADE) fade(dt, goal);
    else if (closing) {
      const leaves = closing.leave();
      if (leaves > 0 && !lineReady()) lineMore();
      const off = lineReady() ? leaves : 0;
      leave += Math.min(dt * HURRY_LEAVE, Math.max(-dt * HURRY_LEAVE, (off - leave) * (1 - Math.exp(-dt * 24))));
      if (Math.abs(off - leave) < 0.002) leave = off;
      const to = lineReady() && leave > 0.5 ? closing.goal() : 0;
      const step = (to - close) * (1 - Math.exp(-dt * 13));
      close += Math.min(dt * HURRY_CLOSE, Math.max(-dt * HURRY_CLOSE * 1.6, step));
      if (Math.abs(to - close) < 0.0005) close = to;
      // Blown away, or back again, in its own time: it never stops half-way.
      const said = lineReady() && closing.said();
      const pace = (dt / BLOWN_IN) * (closing.ending() || close < 0.98 ? 3 : 1);
      drift = said ? Math.min(1, drift + pace) : Math.max(0, drift - pace);
    }
    move = Math.min(MOVE, move + dt);
    if (!FADE && move > 0.72 && (held ?? flow) > 0.9) built += dt;
    lean.lerp(leanTo, 1 - Math.exp(-dt * 5));
  };

    const startGust = () => {
    gust = 0;
    place.uSettled.value = clock;
  };
  const advance = (dt: number) => {
    change(dt);
    if (gust >= 0) gust += dt;
    if (!waiting) time += dt;
    if (gust < 0 && time >= GUST_AT) startGust();
    if (restingFor >= 0) restingFor += dt;
    const now = grainMoment(time, gust);
    clock += dt * now.wind;
    flap += dt * now.flutter;
    if (!titled && gust >= TITLE_AT) {
      titled = true;
      options.onTitle?.();
    }
    const missing = wantGrains - look.uKeep.value;
    look.uKeep.value += Math.sign(missing) * Math.min(Math.abs(missing), dt * 0.8);
  };

  // ---- Running ----
  const quality = createQuality(device.ratio, (next) => {
    limit = next.ratio;
    const { clientWidth, clientHeight } = renderer.domElement;
    const to = Math.min(limit, Math.sqrt(MOST_PIXELS / (clientWidth * clientHeight)));
    if (to !== ratio) setRatio(to);
    wantGrains = next.grains;
    host.dataset.quality = String(quality.level);
  });
  let frame = 0;
  let last = 0;
  const tick = (stamp: number) => {
    frame = requestAnimationFrame(tick);
    const ms = last ? stamp - last : 0;
    last = stamp;
    if (ms) quality.frame(ms, !document.hidden && document.hasFocus());
    advance(Math.min(ms, 50) / 1000);
    draw();
  };

  layout();

  // Compile and upload everything before it is shown, and wait until the graphics card has finished.
  draw();
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  for (let i = 0; fence && i < 200 && gl.clientWaitSync(fence, 0, 0) === gl.TIMEOUT_EXPIRED; i++) {
    await new Promise((next) => setTimeout(next, 10));
  }
  gl.deleteSync(fence);

  return {
    renderer,
    draw,
    advance,
    layout() {
      layout();
      draw();
    },
    run() {
      if (frame) return;
      last = 0;
      frame = requestAnimationFrame(tick);
    },
    /** Loads objects ahead of time, one after the other, so that no change has to wait for its object. */
    async prepare(names: ShapeName[]) {
      for (const name of names) if (!disposed && panel) await load(name);
    },
    /** The closing line, ahead of time as well. */
    prepareLine() {
      const more = () => {
        if (disposed || still || !closing || lineReady()) return;
        lineMore();
        setTimeout(more, 24);
      };
      more();
    },
    /** What the panel should show now. */
    show(next: Subject) {
      const now = panel ? next : "ribbon";
      if (now !== wanted) wantedFor = 0;
      wanted = now;
      if (held === null) return;
      finish();
      if (still) draw();
    },
    /** For reduced motion and the preview: everything finished, all in the hero (0) or the panel (1). */
    hold(at: number, quiet = true) {
      still = quiet;
      if (quiet) move = MOVE;
      held = panel && !panel.strip ? at : 0;
      if (held) finish();
      putCanvas();
      draw();
    },
    /** The mouse, from -1 to 1 each way. */
    leanTowards(x: number, y: number) {
      leanTo.set(x, y);
    },
    pause() {
      cancelAnimationFrame(frame);
      frame = 0;
    },
    wait(on: boolean) {
      waiting = on;
    },
    /** Let the wind take over from wherever things are. */
    skip() {
      waiting = false;
      if (gust < 0) startGust();
    },
    rest(quiet: boolean) {
      still = quiet;
      if (quiet) held = 0;
      putCanvas();
      time = gust = 60;
      titled = true;
      restingFor = quiet ? 10 : 0;
      // The page may already be scrolled to an event.
      jump = true;
      draw();
    },
    dispose() {
      disposed = true;
      stop.abort();
      cancelAnimationFrame(frame);
      picture.dispose();
      airMap.dispose();
      (haze.material as ShaderMaterial).dispose();
      haze.dispose();
      shadow.depthTexture?.dispose();
      shadow.dispose();
      dust.dispose();
      shapes.forEach((cloud) => {
        cloud.at.dispose();
        cloud.normal.dispose();
      });
      line?.at.dispose();
      line?.normal.dispose();
      notes.forEach((page) => page.dispose());
      writer.dispose();
      powder.dispose();
      caster.dispose();
      sky.geometry.dispose();
      sky.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
export type Storm = Awaited<ReturnType<typeof createGrains>>;
