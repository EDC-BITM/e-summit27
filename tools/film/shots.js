// The films, shot by shot. Each shot says how long it runs and, for any moment, where everything is.
//   idea   night, one garage. The door comes up, a founder wakes an idea, we go into it.
//   rise   the logo has landed: light runs out across the square and a city comes up.
//   loop   the city at work. Ends exactly where it begins.
//   dawn   the bottom of the page: morning, a closed door on an empty plot, and it opens.
//   day    dawn's own loop.
import { Mesh, M, V, TAU, rng, clamp, mix, lin, smooth, smoother } from './geo.js';
import { id, garageBody, garageDoor, garageInside, bench, laptop, bike, stone, tower, skyline, drone, crane, Lamps, someone, typist, newMoment } from './world.js';

const FOCAL = 0.5 / Math.tan(Math.PI / 12), WHITE = [1.0, 0.60, 0.77], PINK = [1.0, 0.30, 0.60], GOLD = [1.0, 0.82, 0.15]; // gold belongs to ideas, and to nothing else in the film
const col = (c, k) => c.map((v) => v * k), outBack = (t, s = 1.1) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
export const LOOP = 8, RISE = 2.6, IDEA = 3.4, DAWN = 6;
const phase = (t, n, o = 0) => ((t / LOOP) * n + o) * TAU, wrap = (v) => v - Math.floor(v);

function look(eye, at) { const f = V.norm(V.sub(at, eye)), r = V.norm(V.cross(f, [0, 1, 0])); return { eye, fwd: f, right: r, up: V.cross(r, f) }; }
const DARK = { sky0: [0.0085, 0.0009, 0.0040], sky1: [0.150, 0.0085, 0.0520], skyFall: 9, glow: [0.62, 0.062, 0.235], glowPow: 13, glowDir: V.norm([0.03, 0.10, -1]), glowFall: 5.0, cloud: 0.85, fogCol: [0.0012, 0.0003, 0.0007], fog: 0.0034, fogHeight: 24, fogLamp: 1.3, fogSky: 0.16, clampTo: 5, bounces: 5 };

/* ---------- where things stand ---------- */
const PLACES = {
  wide: { main: [-4.85, -16.0, 0.30], rest: [[12.1, -30, -0.36], [-13.6, -35, 0.36], [24.5, -58, -0.34], [-24.5, -60, 0.34], [35.5, -92, -0.3], [-36, -94, 0.3]], horizon: 0.36, focal: FOCAL, eye: [0, 4.8, 0], sign: { y: 0.355, w: 1.24, z: 36 } },
  tall: { main: [-0.15, -21.0, 0.10], rest: [[-9.0, -46, 0.30], [9.6, -52, -0.30], [-15, -78, 0.26], [16, -86, -0.26]], horizon: 0.335, focal: FOCAL, eye: [0, 4.6, 0], sign: { y: 0.215, w: 0.406, z: 44 } },
};
const at = (p) => M.mul(M.move(p[0], 0, p[1]), M.rotY(p[2]));

// People crossing the square: a line of the same person, one place further each time the film goes round.
// Each line: who, where from, where to, how they hold their arms, how many, and a head start.
// Both ends of a line must be out of sight (off the picture or behind a garage), and the line clear of walls and posts.
function walkers(m, lamps, lines, t, lit = () => 1) {
  for (const [k, a, b, arms, n, off] of lines) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), face = Math.atan2(dx, dz), step = L / n, cyc = Math.max(1, Math.round(step / 1.34));
    for (let i = 0; i < n; i++) {
      const u = wrap((i + off + t / LOOP) / n), p = [a[0] + dx * u, a[1] + dz * u], d = Math.hypot(...p);
      const r = someone(m, k, p[0], p[1], face, { walk: phase(t, cyc, off * cyc), arms, lean: 0.07, stride: Math.min(0.58, 0.46 * (step / cyc) / 1.34) }, { cell: d < 30 ? 0.034 : d < 52 ? 0.05 : 0.07, pack: k === 2 || k === 6, share: 'w' });
      if (arms === 'carry') { const h = V.add(r.hold, [0, 0.10, 0]), g = lit(p); stone(m, k === 1 ? 'capital-eleven' : 'intelligent-investor', h, 0.46, M.rotY(phase(t, 1)), id.idea, 19); const near = g * (1 - smooth(d, 46, 60)); if (near > 0.01) lamps.ball(m, h, 0.034, col(GOLD, 290 * near), 8); }
    }
  }
}

