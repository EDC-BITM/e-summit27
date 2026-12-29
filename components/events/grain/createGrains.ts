/* The grain storm: fine crystal dust that spells the word and then rests as a ribbon. One set of
   GPU points; all movement and light is worked out in the vertex shader. */

import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  Matrix4,
  Mesh,
  NoBlending,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Points,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { placeLetters } from "./letters";
import { createGrainPicture } from "./picture";
import { createQuality } from "./quality";
import { CASTER_VERTEX, GRAIN_FRAGMENT, GRAIN_VERTEX, SPACE } from "./shaders";
import { ease, grainMoment, GUST_AT, TITLE_AT } from "./timeline";

export type Box = { left: number; right: number; top: number; bottom: number };

const PHONE_WIDTH = 860;
const DEVICE = {
  desktop: { grains: 120_000, ratio: 2, size: 0.0135, shadow: 1024 },
  phone: { grains: 30_000, ratio: 2, size: 0.0098, shadow: 512 },
};
const MOST_PIXELS = 4_500_000;
const WORD_WIDTH = 10;
/** Share of the grains that build the word. The rest stay in the ribbons behind it. */
const IN_WORD = 0.86;
/** The word is laid down in three bands. The outer two travel as the halves of one wide ribbon. */
const BANDS = 3;
const MAX_CLEAR = 12;
/** The page's text rises this many pixels into place. */
const SLIDE = 44;

/** The ribbon beside the title, in screen terms (-1..1), with depth. It flows from first to last. */
const PATHS = {
  desktop: [[0.36, -1.08, 0.2], [0.62, -0.7, 0.8], [0.78, -0.18, 0.2], [0.46, 0.2, -0.4], [0.62, 0.64, 0.2], [1.3, 0.92, 0.6]],
  // Between the numbers and the line-up, up the free right side, and out over the title.
  phone: [[-1.35, -0.19, -0.3], [0.25, -0.16, 0.1], [0.95, 0.2, 0], [0.82, 0.72, 0.3], [-0.2, 0.86, 0.1], [-1.35, 0.78, -0.4]],
};
const TINTS = ["#fff1e6", "#ffc2d6", "#ff397b", "#4d1030"];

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

