import * as THREE from "three";
import { MapControls } from "three/examples/jsm/controls/MapControls.js";
import { Sky } from "three/examples/jsm/objects/Sky.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { OutlinePass } from "three/examples/jsm/postprocessing/OutlinePass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { Pass } from "three/examples/jsm/postprocessing/Pass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { CampusGeo, CategoryId, Pt } from "@/lib/campus/types";
import { categoryById } from "@/lib/campus/venues";
import type { PlacedGate, PlacedVenue } from "../useCampus";
import { buildBuilding, type BuildingInfo } from "./architecture";
import { flat, rand01 } from "./geometry";
import { buildGround, ROAD_WIDTH } from "./ground";
import { missionBeacon, pulseRing, shared, weathered, windowGlass } from "./materials";
import { buildBoundaryWall, buildLamps, buildTrees, lampGlow, Traffic } from "./props";
import { buildingLabel } from "./labels";
import { Radar } from "./radar";
import { detailNoise, grassTextures } from "./textures";

const HOME = { radius: 720, phi: 0.95, theta: 0.5 };
/** The physical sky is very bright HDR; a little of it is enough as fill light. */
const ENV_DAY = 0.16;
const SUN_DAY = 2.3;
const TOP_DOWN_PHI = 0.02;
const MIN_DIST = 22;
const MAX_DIST = 3000;
/** Afternoon sun from the south-west. */
const SUN = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 38), -Math.PI * 0.3);
const DAY = { fog: new THREE.Color("#c3d0dc"), sun: new THREE.Color("#fff0dc"), hemiSky: new THREE.Color("#d4e4ff"), hemiGround: new THREE.Color("#7a6a4c") };
const NIGHT = { fog: new THREE.Color("#0b1222"), sun: new THREE.Color("#8ea6ff"), hemiSky: new THREE.Color("#25345c"), hemiGround: new THREE.Color("#0d0f14") };
const BEACON_COLOR = "#ffe14d";
const BEACON_HEIGHT = 260;

export type SceneUI = {
  /** Venue and gate labels keyed by id; positioned every frame. */
  labels: Map<string, HTMLElement>;
  tooltip: HTMLElement;
  area: HTMLElement;
  hint: HTMLElement;
  radar: HTMLCanvasElement;
};

export type { BuildingInfo };

export type SceneOptions = {
  container: HTMLElement;
  geo: CampusGeo;
  venues: PlacedVenue[];
  gates: PlacedGate[];
  ui: SceneUI;
  reducedMotion: boolean;
  onSelect: (id: string) => void;
  onNear: (id: string | null) => void;
  /** A non-venue building was clicked (or the selection was cleared). */
  onBuilding: (info: BuildingInfo | null) => void;
};

type Rig = {
  venue: PlacedVenue;
  top: number;
  anchor: THREE.Vector3;
  pin: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  ring: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** Mesh outlined when the venue is selected. */
  target?: THREE.Object3D;
  /** Framing used when flying to the venue. */
  frame: { center: THREE.Vector3; radius: number };
  /** Light column shown while an event is running at the venue. */
  beacon: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  dim: number;
  glow: number;
  live: number;
  liveOn: boolean;
};

/** Shows or hides an object part-way through the post-processing chain. */
class VisibilityPass extends Pass {
  private obj: THREE.Object3D;
  private show: boolean;
  constructor(obj: THREE.Object3D, show: boolean) {
    super();
    this.obj = obj;
    this.show = show;
    this.needsSwap = false;
  }
  render() {
    this.obj.visible = this.show;
  }
}

type Anim = { t0: number; dur: number; fromT: THREE.Vector3; toT: THREE.Vector3; from: THREE.Spherical; to: THREE.Spherical };

const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

/**
 * Daylight 3D model of the campus generated from OpenStreetMap: procedural
 * buildings, PBR materials, a physical sky, sun shadows fitted to the view,
 * ground-truth ambient occlusion (GTAO) and a selection outline. Plain
 * three.js (no React) so the render loop never touches React state; the
 * component talks to it through the public methods below.
 */