export async function createCity(E, kind = 'wide') {
  const NIGHT = kind === 'wide' ? DARK : { ...DARK, glow: col(DARK.glow, 0.42), sky1: col(DARK.sky1, 0.8) };
  const lamps = new Lamps(E), still = new Mesh(60000), live = new Mesh(60000), objs = new Float32Array(4096 * 8), P = PLACES[kind], garages = [P.main, ...P.rest], towers = skyline(kind), wide = kind === 'wide';
  const setObj = (i, a, b) => { objs.set(a, i * 8); objs.set(b, i * 8 + 4); }, firstTower = 20;
  { // the logo itself, for the ground to mirror
    const b = await createImageBitmap(await (await fetch('/site/assets/hero/logo-2400.webp')).blob()), c = new OffscreenCanvas(1600, 364), g = c.getContext('2d'); g.drawImage(b, 0, 0, 1600, 364); const d = new Uint8Array(g.getImageData(0, 0, 1600, 364).data.buffer);
    for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) d[i + k] = 255 * Math.pow(d[i + k] / 255, 2.2);
    // the ground gives back the white letters a third darker and a little pink, and softer up and down; the magenta ones as they are
    const f = Float32Array.from(d, (v) => v / 255), col4 = new Float32Array(364 * 4), R = 7;
    for (let i = 0; i < f.length; i += 4) { const w = Math.min(f[i], f[i + 1], f[i + 2]); f[i] *= (1 - 0.32 * w) * f[i + 3]; f[i + 1] *= (1 - 0.44 * w) * f[i + 3]; f[i + 2] *= (1 - 0.38 * w) * f[i + 3]; }
    for (let x = 0; x < 1600; x++) for (let pass = 0; pass < 2; pass++) { for (let k = 0; k < 4; k++) { let s = 0; const g = (y) => (y < 0 || y > 363 ? 0 : f[(y * 1600 + x) * 4 + k]); for (let y = -R; y < R; y++) s += g(y); for (let y = 0; y < 364; y++) { s += g(y + R); col4[y * 4 + k] = s / (2 * R + 1); s -= g(y - R); } } for (let y = 0; y < 364; y++) for (let k = 0; k < 4; k++) f[(y * 1600 + x) * 4 + k] = col4[y * 4 + k]; }
    for (let i = 0; i < f.length; i += 4) { const a = f[i + 3]; for (let k = 0; k < 3; k++) d[i + k] = a > 0.002 ? Math.min(255, 255 * f[i + k] / a) : 0; d[i + 3] = 255 * a; } E.art(d);
  }
  still.quad([-900, 0, 60], [900, 0, 60], [900, 0, -900], [-900, 0, -900], id.ground);
  const near = new Mesh(20000), far = new Mesh(20000);
  garageBody(near); garageInside(near, 3); garageBody(far, { detail: 0 }); garageInside(far, 8);
  garages.forEach((g, i) => still.with(at(g), () => {
    still.add(i ? far : near);
    lamps.panel(still, [0, 2.565, -2.6], [0.86, 0, 0], [0, 0, 0.14], [0, 0, 0]);
    if (i) { bench(still, (i % 2 ? 0.5 : -0.5), -2.9, 1.9); stone(still, ['b-plan', 'workshop', 'ad-venture'][i % 3], [i % 2 ? 0.1 : -0.1, 1.16, -2.8], 0.34, M.rotY(i), id.top, 19); }
  }));
  const G0 = at(garages[0]);
  still.with(G0, () => { bench(still, 0.12, -2.5, 2.2); bike(still, -1.74, -1.5, Math.PI / 2 - 0.18, 0.10); still.box(-0.60, 0.985, -2.36, 0.085, 0.10, 0.085, id.mag, 0, 0.012); still.box(-0.68, 0.945, -2.62, 0.30, 0.014, 0.22, id.white, 0, 0.003); still.box(-0.66, 0.96, -2.60, 0.30, 0.012, 0.22, id.pink, 0, 0.003); still.box(0.12, 0.955, -2.52, 0.20, 0.03, 0.20, id.dark, 0, 0.01); });
  // small stones on posts mark the way to the city
  const gems = []; for (let k = 0; k < (wide ? 8 : 6); k++) for (const s of [-1, 1]) { const x = s * (wide ? 9.4 : 6.0), z = (wide ? -20.5 : -32) - k * 8; if (k > (wide ? 2 : 3)) continue; if (wide && s < 0 && k < 1) continue; still.tube([x, 0, z], [x, 0.62, z], 0.05, 0.035, id.dark, 0, 7); gems.push([x, 0.82, z]); }
  const sg = P.sign, sw = sg.w * sg.z / P.focal / 2, sy = P.eye[1] + (P.horizon - sg.y) * sg.z / P.focal, sh = sw * 364 / 1600, signAt = lamps.list.length;
  lamps.list.push({ pos: [0, sy, -sg.z], u: [sw, 0, 0], v: [0, sh, 0], col: [0, 0, 0] });
  still.quad([-sw, sy - sh, -sg.z], [sw, sy - sh, -sg.z], [sw, sy + sh, -sg.z], [-sw, sy + sh, -sg.z], id.sign, signAt);
  // a wide soft lamp behind the camera, so fronts and faces have shape
  const fillAt = lamps.list.length; still.with(M.mul(M.move(wide ? -9 : -7, 13, 9), M.rotY(0.25), M.rotX(0.5)), () => lamps.panel(still, [0, 0, 0], [6, 0, 0], [0, 3, 0], [0, 0, 0]));
  const fill = (k) => { lamps.list[fillAt].col = [17 * k, 4.2 * k, 9.0 * k]; };
  const lampsStill = lamps.list.length;
  let has = null;
  function begin(withTowers) { if (has === withTowers) return; has = withTowers; const m = new Mesh(still.n + 200000); m.I.set(still.I.subarray(0, still.n * 20)); m.n = still.n; if (withTowers) towers.forEach((t, i) => tower(m, { ...t, obj: firstTower + i })); E.still(m); }
  const skyLook = (since = () => 99, t = 0) => towers.forEach((w, i) => { const q = (w.seed * 0.777) % 1, far = w.d > 420, mid = wide ? mix(0.42, 1, smooth(Math.abs(w.x / w.d), 0.08, 0.36)) : 0.46; setObj(firstTower + i, [w.seed * 0.173, 0.30 + 0.30 * q, t - since(w, i), w.h], [w.d * 0.0036 * mix(1.15, 0.66, lin(w.d, 175, 700)), 0.3 + 0.4 * ((w.seed * 0.31) % 1), w.d > 740 ? 0.34 : far ? 0.62 : 0.74, w.d > 740 ? 0.30 : far ? 0.62 : 0.72]); });
  const lampOf = (i, k) => { lamps.list[i].col = col(WHITE, k); }, signLight = (k) => { lamps.list[signAt].col = col([0.62, 0.28, 0.44], k * 1.8 * 0.36); return k; };

  /* ---------- people ---------- */
  const founder = (m, t, { cell = 0.024, up = 0 } = {}) => m.with(G0, () => someone(m, 0, -0.40, -3.02, 0.62, { arms: 'offer', lean: 0.11 + 0.02 * Math.sin(phase(t, 1)), nod: 0.34 - up * 0.26, look: 0.20 + 0.05 * Math.sin(phase(t, 2) + 1), sway: Math.sin(phase(t, 1)), gesture: Math.sin(phase(t, 2)) }, { cell, hair: 'bun', hood: true, specs: true }));
  function idea(m, t, k, raise = 0, size = 0.36, spin = 0.4 + phase(t, 1), dim = 0) { const p = [0.12, 1.17 + raise + 0.015 * Math.sin(phase(t, 2)), -2.52]; m.with(G0, () => { stone(m, 'capital-eleven', p, size, M.mul(M.rotZ(-0.20), M.rotY(spin)), id.idea); if (k > 0.001) lamps.ball(m, p, dim ? 0.022 : 0.034, col(GOLD, (dim || 230) * k), dim ? 24 : 10); }); return M.p(G0, p); }
  const LINES = wide
    ? [[1, [-6.9, -10.8], [13.6, -25.0], 'carry', 2, 0.5], [6, [13.4, -24.0], [-7.5, -27.0], 'swing', 2, 0], [2, [16.5, -42], [-28, -74], 'carry', 5, 0.2], [4, [-17.5, -50], [17.5, -43], 'swing', 3, 0.2], [3, [33, -54.5], [-33, -54.5], 'swing', 6, 0]]
    : [[1, [-5.2, -17.6], [5.2, -18.6], 'carry', 1, 0.4], [2, [-1.8, -32], [-12.5, -82], 'carry', 5, 0], [4, [2.2, -32], [11.5, -80], 'swing', 5, 0]];
  const crowd = (m, t, lit) => walkers(m, lamps, LINES, t, lit);
  function teams(m, t) {
    m.with(G0, () => { const g = Math.sin(phase(t, 2, 0.1)); someone(m, 1, -0.98, -4.7, Math.PI + 0.55, { arms: 'point', look: 0.4 + 0.2 * g, sway: g }, { cell: 0.03, hair: 'short', hood: false }); typist(m, 3, [1.05, 0.94, -2.62], Math.PI / 2 + 0.28, (n, o) => phase(t, n, o), {}, { cell: 0.022, hair: 'long', hood: false }); });
    garages.slice(1).forEach((g, i) => m.with(at(g), () => { const o = i * 0.23, w = Math.sin(phase(t, 2, o)), c = -g[1] < 45 ? 0.045 : 0.065; typist(m, i + 2, [i % 2 ? -0.75 : 0.75, 0.94, -3.10], Math.PI + (i % 2 ? 0.12 : -0.12), (n, p = 0) => phase(t, n, p + o), {}, { cell: c }); someone(m, i + 5, (i % 2 ? 1.85 : -1.85), -2.2, i % 2 ? -1.1 : 1.1, { arms: 'talk', gesture: w, sway: w, look: 0.2 * w }, { cell: c }); }));
  }
  const FLY = wide ? [[[-31, 13.5, -62], [10, 1.2, 5], 0], [[30, 15.5, -70], [11, 1.4, 6], 0.45], [[-3, 27, -110], [26, 1.6, 8], 0.2]] : [[[-5, 13, -60], [5, 1.0, 4], 0], [[6, 17, -80], [7, 1.4, 5], 0.5]];
  const drones = (m, t, k = 1) => FLY.forEach(([c, r, o], i) => { const a = phase(t, 1, o), p = [c[0] + Math.cos(a) * r[0], c[1] + Math.sin(a * 2) * r[1] + (1 - k) * 14, c[2] + Math.sin(a) * r[2]], s = i === 2 ? 3.4 : 2.4; drone(m, p, 0.10 * Math.sin(a), t * 23, s); stone(m, 'capital-eleven', V.add(p, [0, -0.56 * s, 0]), 0.44 * s, M.rotY(a), id.top, 19); });
  const doors = (m, open) => garages.forEach((g, i) => { const k = open(i); if (k < 1) m.with(at(g), () => garageDoor(m, k, !i || k > 0.01)); });
  const posts = (m, k) => gems.forEach((g) => { const v = k(g); if (v < 0.02) return; if (Math.hypot(g[0], g[2]) < 42) lamps.ball(m, g, 0.12, col([1, 0.22, 0.52], 7.5 * v), 6); else m.ball(g, 0.13 * Math.min(1, v + 0.2), id.gem, 0, 6, 1.4); });

  const camera = { eye: P.eye, right: [1, 0, 0], up: [0, 1, 0], fwd: [0, 0, -1], focal: P.focal, horizon: P.horizon, aperture: 0.003, focus: wide ? 19 : 22 };
  const ground = (t, { power = 1, wave = [0, -36, 9999, 0], pulses = 1, sign = 1 } = {}) => [[t / LOOP, t, 0, 0], wave, [t / LOOP * 2, power, pulses, 0], [1, 0, 0, 0], [sign, 0.72, 0, 0], [0, P.horizon - P.sign.y, P.sign.w * 0.53, P.sign.w * 0.53 * 0.30]];
  const start = () => { live.clear(); newMoment(); lamps.list.length = lampsStill; };
  const finish = (u) => { lamps.send(); E.objs(objs); E.moving(live); E.uniforms(u); };
  const CR = wide ? [[78, -205, 27, 2.75, 24, 0.30], [-126, -300, 46, 0.35, 34, 0.28]] : [[25, -240, 30, 2.7, 20, 0.3]];
  const cranes = (m, t, up = 1) => CR.forEach(([x, z, h, a, L, hang], i) => { if (up > 0.01) crane(m, x, z, h * up, a + 0.28 * Math.sin(phase(t, 1, i * 0.4)), L * up, hang); });

  return {
    live,
    shots: {
      /* the city at work */
      loop: { dur: LOOP, still: true, frame(t, { still: plate = false } = {}) {
        begin(true); start(); skyLook(() => 99, t); garages.forEach((_, i) => lampOf(i, i ? 30 : 34)); const k = signLight(1); fill(1); setObj(19, [0.3, 0, t - 99, 1], [0, 0, 2.4, 0]); setObj(18, [0.6, 0, t - 99, 1], [0, 0, 0.55, 0]);
        founder(live, t); idea(live, t, 1); teams(live, t); posts(live, () => 1); cranes(live, t); if (!plate) { crowd(live, t); drones(live, t); }
        finish({ ...NIGHT, ...camera, time: t, p: ground(t, { sign: k }) });
      } },
      /* from one lit garage to a city, the moment the logo lands */
      rise: { dur: RISE, frame(time) {
        const t = time - RISE, R = time < 0.06 ? 0 : 130 * (1 - Math.pow(1 - lin(time, 0.06, 1.75), 2.4)), past = (p, w = 7) => smooth(R - Math.hypot(p[0], p[1] + 36), 0, w), hit = smooth(time, 0.02, 0.10) * Math.exp(-Math.max(0, time - 0.10) * 3.2);
        begin(false); start(); const T0 = towers.map((w) => Math.min(1.6, 0.42 + 0.95 * lin(w.d, 165, 640) + 0.30 * ((w.seed * 0.618) % 1)));
        // a tower's glow takes 1.1 s to come up; the late ones hurry, so all of them are lit when the loop takes over
        const lit = (i) => { const s = time - T0[i] - 0.18, room = RISE - 0.08 - T0[i] - 0.18; return s > 0 ? s * Math.max(1, 1.16 / room) : s; };
        skyLook((w, i) => lit(i), t); towers.forEach((w, i) => { const g = lin(time, T0[i], T0[i] + 0.95), y = g <= 0 ? -1 : outBack(g, 0.55) - 1; if (g > 0) tower(live, { ...w, obj: firstTower + i, lift: y * w.h }); });
        const wake = garages.map((g, i) => (i ? past([g[0], g[1]], 14) : 1)); garages.forEach((_, i) => lampOf(i, (i ? 30 : 34) * wake[i])); doors(live, (i) => (i ? smoother(wake[i]) : 1));
        fill(0.35 + 0.65 * smooth(time, 0.1, 1.2)); setObj(19, [0.3, 0, t - 99, 1], [0, 0, 2.4, 0]); setObj(18, [0.6, 0, t - 99, 1], [0, 0, 0.55, 0]); const k = signLight(smooth(time, 0.0, 0.10) * (1 + 3.2 * hit)); founder(live, t); idea(live, t, 1); teams(live, t); posts(live, (g) => past([g[0], g[2]])); cranes(live, t, smoother(time, 0.9, 2.3)); crowd(live, t, past); drones(live, t, smoother(time, 1.0, 2.6));
        finish({ ...NIGHT, ...camera, glow: col(NIGHT.glow, 0.25 + 0.75 * smooth(time, 0.1, 1.8)), sky1: col(NIGHT.sky1, 0.35 + 0.65 * smooth(time, 0.1, 1.8)), time: t, p: ground(t, { wave: [0, -36, R, 2.6 * (1 - smooth(time, 0.7, 1.7)) * smooth(time, 0.04, 0.12)], sign: k }) });
      } },
      /* one garage, one founder, one idea */
      idea: { dur: IDEA, frame(t) {
        begin(false); start(); skyLook(() => -99); const open = smoother(t, 0.18, 1.35), wake = smooth(t, 1.0, 1.75), raise = 0.20 * smoother(t, 1.05, 2.3), tt = t - 5.2;
        garages.forEach((_, i) => lampOf(i, i ? 0 : mix(34, 9, smooth(t, 1.25, 2.3)))); signLight(0); fill(0.30); founder(live, tt, { cell: 0.016, up: smooth(t, 1.1, 2.0) }); live.with(G0, () => laptop(live, 0.86, 0.94, -2.44, Math.PI + 0.35, 2.0)); doors(live, (i) => (i ? 0 : open));
        const p = idea(live, tt, 0.10 + 1.0 * wake, raise, 0.36, 0.2 + t * 0.9, mix(420, 120, smooth(t, 1.6, 3.2))), go = lin(t, 0, IDEA - 0.08), run = mix(11.6, 10.4, smooth(t, 0, 1.4)) * (wide ? 1 : 1.95), D = Math.max(0.02, run * (1 - Math.pow(smooth(go, 0.30, 1.06), 1.35))), dir = V.norm(M.d(G0, [0.02, 0, 1]));
        const eye = V.add(p, V.add(V.mul(dir, D), [0, (mix(1.62, 1.5, go) - p[1]) * Math.min(1, D / 3), 0])), aim = V.add(p, [0, 0.52 * Math.min(1, D / 8), 0]);
        finish({ ...NIGHT, ...look(eye, aim), focal: FOCAL, horizon: 0.5, aperture: mix(0.012, 0.05, lin(D, 0.5, 9)), focus: Math.max(0.12, D), glow: col(NIGHT.glow, 0.30), sky1: col(NIGHT.sky1, 0.40), fogLamp: 1.15, bounces: 7, time: t, p: ground(tt, { power: 0, sign: 0 }) });
      } },
    },
  };
}

