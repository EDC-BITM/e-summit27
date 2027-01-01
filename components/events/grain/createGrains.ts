/* The grain storm: fine matte powder that spells the word, rests as a ribbon beside the title, and spells
   the closing line at the end of the page. While the events are on screen it rests. One set of GPU points; all movement and light is worked out in the vertex shader. */

import {
  BufferAttribute,
  BufferGeometry,
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  Matrix3,
  Matrix4,
  Mesh,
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
import { CASTER_VERTEX, GRAIN_FRAGMENT, GRAIN_VERTEX, SPACE } from "./shaders";
import { sorted } from "./seats";
import { ease, grainMoment, GUST_AT, TITLE_AT } from "./timeline";

export type Box = { left: number; right: number; top: number; bottom: number };

const PHONE_WIDTH = 860;
const DEVICE = {
  desktop: { grains: 120_000, ratio: 2, size: 0.0135, shadow: 1024, least: 2 },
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
/** How fast the hero's light may go out when the page jumps, in whole ways from the hero to the events per second. */
const HURRY = 3.6;
/** Back up it goes faster, and it sets off early: the hero must not wait for its light. */
const HURRY_HOME = 9;
const FORESIGHT = 0.12;
/** The finished line is gone in this many seconds. */
const BLOWN_IN = 1;
/** How the line stands: turned a little, so that its depth shows. The mouse turns it a little more. */
const LINE_TURN = { x: 0.2, y: -0.08, rise: 0.5 };
const LEAN = { x: 0.13, y: 0.1 };
/** The line waits here in the window until the page brings its place up to it. */
const LINE_WAITS = 0.78;
/** Size of a grain on the line, compared with the distance to its neighbours. */
const LINE_GRAIN = 1.25;
/** Seconds for the ribbon or the line to go, and for the other one to come. */
const FADE_OUT = 0.18;
const FADE_IN = 0.3;
/** The panel is in place this many pixels early, and has left its place this many pixels further up. */
const [IN_PLACE, OUT_OF_PLACE] = [12, 50];
/** The page's own closing text comes and goes in this many seconds, never together with the grains. */
const [TEXT_IN, TEXT_OUT] = [0.35, 0.15];
/** How fast the closing line may gather, in whole lines per second. */
const GATHER = 1.1;
const EYE = 13;
const TALL = EYE * Math.tan((15 * Math.PI) / 180);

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
  const shadow = new WebGLRenderTarget(device.shadow, device.shadow);
  shadow.depthTexture = new DepthTexture(device.shadow, device.shadow);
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
    uLeave: { value: 0 },
    uClose: { value: 0 },
    uDrift: { value: 0 },
    uLineAt: { value: null as Texture | null },
    uLineNormal: { value: null as Texture | null },
    uLineTurn: { value: new Matrix3() },
    uLineSize: { value: 1 },
    uLineWide: { value: 1 },
    uShown: { value: 1 },
  };
  const look = {
    uSize: { value: new Vector2(device.size, 1) },
    uShift: { value: [new Vector2(), new Vector2()] },
    uPixels: { value: 1 },
    uKeep: { value: 1 },
    uClear: { value: Array.from({ length: MAX_CLEAR }, () => new Vector4()) },
    uClearOn: { value: new Array<number>(MAX_CLEAR).fill(0) },
    /** How softly the grains thin out above and below each text: loose ones, and those on the line. */
    uClearSoft: { value: Array.from({ length: MAX_CLEAR }, () => new Vector2(0.07, 0.07)) },
    uClearAhead: { value: new Array<number>(MAX_CLEAR).fill(0) },
    uLeast: { value: device.least },
    uClearCount: { value: 0 },
    uSlide: { value: 0 },
    uMark: { value: new Vector4(-9, -9, -9, -9) },
    uMarkOn: { value: 0 },
    uShadowMatrix: { value: new Matrix4() },
    uShadow: { value: shadow.depthTexture },
    uKey: { value: key },
    uFog: { value: 0 },
    uAirMap: { value: airMap.texture },
    uRamp: { value: palette.ramps },
  };
  const powder = new ShaderMaterial({
    uniforms: { ...place, ...look },
    vertexShader: GRAIN_VERTEX,
    fragmentShader: GRAIN_FRAGMENT,
    blending: NoBlending,
    alphaToCoverage: true,
  });
  const caster = new ShaderMaterial({
    uniforms: { ...place, uShadowMatrix: look.uShadowMatrix, uDot: { value: 2.5 } },
    vertexShader: CASTER_VERTEX,
    fragmentShader: `void main() { gl_FragColor = vec4(1.0); }`,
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
  let disposed = false;
  // ---- The closing line ----
  let closing: Closing | null = null;
  let line: Line | null = null;
  let lineWork: ReturnType<typeof buildLine> | null = null;
  let leave = 0;
  let close = 0;
  let drift = 0;
  let shown = -1;
  /** What the grains are at the moment: only ever one of these, and nothing while the panel shows the events. */
  let role: "hero" | "panel" | "line" = "hero";
  /** 0 to 1 as it fades in, and how much the scroll leaves of the hero's ribbon. */
  let faded = 1;
  let ribbon = 1;
  /** How much of the page's own closing text is seen. */
  let text = 0;
  /** What the grains should be, where the page is now. */
  const roleAt = (goal: number): typeof role => {
    if (!panel || still) return "hero";
    if (closing?.gone()) return "line";
    const missing = panel.top * (1 - Math.min(1, goal * 1.02));
    return missing < (role === "panel" ? OUT_OF_PLACE : IN_PLACE) ? "panel" : "hero";
  };
  /** Takes on another role, unseen. False while the letters of the line are not there yet. */
  const become = (next: typeof role) => {
    if (next === "line" && !lineReady()) return false;
    role = next;
    close = drift = 0;
    return true;
  };
  const fade = (dt: number, goal: number) => {
    const next = roleAt(goal);
    if (next === role) faded = Math.min(1, faded + dt / FADE_IN);
    else {
      faded = Math.max(0, faded - dt / FADE_OUT);
      if (faded === 0) become(next);
    }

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
  };
  const lineKey = () => closing?.lines.join("|") ?? "";
  /** One more step of the line: it is made in short pieces. */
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
    look.uSize.value.y = LINE_GRAIN * line.step * place.uLineSize.value;
  };
  /** For reduced motion: one finished picture of the hero. */
  let still = false;
  /** How far the visitor is from the hero to the events, 0 to 1; follows the scroll. */
  let flow = 0;
  const lean = new Vector2();
  const leanTo = new Vector2();
  /** Where the canvas starts and whether it sticks. The page itself never moves. */
  const putCanvas = () => {
    if (panel && !still) host.dataset.at = "page";
    else delete host.dataset.at;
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
      const { pin, chapters } = panel;
      keep.push(
        { box: clip(pin, 2), with: "pin", on: "flow" },
        { box: clip(chapters, 2), with: "page", on: "flow" },
        { box: clip({ left: 0, right: width, top: height, bottom: height * 2 }, 0), with: "edge", on: "flow" }
      );
    }
    if (closing) {
      // The buttons under the line. The box is moved to where they are, so only its size counts here.
      const { left, right, top: a, bottom: b } = closing.buttons();
      keep.push({ box: clip({ left, right, top: 0, bottom: b - a }, 6), with: "close", on: "flow" });
    }
    keep = keep.slice(-MAX_CLEAR);
    look.uClearCount.value = keep.length;
    putCanvas();
  };
  const aimSun = (from: Vector3, middle: Vector3, reach: number) => {
    sun.left = sun.bottom = -reach;
    sun.right = sun.top = reach;
    sun.updateProjectionMatrix();
    sun.position.copy(middle).addScaledVector(from, 20);
    sun.lookAt(middle);
    sun.updateMatrixWorld();
    look.uShadowMatrix.value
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
  /** Slides hero and line to where the page has them, and reads how far the visitor is on the way to the events. */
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
    if (closing) {
      const { x, y } = closing.middle();
      look.uShift.value[1].set((x / width) * 2 - 1, 1 - up(Math.min(y - canvas, height * LINE_WAITS)));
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
      // The line moves with the text and keeps its distance by itself; only loose grains need the extra room.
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
    const [heroShift, lineShift] = look.uShift.value;
    core.set((seen.x + heroShift.x) * 0.5 + 0.5, (seen.y + heroShift.y) * 0.5 + 0.5);
    air.uFirst.value = 1 - ease(0.1, 0.95, flow);
    // The closing line has its own light. It comes up once the grains are there.
    if (leave > 0.5) air.uSecond.value.set(lineShift.x * 0.5 + 0.5, lineShift.y * 0.5 + 0.5, phone ? 0.24 : 0.42, (0.7 + 0.5 * close - 0.4 * drift) * ease(0.5, 1, leave));
    else air.uSecond.value.w = 0;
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
    aimSun(key, new Vector3((phone ? 0 : 3) * hero, 0, 0), mood.reach);
    const f = picture.finish;
    const mix = (a: number, b: number) => a + (b - a) * flow;
    f.uEdges.value = mix(mood.edges, 1);
    f.uFade.value = restingFor >= 0 ? ease(0, 0.9, restingFor) : 1;
    f.uFloor.value.set(...(phone ? [2 - 1.42 * hero, 3 - 2.2 * hero] : [2 - 1.3 * hero, 3 - 2.06 * hero]));
    // The hero fades into the page at its foot; that line moves out of the way on the way down.
    f.uFloor.value.addScalar(flow * 4);
    // Where the line-up ends, the canvas ends too: fade into the page before that edge.
    if (panel && ending > 0) f.uFloor.value.set(0.8 + 0.25 * (1 - ending), 1 + 0.25 * (1 - ending));
  };

  /** The strip is a window onto the picture behind it. */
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
    paint();
    if (panel?.strip) showStrip(panel.offset() - renderer.domElement.getBoundingClientRect().top);
  };
  const paint = () => {
    const goal = follow();
    movedBy = [...nowBy];
    if (still) {
      flow = 0;
      role = "hero";
      faded = 1;
    } else if (jump) {
      // The page is already somewhere: be there at once.
      flow = goal;
      const next = roleAt(goal);
      faded = next === role || become(next) ? 1 : 0;
      leave = role === "line" ? 1 : 0;
      if (role === "line") {
        close = closing!.goal();
        drift = text = closing!.said() ? 1 : 0;
      }
    }
    ribbon = 1 - ease(0.06, 0.72, panel ? Math.min(1, goal * 1.02) : 0);
    jump = false;
    place.uLeave.value = role === "line" ? 1 : 0;
    place.uClose.value = still ? 0 : close;
    place.uShown.value = still ? 1 : role === "panel" ? 0 : faded * (role === "hero" ? ribbon : 1);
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
    const seen = Math.round((lineReady() ? ease(0, 1, text) : 1) * 100) / 100;
    if (seen !== shown) options.onLine?.((shown = seen), lineReady());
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
    // Follows the scroll closely, but never flashes when the page jumps.
    const goal = follow();
    speed += (Math.min(0, (goal - before) / Math.max(dt, 0.004)) - speed) * (1 - Math.exp(-dt * 30));
    before = goal;
    const home = Math.min(1, -speed / 1.5);
    const by = (Math.max(0, goal + speed * FORESIGHT * home) - flow) * (1 - Math.exp(-dt * (14 + 16 * home)));
    flow += Math.min(dt * HURRY, Math.max(-dt * HURRY_HOME, by));
    if (Math.abs(goal - flow) < 0.0005 && home < 0.01) flow = goal;
    fade(dt, goal);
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
    // The last picture is the plain ground: stop there, until the hero or the closing line is wanted again.
    if (role === "panel" && flow > 0.95 && leave === 0 && roleAt(follow()) === "panel") {
      cancelAnimationFrame(frame);
      frame = 0;
      asleep = true;
      host.dataset.asleep = "";
    }
  };
  let asleep = false;
  const run = () => {
    if (frame) return;
    asleep = false;
    delete host.dataset.asleep;
    last = 0;
    frame = requestAnimationFrame(tick);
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
      if (!asleep) draw();
    },
    run,
    /** After a scroll: carries on if the grains are needed where the page is now. */
    wake() {
      if (asleep && roleAt(follow()) !== "panel") run();
    },
    /** Makes the closing line ahead of time, so that nobody has to wait for it. */
    prepareLine() {
      const more = () => {
        if (disposed || still || !closing || lineReady()) return;
        lineMore();
        setTimeout(more, 24);
      };
      more();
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
      cancelAnimationFrame(frame);
      picture.dispose();
      airMap.dispose();
      (haze.material as ShaderMaterial).dispose();
      haze.dispose();
      shadow.depthTexture?.dispose();
      shadow.dispose();
      dust.dispose();
      line?.at.dispose();
      line?.normal.dispose();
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