export class CampusScene {
  private o: SceneOptions;
  private low: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private controls: MapControls;
  private composer: EffectComposer;
  private gtao?: GTAOPass;
  private outline: OutlinePass;
  private bloom: UnrealBloomPass;
  private sky: Sky;
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private stars: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private lampLights: { group: THREE.Group; materials: THREE.Material[] };
  private ripples?: THREE.Texture;
  private traffic: Traffic;
  private timer = new THREE.Timer();
  private rigs: Rig[] = [];
  private buildings: { info: BuildingInfo; mesh: THREE.Mesh; proxy: THREE.Mesh }[] = [];
  private buildingVenue = new Map<number, string>();
  private beacons = new THREE.Group();
  private selected: THREE.Object3D | null = null;
  private radar: Radar;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerPx = { x: 0, y: 0 };
  private pickPending = false;
  private down: { x: number; y: number } | null = null;
  private hovered: string | null = null;
  private active: string | null = null;
  private filter: CategoryId | null = null;
  private near: string | null = null;
  private anim: Anim | null = null;
  private keys = new Set<string>();
  private raf = 0;
  private running = false;
  private intro: boolean;
  private visible = false;
  private size = { w: 1, h: 1 };
  private areaTick = 0;
  private night = 0;
  private nightTarget = 0;
  private shadowExt = 0;
  private bounds: { minX: number; minZ: number; maxX: number; maxZ: number };
  private cleanups: (() => void)[] = [];
  private tmp = { v: new THREE.Vector3(), p: new THREE.Vector3(), c: new THREE.Color() };

  constructor(o: SceneOptions) {
    this.o = o;
    this.intro = !o.reducedMotion;
    this.low = window.matchMedia("(pointer: coarse)").matches || (navigator.hardwareConcurrency ?? 8) <= 4;
    const { container, geo } = o;
    const [bx, by, bw, bh] = geo.bounds;
    this.bounds = { minX: bx, minZ: by, maxX: bx + bw, maxZ: by + bh };

    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.low ? 1.5 : 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.75;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    const canvas = this.renderer.domElement;
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block;outline:none";
    container.prepend(canvas);

    this.camera = new THREE.PerspectiveCamera(38, 1, 2, 40000);
    this.scene.fog = new THREE.Fog(DAY.fog.clone(), 1400, 7500);

    // sky, sun and image-based lighting from the same sky
    this.sky = new Sky();
    this.sky.scale.setScalar(30000);
    this.setSkyUniforms(this.sky, SUN);
    this.scene.add(this.sky);
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    const envSky = new Sky();
    envSky.scale.setScalar(100);
    this.setSkyUniforms(envSky, SUN);
    envSky.material.uniforms.cloudCoverage.value = 0;
    envScene.add(envSky);
    this.scene.environment = pmrem.fromScene(envScene, 0, 0.1, 200).texture;
    this.scene.environmentIntensity = ENV_DAY;
    pmrem.dispose();
    envSky.geometry.dispose();
    envSky.material.dispose();

    this.sun = new THREE.DirectionalLight(DAY.sun, SUN_DAY);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(this.low ? 2048 : 4096);
    this.sun.shadow.bias = -0.0003;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 4000;
    this.scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(DAY.hemiSky, DAY.hemiGround, 0.3);
    this.scene.add(this.hemi);

    this.stars = this.makeStars();
    this.scene.add(this.stars);

    // world
    const noise = detailNoise();
    const venueOsm = new Set(this.o.venues.map((v) => v.osm).filter(Boolean) as string[]);
    const { group: ground, ripples } = buildGround(geo, { noise, center: this.homeTarget(), skipGreen: venueOsm });
    this.ripples = ripples;
    this.scene.add(ground);
    this.buildBuildings(noise);
    this.scene.add(buildTrees(geo, { low: this.low }));
    const lamps = buildLamps(geo, ROAD_WIDTH);
    this.scene.add(lamps.group);
    this.lampLights = lampGlow(lamps.heads);
    this.scene.add(this.lampLights.group);
    const wall = buildBoundaryWall(geo.boundary, o.gates);
    if (wall) {
      const mesh = new THREE.Mesh(wall, weathered(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), noise, { scale: 0.2, key: "wall" }));
      mesh.castShadow = mesh.receiveShadow = true;
      this.scene.add(mesh);
    }
    this.traffic = new Traffic(geo);
    this.scene.add(this.traffic.group);
    this.buildRigs();

    this.controls = new MapControls(this.camera, canvas);
    Object.assign(this.controls, {
      enableDamping: true,
      dampingFactor: 0.08,
      enableZoom: false,
      minDistance: MIN_DIST,
      maxDistance: MAX_DIST,
      maxPolarAngle: 1.32,
      zoomToCursor: true,
    });
    this.controls.addEventListener("start", () => (this.anim = null));

    const home = this.homeTarget();
    this.controls.target.copy(home);
    const start = o.reducedMotion ? { ...HOME } : { radius: 2900, phi: 0.25, theta: -0.7 };
    this.camera.position.setFromSpherical(new THREE.Spherical(start.radius, start.phi, start.theta)).add(home);
    this.controls.update();