export async function createGrains(host: HTMLElement, options: { textBoxes: () => Box[]; onTitle?: () => void }) {
  const phone = host.clientWidth <= PHONE_WIDTH;
  const device = phone ? DEVICE.phone : DEVICE.desktop;
  const total = device.grains;
  const random = randomFrom(27);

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
  };
  const look = {
    uSize: { value: device.size },
    uPixels: { value: 1 },
    uKeep: { value: 1 },
    uClear: { value: Array.from({ length: MAX_CLEAR }, () => new Vector4()) },
    uClearOn: { value: new Array<number>(MAX_CLEAR).fill(0) },
    uClearCount: { value: 0 },
    uSlide: { value: 0 },
    uShadowMatrix: { value: new Matrix4() },
    uShadow: { value: shadow.depthTexture },
    uKey: { value: key },
    uKeyColour: { value: new Vector3() },
    uAmbient: { value: new Vector3() },
    uLight: { value: light },
    uLightPower: { value: 1 },
    uFog: { value: 0 },
    uAirMap: { value: airMap.texture },
    uTints: { value: TINTS.map((c) => new Color(c)) },
  };
  const crystal = new ShaderMaterial({
    uniforms: { ...place, ...look },
    vertexShader: GRAIN_VERTEX,
    fragmentShader: GRAIN_FRAGMENT,
    blending: NoBlending,
    alphaToCoverage: true,
  });
  const caster = new ShaderMaterial({
    uniforms: { ...place, uDot: { value: 2.5 } },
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
  const picture = createGrainPicture(renderer);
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
  const grains = new Points(dust, crystal);
  grains.frustumCulled = false;
  const scene = new Scene();
  scene.add(sky, grains);

  // ---- Size and layout ----
  let ratio = 1;
  const setRatio = (next: number) => {
    ratio = next;
    renderer.setPixelRatio(ratio);
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    renderer.getDrawingBufferSize(size);
    picture.setSize(size.x, size.y);
    airMap.setSize(size.x >> 2, size.y >> 2);
  };
  /** The title's own line clears first; the rest just before it appears. */
  let early = 0;
  let limit = device.ratio;
  const layout = () => {
    const width = host.clientWidth;
    const height = host.clientHeight;
    setRatio(Math.min(limit, Math.sqrt(MOST_PIXELS / (width * height))));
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

    const top = host.getBoundingClientRect().top;
    const gap = phone ? 3 : 12;
    const boxes = options.textBoxes().slice(0, MAX_CLEAR);
    look.uClearCount.value = boxes.length;
    early = Math.min(2, boxes.length);
    boxes.forEach((b, i) =>
      look.uClear.value[i].set(
        ((b.right + gap) / width) * 2 - 1,
        1 - ((b.top - top - gap) / height) * 2,
        1 - ((b.bottom - top + gap) / height) * 2,
        ((b.left - gap) / width) * 2 - 1
      )
    );
  };
  layout();

  // ---- One moment ----
  let time = 0;
  let gust = -1;
  let clock = 9;
  let flap = 9;
  let waiting = false;
  /** For a visitor who goes straight to the resting ribbon: seconds since it came up. */
  let restingFor = -1;
  let titled = false;
  let glow = 1;
  let wantGlow = 1;
  let wantGrains = 1;

  const draw = () => {
    const { mood, shot, word, hero } = grainMoment(time, gust);
    camera.position.set(...shot.eye);
    camera.fov = shot.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(...shot.look);
    camera.updateMatrixWorld();
    look.uPixels.value = size.y / (2 * Math.tan((shot.fov * Math.PI) / 360));

    light.set(...mood.light).lerp(heroLight, hero);
    const seen = light.clone().project(camera);
    core.set(seen.x * 0.5 + 0.5, seen.y * 0.5 + 0.5);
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
    look.uClearOn.value.forEach((_, i, on) => (on[i] = i < early ? ease(0, 0.2, gust) : ease(0.14, 0.36, gust)));
    look.uSlide.value = gust < 0 ? 0 : ((SLIDE * 2) / host.clientHeight) * (1 - ease(0.35, 0.95, gust));
    look.uLightPower.value = mood.power;
    look.uKeyColour.value.set(...mood.keyColour);
    look.uAmbient.value.set(...mood.ambient);
    look.uFog.value = mood.fog;

    key.set(...mood.key).normalize();
    sun.left = sun.bottom = -mood.reach;
    sun.right = sun.top = mood.reach;
    sun.updateProjectionMatrix();
    const middle = new Vector3((phone ? 0 : 3) * hero, 0, 0);
    sun.position.copy(middle).addScaledVector(key, 20);
    sun.lookAt(middle);
    sun.updateMatrixWorld();
    look.uShadowMatrix.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(sun.projectionMatrix)
      .multiply(sun.matrixWorldInverse);

    const f = picture.finish;
    f.uBloom.value = mood.bloom * glow;
    f.uExposure.value = mood.exposure;
    f.uEdges.value = mood.edges;
    f.uFade.value = restingFor >= 0 ? ease(0, 0.9, restingFor) : 1;
    f.uFloor.value.set(...(phone ? [2 - 1.42 * hero, 3 - 2.2 * hero] : [2 - 1.3 * hero, 3 - 2.06 * hero]));
    picture.glowing = glow > 0.001;

    renderer.setRenderTarget(airMap);
    haze.render(renderer);
    sky.visible = false;
    grains.material = caster;
    renderer.setRenderTarget(shadow);
    renderer.clear();
    renderer.render(scene, sun);
    sky.visible = true;
    grains.material = crystal;
    renderer.setRenderTarget(picture.scene);
    renderer.clear();
    renderer.render(scene, camera);
    picture.render();
  };

  const startGust = () => {
    gust = 0;
    place.uSettled.value = clock;
  };
  const advance = (dt: number) => {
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
    glow += Math.sign(wantGlow - glow) * Math.min(Math.abs(wantGlow - glow), dt * 2.5);
    if (look.uKeep.value > wantGrains) look.uKeep.value = Math.max(wantGrains, look.uKeep.value - dt * 0.8);
  };

  // ---- Running ----
  const quality = createQuality(device.ratio, (next) => {
    limit = next.ratio;
    if (next.ratio < ratio) setRatio(next.ratio);
    wantGlow = next.glow;
    wantGrains = next.grains;
    host.dataset.quality = String(quality.level);
  });
  let frame = 0;
  let last = 0;
  const tick = (stamp: number) => {
    frame = requestAnimationFrame(tick);
    const ms = last ? stamp - last : 0;
    last = stamp;
    if (ms) quality.frame(ms);
    advance(Math.min(ms, 50) / 1000);
    draw();
  };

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
    rest(still: boolean) {
      time = gust = 60;
      titled = true;
      restingFor = still ? 10 : 0;
      draw();
    },
    dispose() {
      cancelAnimationFrame(frame);
      picture.dispose();
      airMap.dispose();
      (haze.material as ShaderMaterial).dispose();
      haze.dispose();
      shadow.depthTexture?.dispose();
      shadow.dispose();
      dust.dispose();
      crystal.dispose();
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
