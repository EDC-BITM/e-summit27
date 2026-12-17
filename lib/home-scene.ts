import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { CARD_DATA, CARD_ART } from "@/lib/card-data";
import { mountFlipCard, type FlipCardHandle } from "@/lib/flip-card";

interface PausableContainer extends HTMLElement {
  _setPaused?: (paused: boolean) => void;
}

interface CardGeometryPart {
  p: number[];
  c?: number[];
  uv?: number[];
  i: number[];
}

interface CardUserData {
  model: THREE.Group;
  mats: Array<THREE.MeshBasicMaterial | THREE.MeshLambertMaterial>;
  spk: number;
  page: number;
  stepOut: number;
  off: number;
  h: number;
  tu: number;
  tv: number;
  spin: number;
  spinT: number;
}

export function mountHomeScene(): () => void {
  let destroyed = false;

  const slabVert = `
attribute float aShow;
varying vec3 vP; varying vec3 vN; varying vec3 vW; varying float vShow;
void main(){
  vP = position; vN = normal; vShow = aShow;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
  const fade = { value: 0 };
  const slabFrag = `
uniform float uFade;
varying vec3 vP; varying vec3 vN; varying vec3 vW; varying float vShow;
void main(){
  vec3 d = vec3(2.7, 8.0, 0.12) - abs(vP);
  vec3 a = abs(vN);
  float e = a.x > 0.5 ? min(d.y, d.z) : a.y > 0.5 ? min(d.x, d.z) : min(d.x, d.y);
  float fall = exp(-(8.0 - vP.y) * 0.3);
  float focus = 0.3 + 0.7 * exp(-pow((vW.z + 2.6) / 6.0, 2.0));
  vec3 pink = vec3(1.0, 0.03, 0.34);
  vec3 c = vec3(0.028, 0.0, 0.01) + pink * (a.y > 0.5 ? 0.32 * focus * focus : a.z > 0.5 ? 0.1 * fall * focus : 0.04 * fall);
  float line = 1.0 - smoothstep(0.006, 0.008 + fwidth(e) * 1.3, e);
  c = mix(c, pink, clamp(exp(-e * 26.0) * 0.3 * fall * focus + line * (0.2 + 0.8 * fall) * focus, 0.0, 1.0));
  c = mix(c, vec3(1.0, 0.72, 0.8), line * fall * pow(focus, 4.0) * 0.8);
  gl_FragColor = vec4(c, uFade);
}`;
  const haloVert = `
attribute float aShow;
varying vec2 vUv; varying float vZ; varying float vShow;
void main(){
  vUv = uv; vShow = aShow;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
  vZ = w.z;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
  const haloFrag = `
uniform float uFade;
varying vec2 vUv; varying float vZ; varying float vShow;
void main(){
  float a = pow(1.0 - vUv.y, 2.5) * sin(vUv.x * 3.14159);
  gl_FragColor = vec4(1.0, 0.02, 0.34, uFade * vShow * a * 0.08 * exp(-pow((vZ + 2.0) / 9.0, 2.0)));
}`;

  const EVENTS = [
    {
      title: "Investor’s Summit",
      category: "Networking & Strategic",
      img: 3,
      date: "Day 2 · 10:00 AM",
      venue: "Seminar Hall 1",
      href: "/events#evx-ch-5",
      desc: "A strategic networking forum connecting founders with leading angels, VCs, and industry stakeholders.",
      highlights: [
        "Direct 1-on-1 pitch room with early-stage angels & VCs",
        "Live term-sheet feedback and equity due-diligence Q&A",
        "Seed-funding & LOI mentorship opportunities",
      ],
    },
    {
      title: "B-Plan",
      category: "Formal",
      img: 1,
      date: "Day 3 · 10:00 AM",
      venue: "Seminar Hall 1",
      href: "/events#evx-ch-2",
      desc: "A flagship business plan competition evaluating startup ideas on innovation, feasibility, and scale.",
      highlights: [
        "Two-stage deck screening & live boardroom pitch",
        "Jury evaluation on unit economics & market moat",
        "Flagship cash prize pool & incubation support",
      ],
    },
    {
      title: "Reverse Shark Tank",
      category: "Pitch",
      img: 5,
      date: "Day 3 · 10:00 AM",
      venue: "LH1",
      href: "/events",
      desc: "Flip the table and grill investors on high-conviction startup bets in live founder-led evaluations.",
      highlights: [
        "Investors pitch bold theses while founders challenge them",
        "Sharp grilling on market timing, risks & exit paths",
        "Interactive live scoring & rapid counter-questions",
      ],
    },
    {
      title: "UI/UX Arena",
      category: "Informal",
      img: 2,
      date: "Day 3 · 2:00 PM",
      venue: "Classroom",
      href: "/events#evx-ch-11",
      desc: "Craft intuitive, high-impact digital products and interactive prototypes under real-time constraints.",
      highlights: [
        "Surprise product brief & live prototyping sprint",
        "Scored on usability, visual hierarchy & flow clarity",
        "Design critique & feedback from product leaders",
      ],
    },
  ];

  const SCHEDULE: Record<number, Array<{ time: string; title: string; venue: string; tag: string }>> = {
    1: [
      { time: "5:30 PM", title: "Inauguration Ceremony", venue: "CAT HALL", tag: "Opening" },
      { time: "6:00 PM – 7:30 PM", title: "Keynote Session", venue: "CAT HALL", tag: "Keynote" },
    ],
    2: [
      { time: "10:00 AM – 1:00 PM", title: "Investor’s Summit", venue: "SEMINAR HALL 1", tag: "Flagship" },
      { time: "11:00 AM – 1:00 PM", title: "Maze of Markets", venue: "LH1", tag: "Competition" },
      { time: "11:00 AM – 1:00 PM", title: "Fault Lines", venue: "LH2", tag: "Competition" },
      { time: "2:00 PM – 4:00 PM", title: "Workshop", venue: "CAT HALL", tag: "Workshop" },
      { time: "3:00 PM – 5:00 PM", title: "Ad-venture", venue: "LH2", tag: "Competition" },
      { time: "5:30 PM – 7:00 PM", title: "Keynote Session", venue: "CAT HALL", tag: "Keynote" },
    ],
    3: [
      { time: "10:00 AM – 1:00 PM", title: "B-Plan", venue: "SEMINAR HALL 1", tag: "Flagship" },
      { time: "10:00 AM – 1:00 PM", title: "Reverse Shark Tank", venue: "LH1", tag: "Pitch" },
      { time: "1:30 PM – 3:00 PM", title: "Keynote Session", venue: "CAT HALL", tag: "Keynote" },
      { time: "2:00 PM – 4:00 PM", title: "UI/UX Arena", venue: "CLASSROOM", tag: "Design" },
      { time: "2:00 PM – 4:00 PM", title: "Intelligent Investor", venue: "LH1", tag: "Finance" },
      {
        time: "5:30 PM – 7:00 PM",
        title: "Podcast Session + Prize Distribution + Closing Ceremony",
        venue: "GP BIRLA AUDITORIUM / CAT HALL",
        tag: "Closing",
      },
    ],
  };

  const $ = (id: string) => document.getElementById(id);
  const cl = (x: number) => Math.max(0, Math.min(1, x));
  const lerp = THREE.MathUtils.lerp;
  const sm = (x: number, a = 0, b = 1) => {
    const t = cl((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };

  const speakersEl = $("speakers");
  const eventListEl = $("event-list");
  const glCanvas = $("gl") as HTMLCanvasElement | null;
  const introLogoEl = $("intro-logo");
  const hintEl = $("hint");
  const glowEl = $("glow");
  const spkTitleEl = $("spk-title");
  const pastSpeakersEl = $("past-speakers");
  const eventsSectionEl = $("events");
  const sponsorsSectionEl = $("sponsors");

  if (!glCanvas || !pastSpeakersEl || !eventsSectionEl || !sponsorsSectionEl) {
    return () => {};
  }

  if (speakersEl) speakersEl.style.display = "none";

  const calIcon =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';
  const pinIcon =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>';

  const flipIcon =
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="2.25" width="10" height="5" rx="1"/><rect x="3" y="8.75" width="10" height="5" rx="1"/><path d="M1.5 5.5v5M14.5 5.5v5"/></svg>';
  const arrowUpRightIcon =
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 11.5L11.5 4.5M6 4.5h5.5V10"/></svg>';

  if (eventListEl) {
    eventListEl.innerHTML = EVENTS.map(
      (ev) => `
  <article class="ev-card flip-card flip-card--event"
    data-flip-card
    data-axis="y"
    data-flip-on-click="true"
    data-draggable="true"
    data-tilt="true"
    data-tilt-max="10"
    data-glare="true"
    data-glare-opacity="0.18"
    data-hover-scale="1.02"
    data-perspective="1100"
    data-stiffness="170"
    data-damping="20"
    data-background="transparent"
    data-color="#fff8e6"
    data-shadow="true"
    data-shadow-color="#000000"
    data-shadow-opacity="0.55"
    aria-label="${ev.title} — click or drag to flip">
    <span class="flip-card__shadow" aria-hidden="true"></span>
    <div class="flip-card__rotor">
      <div class="flip-card__face flip-card__face--front ev-card__face ev-card__front">
        <div class="ev-card__media">
          <img loading="lazy" src="/assets/images/events/event-${ev.img}.jpg" alt="${ev.title}" draggable="false">
          <button type="button" class="ev-card__flip-btn ev-card__flip-btn--front" data-flip-trigger aria-label="Flip ${ev.title} card">
            ${flipIcon}
            <span>Flip</span>
          </button>
          <span class="ev-card__kicker">${ev.category}</span>
        </div>
        <div class="ev-card__body">
          <h3>${ev.title}</h3>
          <p>${ev.desc}</p>
          <div class="ev-card__meta">
            <div class="ev-card__meta-item">${calIcon}<span>${ev.date}</span></div>
            <div class="ev-card__meta-item">${pinIcon}<span>${ev.venue}</span></div>
          </div>
          <div class="ev-card__actions">
            <a class="ev-card__link ev-card__link--details" href="${ev.href}">Details</a>
            <a class="ev-card__link ev-card__link--register" href="${ev.href}"><span>Register</span>${arrowUpRightIcon}</a>
          </div>
        </div>
      </div>
      <div class="flip-card__face flip-card__face--back ev-card__face ev-card__back">
        <div class="ev-card__back-content">
          <div class="ev-card__back-top">
            <span class="ev-card__kicker">${ev.category}</span>
            <button type="button" class="ev-card__flip-btn ev-card__flip-btn--back" data-flip-trigger aria-label="Flip ${ev.title} card back">
              Flip back
            </button>
          </div>
          <h3>${ev.title}</h3>
          <span class="ev-card__subhead">Format &amp; Highlights</span>
          <ul class="ev-card__highlights">
            ${ev.highlights.map((item) => `<li>${item}</li>`).join("")}
          </ul>
          <div class="ev-card__meta">
            <div class="ev-card__meta-item">${calIcon}<span>${ev.date}</span></div>
            <div class="ev-card__meta-item">${pinIcon}<span>${ev.venue}</span></div>
          </div>
          <div class="ev-card__actions">
            <a class="ev-card__link ev-card__link--details" href="${ev.href}">Details</a>
            <a class="ev-card__link ev-card__link--register" href="${ev.href}"><span>Register</span>${arrowUpRightIcon}</a>
          </div>
        </div>
      </div>
    </div>
  </article>
`
    ).join("");
  }

  const flipHandles: Array<FlipCardHandle | null> = Array.from(
    document.querySelectorAll<HTMLElement>("#event-list [data-flip-card]")
  ).map((el) => {
    const handle = mountFlipCard(el);
    el.querySelectorAll<HTMLElement>("[data-flip-trigger]").forEach((btn) => {
      btn.addEventListener("click", (event) => {
        event.stopPropagation();
        handle?.flip(false);
      });
    });
    return handle;
  });

  function renderSchedule(day: number) {
    const panel = $("schedule-panel");
    if (!panel) return;
    const items = SCHEDULE[day] || [];
    panel.innerHTML = items
      .map(
        (item) => `
    <article class="hm-sched-item hm-card--glass">
      <div class="hm-sched-item__meta">
        <span class="hm-sched-item__time">${item.time}</span>
        <span class="hm-sched-item__tag">${item.tag}</span>
      </div>
      <h3 class="hm-sched-item__title">${item.title}</h3>
      <p class="hm-sched-item__venue">Location: <strong>${item.venue}</strong></p>
    </article>
  `
      )
      .join("");
  }

  const tabCleanupFns: Array<() => void> = [];
  renderSchedule(1);
  document.querySelectorAll<HTMLElement>(".hm-tab").forEach((btn) => {
    const onTabClick = () => {
      document.querySelectorAll(".hm-tab").forEach((b) => {
        b.classList.remove("is-active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("is-active");
      btn.setAttribute("aria-selected", "true");
      renderSchedule(Number(btn.dataset.day));
    };
    btn.addEventListener("click", onTabClick);
    tabCleanupFns.push(() => btn.removeEventListener("click", onTabClick));
  });

  /* ---------- interaction: hover tilts a card toward the cursor, click spins it ---------- */
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, in: false, click: false };
  let rayDirty = true;
  let cachedHover: THREE.Object3D | null = null;
  let cachedHu = 0;
  let cachedHvv = 0;
  let lastCursor = "";
  let dirty = true;

  const onPointerMove = (e: PointerEvent) => {
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = -((e.clientY / innerHeight) * 2 - 1);
    mouse.in = e.pointerType === "mouse";
    rayDirty = true;
    dirty = true;
  };
  const onPointerLeave = () => {
    mouse.in = false;
    rayDirty = true;
  };
  const onClickStage = (e: MouseEvent) => {
    const target = e.target as Element | null;
    if (target?.closest("a,button,input,textarea,select,label,nav")) return;
    mouse.x = (e.clientX / innerWidth) * 2 - 1;
    mouse.y = -((e.clientY / innerHeight) * 2 - 1);
    mouse.in = true;
    mouse.click = true;
    rayDirty = true;
    dirty = true;
  };
  window.addEventListener("pointermove", onPointerMove, { passive: true });
  document.addEventListener("pointerleave", onPointerLeave);
  window.addEventListener("click", onClickStage);

  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const hitLocal = new THREE.Vector3();
  let lastT = 0;

  const renderer = new THREE.WebGLRenderer({
    canvas: glCanvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.25));
  renderer.autoClear = false;
  const envPmrem = new THREE.PMREMGenerator(renderer);
  const env = envPmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  envPmrem.dispose();

  /* ---------- Single 3D E-Summit'27 Silver Coin in About ---------- */
  let aboutCoinsRenderer: THREE.WebGLRenderer | null = null;
  let aboutEnv: THREE.Texture | null = null;
  const aboutCoins = (() => {
    const canvas = $("about-coins") as HTMLCanvasElement | null;
    if (!canvas) return null;
    const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    aboutCoinsRenderer = r;
    r.setPixelRatio(Math.min(devicePixelRatio, 1.25));
    r.setClearColor(0x000000, 0);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.08;

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(r);
    aboutEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    scene.environment = aboutEnv;
    const c = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    c.position.set(0, 0.08, 5.2);
    c.lookAt(0, 0, 0);

    const keyL = new THREE.DirectionalLight(0xffffff, 2.4);
    keyL.position.set(4.0, 5.0, 5.0);
    const fillL = new THREE.DirectionalLight(0xdbe8ff, 0.9);
    fillL.position.set(-4.0, 2.0, 4.0);
    const rimL = new THREE.DirectionalLight(0xff5a8c, 1.8);
    rimL.position.set(-3.0, -1.5, -4.0);
    scene.add(keyL, fillL, rimL, new THREE.AmbientLight(0x1f0814, 0.35));

    let holder: THREE.Group | null = null;
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load("/assets/models/silver-coin.glb", ({ scene: model }) => {
      if (destroyed) return;
      model.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) {
          const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          m.metalness = 0.95;
          m.roughness = 0.3;
          m.envMapIntensity = 1.6;
          m.normalScale?.set(0.35, 0.35);
        }
      });
      const box = new THREE.Box3().setFromObject(model);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      model.position.copy(center.negate());

      const orient = new THREE.Group();
      orient.add(model);
      if (size.x <= size.y && size.x <= size.z) orient.rotation.y = Math.PI / 2;
      else if (size.y <= size.x && size.y <= size.z) orient.rotation.x = Math.PI / 2;

      const maxDim = Math.max(size.x, size.y, size.z) || 1;
      const s = 2.3 / maxDim;
      orient.scale.setScalar(s);

      holder = new THREE.Group();
      holder.add(orient);
      scene.add(holder);
    });

    let lastW = 0;
    let lastH = 0;
    return (time: number, drop = 0) => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (!w || !h) return;
      if (w !== lastW || h !== lastH) {
        lastW = w;
        lastH = h;
        r.setSize(w, h, false);
        c.aspect = w / h;
        c.updateProjectionMatrix();
      }
      if (holder) {
        const fall = drop * drop;
        holder.rotation.y = Math.sin(time * 0.72) * 0.45 - 0.25 + fall * 1.1;
        holder.rotation.x = Math.cos(time * 0.54) * 0.14 + 0.08 + fall * 0.85;
        holder.rotation.z = fall * -0.22;
        holder.position.y = Math.sin(time * 1.1) * 0.06 * (1 - drop) - fall * 0.65;
      }
      r.render(scene, c);
    };
  })();

  /* ---------- hero deck: vortex -> cylinder -> wall of cards (1 unit = 1 CSS px) ---------- */
  const deck = new THREE.Scene();
  const deckCam = new THREE.PerspectiveCamera(45, 1, 10, 5000);
  deckCam.position.z = 1200;
  const keyL = new THREE.DirectionalLight(0xfff5e0, 2.4);
  keyL.position.set(250, 450, 600);
  const rimL = new THREE.DirectionalLight(0xff4d88, 1.6);
  rimL.position.set(-300, -150, 250);
  deck.add(keyL, rimL, new THREE.AmbientLight(0xffd6e6, 0.7));

  const data = CARD_DATA as unknown as {
    body: CardGeometryPart;
    front: CardGeometryPart;
    back: CardGeometryPart;
  };
  const geo = (d: CardGeometryPart) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(d.p, 3));
    if (d.uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(d.uv, 2));
    if (d.c) g.setAttribute("color", new THREE.Uint8BufferAttribute(d.c, 3, true));
    g.setIndex(d.i);
    g.computeVertexNormals();
    return g;
  };
  const tex = new THREE.TextureLoader().load(CARD_ART, () => {
    if (!destroyed) dirty = true;
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.flipY = false;
  const side = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const art = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
  const [body, front, back] = [geo(data.body), geo(data.front), geo(data.back)];

  const DEG = Math.PI / 180;
  const RINGS = [
    { n: 8, r: 0.9, z: -60, tilt: 22, scale: 1.0, twist: 0, speed: 2.5 },
    { n: 7, r: 0.6, z: -600, tilt: 34, scale: 0.92, twist: 22, speed: 4 },
    { n: 5, r: 0.36, z: -1150, tilt: 46, scale: 0.85, twist: 48, speed: 6.5 },
  ];
  const HERO = (() => {
    let seed = 27;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    const jit = (a: number) => (rnd() * 2 - 1) * a;
    const ids = [...Array(40).keys()].filter((i) => i % 2 === 1);
    const out: Record<number, [number, number, number, number, number, number, number, number]> = {};
    let n = 0;
    RINGS.forEach((ring) => {
      for (let k = 0; k < ring.n; k++) {
        out[ids[n++]] = [
          ring.twist + (360 * k) / ring.n + jit(7),
          ring.r * (1 + jit(0.05)),
          ring.z + jit(70),
          ring.tilt + jit(8),
          jit(16),
          ring.scale * (1 + jit(0.06)),
          rnd() * 6.28,
          ring.speed,
        ];
      }
    });
    return out;
  })();
  const wrap180 = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;
  let tumble = 0;
  const HEROES = Object.keys(HERO).length;
  const root = new THREE.Group();
  const lean = new THREE.Group();
  root.add(lean);
  deck.add(root);

  const GRID_COLS = 8;
  const SPK_PAGES = [
    [11, 12, 19, 20],
    [13, 14, 21, 22],
  ];
  const CYL = [11, 12, 13, 14, 22, 21, 20, 19];
  let activeSpkPage = 0;

  function setSpeakerPage(nextPage: number) {
    activeSpkPage = ((nextPage % SPK_PAGES.length) + SPK_PAGES.length) % SPK_PAGES.length;
    const pageLabel = $("spk-page");
    if (pageLabel) pageLabel.textContent = `${activeSpkPage + 1} / ${SPK_PAGES.length}`;
    dirty = true;
  }
  const onSpkPrev = () => setSpeakerPage(activeSpkPage - 1);
  const onSpkNext = () => setSpeakerPage(activeSpkPage + 1);
  $("spk-prev")?.addEventListener("click", onSpkPrev);
  $("spk-next")?.addEventListener("click", onSpkNext);

  const PHOTOS: Array<[string, number]> = [
    ["esummit-1.jpg", 0.47],
    ["esummit-2.jpg", 0.5],
    ["esummit-3.jpg", 0.62],
    ["esummit-4.jpg", 0.5],
    ["esummit-5.jpg", 0.46],
    ["esummit-6.jpg", 0.45],
    ["esummit-7.jpg", 0.4],
    ["esummit-8.jpg", 0.4],
  ];

  const drawCaption = (x: CanvasRenderingContext2D, w: number, h: number, name: string, role: string) => {
    const font = getComputedStyle(document.body).fontFamily || "sans-serif";
    const max = w - 72;
    const g = x.createLinearGradient(0, h * 0.58, 0, h);
    g.addColorStop(0, "rgba(18,1,9,0)");
    g.addColorStop(0.55, "rgba(18,1,9,.78)");
    g.addColorStop(1, "rgba(18,1,9,.95)");
    x.fillStyle = g;
    x.fillRect(0, h * 0.58, w, h * 0.42);
    x.textAlign = "left";
    x.textBaseline = "alphabetic";
    let size = 42;
    let lines: string[];
    do {
      x.font = `500 ${size}px ${font}`;
      lines = [];
      for (const word of role.split(" ")) {
        const line = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
        if (lines.length && x.measureText(line).width <= max) lines[lines.length - 1] = line;
        else lines.push(word);
      }
      size -= 2;
    } while ((lines.length > 2 || lines.some((l) => x.measureText(l).width > max)) && size > 22);
    x.fillStyle = "#ffc2d8";
    const base = h - 48;
    lines.forEach((l, n) => x.fillText(l, 36, base - (lines.length - 1 - n) * 48));
    let ns = 64;
    do {
      x.font = `700 ${ns}px ${font}`;
      ns -= 2;
    } while (x.measureText(name).width > max && ns > 30);
    x.fillStyle = "#fff8e6";
    x.fillText(name, 36, base - lines.length * 48 - 12);
  };

  const photoPanel = ([file, focus, name, role]: [string, number, string?, string?]) => {
    const mat = new THREE.MeshBasicMaterial({
      toneMapped: false,
      transparent: true,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -8,
      visible: false,
    });
    const img = new Image();
    img.onload = () => {
      if (destroyed) return;
      const w = 620;
      const h = 961;
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const x = c.getContext("2d");
      if (!x) return;
      x.beginPath();
      x.roundRect(0, 0, w, h, 46);
      x.clip();
      const sc = Math.max(w / img.width, h / img.height);
      const dw = img.width * sc;
      const dh = img.height * sc;
      x.drawImage(img, Math.min(0, Math.max(w - dw, w / 2 - dw * focus)), (h - dh) / 2, dw, dh);
      const g = x.createLinearGradient(0, h * 0.62, 0, h);
      g.addColorStop(0, "rgba(60,4,28,0)");
      g.addColorStop(1, "rgba(60,4,28,.75)");
      x.fillStyle = g;
      x.fillRect(0, 0, w, h);
      if (name) drawCaption(x, w, h, name, role || "");
      x.strokeStyle = "rgba(255,170,205,.55)";
      x.lineWidth = 6;
      x.beginPath();
      x.roundRect(3, 3, w - 6, h - 6, 44);
      x.stroke();
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      mat.map = t;
      mat.visible = true;
      mat.needsUpdate = true;
      dirty = true;
    };
    img.src = `/assets/images/gallery/${file}`;
    return mat;
  };

  const SPEAKER_PHOTOS: Array<[string, number, string, string]> = [
    ["speaker-1.jpg", 0.5, "Madhur Garg", "Inc42"],
    ["speaker-2.jpg", 0.49, "Paritosh Anand", "Content Creator & Entrepreneur"],
    ["speaker-3.jpg", 0.56, "Ishan Sharma", "Founder & Influencer"],
    ["speaker-4.jpg", 0.72, "Amit Chaudhary", "Co-founder, Lenskart"],
    ["speaker-5.jpg", 0.49, "Vijender Chauhan", "Associate Professor, Delhi University"],
    ["speaker-6.jpg", 0.5, "Aman Dhattarwal", "Founder, Apni Kaksha"],
    ["speaker-7.jpg", 0.5, "V. Vaidyanathan", "MD & CEO, IDFC FIRST Bank"],
    ["speaker-8.jpg", 0.62, "Amit Kumar", "Co-founder & CTO, Easebuzz"],
  ];
  const WALL_SPEAKER: Record<number, number> = { 11: 0, 12: 3, 13: 1, 14: 2, 19: 6, 20: 7, 21: 4, 22: 5 };
  let off = 0;
  const stack = Array.from({ length: 40 }, (_, i) => {
    const holder = new THREE.Group();
    const model = new THREE.Group();
    const mf = art.clone();
    const mb = side.clone();
    model.add(new THREE.Mesh(body, mb), new THREE.Mesh(front, mf), new THREE.Mesh(back, mb));
    model.rotation.z = Math.PI;
    const wrap = new THREE.Group();
    wrap.position.y = 100;
    wrap.scale.set(130, 200 / 1.55, 2.2 / 0.035);
    wrap.add(model);
    holder.add(wrap);
    lean.add(holder);
    const mats: Array<THREE.MeshBasicMaterial | THREE.MeshLambertMaterial> = [mf, mb];
    let spk = -1;
    let page = -1;
    for (let pIdx = 0; pIdx < SPK_PAGES.length; pIdx++) {
      const slotIdx = SPK_PAGES[pIdx].indexOf(i);
      if (slotIdx >= 0) {
        page = pIdx;
        spk = slotIdx;
        break;
      }
    }
    const ph = CYL.indexOf(i);
    if (ph >= 0) {
      const photo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.55), photoPanel(PHOTOS[ph]));
      photo.position.z = 0.045;
      wrap.add(photo);
      mats.push(photo.material);
      const spkPhoto = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.55), photoPanel(SPEAKER_PHOTOS[WALL_SPEAKER[i]]));
      spkPhoto.rotation.y = Math.PI;
      spkPhoto.position.z = -0.01;
      wrap.add(spkPhoto);
      mats.push(spkPhoto.material);
    }
    const ud: CardUserData = {
      model,
      mats,
      spk,
      page,
      stepOut: page === 0 ? 1 : 0,
      off: HERO[i] ? -1 : off++,
      h: 0,
      tu: 0,
      tv: 0,
      spin: 0,
      spinT: 0,
    };
    holder.userData = ud;
    holder.traverse((o) => {
      if (o !== holder) o.userData.card = holder;
    });
    return holder;
  });

  const cardParts: {
    front: THREE.BufferGeometry;
    back: THREE.BufferGeometry;
    frontMat: THREE.MeshBasicMaterial;
    backMat: THREE.MeshBasicMaterial | THREE.MeshLambertMaterial;
  } = { front, back, frontMat: art, backMat: side };

  new GLTFLoader().load("/assets/models/esummitccdouble%20sided.glb", ({ scene }) => {
    if (destroyed) return;
    const part = (name: string): THREE.Mesh | undefined => {
      let m: THREE.Mesh | undefined;
      scene.traverse((o) => {
        if ((o as THREE.Mesh).isMesh && o.name.startsWith(name)) m = o as THREE.Mesh;
      });
      return m;
    };
    const frontM = part("Front");
    const backM = part("Back");
    if (!frontM || !backM) return;
    const frontStd = frontM.material as THREE.MeshStandardMaterial;
    const backStd = backM.material as THREE.MeshStandardMaterial;
    const basic = (map: THREE.Texture | null) =>
      new THREE.MeshBasicMaterial({
        map,
        toneMapped: false,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -4,
      });
    const frontArt = basic(frontStd.map);
    const backArt = basic(backStd.map);
    stack.forEach((holder) => {
      const { model, mats } = holder.userData as CardUserData;
      const frontMesh = model.children[1] as THREE.Mesh;
      const backMesh = model.children[2] as THREE.Mesh;
      const mf = frontArt.clone();
      const mk = backArt.clone();
      frontMesh.geometry = frontM.geometry;
      frontMesh.material = mf;
      backMesh.geometry = backM.geometry;
      backMesh.material = mk;
      mats[0] = mf;
      mats.push(mk);
    });
    Object.assign(cardParts, { front: frontM.geometry, back: backM.geometry, frontMat: frontArt, backMat: backArt });
    buildPathCards();
    dirty = true;
  });

  const cardCenter = new THREE.Box3().setFromObject(stack[0]).getCenter(new THREE.Vector3());
  const pivot = new THREE.Vector3();
  const pV = new THREE.Vector3();
  const pC = new THREE.Vector3();
  const pG = new THREE.Vector3();
  const qV = new THREE.Quaternion();
  const qC = new THREE.Quaternion();
  const qG = new THREE.Quaternion();
  const qT = new THREE.Quaternion();
  const eT = new THREE.Euler();
  const Y_AXIS = new THREE.Vector3(0, 1, 0);
  const X_AXIS = new THREE.Vector3(1, 0, 0);
  const cylQ = new THREE.Quaternion();
  const gridQ = new THREE.Quaternion();
  let cylSpin = 0;

  /* ---------- path + coin (from the E-Summit path project) ---------- */
  const world = new THREE.Scene();
  world.environment = env;
  const key = new THREE.DirectionalLight(0xffffff, 2);
  key.position.set(8, 6, 2);
  world.add(key);
  const rim = new THREE.DirectionalLight(0xff5a8c, 1.2);
  rim.position.set(-3, 1, -6);
  world.add(rim);
  const cam = new THREE.PerspectiveCamera(35, 1, 1, 200);
  cam.position.set(20.04, 5.5, 12.74);
  cam.lookAt(0, -1.72, 0);
  const WAVE = 16;
  const surfaceY = (z: number, p: number) =>
    0.75 * Math.cos(((2 * Math.PI) / 11) * (z + 2.6 - p * WAVE)) + Math.min(4, 0.5 * Math.max(0, -7 - z));
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  let slabs: THREE.InstancedMesh | undefined;
  let halo: THREE.InstancedMesh | undefined;
  let zs: number[] | undefined;
  let coin: THREE.Group | undefined;
  let roll: THREE.Group | undefined;
  let slabShow: THREE.InstancedBufferAttribute | undefined;
  let pathCards: THREE.InstancedMesh[] | undefined;

  const PATH_SCALE = 5.4;
  const PATH_CARD_H = 1.55 * PATH_SCALE;
  const pathGeo = (g: THREE.BufferGeometry) =>
    g.clone().rotateZ(Math.PI).scale(PATH_SCALE, PATH_SCALE, PATH_SCALE).translate(0, -PATH_CARD_H / 2, 0);

  function buildPathCards() {
    if (!zs) return;
    if (pathCards) {
      pathCards.forEach((m) => {
        world.remove(m);
        m.geometry.dispose();
      });
    }
    const n = zs.length;
    const mk = (g: THREE.BufferGeometry, mat: THREE.Material) => new THREE.InstancedMesh(pathGeo(g), mat, n);
    pathCards = [mk(body, side), mk(cardParts.front, cardParts.frontMat), mk(cardParts.back, cardParts.backMat)];
    pathCards.forEach((m) => {
      m.frustumCulled = false;
      m.count = n;
      for (let i = 0; i < n; i++) m.setColorAt(i, new THREE.Color(1, 1, 1));
      world.add(m);
    });
    dirty = true;
  }

  loader.load("/assets/models/neon-wave-path.glb", ({ scene }) => {
    if (destroyed) return;
    const list: THREE.Object3D[] = [];
    scene.traverse((o) => {
      if (/^Slab_\d+$/.test(o.name)) list.push(o);
    });
    if (!list.length) return;
    const parts: THREE.BufferGeometry[] = [];
    list[0].traverse((o) => {
      if ((o as THREE.Mesh).isMesh) parts.push((o as THREE.Mesh).geometry.clone());
    });
    zs = list.map((s) => s.position.z);
    slabs = new THREE.InstancedMesh(
      mergeGeometries(parts).translate(0, 8, 0),
      new THREE.ShaderMaterial({ vertexShader: slabVert, fragmentShader: slabFrag, uniforms: { uFade: fade }, transparent: true }),
      zs.length
    );
    halo = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(5.4, 2),
      new THREE.ShaderMaterial({
        vertexShader: haloVert,
        fragmentShader: haloFrag,
        uniforms: { uFade: fade },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
      zs.length
    );
    slabs.frustumCulled = halo.frustumCulled = false;
    slabShow = new THREE.InstancedBufferAttribute(new Float32Array(zs.length), 1);
    slabs.geometry.setAttribute("aShow", slabShow);
    halo.geometry.setAttribute("aShow", slabShow);
    world.add(slabs, halo);
    buildPathCards();
    dirty = true;
  });

  loader.load("/assets/models/silver-coin.glb", ({ scene }) => {
    if (destroyed) return;
    scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
        m.metalness = 0.95;
        m.roughness = 0.3;
        m.envMapIntensity = 1.6;
        m.normalScale?.set(0.35, 0.35);
      }
    });
    scene.position.copy(new THREE.Box3().setFromObject(scene).getCenter(new THREE.Vector3()).negate());
    coin = new THREE.Group();
    roll = new THREE.Group();
    roll.add(scene);
    coin.add(roll);
    coin.rotation.y = Math.PI / 2;
    world.add(coin);
    dirty = true;
  });

  const coinStage = (window.coinStage = { u: -1 });
  const STAIRS_GONE = 0.34;
  const COIN_LIFT: [number, number] = [0.05, 0.36];
  const COIN_Y = 0.6;
  const coinFrom = new THREE.Vector3();
  const coinTo = new THREE.Vector3();
  const coinDir = new THREE.Vector3();
  const camFwd = new THREE.Vector3();
  const rollQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  const coinAim = new THREE.Object3D();

  /* ---------- layout ---------- */
  let W = 0;
  let H = 0;
  let spkTop = 0;
  let spkLen = 1;
  let evTop = 0;
  let sponTop = Infinity;
  let sponLen = 0;
  let contentTop = Infinity;
  let docScrollLen = 1;

  function measure() {
    if (!pastSpeakersEl || !eventsSectionEl || !sponsorsSectionEl) return;
    W = document.documentElement.clientWidth;
    H = innerHeight;
    renderer.setSize(W, H, false);
    deckCam.aspect = W / H;
    deckCam.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(H / 2400));
    deckCam.updateProjectionMatrix();
    const portrait = W < H;
    const fw = portrait ? W * 2 : Math.max(W, (H * 16) / 9);
    const fh = (fw * 9) / 16;
    cam.aspect = fw / (fh * 1.932);
    cam.setViewOffset(fw, fh * 1.932, portrait ? fw * 0.57 - W / 2 : (fw - W) / 2, fh - H, W, H);
    cam.updateMatrixWorld();
    spkTop = pastSpeakersEl.offsetTop;
    spkLen = pastSpeakersEl.offsetHeight - H;
    evTop = eventsSectionEl.offsetTop;
    sponTop = sponsorsSectionEl.offsetTop;
    sponLen = sponsorsSectionEl.offsetHeight - H;
    const hc = document.querySelector<HTMLElement>(".home-content");
    contentTop = hc ? hc.offsetTop : Infinity;
    docScrollLen = Math.max(1, document.documentElement.scrollHeight - H);
    dirty = true;
  }
  const deckEnd = () => spkTop + spkLen * (0.62 + 0.38 * 0.65);
  window.addEventListener("resize", measure, { passive: true });
  document.fonts?.ready?.then(() => {
    if (!destroyed) measure();
  });
  measure();

  /* ---------- frame ---------- */
  const dummy = new THREE.Object3D();
  const visibleCards: THREE.Group[] = [];
  const aboutEl = $("about");
  const aboutCoinsWrap = aboutEl?.querySelector<HTMLElement>(".hm-coins") ?? null;
  const spiralEl = $("line-spiral-bg") as PausableContainer | null;
  const lightfallEl = $("lightfall-bg") as PausableContainer | null;
  const spkNavEl = $("spk-nav");

  let lastIntroOp = "";
  let lastHintOp = "";
  let lastSpkOp = "";
  let lastAboutActive = false;
  let lastAboutOp = "";
  let lastAboutFade = "";
  let lastSpiralOn: boolean | null = null;
  let lastSpiralOp = "";
  let lastLightfallOn: boolean | null = null;
  let lastLightfallOp = "";
  let lastGlowOp = "";
  let lastRayTime = 0;

  if (spkNavEl) {
    spkNavEl.style.opacity = "0";
    spkNavEl.style.visibility = "hidden";
    spkNavEl.style.pointerEvents = "none";
  }

  function render(s: number, time: number) {
    const dt = Math.min(Math.max(time - lastT, 0), 0.05);
    lastT = time;
    const ease = (rate: number) => 1 - Math.exp(-dt * rate);
    const merge = sm(s, 0, spkTop);
    const q = s - spkTop;
    const f = q / spkLen;
    const unroll = sm(f, 0.12, 0.42);
    const t = cl((q - spkLen * 0.62) / (spkLen * 0.38));
    const arrive = (o: number) => cl((t - 0.28 - 0.37 * (o / 106)) / 0.35);
    const shown = sm(t, 0.35, 1);
    const coinStart = evTop - H;
    const p = cl((s - coinStart) / Math.max(1, docScrollLen - coinStart));
    const su = sponLen > 1 ? cl((s - sponTop) / sponLen) : 0;
    coinStage.u = su;

    const introOp = (1 - sm(merge, 0, 0.6)).toFixed(3);
    if (introLogoEl && introOp !== lastIntroOp) {
      lastIntroOp = introOp;
      introLogoEl.style.opacity = introOp;
    }
    const hintOp = s < 20 ? "1" : "0";
    if (hintEl && hintOp !== lastHintOp) {
      lastHintOp = hintOp;
      hintEl.style.opacity = hintOp;
    }
    const titleIn = s >= spkTop ? sm(f, 0.2, 0.45) : 0;
    const titleOut = sm(t, 0, 0.2);
    const spkOp = (titleIn * (1 - titleOut)).toFixed(3);
    if (spkTitleEl && (spkOp !== "0.000" || spkOp !== lastSpkOp)) {
      lastSpkOp = spkOp;
      spkTitleEl.style.opacity = spkOp;
      spkTitleEl.style.transform = `translate3d(0, ${((titleIn - 1) * 55 + titleOut * 25).toFixed(2)}vh, 0)`;
    }

    if (aboutEl) {
      const aboutIn = s >= spkTop * 0.78 ? sm(merge, 0.78, 0.96) : 0;
      const aboutFade = s >= spkTop ? 1 - sm(f, 0.08, 0.19) : 1;
      const drop = s >= spkTop ? sm(f, 0.02, 0.22) : 0;
      const fall = drop * drop;
      const coinFade = 1 - sm(drop, 0.55, 1);
      const active = aboutIn > 0.002 && (aboutFade > 0.002 || coinFade > 0.002);

      if (active !== lastAboutActive) {
        lastAboutActive = active;
        aboutEl.style.visibility = active ? "visible" : "hidden";
      }
      if (active) {
        const aboutOp = aboutIn.toFixed(3);
        if (aboutOp !== lastAboutOp) {
          lastAboutOp = aboutOp;
          aboutEl.style.opacity = aboutOp;
        }
        const fadeStr = aboutFade.toFixed(3);
        if (fadeStr !== lastAboutFade) {
          lastAboutFade = fadeStr;
          aboutEl.style.setProperty("--about-fade", fadeStr);
        }
        if (aboutCoinsWrap) {
          aboutCoinsWrap.style.transform = `translate3d(0, ${(fall * 72).toFixed(2)}vh, 0) scale(${(1 - fall * 0.22).toFixed(3)})`;
          aboutCoinsWrap.style.opacity = coinFade.toFixed(3);
        }
        if (coinFade > 0.002) aboutCoins?.(time, drop);
      } else if (lastAboutOp !== "0") {
        lastAboutOp = "0";
        aboutEl.style.opacity = "0";
      }
    }

    const spiralVis = 1 - sm(merge, 0.45, 0.95);
    const lightfallFadeOut = 1 - sm(s, spkTop + spkLen * 0.75, evTop);
    const lightfallVis = sm(merge, 0.55, 1) * lightfallFadeOut;
    if (spiralEl) {
      const spiralOn = spiralVis > 0.002;
      if (spiralOn !== lastSpiralOn) {
        lastSpiralOn = spiralOn;
        spiralEl.style.visibility = spiralOn ? "visible" : "hidden";
        if (spiralEl._setPaused) spiralEl._setPaused(!spiralOn);
      }
      const spiralOp = spiralOn ? spiralVis.toFixed(3) : "0";
      if (spiralOp !== lastSpiralOp) {
        lastSpiralOp = spiralOp;
        spiralEl.style.opacity = spiralOp;
      }
    }
    if (lightfallEl) {
      const lightfallOn = lightfallVis > 0.002;
      if (lightfallOn !== lastLightfallOn) {
        lastLightfallOn = lightfallOn;
        lightfallEl.style.visibility = lightfallOn ? "visible" : "hidden";
        if (lightfallEl._setPaused) lightfallEl._setPaused(!lightfallOn);
      }
      const lfOp = lightfallOn ? lightfallVis.toFixed(3) : "0";
      if (lfOp !== lastLightfallOp) {
        lastLightfallOp = lfOp;
        lightfallEl.style.opacity = lfOp;
      }
    }

    if (s > contentTop + 120) {
      mouse.click = false;
      return;
    }

    renderer.clear();
    fade.value = 1;
    const glowOp = shown.toFixed(3);
    if (glowEl && glowOp !== lastGlowOp) {
      lastGlowOp = glowOp;
      glowEl.style.opacity = glowOp;
    }
    const coinZ = lerp(9, -1, sm(p, 0.005, 0.15));
    if (t > 0.3 && slabs && halo && zs && slabShow) {
      slabs.visible = halo.visible = su < STAIRS_GONE;
      if (pathCards) pathCards.forEach((pc) => (pc.visible = su < STAIRS_GONE));
      if (su < STAIRS_GONE) {
        const zList = zs;
        const showAttr = slabShow;
        const slabsMesh = slabs;
        const haloMesh = halo;
        zList.forEach((z, i) => {
          const rip = cl((su / STAIRS_GONE - 0.5 * Math.min(1, Math.abs(z - coinZ) / 20)) / 0.5);
          const dim = 1 - sm(rip, 0.15, 0.85);
          const m = arrive(zList.length - 1 - i);
          const y = surfaceY(z, p) + 1.1 * Math.sin(Math.PI * cl(rip / 0.45)) - 24 * rip ** 3;
          if (pathCards) {
            dummy.position.set(0, y + 18 * (1 - m) ** 3, z);
            dummy.scale.setScalar(m > 0 ? 1 : 0);
            dummy.updateMatrix();
            const glow = dim * (0.22 + 0.78 * Math.exp(-(((z + 2.6) / 6) ** 2)));
            pathCards.forEach((pc) => {
              pc.setMatrixAt(i, dummy.matrix);
              pc.instanceColor?.setXYZ(i, glow, glow, glow);
            });
            dummy.scale.setScalar(1);
          }
          const rise = sm(m, 0.7, 1);
          const lift = 1 - (1 - rise) ** 3;
          showAttr.setX(i, rise * dim);
          dummy.position.set(0, y - (pathCards ? PATH_CARD_H : 0) - 8 - 6 * (1 - lift), z);
          dummy.scale.setScalar(rise > 0 ? 1 : 0);
          dummy.updateMatrix();
          slabsMesh.setMatrixAt(i, dummy.matrix);
          dummy.scale.setScalar(1);
          dummy.position.set(0, y + 1, z);
          dummy.updateMatrix();
          haloMesh.setMatrixAt(i, dummy.matrix);
        });
      }
      if (pathCards) {
        pathCards.forEach((pc) => {
          pc.instanceMatrix.needsUpdate = true;
          if (pc.instanceColor) pc.instanceColor.needsUpdate = true;
        });
      }
      slabs.instanceMatrix.needsUpdate = halo.instanceMatrix.needsUpdate = slabShow.needsUpdate = true;
      if (coin && roll) {
        coin.visible = p > 0.005;
        const z = coinZ;
        let y = -Infinity;
        for (let d = -0.95; d <= 0.96; d += 0.19) y = Math.max(y, surfaceY(z + d, p) + Math.sqrt(1 - d * d));
        const spin = -(p * WAVE + 9 - z);
        const k = sm(su, COIN_LIFT[0], COIN_LIFT[1]);
        coin.position.set(0, y, z);
        coin.quaternion.copy(rollQ);
        roll.rotation.z = spin;
        if (k > 0) {
          const R = Math.min(H * 0.27, W * 0.36);
          const yPx = H * COIN_Y - Math.max(0, s - sponTop - sponLen);
          coinDir.set(0, 1 - (2 * yPx) / H, 0.5).unproject(cam).sub(cam.position).normalize();
          const depth = (cam.projectionMatrix.elements[5] * H) / 2 / R;
          coinTo.copy(cam.position).addScaledVector(coinDir, depth / coinDir.dot(cam.getWorldDirection(camFwd)));
          coinFrom.copy(coin.position);
          coin.position.lerpVectors(coinFrom, coinTo, k);
          coinAim.position.copy(coinTo);
          coinAim.lookAt(cam.position);
          coin.quaternion.slerp(coinAim.quaternion, k);
          const start = -(((sponTop - coinStart) / Math.max(1, docScrollLen - coinStart)) * WAVE + 10);
          roll.rotation.z = lerp(spin, Math.floor(start / (2 * Math.PI)) * 2 * Math.PI, k);
        }
      }
      renderer.render(world, cam);
    }

    if (s < deckEnd()) {
      const narrow = W < 720;
      const radius = Math.hypot(W * 0.5, H * 0.5) + 320;
      const mul = narrow ? Math.max(0.62, Math.min(1, W / 540)) : 1;
      if (merge < 0.002) tumble += dt;
      cylSpin += dt * 0.3 * (1 - unroll);
      const settled = merge < 0.08 || (merge > 0.98 && f < 0.1) || (unroll > 0.98 && t < 0.02);
      const scrolling = Math.abs(scrollY - s) > 2;
      if (!mouse.in || !settled || scrolling) {
        cachedHover = null;
        cachedHu = cachedHvv = 0;
      } else if (rayDirty || time - lastRayTime > 0.12) {
        rayDirty = false;
        lastRayTime = time;
        ray.setFromCamera(ndc.set(mouse.x, mouse.y), deckCam);
        const targets = visibleCards.length ? visibleCards : stack;
        const hit = ray.intersectObjects(targets, true)[0];
        if (hit && hit.object.userData.card) {
          cachedHover = hit.object.userData.card as THREE.Object3D;
          cachedHover.worldToLocal(hitLocal.copy(hit.point));
          cachedHu = Math.max(-1, Math.min(1, hitLocal.x / 65));
          cachedHvv = Math.max(-1, Math.min(1, (hitLocal.y - 100) / 100));
        } else {
          cachedHover = null;
          cachedHu = cachedHvv = 0;
        }
      }
      const hovered = cachedHover;
      const hu = cachedHu;
      const hvv = cachedHvv;
      if (mouse.click && hovered) (hovered.userData as CardUserData).spinT += 360;
      const nextCursor = hovered ? "pointer" : "";
      if (nextCursor !== lastCursor) {
        lastCursor = nextCursor;
        document.body.style.cursor = nextCursor;
      }
      mouse.sx += (mouse.x - mouse.sx) * ease(3);
      mouse.sy += (mouse.y - mouse.sy) * ease(3);

      const cS = Math.min((H * 0.5) / 200, ((2 * Math.PI * W * 0.3) / CYL.length - 18) / 130);
      const Rc = (CYL.length * (130 * cS + 18)) / (2 * Math.PI);
      cylQ.setFromAxisAngle(X_AXIS, 10 * DEG);
      const gS = Math.min((W * 0.6) / (4 * 130 * 1.12), (H * 0.9) / (2 * 200 * 1.1));
      const cw = 130 * gS * 1.12;
      const ch = 200 * gS * 1.1;
      gridQ.setFromEuler(eT.set(-22 * DEG, -24 * DEG, 5 * DEG, "XYZ"));

      visibleCards.length = 0;
      stack.forEach((c, i) => {
        const ud = c.userData as CardUserData;
        const on = c === hovered;
        const hero = ud.off < 0;
        ud.h += ((on ? 1 : 0) - ud.h) * ease(7);
        ud.tu += ((on ? hu : 0) - ud.tu) * ease(9);
        ud.tv += ((on ? hvv : 0) - ud.tv) * ease(9);
        ud.spin += (ud.spinT - ud.spin) * ease(3.5);
        if (Math.abs(ud.spinT - ud.spin) < 0.3) ud.spin = ud.spinT = 0;

        let sV: number;
        let dimV: number;
        if (hero) {
          const [a0, rad, dz, tilt, rollAmt, k, ph, speed] = HERO[i];
          sV = k * mul;
          const depth = 1 - cl(-dz / 1500) * 0.75;
          const ang = (a0 + speed * tumble) * DEG;
          const R = Math.min(W * 0.5, H * 0.78);
          const ex = Math.cos(ang) * rad * R;
          const ey = Math.sin(ang) * rad * H * 0.5;
          const d = (deckCam.position.z - dz) / deckCam.position.z;
          pV.set(
            (ex + mouse.sx * 40 * depth) * d,
            (ey + mouse.sy * 25 * depth) * d + Math.sin(time * 1.15 + ph) * 8 * d,
            dz
          );
          const tx = Math.sin(time * 0.6 + ph) * 3.6;
          const ty = Math.cos(time * 0.5 + ph * 1.3) * 4.8;
          const tz = Math.cos(time * 0.95 + ph) * 2.2;
          qV.setFromEuler(
            eT.set(
              (tilt + tx - mouse.sy * 8 * depth) * DEG,
              (ty + mouse.sx * 10 * depth) * DEG,
              (wrap180(Math.atan2(ey, ex) / DEG - 90 + rollAmt) + tz) * DEG,
              "ZXY"
            )
          );
          dimV = 1 - 0.65 * cl(-dz / 1500);
        } else {
          const o = ud.off;
          const angle = ((o + 0.5) / (40 - HEROES)) * Math.PI * 2 + (o % 3) * 0.19;
          sV = 1;
          dimV = 1;
          pV.set(Math.cos(angle) * radius, Math.sin(angle) * radius, -120 + ((o * 67) % 241));
          qV.setFromEuler(eT.set(0, (((o * 53) % 100) - 50) * DEG, (((o * 89) % 160) - 80) * DEG, "XYZ"));
        }

        const k = CYL.indexOf(i);
        let sC = cS;
        if (k >= 0) {
          const th = (k / CYL.length) * Math.PI * 2 + cylSpin;
          pC.set(Rc * Math.sin(th), 0, Rc * Math.cos(th)).applyQuaternion(cylQ);
          pC.y -= H * 0.03;
          pC.z -= Rc * 0.55;
          qC.copy(cylQ).multiply(qT.setFromAxisAngle(Y_AXIS, th));
        } else {
          const a = (i / 40) * Math.PI * 2 + 0.4;
          pC.set(Math.cos(a) * radius * 1.15, Math.sin(a) * radius * 1.15, -300);
          qC.setFromEuler(eT.set((((i * 37) % 90) - 45) * DEG, (((i * 53) % 100) - 50) * DEG, (((i * 89) % 160) - 80) * DEG, "XYZ"));
          sC = 1;
        }

        const gr = Math.floor(i / GRID_COLS) - 1;
        const gc = (i % GRID_COLS) - 3;
        let sG = gS;
        const dimG = 1;
        if (k >= 0) {
          pG.set((gc - 1.5) * cw, (0.5 - gr) * ch, 0).applyQuaternion(gridQ);
          pG.x += W * 0.17;
          pG.y -= H * 0.02;
          pG.z -= 180;
          qG.copy(gridQ).multiply(qT.setFromAxisAngle(Y_AXIS, Math.PI));
        } else {
          pG.copy(pC);
          qG.copy(qC);
          sG = sC;
        }

        const mi = sm(merge * 1.3 - 0.3 * (i / 39));
        const ui = sm(unroll * 1.35 - 0.35 * (k >= 0 ? (gc + gr * 0.6) / 3.6 : 0));
        const P = pV.lerp(pC, mi).lerp(pG, ui);
        const Q = qV.slerp(qC, mi).slerp(qG, ui);
        let S = lerp(lerp(sV, sC, mi), sG, ui);
        let shade = lerp(lerp(dimV, 1, mi), dimG, ui);

        const fi = k >= 0 ? sm((t - 0.25 * (i / 39)) / 0.35) : 0;
        P.y -= fi * fi * H * 1.6;
        Q.multiply(qT.setFromAxisAngle(X_AXIS, fi * 100 * DEG));

        P.z += 140 * ud.h;
        S *= 1 + 0.08 * ud.h;
        shade *= 1 + 0.3 * ud.h;
        Q.multiply(qT.setFromEuler(eT.set(-ud.tv * 20 * DEG, (ud.tu * 25 + ud.spin) * DEG, 0, "XYZ")));

        c.quaternion.copy(Q);
        c.scale.setScalar(S);
        pivot.copy(cardCenter).multiplyScalar(S).applyQuaternion(Q);
        c.position.copy(P).sub(pivot);
        shade *= 1 - cl(0.3 - 0.11 * Math.sin(i * 0.3 - time * 1.1)) * 0.6 * (1 - mi) * (hero ? 0 : 1);
        ud.mats.forEach((m) => m.color.setScalar(shade));
        const parked = k < 0 && mi >= 1;
        if (!parked && Math.abs(P.x) < W * 0.9 + 280 && Math.abs(P.y) < H * 0.9 + 340 && P.z < deckCam.position.z - 20) {
          visibleCards.push(c);
        }
      });
      root.updateMatrixWorld(true);
      visibleCards.sort((a, b) => a.matrixWorld.elements[14] - b.matrixWorld.elements[14]);
      stack.forEach((c) => (c.visible = false));
      for (let k = 0; k < visibleCards.length; k++) {
        const c = visibleCards[k];
        c.visible = true;
        c.renderOrder = k;
      }
      renderer.clearDepth();
      renderer.render(deck, deckCam);
    }
    mouse.click = false;
  }

  let cur = scrollY;
  let last = performance.now();
  let drawn = -1;
  renderer.setAnimationLoop((now) => {
    if (destroyed) return;
    if (document.hidden) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    cur = Math.abs(scrollY - cur) < 0.3 ? scrollY : cur + (scrollY - cur) * (1 - Math.exp(-dt * 4.5));
    if (!dirty && cur === drawn && (cur >= deckEnd() || cur > contentTop + 160)) return;
    dirty = false;
    drawn = cur;
    render(cur, now / 1000);
  });

  return () => {
    destroyed = true;
    renderer.setAnimationLoop(null);
    window.removeEventListener("pointermove", onPointerMove);
    document.removeEventListener("pointerleave", onPointerLeave);
    window.removeEventListener("click", onClickStage);
    window.removeEventListener("resize", measure);
    $("spk-prev")?.removeEventListener("click", onSpkPrev);
    $("spk-next")?.removeEventListener("click", onSpkNext);
    tabCleanupFns.forEach((fn) => fn());
    flipHandles.forEach((h) => h?.destroy?.());
    document.body.style.cursor = "";
    try {
      const disposeScene = (s: THREE.Scene) => {
        s.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (mesh.geometry) mesh.geometry.dispose?.();
          if (mesh.material) {
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            mats.forEach((m) => m?.dispose?.());
          }
        });
      };
      disposeScene(world);
      disposeScene(deck);
      env.dispose();
      aboutEnv?.dispose();
      renderer.dispose();
      aboutCoinsRenderer?.dispose();
    } catch {
      // ignore cleanup failures
    }
    delete window.coinStage;
  };
}
