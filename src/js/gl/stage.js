// The stage: one canvas behind the whole page, one scene that changes hands down it.
// A stone opens into a photograph that fills the screen. There the night takes over (night.js, its own canvas);
// this one goes on from the events down to the morning at the foot of the page.
//
// Everything is placed from the page itself (measured once, again on resize) and driven by the
// scroll position, so the canvas and the text can never disagree and scrolling back undoes it.
// Units: one canvas height is 1. y runs up in the scene and down on the page.
import { createGL, target, imageTexture, straightCamera, perspective, lookAt, mat4mul, clamp, mix, lin, smooth, qMat3, qMul, qAxis } from './mini.js';
import { shape, stoneProgram, ABSORB } from './crystal.js';
import { createLights } from './lights.js';
import { createStand } from './stand.js';
import { loadStand } from './stand-load.js';
import { createFlat, PCOL } from './flat.js';
import { createSolid } from './solid.js';
import { createLogo3d } from './logo3d.js';
import { createDays } from './days.js';
import { createScreen, createReel } from './film.js';
import { IDS, HERO, HERO_SMALL, turned } from './stones.js';
import { openCrop, isTall } from './night-frame.js';

const FOV = Math.PI / 6, D = 0.5 / Math.tan(FOV / 2);
const CUT = 28;
// the hero's run stops here, with the photograph filling the screen
const HOLD = 0.68;
const io = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const MAROON = [0.353, 0.043, 0.192], RUBY = [0.765, 0.050, 0.345];