/* ---------- the bottom of the page ---------- */
export async function createDawn(E) {
  const lamps = new Lamps(E), still = new Mesh(60000), live = new Mesh(40000), objs = new Float32Array(4096 * 8), towers = skyline('dawn', 23), firstTower = 20, G = M.move(0, 0, -19);
  E.art(new Uint8Array(1600 * 364 * 4));
  still.quad([-900, 0, 60], [900, 0, 60], [900, 0, -900], [-900, 0, -900], id.ground);
  still.with(G, () => { garageBody(still); garageInside(still, 5); bench(still, 0, -2.5, 2.0); lamps.panel(still, [0, 2.565, -2.6], [0.86, 0, 0], [0, 0, 0.14], [0, 0, 0]); still.box(0, 0.955, -2.52, 0.24, 0.03, 0.24, id.dark, 0, 0.01); still.tube([0.95, 0, -1.75], [0.95, 0.62, -1.75], 0.025, 0.02, id.chrome, 0, 8); still.box(0.95, 0.65, -1.75, 0.36, 0.05, 0.36, id.mag, 0, 0.02); });
  towers.forEach((t, i) => tower(still, { ...t, obj: firstTower + i }));
  const n = lamps.list.length; let sent = false;
  const LINES = [[2, [-18.5, -28.5], [18.5, -27.0], 'swing', 3, 0.15], [1, [14.5, -15.6], [-14.5, -16.6], 'carry', 2, 0.55], [4, [-30, -44], [30, -47], 'swing', 5, 0.2], [6, [34, -60], [-34, -56], 'swing', 5, 0.7]];
  function frame(t, day, open, crowd = true) {
    if (!sent) { E.still(still); sent = true; } objs.set([0.3, 0, t - 99, 1, 0, 0, 2.0, 0], 19 * 8); live.clear(); newMoment(); lamps.list.length = n; const k = smooth(day, 0.44, 0.455), wake = smooth(day, 0.72, 0.98);
    towers.forEach((w, i) => { objs.set([w.seed * 0.173, 0.20 * (1 - 0.45 * day) + 0.05, t - 99, w.h], (firstTower + i) * 8); objs.set([w.d * 0.0036 * mix(1.15, 0.66, lin(w.d, 120, 700)), 0.5, mix(0.42, 0.50, day), mix(0.6, 0.42, day)], (firstTower + i) * 8 + 4); });
    lamps.list[0].col = col(WHITE, 60 * k);
    live.with(G, () => { if (open < 1) garageDoor(live, open, k > 0.5); const p = [0, 1.19 + 0.10 * wake + 0.02 * Math.sin(phase(t, 2)) * wake, -2.52]; stone(live, 'capital-eleven', p, 0.44, M.mul(M.rotZ(-0.18), M.rotY(0.4 + phase(t, 1))), id.idea); if (k * wake > 0.01) lamps.ball(live, p, 0.04, col(GOLD, 260 * k * wake)); });
    if (crowd) walkers(live, lamps, LINES, t);
    const el = mix(-0.115, 0.056, day), up = smooth(el, -0.12, 0.10);
    lamps.send(); E.objs(objs); E.moving(live);
    E.uniforms({ eye: [0, 1.75, mix(2.6, 0, smooth(day))], right: [1, 0, 0], up: [0, 1, 0], fwd: [0, 0, -1], focal: FOCAL, horizon: 0.64, aperture: 0.003, focus: 19, cloud: 0.8, time: t, bounces: 5,
      sky0: V.mix([0.0050, 0.0010, 0.0032], [0.0080, 0.0010, 0.0042], up), sky1: V.mix([0.026, 0.0026, 0.012], [0.185, 0.0110, 0.060], up), skyFall: mix(5, 6.2, up), glow: V.mix([0.16, 0.009, 0.06], [0.95, 0.170, 0.30], up), glowPow: 22, glowDir: V.norm([0, Math.max(0.01, el * 0.8), -1]), glowFall: mix(6, 3.6, up),
      sunDir: V.norm([0, el, -1]), sunCos: Math.cos(0.098), sunCol: [2.9, 2.15, 1.30], sunPower: 0.030, fogCol: [0.002, 0.0003, 0.001], fog: 0.0040, fogHeight: 17, fogLamp: 1.0, fogSky: 0.62, clampTo: 5, p: [[t / LOOP, t, 0, 0], [0, -30, 9999, 0], [t / LOOP * 2, 0.8, 0.8, 0], [1, 0, 0, 0], [0, 0, 0, 0]] });
  }
  return { live, shots: {
    dawn: { dur: DAWN, frame: (time) => frame(time - DAWN, smoother(time, 0.1, 4.9), smoother(time, 2.7, 4.3)) },
    day: { dur: LOOP, still: true, frame: (t, o = {}) => frame(t, 1, 1, !o.still) },
  } };
}
