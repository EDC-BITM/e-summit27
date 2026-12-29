/* The paper storm. One set of instanced notes; all their movement happens in the vertex shader. */

import {
  BoxGeometry,
  CustomBlending,
  OneFactor,
  ZeroFactor,
  Color,
  DepthTexture,
  DoubleSide,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";
import { createPicture } from "./picture";
import { createQuality } from "./quality";
import { AIR, NOTE_FRAGMENT, NOTE_PLACE, NOTE_VERTEX } from "./shaders";
import { ease, GUST_AT, momentAt } from "./timeline";
import { placeWord } from "./word";

export type Box = { left: number; right: number; top: number; bottom: number };

const PHONE_WIDTH = 860;
const DEVICE = {
  desktop: { notes: 6000, ratio: 1.5, note: { w: 0.21, h: 0.17 }, fly: 1, front: 0.4, sides: 0.26, shadow: 2048 },
  // Fewer notes have to cover the same letters, so each is larger against them.
  phone: { notes: 1800, ratio: 1.25, note: { w: 0.29, h: 0.24 }, fly: 0.42, front: 0.5, sides: 0.25, shadow: 1024 },
};
/** Large screens would otherwise cost several times as much. */
const MOST_PIXELS = 3_200_000;
const THICK = 0.006;
const WORD_WIDTH = 10;
/** Notes that pass right by the lens. */
const CLOSE = 9;
const MAX_CLEAR = 12;

/** Where the resting flock runs, in screen terms (-1..1), with depth. */
const PATHS = {
  desktop: [[1.2, 1.0, -1.6], [0.6, 0.74, 0.1], [0.27, 0.34, 0.9], [0.66, -0.02, 0.2], [0.84, -0.42, -0.5], [0.3, -0.86, 0.3]],
  // Over the title, down the free right side, and back under the text.
  phone: [[-1.35, 0.78, -0.4], [-0.2, 0.86, 0.1], [0.82, 0.72, 0.3], [0.95, 0.2, 0], [0.25, -0.16, 0.1], [-1.35, -0.19, -0.3]],
};

function randomFrom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Half warm white; the rest pale pink, hot pink, magenta and a little deep wine. No reds. */
function tint(random: () => number, colour: Color, face: "any" | "front" | "side") {
  // In the word, pale fronts and coloured sides keep the letters readable.
  const pick = face === "front" ? random() * 0.72 : face === "side" ? 0.6 + random() * 0.4 : random();
  if (pick < 0.52) colour.set("#fff3e9");
  else if (pick < 0.74) colour.set("#ffcadb");
  else if (pick < 0.88) colour.set("#ff397b");
  else if (pick < 0.95) colour.set("#dd2a86");
  else colour.set("#57123a");
  return colour.multiplyScalar(0.88 + random() * 0.12);
}

export async function createStorm(host: HTMLElement, options: { textBoxes: () => Box[]; onTitle?: () => void }) {
  const phone = host.clientWidth <= PHONE_WIDTH;
  const device = phone ? DEVICE.phone : DEVICE.desktop;
  const total = device.notes;
  const random = randomFrom(27);

  const family = getComputedStyle(host).getPropertyValue("--font-inter") || "Inter, sans-serif";
  await document.fonts.load(`900 40px ${family}`, "EVENTS");

  const renderer = new WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.autoClear = false;
  host.appendChild(renderer.domElement);
  const camera = new PerspectiveCamera(30, 1, 0.3, 80);

  // ---- Notes ----
  const places = placeWord(
    "EVENTS",
    family,
    WORD_WIDTH,
    { front: Math.round(total * device.front), sides: Math.round(total * device.sides) },
    device.note,
    random
  );
  const sheet = new BoxGeometry(1, 1, THICK, 5, 4, 1);
  const seed = new Float32Array(total * 4).map(random);
  const more = new Float32Array(total * 4).map(random);
  const role = new Float32Array(total * 2);
  const tints = new Float32Array(total * 3);
  const colour = new Color();
  const notes = new InstancedMesh(sheet, undefined, total);
  notes.frustumCulled = false;
  const nowhere = new Matrix4();
  // The word leaves like a banner: its right end leads up the resting curve, its left end trails at the
  // foot. In that order no note has to cross another, so they never bunch.
  const queue = new Map(
    places
      .map((p, i) => ({ i, x: p.matrix.elements[12] + (random() - 0.5) * 0.7 }))
      .sort((a, b) => b.x - a.x)
      .map(({ i }, rank) => [i, (rank + random()) / places.length])
  );
  for (let i = 0; i < total; i++) {
    const place = i < CLOSE ? undefined : places[i - CLOSE];
    notes.setMatrixAt(i, place?.matrix ?? nowhere);
    // The close ones are spread evenly around the frame.
    role.set(i < CLOSE ? [-2, (i + 0.35 + random() * 0.3) / CLOSE] : [place?.edge ?? -1, i / total], i * 2);
    if (i < CLOSE) seed[i * 4 + 3] = ((i * 4) % CLOSE) / CLOSE;
    else if (place) seed[i * 4 + 3] = queue.get(i - CLOSE)!;
    tint(random, colour, place?.face ?? "any").toArray(tints, i * 3);
  }
  sheet.setAttribute("aSeed", new InstancedBufferAttribute(seed, 4));
  sheet.setAttribute("aMore", new InstancedBufferAttribute(more, 4));
  sheet.setAttribute("aRole", new InstancedBufferAttribute(role, 2));
  sheet.setAttribute("aTint", new InstancedBufferAttribute(tints, 3));

  // ---- Shared values ----
  const size = new Vector2();
  const core = new Vector2();
  const light = new Vector3();
  const key = new Vector3();
  const heroLight = new Vector3();
  const sun = new OrthographicCamera(-1, 1, 1, -1, 4, 36);
  const shadow = new WebGLRenderTarget(device.shadow, device.shadow);
  shadow.depthTexture = new DepthTexture(device.shadow, device.shadow);
  const airMap = new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false });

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
    uFlap: { value: 0 },
    uBuild: { value: 0 },
    uGust: { value: -1 },
    uWordy: { value: 0 },
    uSheet: { value: new Vector2(device.note.w, device.note.h) },
    uFlySize: { value: 1 },
    uWordSize: { value: 1 },
    uPath: { value: Array.from({ length: 6 }, () => new Vector3()) },
    uSettled: { value: 0 },
    uSpread: { value: 1 },
    uKeep: { value: 1 },
    uEye: { value: camera.matrixWorld },
    uLensTan: { value: new Vector2() },
  };
  const ink = {
    uClear: { value: Array.from({ length: MAX_CLEAR }, () => new Vector4()) },
    uClearCount: { value: 0 },
    uClearEdge: { value: 0.02 },
    uSweep: { value: 0 },
    uBehind: { value: phone ? 1 : 0 },
    uShadowMatrix: { value: new Matrix4() },
    uShadow: { value: shadow.depthTexture },
    uKey: { value: key },
    uKeyColour: { value: new Vector3() },
    uAmbient: { value: new Vector3() },
    uLight: { value: light },
    uLightPower: { value: 1 },
    uFog: { value: 0 },
    uScreen: { value: size },
    uAirMap: { value: airMap.texture },
  };
  const paper = new ShaderMaterial({
    side: DoubleSide,
    uniforms: { ...place, ...ink, uGlint: { value: 0 } },
    vertexShader: NOTE_VERTEX,
    fragmentShader: NOTE_FRAGMENT,
  });
  // The same notes once more, only as points of light far away. They add up and never hide each other.
  const glints = new ShaderMaterial({
    side: DoubleSide,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneFactor,
    blendSrcAlpha: ZeroFactor,
    blendDstAlpha: OneFactor,
    uniforms: { ...place, ...ink, uGlint: { value: 1 } },
    vertexShader: NOTE_VERTEX,
    fragmentShader: NOTE_FRAGMENT,
  });
  const caster = new ShaderMaterial({
    side: DoubleSide,
    uniforms: place,
    vertexShader: `${NOTE_PLACE}
      void main() {
        vec3 world, n, centre; float w, g;
        placeNote(world, n, centre, w, g);
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
      }`,
    fragmentShader: `void main() { gl_FragColor = vec4(1.0); }`,
  });

  // ---- The air behind everything: soft, so a small copy is enough ----
  const haze = new FullScreenQuad(
    new ShaderMaterial({
      uniforms: air,
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `varying vec2 vUv; ${AIR} void main() { gl_FragColor = vec4(air(vUv), 1.0); }`,
      depthTest: false,
      depthWrite: false,
    })
  );
  const picture = createPicture(renderer, core, airMap.texture);
  const sky = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      uniforms: { uAirMap: ink.uAirMap, uFocus: picture.finish.uFocus },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 1.0, 1.0); }`,
      fragmentShader: `varying vec2 vUv; uniform float uFocus; uniform sampler2D uAirMap; void main() { gl_FragColor = vec4(texture2D(uAirMap, vUv).rgb, uFocus); }`,
      depthWrite: false,
      depthTest: false,
    })
  );
  sky.frustumCulled = false;
  sky.renderOrder = -1;
  const scene = new Scene();
  const points = new InstancedMesh(sheet, glints, total);
  points.instanceMatrix = notes.instanceMatrix;
  points.frustumCulled = false;
  points.renderOrder = 1;
  scene.add(sky, notes, points);

  // ---- Size and layout ----
  let ratio = 1;
  let topRatio = 1;
  const setRatio = (next: number) => {
    ratio = next;
    renderer.setPixelRatio(ratio);
    renderer.setSize(host.clientWidth, host.clientHeight, false);
    renderer.getDrawingBufferSize(size);
    picture.setSize(size.x, size.y);
    airMap.setSize(size.x >> 2, size.y >> 2);
  };
  const layout = () => {
    const width = host.clientWidth;
    const height = host.clientHeight;
    topRatio = Math.min(device.ratio, Math.sqrt(MOST_PIXELS / (width * height)));
    setRatio(ratio === 1 ? topRatio : Math.min(ratio, topRatio));
    camera.aspect = width / height;
    air.uAspect.value = camera.aspect;

    const tall = 13 * Math.tan((15 * Math.PI) / 180);
    const wide = tall * camera.aspect;
    (phone ? PATHS.phone : PATHS.desktop).forEach(([x, y, z], i) => place.uPath.value[i].set(x * wide, y * tall, z));
    place.uSpread.value = phone ? 0.3 : 0.74 * Math.min(1, wide / 5.57);
    place.uWordSize.value = Math.min(1, wide / 5.75);
    if (phone) heroLight.set(wide * 0.75, tall * 0.62, -3);
    else heroLight.set(wide * 0.62, 0.7, -3);
    air.uQuiet.value.set(phone ? -1 : 0.25, phone ? 1.6 : 0.68, phone ? 0.1 : 0.1, 0);
    picture.finish.uFloor.value.set(2, 3);

    const top = host.getBoundingClientRect().top;
    const gap = phone ? 4 : 14;
    const boxes = options.textBoxes().slice(0, MAX_CLEAR);
    ink.uClearCount.value = boxes.length;
    boxes.forEach((b, i) =>
      ink.uClear.value[i].set(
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
  /** Blowing at full strength, but the opening's own clock has not started. */
  let waiting = false;
  /** For a visitor who goes straight to the resting flock: seconds since it came up. */
  let restingFor = -1;
  let titled = false;
  let glow = 1;
  let wantGlow = 1;
  let wantNotes = 1;

  const draw = () => {
    const now = momentAt(time, gust);
    const { mood, shot, word, hero } = now;
    camera.position.set(...shot.eye);
    camera.fov = shot.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(...shot.look);
    camera.updateMatrixWorld();
    const lens = Math.tan((shot.fov * Math.PI) / 360);
    place.uLensTan.value.set(lens * camera.aspect, lens);

    light.set(...mood.light).lerp(heroLight, hero);
    const seen = light.clone().project(camera);
    core.set(seen.x * 0.5 + 0.5, seen.y * 0.5 + 0.5);
    air.uTime.value = flap;
    air.uAir.value.set(...mood.air);
    air.uWide.value = mood.wide;
    if (phone) {
      // A tall narrow screen would be filled edge to edge; draw the light in.
      const s = 1 - 0.38 * (1 - hero);
      air.uAir.value.multiply(new Vector4(0.75, 0.7, s, s));
      air.uWide.value *= 0.62 + 0.38 * hero;
    }
    air.uQuiet.value.w = ease(0, 0.45, gust);

    place.uClock.value = clock;
    place.uFlap.value = flap;
    place.uBuild.value = time;
    place.uGust.value = gust;
    place.uWordy.value = word * (1 - ease(0, 0.25, gust));
    place.uFlySize.value = mood.fly * device.fly;
    ink.uSweep.value = ease(0, 0.22, gust);
    ink.uLightPower.value = mood.power;
    ink.uKeyColour.value.set(...mood.keyColour);
    ink.uAmbient.value.set(...mood.ambient);
    ink.uFog.value = mood.fog;

    key.set(...mood.key).normalize();
    const reach = mood.shadow;
    sun.left = sun.bottom = -reach;
    sun.right = sun.top = reach;
    sun.updateProjectionMatrix();
    const middle = new Vector3((phone ? 0 : 3) * hero, 0, 0);
    sun.position.copy(middle).addScaledVector(key, 20);
    sun.lookAt(middle);
    sun.updateMatrixWorld();
    ink.uShadowMatrix.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(sun.projectionMatrix)
      .multiply(sun.matrixWorldInverse);

    const f = picture.finish;
    f.uFocus.value = mood.focus;
    f.uAperture.value = mood.aperture;
    f.uShafts.value = mood.shafts * glow;
    f.uBloom.value = mood.bloom * glow;
    f.uExposure.value = mood.exposure;
    f.uEdges.value = mood.edges;
    f.uFade.value = restingFor >= 0 ? ease(0, 0.9, restingFor) : 1;
    // The foot of the picture melts into the page as the page itself arrives.
    f.uFloor.value.set(...(phone ? [2 - 1.42 * hero, 3 - 2.2 * hero] : [2 - 1.32 * hero, 3 - 2.06 * hero]) as [number, number]);
    picture.glowing = glow > 0.001;

    renderer.setRenderTarget(airMap);
    haze.render(renderer);
    sky.visible = points.visible = false;
    notes.material = caster;
    renderer.setRenderTarget(shadow);
    renderer.clear();
    renderer.render(scene, sun);
    sky.visible = points.visible = true;
    notes.material = paper;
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
    const now = momentAt(time, gust);
    clock += dt * now.wind;
    flap += dt * now.flutter;
    if (!titled && gust >= 0) {
      titled = true;
      options.onTitle?.();
    }
    glow += Math.sign(wantGlow - glow) * Math.min(Math.abs(wantGlow - glow), dt * 2.5);
    const keep = place.uKeep;
    if (keep.value > wantNotes) {
      keep.value = Math.max(wantNotes, keep.value - dt * 0.8);
      if (keep.value === wantNotes) notes.count = points.count = Math.ceil(total * wantNotes);
    }
  };

  // ---- Running ----
  const quality = createQuality(device.ratio, (next) => {
    if (next.ratio < ratio) setRatio(next.ratio);
    wantGlow = next.glow;
    wantNotes = next.notes;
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

  // Compile everything and upload it now, before it is shown, and wait until the
  // graphics card has really finished. Otherwise the first visit starts with a stall.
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
    /** Keep the swirl blowing without starting the opening, or let it start. */
    wait(on: boolean) {
      waiting = on;
    },
    /** Let the gust take over from wherever things are. */
    skip() {
      titled = true;
      waiting = false;
      if (gust < 0) startGust();
    },
    /** Go straight to the resting flock. `still` shows it at once, without a fade. */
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
      sheet.dispose();
      paper.dispose();
      caster.dispose();
      glints.dispose();
      notes.dispose();
      sky.geometry.dispose();
      sky.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
export type Storm = Awaited<ReturnType<typeof createStorm>>;