export async function createStage(canvas, { small = false, still = false, intro = true, first = () => false, seen = {} } = {}) {
  /* ---------- size ---------- */
  // the canvas has its size before it is a canvas: giving it one later makes the page wait for the graphics card
  let W = document.documentElement.clientWidth || 1280, H = canvas.clientHeight || innerHeight || 720, scale = 1, quality = 1;
  const handheld = matchMedia('(hover: none)').matches, budget = () => small ? 1.33e6 : handheld ? 1.3e6 : 2.0e6;
  function pickScale() { return Math.min(devicePixelRatio || 1, 2, Math.sqrt(budget() / (W * H))) * quality; }
  scale = pickScale(); canvas.width = Math.round(W * scale); canvas.height = Math.round(H * scale);

  const G = createGL(canvas, { alpha: false, antialias: true, depth: true, stencil: false });
  if (!G) return null;
  const { gl } = G;
  const perf = new URLSearchParams(location.search).has('perf');

  /* ---------- programs: the first scene's first, the rest behind it ---------- */
  const flat = createFlat(G);
  const stone = stoneProgram(G, 2);
  const lights = createLights(G), stand = createStand(G, { small });
  const kit = createSolid(G, { small }), logo = createLogo3d(G, kit), days = createDays(G, kit);
  const screen = createScreen(G);
  const early = [screen.program, ...flat.first, ...kit.programs, ...logo.first, lights.program]; [...early, stone].forEach((p) => p.begin());   // the stone's takes longest, and everything after the first scene waits for it
  const nap = (ms = 8) => new Promise((r) => setTimeout(r, ms));
  const compiled = async (list) => { list.forEach((p) => p.begin()); while (!list.every((p) => p.done)) await nap(); for (const p of list) { p.finish(); await nap(0); } };

  const bitmap = async (url, opts, sent) => { const r = (await sent) || await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); return createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', ...opts }); };
  const logoArt = bitmap('/assets/hero/logo-2400.webp', { premultiplyAlpha: 'premultiply' }, window.es27art);

  /* ---------- the films ---------- */
  // two of them: the city the logo stands in, and the morning at the foot of the page. Upright screens have their own cut.
  const F = '/assets/film/', upright = () => innerWidth / innerHeight <= 0.8, lean = !!navigator.connection?.saveData;
  const reels = {}, city = () => { const t = upright() ? '-tall' : ''; if (!reels[t]) { const r = reels[t] = createReel(G, { idea: `${F}idea${t}.mp4`, rise: `${F}rise${t}.mp4`, city: `${F}city${t}.mp4` }); r.still = `${F}city${t}.webp`; } return reels[t]; };
  // the ending: an upright screen sees only the middle of it, so it gets a clip that holds only the middle
  const ends = {}, ending = () => { const t = upright() ? '-tall' : ''; if (!ends[t]) { const r = ends[t] = createReel(G, { dawn: `${F}dawn${t}.mp4`, day: `${F}day${t}.mp4` }); r.still = `${F}day${t}.webp`; r.first = `${F}dawn${t}.webp`; } return ends[t]; };
  // its first picture is fetched four screens ahead, its film two: most people leave before either
  const bring = (r) => { if (!r.brought) { r.brought = true; r.poster(still || noFilm ? r.still : r.first).then(() => { dirty = true; }); } return r; };
  let act = still || lean || !intro ? 'city' : 'idea', shown = -1, covered = false, noFilm = lean;             // idea: the opening shot is on. fly: the logo is being built. rise, city: behind it.
  if (act === 'idea') city().load('idea').then(() => { if (act !== 'city') city().load('rise'); });        // the garage has the line to itself first

  const shapes = {};
  for (const id of IDS) shapes[id] = shape(G, id);
  let cut = false;                         // the stones' own program is ready

  let dead = false, aspect = 1, view = [1, 1];
  const A = target(G), C = target(G);
  const LOW = 0.6;                         // the fly-in is drawn at this scale while it moves
  let logoTex = null, photoTex = null, later = false;

  /* ---------- the page, measured ---------- */
  let P = null, lightKeys = null;
  const q = (s) => document.querySelector(s);
  const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left, y: r.top + scrollY, w: r.width, h: r.height }; };

  function measure() {
    W = document.documentElement.clientWidth || 1280; H = canvas.clientHeight || innerHeight || 720; aspect = W / H;
    const b = (s) => box(q(s));
    const pin = q('.hero__pin').offsetHeight;
    P = {
      pin, hero: b('.hero'), night: b('.night'),
      l2: b('.lull--2'), l3: b('.lull--3'), events: b('#events'), col: b('.events__col'), 
      schedule: b('#schedule'), speakers: b('#speakers'), brands: b('#brands'), venue: b('#venue'), register: b('#register'),
      panel: b('.panel'), faq: b('#faq'), faqTitle: b('.faq__side'), faqHead: b('.faq__side .title'), end: b('.end'), days: b('.days'), endPic: b('.end__still'),
      nine: IDS.map((id) => b(`.nine [data-slot="${id}"]`)),
      flags: [...document.querySelectorAll('.flag__stone')].map((el) => ({ id: el.dataset.slot, hidden: !el.offsetParent, ...box(el) })),
    };
    // the film was shot for one framing; S is its height on this screen, and everything in the hero is placed on it
    const S = P.S = Math.max(pin, W / (upright() ? 9 / 16 : 16 / 9)), tall = upright(), hz = tall ? 0.335 : 0.36; P.tall = tall;
    P.filmAt = (u, v) => [W / 2 + (u - 0.5) * S * (tall ? 9 / 16 : 16 / 9), hz * pin + (v - hz) * S]; P.logoY = P.filmAt(0.5, P.signV = tall ? 0.388 : 0.455)[1];
    P.logoW = q('.hero__logo').offsetWidth; P.shade = [-0.24, 0.075, 0.115].map((k, i) => ((P.logoY + k * P.logoW + (i > 1 ? 60 : 0)) - hz * pin) / S + hz);        // from above the logo, by way of its last line, to 60 px below it
    P.bottom = document.documentElement.scrollHeight - innerHeight;
    P.heroRun = Math.max(1, P.hero.h - pin) / HOLD; P.nightEnd = P.night.y + (document.documentElement.classList.contains('unlit') ? 0 : P.night.h);
    P.daysRun = Math.max(1, P.days.h - pin); P.l2Run = P.l2.h - pin; P.l3Run = P.l3.h - pin;
    P.endS = small ? Math.min(P.pin * 0.80, W * 1.62) : Math.max(P.pin, W * 9 / 16); P.endB = P.end.y + P.end.h;
    layLights(); layLanding();
  }

  function layLights() {
    const S = [];
    const add = (y, x, I, t, c = 0.04, s = 0, R = 1) => S.push({ y, x, I, t, c, s, R });
    add(P.hero.y, 0.5, 0.80, [0.30, 0.02, 0.15], 0.0, 0, 1.12);
    add(P.hero.y + P.heroRun * 0.45, 0.5, 0.80, [0.30, 0.02, 0.15], 0.0, 0, 1.12);
    add(P.nightEnd - H, 0.5, 0.05, MAROON, 0.01, 0, 1.4);
    add(P.col.y, small ? 0.5 : 0.20, 0.15, RUBY, 0.01, 0, 1.1);
    add(P.days.y - 0.6 * H, small ? 0.5 : 0.20, 0.10, RUBY, 0.01, 0, 1.1);
    add(P.days.y, small ? 0.5 : 0.70, 0.16, MAROON, 0.0, 0, 1.3); add(P.days.y + P.daysRun, small ? 0.5 : 0.70, 0.16, MAROON, 0.0, 0, 1.3);
    add(P.schedule.y, 0.62, 0.0, MAROON, 0.0, 0, 1.4);
    add(P.l2.y - 0.8 * H, 0.70, 0.02, MAROON, 0.0, 0, 1.4);
    add(P.l2.y, 0.70, 0.20, MAROON, 0.0, 0, 1.2);
    add(P.l2.y + 0.5 * P.l2Run, 0.5, 0.0, MAROON, 0.0, 0, 1.4); add(P.l2.y + P.l2Run, 0.5, 0.0, MAROON, 0.0, 0, 1.4);
    add(P.speakers.y, small ? 0.5 : 0.92, small ? 0.03 : 0.12, RUBY, 0.01, 0, 1.0);
    add(P.brands.y, 0.3, 0.0, MAROON, 0.0, 0, 1.5);
    add(P.venue.y, 0.6, 0.0, MAROON, 0.0);
    add(P.l3.y - 0.7 * H, 0.5, 0.0, MAROON, 0.0, 0, 1.4);
    add(P.l3.y + P.l3Run, 0.5, 0.0, MAROON, 0.0, 0, 1.4);
    add(P.register.y, small ? 0.5 : 0.70, 0.08, MAROON, 0.01, 0, 1.4);
    add(P.faq.y, 0.2, 0.06, MAROON, 0.0, 0, 1.0);
    add(P.end.y, 0.5, 0.20, MAROON, 0.01, 0, 1.3);
    S.sort((a, b) => a.y - b.y);
    lightKeys = S;
  }
  function setLights(y) {
    let i = 0; while (i < lightKeys.length - 2 && lightKeys[i + 1].y < y) i++;
    const a = lightKeys[i], b = lightKeys[i + 1], t = smooth(y, a.y, b.y), m = (k) => mix(a[k], b[k], t), L = lights.L;
    L.uView = [W, H]; L.uDPR = scale;
    L.uPool = [m('x') * W, (y < P.hero.y + P.heroRun * 0.6 ? 0.40 : 0.55) * H];
    L.uPoolR = 0.55 * H * m('R'); const house = sweeping ? 0.34 * smooth(sweepT, 0, 0.9) + 0.66 * smooth(sweepT, OUT - 0.05, OUT + 0.35) : 1; L.uPoolI = m('I') * house; L.uCeil = m('c') * house; L.uShaft = m('s');
    L.uTint = [0, 1, 2].map((k) => mix(a.t[k], b.t[k], t));
  }

  /* ---------- the nine: the moment each one comes up over the night ---------- */
  let rise = [];
  function layLanding() { rise = IDS.map((id, i) => { const b = P.nine[i]; return b.y + b.h / 2 - H * ((H > W ? 0.93 : 0.80) - (((i * 4) % 9) / 9) * 0.14); }); }

  function resize() {
    measure();
    scale = pickScale();
    const w = Math.round(W * scale), h = Math.round(H * scale);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    view = [w, h];
    A.size(w, h);
    C.size(Math.round(w * LOW), Math.round(h * LOW));
    dirty = true;
  }

  /* ---------- cameras ---------- */
  const near = 0.02, far = 24;
  const VP0 = new Float32Array(16), VPY = new Float32Array(16), VPM = new Float32Array(16), VPS = new Float32Array(16), rot = new Float32Array(9), turn = [0, 1];

  /* ---------- stones ---------- */
  // x, y: canvas px; size: canvas heights at the picture plane; z: depth toward the reader (0..1 of the way)
  function putStone(o) {
    const S = shapes[o.id], k = 1 - (o.z || 0), sc = o.raw || o.size * k;
    const pos = o.pos || [((o.x - W / 2) / H) * k, ((H / 2 - o.y) / H) * k, (o.z || 0) * D];
    qMat3(rot, o.q);
    const e = [-pos[0], -pos[1], D - pos[2]];
    const cam = [0, 1, 2].map((a) => (rot[a * 3] * e[0] + rot[a * 3 + 1] * e[1] + rot[a * 3 + 2] * e[2]) / sc);
    const px = Math.max(0.05, D - pos[2]) / D / (H * scale * (o.res || 1)) / sc;
    const open = o.open || 0;
    stone.set({
      uPl: S.planes, uNP: S.np, uRot: rot, uPos: pos, uScale: sc, uCamL: cam, uIor: o.ior || 1.55, uLod: o.lod ?? 0.6,
      uPx: px, uBevel: Math.max(0.0046 / Math.max(1, sc * 1.4), px * 1.1), uBackZ: Math.min(-0.25, pos[2] - 0.35 * sc),
      uLight: (o.light ?? 1) * 1.3, uTurn: turn, uAlpha: 1, uGrade: 1, uGold: o.gold || 0, uTone: o.tone || 1, uAbs: o.abs || ABSORB.clear, uPortal: open,
    });
    gl.bindVertexArray(S.va);
    gl.drawArrays(gl.TRIANGLES, 0, S.count);
  }
  function drawStones(list, crop) {
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND);
    stone.use({ uA: A.tex, uB: photoTex || A.tex, uCrop: crop || [1, 1, 0, 0], uVP: VP0 });
    for (const o of list) if (o.raw || o.size > 0.004) putStone(o);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
  }

  /* ---------- hero > film ---------- */
  // The opening belongs to the logo (logo3d.js). When its letters slam home the blow throws the
  // stones out from behind it to where they stand.
  const OPEN = logo.times.end, OUT = logo.times.slam + 0.06, FROM = 0.18; let cityIn = 0;
  const grown = (i) => { if (!sweeping) return 1; const t = clamp((sweepT - OUT - i * 0.022) / 1.35); return t >= 1 ? 1 : 1 - Math.pow(2, -9 * t); };
  // the stone comes to the reader until it covers every corner of the screen
  let flyPower = 9;
  let hero = small ? HERO_SMALL : HERO;
  function flyPose(p) {
    const h = hero[0], e = io(lin(p, 0, 0.30)), g = lin(p, 0.28, 0.62), g2 = g * g * (1.6 - 0.6 * g);
    // on a phone it starts as the crystal on the founder's bench
    const [hx, hy] = h.film ? P.filmAt(...(P.tall ? h.film.tall : h.film.wide)) : [h.x * W, h.y * P.pin], s0 = h.s * ((h.film ? P.S : P.pin) / H), s1 = small ? 0.72 : 0.95;
    const sc = mix(s0 * (1 - h.z), s1, e) * Math.pow(flyPower, g2);
    const x = mix((hx / W - 0.5) * aspect * (1 - h.z), 0, e), y = mix((0.5 - hy / H) * (1 - h.z), (0.5 - 0.45 * (P.pin / H)) * (1 - g2), e);
    const z = Math.min(mix(h.z * D, 0, e), D - 0.32 - sc * 0.40);
    return { id: h.id, raw: sc, pos: [x, y, z], q: turned(h.id, false, { roll: mix(h.roll, 0.02 + 0.10 * g, e), yaw: h.yaw + e * 0.75 + g * 0.35, pitch: -0.10 * e }) };
  }
  // does a pose hide the whole screen? every corner ray must pass through the stone
  function covers(o) {
    const S = shapes[o.id], m = qMat3(new Float32Array(9), o.q);
    const loc = (v) => [0, 1, 2].map((a) => m[a * 3] * v[0] + m[a * 3 + 1] * v[1] + m[a * 3 + 2] * v[2]);
    const eye = loc([-o.pos[0], -o.pos[1], D - o.pos[2]]).map((v) => v / o.raw);
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 1], [0, -1]]) {
      const d = loc([sx * aspect * 0.515, sy * 0.515, -D]);
      let a = 0, b = 1e9;
      for (let i = 0; i < S.np; i++) {
        const n = S.planes.subarray(i * 4, i * 4 + 4), den = n[0] * d[0] + n[1] * d[1] + n[2] * d[2], c = n[3] - (n[0] * eye[0] + n[1] * eye[1] + n[2] * eye[2]);
        if (Math.abs(den) < 1e-9) { if (c < 0) return false; } else if (den > 0) b = Math.min(b, c / den); else a = Math.max(a, c / den);
      }
      if (a >= b || a <= 0) return false;
    }
    return true;
  }
  function tuneFly() { for (flyPower = 5; flyPower < 60; flyPower *= 1.15) if (covers(flyPose(0.60)) && covers(flyPose(0.575))) break; }

  // framed the way the night's first moment frames it, so that one can take over from the other
  const coverCrop = () => openCrop(aspect, isTall(aspect));
  const quad = new Float32Array((PCOL + 1) * 2 * 3);
  const project = (m, v) => { const w = m[3] * v[0] + m[7] * v[1] + m[11] * v[2] + m[15]; return [(m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12]) / w, (m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13]) / w, w]; };
  function photoAt(up) { for (let c = 0; c <= PCOL; c++) for (let r = 0; r < 2; r++) quad.set([(c / PCOL) * 2 - 1, (r ? -1 : 1) + up * 2, 1], (c * 2 + r) * 3); return quad; }

  /* ---------- one frame ---------- */
  const spun = {}, warm = Object.fromEntries(IDS.map((id) => [id, 0])); let warmTo = '';
  const spinOf = (id) => { if (!(id in spun)) return 0; const t = spun[id] / 1.5; if (t >= 1) { delete spun[id]; return 0; } return Math.PI * 2 * (1 - Math.pow(1 - t, 4)); };
  const glow = Object.fromEntries(IDS.map((id) => [id, 1])), glowTo = { ...glow };
  let arrived = 0, veiled = false, time = 0, dirty = true, lastY = -1, ptr = 0, ptrTo = 0, ptrY = 0, ptrYTo = 0, held = false, sweepT = 0, rush = 1, sweeping = !still && intro, vel = 0, ready = 0, moving = 0;
  const out = { heroText: 1, landed: -1, panel: false };

  // the two shows in the hall: k is how far through one we are, veil where its section begins and ends on the canvas
  function showOf(show, at, run, y) {
    const top = at.y - y, foot = at.y + at.h - y; if (top > H || foot < 0) return null;
    const px = (v) => (H - v) * scale, soft = 0.30 * H;
    return { show, k: (y - at.y) / run, foot, g: show === 'b' ? lin(y, at.y + run, at.y + run + 0.63 * H) : 0, veil: [px(foot), px(foot - soft), px(top + soft), px(top)] };
  }

  function state(y) {
    const s = { y, stones: [], fly: null };
    s.p = lin(y, P.hero.y, P.hero.y + P.heroRun);
    const past = !later || !photoTex;                   // until everything is in, the stone simply does not open
    if (past) s.p = Math.min(s.p, 0.31);
    s.logo = s.p < 0.63 && y < P.hero.y + P.hero.h;
    s.photo = !past && s.p >= 0.62 && y < P.nightEnd;
    if (s.logo) {
      const e = io(lin(s.p, 0, 0.30)), up = Math.max(0, y - P.hero.y - P.heroRun);
      hero.forEach((h, i) => {
        if (!i || e >= 1) return;
        const sway = still ? 0 : (6 / H) * (1 - e), dx = Math.sin(time * 0.42 + i * 2.1) * sway, dy = Math.cos(time * 0.35 + i * 1.3) * sway;
        const g = grown(i);
        const push = (1 + e * e * 4.2) * g, x = (0.5 + (h.x - 0.5) * push) * W + dx * H, yy = (0.45 + (h.y - 0.45) * push) * P.pin + dy * H - up;
        if (g > 0.01) s.stones.push({ id: h.id, x, y: yy, size: h.s * (P.pin / H) * (1 + e * 1.6) * (0.25 + 0.75 * g), z: h.z, q: turned(h.id, shapes[h.id].flip, { roll: h.roll, yaw: h.yaw + Math.sin(time * 0.21 + i) * 0.05 + e * 0.6 - (1 - g) * 4.2, pitch: (1 - g) * 2.4 }), light: 1.9 + (1 - g) * 1.4 });
      });
      const f = flyPose(s.p); f.light = mix(small ? 1.5 : 2.1, 1, e);
      if (s.p < 0.31) f.pos[1] += (Math.cos(time * 0.35) * (4 / H) * (still ? 0 : 1) + up / H) * (1 - e) + (up / H) * e;
      f.open = lin(s.p, 0.32, 0.56); f.ior = mix(1.55, 1, smooth(s.p, 0.46, 0.62));
      const a = 1 - lin(s.p, 0.30, 0.60); f.abs = ABSORB.clear.map((v) => v * a);
      const g0 = grown(0);
      if (g0 < 1) { f.raw *= 0.2 + 0.8 * g0; f.pos[0] *= g0; f.pos[1] = mix(0.03, f.pos[1], g0); f.pos[2] *= g0; f.q = qMul(f.q, qAxis(0.3, 1, 0, (g0 - 1) * 3.4)); }
      if (g0 > 0.01 && (!hero[0].film || s.p > 0.004)) s.stones.push(f);
      s.fly = s.p > 0.30 ? f : null;
    }
    if (!small) {
      for (const f of P.flags) {
        const yy = f.y + f.h / 2 - y;
        if (f.hidden || yy < -0.2 * H || yy > 1.2 * H) continue;
        s.stones.push({ id: f.id, x: f.x + f.w / 2, y: yy, size: (f.w / H) * (1.08 + 0.10 * warm[f.id]), z: 0, q: turned(f.id, shapes[f.id].flip, { yaw: (yy / H - 0.5) * 0.9 + spinOf(f.id) }), light: 2.1 + warm[f.id] * 0.9, gold: warm[f.id], tone: 0.66 });
      }
      const fy = P.faqHead.y + P.faqHead.h - y;
      if (P.faqTitle && fy > -0.9 * H && y + H > P.faq.y) {
        const x = P.faqTitle.x, k = (y - P.faq.y) / H;
        s.stones.push({ id: 'ui-ux-arena', x: x + 0.13 * H, y: fy + 0.20 * H, size: 0.18, z: 0, light: 2, tone: 0.72, q: turned('ui-ux-arena', false, { yaw: k * 0.4 }) });
        s.stones.push({ id: 'fault-lines', x: x + 0.31 * H, y: fy + 0.27 * H - k * 0.03 * H, size: 0.11, z: 0, light: 2, tone: 0.72, q: turned('fault-lines', false, { yaw: k * -0.5, roll: 0.4 }) });
      }
    }
    s.show = stand.ready && (showOf('a', P.l2, P.l2Run, y) || showOf('b', P.l3, P.l3Run, y));
    s.end = y + H > P.endB - P.endS;                    // the morning is in sight
    if (act === 'idea') { s.logo = false; s.fly = null; s.stones = []; }
    s.days = y > P.days.y - H && y < P.days.y + P.daysRun + H;
    s.timed = !still && (s.show || s.days || s.end || act === 'idea' || s.logo);
    return s;
  }

  function scene(s, dt) {
    const { y } = s;
    straightCamera(VP0, { x: 0, y: 0, D, fovY: FOV, aspect, near, far });
    setLights(y);
    if (s.photo) { flat.photo(photoTex, photoAt(y + H > P.nightEnd ? (y + H - P.nightEnd + 3) / H : 0), coverCrop(), 1); return; }
    if (act === 'idea') {
      // the opening shot fills the screen, then its light takes over
      const r = city(), S = Math.max(P.pin, W / (P.tall ? 9 / 16 : 16 / 9)) * scale, w = S * (P.tall ? 9 / 16 : 16 / 9); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      if (shown < 0 && r.tex) { shown = time; covered = first(); }            // the same picture is already up on the page: no fade
      screen.draw(r, view, [view[0] / 2 - w / 2, (P.pin * scale - S) / 2, w, S], { k: covered ? 1 : smooth(time - shown, 0, 0.45), flash: r.name === 'idea' && r.moving ? Math.pow(1 - lin(r.left, 0.02, 0.24), 2) : 0 });
      return;
    }
    // how much of the city can be seen behind the logo; once it is all there, nothing needs painting under it
    const cityK = !s.logo || !city().tex ? 0 : act === 'city' ? cityIn : act === 'rise' ? 1 : city().name === 'rise' ? smooth(sweepT, 2.66, 3.10) : 0;
    if (cityK < 1) lights.draw();
    if (s.logo) {
      { // the city, behind the logo. It comes closer as the stone does, and leans a little with the pointer.
        const r = city(), up = Math.max(0, y - P.hero.y - P.heroRun), z = 1.012 + 0.30 * io(lin(s.p, 0, 0.55)), S = P.S * z, w = S * (P.tall ? 9 / 16 : 16 / 9), hz = P.tall ? 0.335 : 0.36;
        const rect = [(W / 2 - w / 2 - ptr * 0.005 * H) * scale, (hz * P.pin - hz * S - up + ptrY * 0.0025 * H) * scale, w * scale, S * scale];
        screen.draw(r, view, rect, { k: cityK, shade: [...P.shade, (P.tall ? 0.62 : 0) * (1 - lin(s.p, 0.02, 0.30))], town: townNow(s.p), sign: [0.5, P.signV, P.logoW / w / 2, P.logoW / S * 0.1138], hush: landed() * (1 - smooth(s.p, 0.02, 0.22)) });
      }
      const up = Math.max(0, y - P.hero.y - P.heroRun), e = smooth(s.p, 0.02, 0.46), sway = still ? 0 : 1;           // the stone comes in and the logo swings out of its way
      const home = { x: 0, y: 0.5 - (P.logoY - up) / H, c: (P.logoW * 180) / 1600 / H, D, aspect, fov: FOV };
      const settle = sweeping ? smooth(sweepT, OUT + 0.3, OPEN) : 1;
      const tilt = [(ptr * 0.30 + Math.sin(time * 0.38) * 0.07 * sway) * settle * (1 - e) + e * 0.92, (-ptrY * 0.20 + Math.cos(time * 0.29) * 0.045 * sway) * settle * (1 - e) - e * 0.20];
      logo.draw({ t: sweeping ? sweepT : Infinity, home, view, tex: logoTex, turn, tilt, slide: [-e * 1.6, e * 0.35, -e * 2.2], deep: e * 16, run: y / H * 2.4, sweep: 9 });
      if (sweeping && sweepT < 0.62) screen.wash(city(), view, Math.pow(1 - lin(sweepT, FROM, 0.62), 1.8));            // out of the idea's own light
    }
    if (s.days) days.draw({ k: (y - P.days.y) / P.daysRun, dy: (P.days.y - y + clamp(y - P.days.y, 0, P.daysRun)) / H, view, aspect, turn, small, tex: logoTex, time, ptr: [ptr, ptrY] });
    const dawn = s.end ? bring(ending()) : null;
    if (dawn?.tex) {
      const S = P.endS * scale, w = S * dawn.w / dawn.h; screen.draw(dawn, view, [view[0] / 2 - w / 2, (P.endB - y) * scale - S, w, S], { top: small ? 0.30 : 0.24 });
    }
  }

  // the skyline behind the logo: how far the pulse of light has run, how strong it is, how much the middle is lifted, and where the towers stand on the ground
  let litFor = 0; const landed = () => sweeping ? smooth(sweepT, logo.times.slam, logo.times.slam + 1.1) : 1;      // the opening is left as it was: this comes in once the letters have hit
  function townNow(p) { const t = still ? 9 : litFor % 10, k = 1 - smooth(p, 0.02, 0.26); return [mix(0.05, 1.25, 1 - Math.pow(1 - lin(t, 0, 2.6), 1.7)), 1.15 * smooth(t, 0, 0.25) * (1 - smooth(t, 1.5, 2.6)) * k, (P.tall ? 0.42 : 0.80) * mix(0.35, 1, k) * Math.max(0.001, landed()), P.tall ? 0.385 : 0.405]; }
  function drawShow(o) {
    const { show, k, g } = o; if (arrived < 1) dirty = true;
    A.bind(true); stand.draw({ show, k, veil: o.veil, fade: arrived * (1 - smooth(g, 0.30, 0.95)), time, aspect, view, ptr: [ptr, ptrY], bar: 76 * scale, lift: show === 'b' ? (g > 0 ? 1 : lin(k, 0.86, 1)) : 0, still }); A.resolve();
    toScreen();
  }
  const toScreen = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, view[0], view[1]); };
  let lowRes = false;
  function draw(s, dt) {
    if (s.show) {
      drawShow(s.show); scene(s, dt); flat.copy(A.tex, view, true);
      // its card has left the seat: it grows into the form
      const { g } = s.show, a = P.panel; if (g > 0 && g < 1) stand.grow({ g, view, to: [a.x * scale, (a.y - s.y) * scale, a.w * scale, a.h * scale], cut: CUT * scale });
      return;
    }
    const crystals = cut && s.stones.length > 0 && !s.photo;
    // for a moment after the letters land, the air itself carries the blow
    const hit = sweeping && s.logo ? sweepT - logo.times.slam : -1, ring = hit > 0 && hit < 0.9 ? [view[0] / 2, view[1] - P.logoY * scale, (0.10 + 1.5 * (1 - Math.pow(1 - hit / 0.9, 2.2))) * view[1], 0.075 * Math.pow(1 - hit / 0.9, 1.8)] : null;
    if (crystals || ring) {
      const smooth4 = s.logo && s.p < 0.5;
      A.bind(smooth4); scene(s, dt); if (smooth4) A.resolve(); A.mips();
      toScreen(); if (ring) flat.ripple(A.tex, view, ring); else flat.copy(A.tex, view);
      if (s.fly && moving > 0) {
        // while it moves, the stone that fills the screen is drawn smaller and scaled up
        lowRes = true;
        C.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        drawStones(s.stones.map((o) => ({ ...o, res: LOW })), coverCrop());
        toScreen(); flat.copy(C.tex, view, true);
      } else { lowRes = false; drawStones(s.stones, coverCrop()); }
    } else { lowRes = false; toScreen(); scene(s, dt); }
  }

  /* ---------- governor: resolution follows the machine, and only changes when nothing moves ---------- */
  const gaps = []; let baseGap = 16.7, slow = 0, idle = 0, drew = false;
  function govern(dt) {
    if (drew && dt < 200) { gaps.push(dt); if (gaps.length > 90) gaps.shift(); }
    if (gaps.length === 90 && idle > 400 && quality > 0.55) {
      const a = [...gaps].sort((x, y) => x - y); baseGap = Math.max(6, a[8]);
      slow = a[68] > Math.max(baseGap * 1.6, 21) ? slow + 1 : 0;       // one bad moment is not a slow machine
      gaps.length = 0;
      if (slow > 1) { slow = 0; quality *= 0.84; resizeBuffers(); }
    }
  }
  function resizeBuffers() {
    scale = pickScale();
    const w = Math.round(W * scale), h = Math.round(H * scale);
    canvas.width = w; canvas.height = h; view = [w, h]; A.size(w, h); C.size(Math.round(w * LOW), Math.round(h * LOW));
    dirty = true;
  }

  /* ---------- ?perf ---------- */
  let meter = null;
  if (perf) {
    const T = gl.getExtension('EXT_disjoint_timer_query_webgl2'), el = document.createElement('pre');
    el.style.cssText = 'position:fixed;left:8px;top:80px;z-index:999;margin:0;padding:8px;background:#000;color:#fff;font:13px/1.4 system-ui;pointer-events:none';
    document.body.append(el);
    const wait = [], gpu = [], ft = []; let last = 0;
    meter = {
      open() { if (!T) return; const o = gl.createQuery(); gl.beginQuery(T.TIME_ELAPSED_EXT, o); wait.push(o); }, close() { if (T) gl.endQuery(T.TIME_ELAPSED_EXT); },
      tick(now, dt) {
        ft.push(dt); if (ft.length > 240) ft.shift();
        while (wait.length && gl.getQueryParameter(wait[0], gl.QUERY_RESULT_AVAILABLE)) { const o = wait.shift(); if (!gl.getParameter(T.GPU_DISJOINT_EXT)) gpu.push(gl.getQueryParameter(o, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(o); (window.__gpuAll ||= []).push([gpu.at(-1), Math.round(scrollY)]); if (gpu.length > 240) gpu.shift(); }
        window.__gpu = gpu;
        if (now - last < 400) return; last = now;
        const s = (a, k) => { const b = [...a].sort((x, y) => x - y); return (b[Math.min(b.length - 1, Math.floor(k * b.length))] || 0).toFixed(1); };
        el.textContent = `frame  median ${s(ft, 0.5)}  worst ${s(ft, 1)} ms\nGPU    p95 ${s(gpu, 0.95)}  worst ${s(gpu, 1)} ms\n${view[0]} x ${view[1]}`;
      },
    };
  }

  /* ---------- start ---------- */
  A.size(canvas.width, canvas.height); C.size(Math.round(canvas.width * LOW), Math.round(canvas.height * LOW));
  await Promise.all([compiled(early), logoArt.then((b) => { logoTex = imageTexture(G, b); b.close(); })]);
  resize(); tuneFly();
  // the first scene has what it needs: now the rest of them, in the order the page comes to them
  [...flat.later, ...stand.programs].forEach((p) => p.begin());
  if (act === 'idea') city().poster(`${F}idea${P.tall ? '-tall' : ''}.webp`); else if (still) standIn();

  // the rest of the show loads and warms up behind the first scene
  async function finish() {
    await compiled([stone]); if (dead) return;
    // the logo's last beat uses things its first beats do not: have them ready before it gets there
    A.bind(true); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); A.resolve(); A.mips();
    C.bind(); gl.clear(gl.COLOR_BUFFER_BIT); straightCamera(VP0, { x: 0, y: 0, D, fovY: FOV, aspect, near, far }); flat.ripple(A.tex, [C.w, C.h], [0, 0, 1, 0]); drawStones(IDS.map((id) => ({ id, x: W / 2, y: H / 2, size: 0.1, q: [0, 0, 0, 1] }))); toScreen(); gl.flush();
    cut = true; dirty = true;
    const [pic] = await Promise.all([
      // the opening film has the line to itself until it is in, or until nobody is waiting for it any more
      Promise.resolve(window.es27clip?.got).catch(() => {}).then(() => bitmap(small ? '/assets/photos/open-1280.webp' : '/assets/photos/open-1920.webp', { premultiplyAlpha: 'none' })),
      compiled(flat.later),
    ]);
    if (dead) return;
    // big pictures go to the graphics card in slices, one per frame, so nothing stalls
    const upload = async (src) => {
      const tex = gl.createTexture(), w = src.width, h = src.height, levels = Math.min(7, 1 + Math.floor(Math.log2(Math.max(w, h)))), N = Math.ceil(h / 171);
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, w, h);
      for (let i = 0; i < N; i++) {
        const y0 = Math.floor((i * h) / N), y1 = Math.floor(((i + 1) * h) / N), part = await createImageBitmap(src, 0, y0, w, y1 - y0, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
        await calm(); if (dead) return null;
        gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y0, gl.RGBA, gl.UNSIGNED_BYTE, part); part.close();
      }
      await calm();
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.generateMipmap(gl.TEXTURE_2D);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      if (G.aniso) gl.texParameterf(gl.TEXTURE_2D, G.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
      src.close(); return tex;
    };
    const pt = await upload(pic); if (dead) return;
    photoTex = pt; later = true; dirty = true; seen.ready?.();
    // draw every scene once where nobody sees it: drivers build the last of a program on first use
    measure();
    for (const y of [P.hero.y + P.heroRun * 0.45]) {
      await calm(); if (dead) return;
      const s = state(y);
      A.bind(); scene(s, 0); A.mips(); C.bind(); gl.clear(gl.COLOR_BUFFER_BIT); if (s.stones.length) drawStones(s.stones, coverCrop());
      gl.flush();
    }
    toScreen(); dirty = true;
  }
  // the hall, once the night is in. Without it the page shows the photographs themselves in its place.
  async function hall() {
    try {
      await compiled(stand.programs); await loadStand(G, stand, { tall: P.tall, logo: logoTex, calm });
      for (const y of [P.l2.y + P.l2Run * 0.5, P.l3.y + P.l3Run]) { await calm(); if (dead) return; drawShow(state(y).show); stand.grow({ g: 0.5, view, to: [0, 0, 9, 9], cut: 1 }); gl.flush(); }
      dirty = true;
    } catch (e) { if (dead) return; console.error(e); seen.nohall?.(); }
  }
  let calmers = [];
  const calm = () => new Promise((r) => calmers.push(r));       // resolves on the next frame that has time to spare

  // Who is on screen, and what plays next. The opening shot waits a moment for its clip; without it, or as
  // soon as someone touches the page, the logo starts building itself.
  // with motion switched off there is one picture of the city, and it simply stands there
  function standIn() { const r = city(); if (r.shows !== r.still) { r.shows = r.still; r.poster(r.still).then(() => { dirty = true; }); } cityIn = 1; }
  let askedAt = 0;
  const root = document.documentElement;
  function direct(s, step) {
    const r = city(), now = performance.now(); if (!askedAt) askedAt = now;
    if (act === 'idea') {
      time += step;
      if (r.name !== 'idea' && r.has('idea')) r.play('idea');
      const playing = r.name === 'idea'; if (playing && r.time > 0.2) root.classList.add('begun');
      if (rush > 1 || s.p > 0.02 || (playing ? r.left < 0.03 || r.stuck : now - askedAt > 2600)) { act = 'fly'; sweepT = Math.max(sweepT, FROM); r.cue('rise'); r.load('city'); }
    } else if (act === 'fly') {
      if (r.name !== 'rise') r.cue('rise');
      if (!sweeping || sweepT > logo.times.slam - 0.04) { if (r.name === 'rise' && sweeping) { act = 'rise'; r.play('rise', 'city*'); } else act = 'city'; }
    } else if (!still) {
      // the city itself: its still picture first if the film is not here yet, then the film from its first frame, which is that picture
      if (act === 'rise' && r.name !== 'rise') { act = 'city'; if (r.name) cityIn = 1; }
      if (r.stuck) { noFilm = true; act = 'city'; }
      if (act === 'city' && r.name !== 'city') { if (r.shows !== r.still) { r.shows = r.still; r.poster(r.still); } if (!noFilm) { r.load('city'); if (r.has('city') && r.tex) r.play('city*'); } }
      if (act === 'city' && cityIn < 1 && r.tex) cityIn = Math.min(1, cityIn + step / 0.7);
      if (act === 'city' && cityIn >= 1 && s.logo) litFor += step;
      r.run(!!s.logo);
    }
    if (r.tick() && (s.logo || act === 'idea')) dirty = true;
    // the morning: fetched on the way down, and it begins when most of it can be seen
    const off = P.endB - P.endS - s.y - H; if (later && off < 4 * H) bring(ending());
    if (!still && !noFilm) {
      const dawn = ending();
      if (!dawn.asked && later && off < 2 * H) { dawn.asked = true; dawn.load('dawn').then(() => { if (!dawn.begun) dawn.cue('dawn'); dawn.load('day'); }); }
      if (!dawn.begun && dawn.asked && dawn.has('dawn') && s.y + H > P.endB - P.endS * 0.42) { dawn.begun = true; dawn.play('dawn', 'day*'); }
      if (dawn.stuck) { noFilm = true; dawn.poster(dawn.still); }
      dawn.run(!!s.end); if (dawn.tick() && s.end) dirty = true;
    }
  }

  const api = {
    finish, hall, get hallReady() { return stand.ready; }, get film() { return { act, city: city(), dawn: ending(), sweepT }; },
    get live() { return ready > 0; }, get P() { return P; }, get H() { return H; },
    // a window can cross from the wide layout to the narrow one, or a tablet can be turned
    resize(narrow = small) { small = narrow; hero = small ? HERO_SMALL : HERO; resize(); tuneFly(); const r = city(); for (const k in reels) if (reels[k] !== r) reels[k].run(false); if (still) standIn(); },
    remeasure() { measure(); dirty = true; },
    // the night covers this canvas from edge to edge: there is nothing to draw
    veil(on) { veiled = on; },
    point(x, y = 0.5) { ptrTo = clamp(x * 2 - 1, -1, 1); ptrYTo = clamp(y * 2 - 1, -1, 1); },
    // for filming: the opening at exactly t seconds
    seek(t) { held = true; act = t < logo.times.slam ? 'fly' : act === 'idea' ? 'rise' : act; sweeping = t < OPEN; sweepT = t; dirty = true; api.frame(performance.now(), 16, 0, 0); gl.finish(); },
    look(t = litFor) { litFor = t; held = true; dirty = true; api.frame(performance.now(), 0, scrollY, 0); gl.finish(); },
    // straight to the built logo; the city fades in behind it
    skipOpening() { if (!sweeping && act === 'city') return; const was = act; sweeping = false; rush = 1; act = 'city'; if (was !== 'rise') cityIn = 0; dirty = true; },
    hurry() { rush = 4; },                                        // someone is already on their way down
    touch(id) { if (id === warmTo) return; warmTo = id; dirty = true; if (id && !still && !(id in spun)) spun[id] = 0; },
    dim(ids) { for (const id of IDS) glowTo[id] = ids.includes(id) ? 1 : 0.16; dirty = true; },
    still(on) { still = on; if (on) { sweeping = false; const was = act; act = 'city'; if (was === 'idea' || !city().tex) standIn(); cityIn = 1; city().run(false); for (const k in ends) ends[k].run(false); } dirty = true; },
    snap: (y) => { dirty = true; api.frame(performance.now(), 16, y, 0); },
    frame(now, dt, y, v) {
      if (dead) return;
      const moved = Math.abs(y - lastY) > 0.05;
      idle = moved ? 0 : idle + dt; moving = moved ? 6 : moving - 1;
      govern(dt); drew = false;
      const step = Math.min(dt, 50) / 1000;
      vel = mix(vel, clamp(v, -1.5, 1.5), 1 - Math.pow(0.001, step)); if (Math.abs(vel) < 0.002) vel = 0;
      const pPrev = ptr + ptrY, follow = 1 - Math.pow(0.02, step); ptr = mix(ptr, still ? 0 : ptrTo, follow); ptrY = mix(ptrY, still ? 0 : ptrYTo, follow);
      const a = ptr * 0.14; turn[0] = Math.sin(a); turn[1] = Math.cos(a);
      let anim = vel !== 0;
      for (const id of IDS) if (Math.abs(glow[id] - glowTo[id]) > 0.004) { glow[id] = mix(glow[id], glowTo[id], still ? 1 : 1 - Math.pow(0.0005, step)); anim = true; }
      for (const id in spun) { spun[id] += step; anim = true; }
      for (const id of IDS) { const to = id === warmTo ? 1 : 0; if (Math.abs(warm[id] - to) > 0.004) { warm[id] = mix(warm[id], to, still ? 1 : 1 - Math.pow(0.002, step)); anim = true; } }
      let s = state(y); const was = act;
      direct(s, step, dt); if (was === 'idea' && act !== was) s = state(y);         // the film has just ended: this very frame belongs to the light
      if (sweeping && !held && act !== 'idea') { if (s.p > 0.02) rush = 4; sweepT += step * rush; if (sweepT > OPEN) sweeping = false; anim = true; }
      // the lens turns to the logo when the opening is over and the city stands
      if (s.timed) time += step; if (s.show && arrived < 1) arrived = still ? 1 : Math.min(1, arrived + step / 0.6);
      const near = s.stones.length && Math.abs(ptr + ptrY - pPrev) > 0.0006;
      if (calmers.length && (!moved || !ready)) { const r = calmers.shift(); r(); }
      if (veiled) dirty = true; else if (dirty || moved || s.timed || anim || near || (lowRes && moving <= 0)) {
        meter?.open(); draw(s, dt); meter?.close(); drew = true; dirty = false; lastY = y;
        if (act !== 'idea' || shown >= 0 || now - askedAt > 1500) ready++;            // not live before there is something to show
      }
      meter?.tick(now, dt);
      // what the page needs to know
      const open = act !== 'idea' && (!sweeping || sweepT > logo.times.page); if (open && !out.open) { out.open = true; seen.open?.(); }
      const heroText = 1 - lin(s.p, 0, 0.10);
      if (heroText !== out.heroText) seen.hero?.(out.heroText = heroText);
      const day = s.days ? days.day((y - P.days.y) / P.daysRun) : -1; if (day !== out.day) seen.day?.(out.day = day);
      let bits = 0; rise.forEach((at, i) => { if (y > at) bits |= 1 << i; });
      if (bits !== out.landed) seen.landed?.(out.landed = bits, IDS);
      const say = s.show?.show === 'b' ? smooth(s.show.k, 0.27, 0.37) * (1 - smooth(s.show.k, 0.52, 0.62)) : 0; if (say !== out.say) seen.say?.(out.say = say);
      const cap = s.show?.show === 'a' ? smooth(s.show.k, 0.26, 0.36) * (1 - smooth(s.show.k, 0.90, 0.96)) : 0; if (cap !== out.cap) seen.cap?.(out.cap = cap);
      const waiting = stand.ready && y > P.l3.y - H && y < P.l3.y + P.l3Run + 0.63 * H; if (waiting !== out.panel) seen.panel?.(out.panel = waiting);
    },
    lose() { dead = true; for (const k in reels) reels[k].lose(); for (const k in ends) ends[k].lose(); calmers.forEach((r) => r()); calmers = []; },
  };
  // reached by keyboard, a stone turns gold as it does under the mouse
  document.addEventListener('focusin', ({ target: t }) => { const at = t.matches(':focus-visible') && t.closest('.flag, [data-stone-link]'); api.touch(at ? at.dataset.stoneLink || at.id : ''); });
  document.addEventListener('focusout', () => api.touch(''));
  return api;
}