    // post-processing: MSAA render target -> GTAO -> selection outline -> bloom (night) -> tone mapping.
    // The live-event beacons are see-through, so they sit out of the AO and outline passes.
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: this.low ? 0 : 4 });
    this.composer = new EffectComposer(this.renderer, rt);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.composer.addPass(new VisibilityPass(this.beacons, false));
    if (!this.low) {
      this.gtao = new GTAOPass(this.scene, this.camera, 512, 512);
      this.gtao.updateGtaoMaterial({ radius: 4, distanceExponent: 1.2, thickness: 4, scale: 1.15, samples: 16, distanceFallOff: 1 });
      this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16 });
      this.gtao.blendIntensity = 0.9;
      this.composer.addPass(this.gtao);
    }
    this.outline = new OutlinePass(new THREE.Vector2(512, 512), this.scene, this.camera);
    Object.assign(this.outline, { edgeStrength: 6, edgeThickness: 1.4, edgeGlow: 0.25 });
    this.outline.visibleEdgeColor.set("#ffe14d");
    this.outline.hiddenEdgeColor.set("#8a6d10");
    this.composer.addPass(this.outline);
    this.composer.addPass(new VisibilityPass(this.beacons, true));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.5, 0.8);
    this.bloom.enabled = false;
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.radar = new Radar(o.ui.radar, geo, o.venues);
    this.bindEvents();
    this.resize();
  }

  // ---------------------------------------------------------------- world

  private setSkyUniforms(sky: Sky, dir: THREE.Vector3) {
    const u = sky.material.uniforms;
    u.turbidity.value = 4.5;
    u.rayleigh.value = 1.4;
    u.mieCoefficient.value = 0.004;
    u.mieDirectionalG.value = 0.86;
    u.sunPosition.value.copy(dir);
    if (u.cloudCoverage) {
      u.cloudCoverage.value = 0.32;
      u.cloudDensity.value = 0.45;
    }
  }

  private makeStars() {
    const pos: number[] = [];
    for (let i = 0; i < 1400; i++) {
      const a = rand01(i) * Math.PI * 2;
      const h = 0.06 + rand01(i + 1400) * 0.94;
      const r = Math.sqrt(1 - h * h);
      pos.push(Math.cos(a) * r * 14000, h * 14000, Math.sin(a) * r * 14000);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    const stars = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.8, sizeAttenuation: false, color: "#fff8e6", fog: false, transparent: true, opacity: 0 }));
    stars.visible = false;
    return stars;
  }

  private buildBuildings(noise: THREE.Texture) {
    const body = weathered(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 }), noise, {
      scale: 0.14,
      amount: 0.5,
      grime: 1,
      key: "building",
    });
    const glassParts: THREE.BufferGeometry[] = [];
    const venueOsm = new Map(this.o.venues.filter((v) => v.osm).map((v) => [v.osm!, v.id]));
    this.o.geo.buildings.forEach((b, i) => {
      let built;
      try {
        built = buildBuilding(b, i);
      } catch {
        return;
      }
      if (!built) return;
      const mesh = new THREE.Mesh(built.body, body);
      mesh.castShadow = mesh.receiveShadow = true;
      this.scene.add(mesh);
      const proxy = new THREE.Mesh(built.proxy);
      proxy.userData.building = this.buildings.length;
      if (venueOsm.has(b.id)) this.buildingVenue.set(this.buildings.length, venueOsm.get(b.id)!);
      this.buildings.push({ info: { ...built.info, index: this.buildings.length }, mesh, proxy });
      if (built.glass.getAttribute("position").count) glassParts.push(built.glass);
    });
    if (glassParts.length) {
      const glass = new THREE.Mesh(mergeGeometries(glassParts), windowGlass());
      glass.receiveShadow = true;
      this.scene.add(glass);
    }
  }

  private buildRigs() {
    const { geo, venues } = this.o;
    const pinGeo = mergeGeometries([
      new THREE.SphereGeometry(3, 28, 18).translate(0, 7.6, 0),
      new THREE.ConeGeometry(2.25, 6, 28, 1, true).rotateX(Math.PI).translate(0, 3, 0),
      new THREE.TorusGeometry(3.02, 0.32, 8, 40).rotateX(Math.PI / 2).translate(0, 7.6, 0),
    ].map((g) => (g.index ? g.toNonIndexed() : g)));
    const grass = grassTextures();
    for (const t of [grass.map, grass.normal]) t.repeat.set(1 / 7, 1 / 7);
    const beaconGeo = new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0);
    this.scene.add(this.beacons);

    for (const v of venues) {
      if (!v.at) continue;
      const color = categoryById[v.categories[0]].color;
      const [x, z] = v.at;
      let top = 0;
      let target: THREE.Object3D | undefined;
      let frame = { center: new THREE.Vector3(x, 0, z), radius: 260 };

      const bi = this.buildings.findIndex((b) => b.info.id === v.osm);
      const g = geo.green.find((f) => f.id === v.osm);
      if (bi >= 0) {
        const b = this.buildings[bi];
        top = b.info.height + 1.2;
        target = b.mesh;
        frame = { center: b.info.center.clone(), radius: b.info.radius };
      } else if (g) {
        // venue lawns keep their own mesh so they can be picked and outlined
        const mat = new THREE.MeshStandardMaterial({ map: grass.map, normalMap: grass.normal, color: "#d9f2ae", roughness: 0.95 });
        mat.polygonOffset = true;
        mat.polygonOffsetFactor = mat.polygonOffsetUnits = -1;
        const mesh = new THREE.Mesh(flat(g.rings, 0.035), mat);
        mesh.receiveShadow = true;
        mesh.userData.venue = v.id;
        this.scene.add(mesh);
        target = mesh;
        mesh.geometry.computeBoundingSphere();
        frame = { center: new THREE.Vector3(x, 0, z), radius: mesh.geometry.boundingSphere?.radius ?? 80 };
      }

      const pin = new THREE.Mesh(
        pinGeo,
        new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.1, emissive: color, emissiveIntensity: 0.35 }),
      );
      pin.position.set(x, top + 6, z);
      pin.castShadow = true;
      pin.userData.venue = v.id;
      this.scene.add(pin);

      const ring = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), pulseRing(color));
      ring.position.set(x, top + 0.3, z);
      ring.renderOrder = 3;
      this.scene.add(ring);

      const beacon = new THREE.Mesh(beaconGeo, missionBeacon(BEACON_COLOR));
      const br = THREE.MathUtils.clamp(frame.radius * 0.3, 8, 20);
      beacon.scale.set(br, BEACON_HEIGHT, br);
      beacon.position.set(x, 0, z);
      beacon.visible = false;
      beacon.renderOrder = 4;
      this.beacons.add(beacon);

      this.rigs.push({ venue: v, top, anchor: new THREE.Vector3(x, top + 22, z), pin, ring, target, frame, beacon, dim: 1, glow: 0, live: 0, liveOn: false });
    }
  }

  private homeTarget() {
    const pts = this.o.venues.map((v) => v.at).filter((p): p is Pt => Boolean(p));
    if (!pts.length) return new THREE.Vector3();
    const x = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const z = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    return new THREE.Vector3(x, 0, z);
  }

  // ---------------------------------------------------------------- camera

  private spherical() {
    return new THREE.Spherical().setFromVector3(this.tmp.v.copy(this.camera.position).sub(this.controls?.target ?? new THREE.Vector3()));
  }

  private flyTo(target: THREE.Vector3, to: Partial<{ radius: number; phi: number; theta: number }>, dur = 1.4) {
    const from = this.spherical();
    const dest = new THREE.Spherical(to.radius ?? from.radius, to.phi ?? from.phi, to.theta ?? from.theta);
    // shortest way round
    let d = dest.theta - from.theta;
    d = ((((d + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
    dest.theta = from.theta + d;
    this.anim = {
      t0: performance.now(),
      dur: (this.o.reducedMotion ? 0.01 : dur) * 1000,
      fromT: this.controls.target.clone(),
      toT: target.clone(),
      from,
      to: dest,
    };
  }

  /** Flies to frame an object of the given size, keeping a low, cinematic angle. */
  private frameView(center: THREE.Vector3, radius: number) {
    const s = this.spherical();
    const dist = THREE.MathUtils.clamp(radius * 2.6, 60, 900);
    this.flyTo(new THREE.Vector3(center.x, Math.min(center.y, 12), center.z), { radius: dist, phi: s.phi < 0.3 ? s.phi : 1.08, theta: s.theta + 0.3 }, 1.5);
  }

  zoom(factor: number) {
    const s = this.spherical();
    this.flyTo(this.controls.target, { radius: THREE.MathUtils.clamp(s.radius * factor, MIN_DIST, MAX_DIST) }, 0.45);
  }

  rotate(by: number) {
    this.flyTo(this.controls.target, { theta: this.spherical().theta + by }, 0.6);
  }

  /** Switches between the tilted 3D view and a flat top-down map. Returns true when top-down. */
  toggleTopDown() {
    const top = this.spherical().phi > 0.3;
    this.flyTo(this.controls.target, { phi: top ? TOP_DOWN_PHI : HOME.phi }, 0.9);
    return top;
  }

  reset() {
    this.select(null);
    this.flyTo(this.homeTarget(), HOME, 1.6);
  }

  /** Day (false) or night (true). Fades over about a second. */
  setNight(on: boolean) {
    this.nightTarget = on ? 1 : 0;
  }

  /** Venues with an event running right now get a mission beacon. */
  setLive(ids: string[]) {
    for (const r of this.rigs) r.liveOn = ids.includes(r.venue.id);
  }

  setFilter(filter: CategoryId | null) {
    this.filter = filter;
  }

  setActive(id: string | null) {
    this.active = id;
    const rig = this.rigs.find((r) => r.venue.id === id);
    if (!rig) return;
    this.select(rig.target ?? null);
    this.frameView(rig.frame.center, rig.frame.radius);
  }

  /** Clears the outlined building (from the info card's close button). */
  clearBuilding() {
    this.select(null);
    this.o.onBuilding(null);
  }

  private select(obj: THREE.Object3D | null) {
    this.selected = obj;
    this.outline.selectedObjects = obj ? [obj] : [];
  }

  private selectBuilding(index: number) {
    const b = this.buildings[index];
    if (!b) return;
    this.active = null;
    this.select(b.mesh);
    this.frameView(b.info.center, b.info.radius);
    this.o.onBuilding(b.info);
  }

  // ---------------------------------------------------------------- events

  private bindEvents() {
    const { container, ui } = this.o;
    const canvas = this.renderer.domElement;
    const on = <E extends Event>(el: EventTarget, type: string, fn: (e: E) => void, opts?: AddEventListenerOptions) => {
      el.addEventListener(type, fn as EventListener, opts);
      this.cleanups.push(() => el.removeEventListener(type, fn as EventListener, opts));
    };

    // A plain wheel keeps scrolling the page; Ctrl/⌘ + wheel zooms the map.
    let hintTimer: ReturnType<typeof setTimeout>;
    on(
      container,
      "wheel",
      (e: WheelEvent) => {
        const zoom = e.ctrlKey || e.metaKey;
        this.controls.enableZoom = zoom;
        if (!zoom) {
          ui.hint.dataset.show = "true";
          clearTimeout(hintTimer);
          hintTimer = setTimeout(() => (ui.hint.dataset.show = "false"), 1200);
        }
      },
      { capture: true, passive: true },
    );
    this.cleanups.push(() => clearTimeout(hintTimer));
    on(container, "pointerdown", (e: PointerEvent) => {
      if (e.pointerType === "touch") this.controls.enableZoom = true;
    }, { capture: true });

    on(canvas, "pointermove", (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.pointerPx = { x: e.clientX - r.left, y: e.clientY - r.top };
      this.pickPending = e.buttons === 0;
    });
    on(canvas, "pointerleave", () => this.setHover(null));
    on(canvas, "pointerdown", (e: PointerEvent) => {
      this.down = { x: e.clientX, y: e.clientY };
      container.focus({ preventScroll: true });
    });
    on(canvas, "pointerup", (e: PointerEvent) => {
      if (!this.down || Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 6) return;
      this.down = null;
      const r = canvas.getBoundingClientRect();
      this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      const hit = this.pick();
      if (hit?.venue) this.o.onSelect(hit.venue);
      else if (hit?.building !== undefined) this.selectBuilding(hit.building);
      else if (this.selected) this.clearBuilding();
    });

    // keyboard driving while the map has focus
    const handled = new Set(["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", "q", "e", "+", "=", "-", "_"]);
    on(container, "keydown", (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === "enter" && this.near) {
        e.preventDefault();
        this.o.onSelect(this.near);
        return;
      }
      if (k === "escape" && this.selected) {
        this.clearBuilding();
        return;
      }
      if (!handled.has(k) || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      this.keys.add(k);
      this.anim = null;
    });
    on(container, "keyup", (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase()));
    on(container, "blur", () => this.keys.clear());

    const ro = new ResizeObserver(() => this.resize());
    ro.observe(container);
    this.cleanups.push(() => ro.disconnect());

    const io = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      this.sync();
    });
    io.observe(container);
    this.cleanups.push(() => io.disconnect());
    on(document, "visibilitychange", () => this.sync());
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.o.container;
    if (!w || !h) return;
    this.size = { w, h };
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
  }

  private sync() {
    const run = this.visible && document.visibilityState === "visible";
    if (run === this.running) return;
    this.running = run;
    if (run) {
      if (this.intro) {
        this.intro = false;
        this.flyTo(this.homeTarget(), HOME, 3.6);
      }
      this.timer.update();
      this.raf = requestAnimationFrame(this.frame);
    } else cancelAnimationFrame(this.raf);
  }

  private pick(): { venue?: string; building?: number } | null {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets: THREE.Object3D[] = this.rigs.flatMap((r) => (r.target?.userData.venue ? [r.pin, r.target] : [r.pin]));
    for (const b of this.buildings) targets.push(b.proxy);
    const hit = this.raycaster.intersectObjects(targets, false)[0];
    if (!hit) return null;
    if (hit.object.userData.venue) return { venue: hit.object.userData.venue as string };
    const index = hit.object.userData.building as number | undefined;
    if (index === undefined) return null;
    const venue = this.buildingVenue.get(index);
    return venue ? { venue } : { building: index };
  }

  private setHover(hit: { venue?: string; building?: number } | null) {
    this.hovered = hit?.venue ?? null;
    const { tooltip } = this.o.ui;
    const canvas = this.renderer.domElement;
    canvas.style.cursor = hit ? "pointer" : "";
    // label for the site's reticle cursor
    canvas.dataset.cursor = hit?.venue ? "Open" : hit?.building !== undefined ? "Zoom" : "";
    let text: string | null = null;
    if (hit?.venue) text = `${this.rigs.find((r) => r.venue.id === hit.venue)?.venue.name} · click to open`;
    else if (hit?.building !== undefined) text = `${buildingLabel(this.buildings[hit.building].info)} · click to zoom`;
    if (text) {
      tooltip.textContent = text;
      tooltip.style.transform = `translate3d(${this.pointerPx.x + 34}px, ${this.pointerPx.y + 30}px, 0)`;
      tooltip.dataset.show = "true";
    } else tooltip.dataset.show = "false";
  }

  // ---------------------------------------------------------------- loop

  private frame = () => {
    if (!this.running) return;
    this.raf = requestAnimationFrame(this.frame);
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.05);
    const t = this.timer.getElapsed();
    const { controls, camera } = this;

    // camera fly-to
    if (this.anim) {
      const a = this.anim;
      const k = Math.min((performance.now() - a.t0) / a.dur, 1);
      const e = ease(k);
      controls.target.lerpVectors(a.fromT, a.toT, e);
      const s = new THREE.Spherical(
        THREE.MathUtils.lerp(a.from.radius, a.to.radius, e),
        THREE.MathUtils.lerp(a.from.phi, a.to.phi, e),
        THREE.MathUtils.lerp(a.from.theta, a.to.theta, e),
      );
      camera.position.setFromSpherical(s).add(controls.target);
      if (k >= 1) this.anim = null;
    }

    // keyboard
    if (this.keys.size) this.drive(dt);

    // keep the camera over the map
    const b = this.bounds;
    const tx = THREE.MathUtils.clamp(controls.target.x, b.minX, b.maxX);
    const tz = THREE.MathUtils.clamp(controls.target.z, b.minZ, b.maxZ);
    if (tx !== controls.target.x || tz !== controls.target.z) {
      camera.position.x += tx - controls.target.x;
      camera.position.z += tz - controls.target.z;
      controls.target.x = tx;
      controls.target.z = tz;
    }
    controls.update();
    if (camera.position.y < 3) camera.position.y = 3;

    const dist = camera.position.distanceTo(controls.target);
    // tight depth range for precision (AO and shadows depend on it)
    const near = THREE.MathUtils.clamp(dist * 0.02, 0.5, 25);
    if (Math.abs(near - camera.near) > 0.05) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    this.fitShadow(dist);
    if (this.gtao) {
      const r = THREE.MathUtils.clamp(dist * 0.012, 1.5, 14);
      this.gtao.updateGtaoMaterial({ radius: r, thickness: r });
    }

    shared.uTime.value = t;
    this.updateNight(dt);
    if (this.ripples && !this.o.reducedMotion) this.ripples.offset.set(t * 0.004, t * 0.006);
    if (!this.o.reducedMotion) this.traffic.update(dt);
    this.animateRigs(t, dt, dist);

    if (this.pickPending) {
      this.pickPending = false;
      this.setHover(this.pick());
    }

    this.composer.render(dt);
    this.placeLabels();

    this.radar.draw(
      controls.target,
      { x: controls.target.x - camera.position.x, z: controls.target.z - camera.position.z },
      THREE.MathUtils.clamp(dist * 0.55, 160, 1400),
      this.active,
    );

    this.areaTick -= dt;
    if (this.areaTick <= 0) {
      this.areaTick = 0.3;
      this.updateArea();
    }
  };

  private drive(dt: number) {
    const { controls, camera } = this;
    const s = this.spherical();
    const fx = controls.target.x - camera.position.x;
    const fz = controls.target.z - camera.position.z;
    const fl = Math.hypot(fx, fz) || 1;
    const f = { x: fx / fl, z: fz / fl };
    const speed = s.radius * 0.9 * dt;
    let mx = 0;
    let mz = 0;
    const k = this.keys;
    if (k.has("w") || k.has("arrowup")) {
      mx += f.x;
      mz += f.z;
    }
    if (k.has("s") || k.has("arrowdown")) {
      mx -= f.x;
      mz -= f.z;
    }
    if (k.has("d") || k.has("arrowright")) {
      mx -= f.z;
      mz += f.x;
    }
    if (k.has("a") || k.has("arrowleft")) {
      mx += f.z;
      mz -= f.x;
    }
    controls.target.add(this.tmp.p.set(mx * speed, 0, mz * speed));
    if (k.has("q")) s.theta += dt * 1.4;
    if (k.has("e")) s.theta -= dt * 1.4;
    if (k.has("+") || k.has("=")) s.radius = Math.max(MIN_DIST, s.radius * (1 - dt * 1.2));
    if (k.has("-") || k.has("_")) s.radius = Math.min(MAX_DIST, s.radius * (1 + dt * 1.2));
    camera.position.setFromSpherical(s).add(controls.target);
  }

  /**
   * Fits the sun's shadow map around what the camera is looking at, so
   * shadows stay sharp up close and still cover the view when zoomed out.
   * Size is quantised and the centre snapped to texels to stop shimmering.
   */
  private fitShadow(dist: number) {
    const sh = this.sun.shadow;
    const want = THREE.MathUtils.clamp(dist * 0.8, 50, 1500);
    const ext = 50 * Math.pow(1.25, Math.ceil(Math.log(want / 50) / Math.log(1.25)));
    const cam = sh.camera;
    if (ext !== this.shadowExt) {
      this.shadowExt = ext;
      cam.left = cam.bottom = -ext;
      cam.right = cam.top = ext;
      cam.updateProjectionMatrix();
      sh.normalBias = (ext / sh.mapSize.x) * 2.5;
    }
    const texel = (2 * ext) / sh.mapSize.x;
    const c = this.tmp.p.set(Math.round(this.controls.target.x / texel) * texel, 0, Math.round(this.controls.target.z / texel) * texel);
    this.sun.target.position.copy(c);
    this.sun.position.copy(c).addScaledVector(SUN, 1800);
    this.sun.target.updateMatrixWorld();
  }

  private updateNight(dt: number) {
    const target = this.nightTarget;
    if (Math.abs(target - this.night) < 0.001 && this.night === target) return;
    const step = this.o.reducedMotion ? 1 : dt * 0.9;
    this.night = target > this.night ? Math.min(target, this.night + step) : Math.max(target, this.night - step);
    const n = this.night;
    const e = n * n * (3 - 2 * n);
    shared.uNight.value = e;
    this.sun.intensity = THREE.MathUtils.lerp(SUN_DAY, 0.22, e);
    this.sun.color.lerpColors(DAY.sun, NIGHT.sun, e);
    this.hemi.intensity = THREE.MathUtils.lerp(0.3, 0.25, e);
    this.hemi.color.lerpColors(DAY.hemiSky, NIGHT.hemiSky, e);
    this.hemi.groundColor.lerpColors(DAY.hemiGround, NIGHT.hemiGround, e);
    this.scene.environmentIntensity = THREE.MathUtils.lerp(ENV_DAY, 0.03, e);
    (this.scene.fog as THREE.Fog).color.lerpColors(DAY.fog, NIGHT.fog, e);
    // the sky's sun sweeps below the horizon: day -> sunset -> night
    const elev = THREE.MathUtils.lerp(38, -9, e);
    this.sky.material.uniforms.sunPosition.value.setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - elev), -Math.PI * 0.3);
    this.stars.visible = e > 0.3;
    this.stars.material.opacity = THREE.MathUtils.smoothstep(e, 0.3, 1);
    this.lampLights.group.visible = e > 0.05;
    for (const m of this.lampLights.materials) m.opacity = e;
    this.bloom.enabled = e > 0.05;
    this.bloom.strength = 0.55 * e;
    this.renderer.toneMappingExposure = THREE.MathUtils.lerp(0.75, 1.1, e);
  }

  private animateRigs(t: number, dt: number, dist: number) {
    const k = 1 - Math.exp(-dt * 8);
    // pins grow with distance so they stay readable from far out
    const scale = THREE.MathUtils.clamp(dist / 260, 0.7, 4);
    // beacons are for spotting venues from afar; up close they'd wash out the view
    const beaconFade = THREE.MathUtils.clamp((dist - 40) / 400, 0.35, 1);
    for (const r of this.rigs) {
      const v = r.venue;
      const match = !this.filter || v.categories.includes(this.filter) || v.events.some((e) => e.category === this.filter);
      const on = this.active === v.id;
      r.dim += ((match ? 1 : 0.15) - r.dim) * k;
      r.glow += ((on ? 1 : this.hovered === v.id ? 0.6 : 0) - r.glow) * k;
      const s = scale * (0.55 + 0.45 * r.dim) * (1 + r.glow * 0.25);
      r.pin.visible = r.dim > 0.2;
      r.pin.scale.setScalar(s);
      r.pin.position.y = r.top + 1 + (this.o.reducedMotion ? 0 : (Math.sin(t * 2 + v.index) * 0.5 + 0.5) * 1.6 * scale);
      r.pin.rotation.y = this.o.reducedMotion ? 0 : t * 0.8;
      r.pin.material.emissiveIntensity = 0.3 + r.glow * 0.5 + this.night * 0.6;
      r.anchor.y = r.pin.position.y + 11 * s;
      const phase = this.o.reducedMotion ? 0.6 : (t * 0.5 + v.index * 0.13) % 1;
      r.ring.scale.setScalar(THREE.MathUtils.clamp(r.frame.radius * 1.5, 30, 90) * (0.6 + 0.4 * r.dim));
      r.ring.material.uniforms.uPhase.value = phase;
      r.ring.material.uniforms.uOpacity.value = r.dim * (0.45 + r.glow * 0.55);
      r.live += ((r.liveOn ? 1 : 0) - r.live) * k * 0.5;
      r.beacon.visible = r.live > 0.01;
      r.beacon.material.uniforms.uOpacity.value = r.live * (0.35 + 0.65 * r.dim) * beaconFade;
    }
  }

  private placeLabels() {
    const { labels } = this.o.ui;
    const { w, h } = this.size;
    const v = this.tmp.v;
    const camDist = this.camera.position.distanceTo(this.controls.target);
    const place = (id: string, at: THREE.Vector3, opts: { near: boolean; dim?: boolean; hide?: boolean }) => {
      const el = labels.get(id);
      if (!el) return;
      v.copy(at).project(this.camera);
      const off = opts.hide || v.z > 1 || v.x < -1.2 || v.x > 1.2 || v.y < -1.2 || v.y > 1.2;
      el.style.visibility = off ? "hidden" : "visible";
      if (off) return;
      el.style.transform = `translate3d(${((v.x + 1) / 2) * w}px, ${((1 - v.y) / 2) * h}px, 0)`;
      el.style.zIndex = String(Math.round((1 - v.z) * 1e5));
      el.dataset.near = String(opts.near);
      el.dataset.dim = String(Boolean(opts.dim));
    };
    for (const r of this.rigs) {
      const d = this.camera.position.distanceTo(r.anchor);
      place(r.venue.id, r.anchor, { near: d < 700 || this.active === r.venue.id || this.hovered === r.venue.id, dim: r.dim < 0.5 });
    }
    for (const g of this.o.gates) {
      place(g.id, this.tmp.p.set(g.at[0], 6, g.at[1]), { near: camDist < 900, hide: camDist > 1700 && g.name !== "Main gate" });
    }
  }

  private updateArea() {
    const { x, z } = this.controls.target;
    let best: string | null = null;
    let bestD = 160;
    for (const p of this.o.geo.places) {
      const d = Math.hypot(p.c[0] - x, p.c[1] - z);
      if (d < bestD) {
        bestD = d;
        best = p.name;
      }
    }
    const text = best ?? "BIT Mesra campus";
    if (this.o.ui.area.textContent !== text) this.o.ui.area.textContent = text;

    let near: string | null = null;
    let nearD = 70;
    for (const r of this.rigs) {
      const d = Math.hypot(r.anchor.x - x, r.anchor.z - z);
      if (d < nearD && r.dim > 0.5) {
        nearD = d;
        near = r.venue.id;
      }
    }
    if (near !== this.near) {
      this.near = near;
      this.o.onNear(near);
    }
  }

  dispose() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.cleanups.forEach((f) => f());
    this.controls.dispose();
    const seen = new Set<unknown>();
    const free = (obj: THREE.Object3D) => {
      const o = obj as THREE.Mesh;
      o.geometry?.dispose();
      const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      for (const m of mats) {
        if (seen.has(m)) continue;
        seen.add(m);
        for (const val of Object.values(m)) if (val instanceof THREE.Texture) val.dispose();
        m.dispose();
      }
    };
    this.scene.traverse(free);
    for (const b of this.buildings) b.proxy.geometry.dispose();
    this.scene.environment?.dispose();
    this.composer.renderTarget1.dispose();
    this.composer.renderTarget2.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }
}
