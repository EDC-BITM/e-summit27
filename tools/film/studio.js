// The page the renderer runs in: builds a set, exposes frames, develops them (light spill, contrast) and encodes the film.
import { createTracer } from './pt.js';
import { surfaces } from './world.js';
import { createCity, createDawn } from './shots.js';

let E = null, sets = {};
// the still part of a shot is slow to make, so it is kept on disk for the next run
async function steady(key, size, make) {
  const url = (i) => `/out/${key}-${size}-${i}.plate`, have = await Promise.all([0, 1, 2].map((i) => fetch(url(i)).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)));
  if (have.every((b) => b?.byteLength === E.W * E.H * 16)) { E.putPlate(key + ':hi', have); return; }
  await make(); const bufs = E.plate(key + ':hi'); for (let i = 0; i < 3; i++) await fetch(url(i), { method: 'PUT', body: new Blob([await E.read(bufs[i])]) });
}
// grading, packing and saving happen on a second thread while the card starts on the next frame
let hand = null; const jobs = new Map(); let jobId = 0;
function later(f, w, h, grade, type, quality, name) {
  if (!hand) { hand = new Worker('/film/develop.js', { type: 'module' }); hand.onmessage = ({ data }) => { const j = jobs.get(data.id); jobs.delete(data.id); data.error ? j.bad(new Error(data.error)) : j.ok(data); }; hand.onerror = (e) => { for (const j of jobs.values()) j.bad(new Error(e.message)); jobs.clear(); }; }
  const id = ++jobId; return new Promise((ok, bad) => { jobs.set(id, { ok, bad }); hand.postMessage({ id, f, w, h, grade, type, quality, name }, [f.buffer]); });
}
let last = null;
window.film = {
  get E() { return E; }, get sets() { return sets; },
  async open(w, h) { E ? E.size(w, h) : (E = await createTracer({ width: w, height: h, surfaces })); return true; },
  // spp samples, spread over `blur` moments while the shutter is open
  async frame({ kind = 'wide', shot, t, spp = 32, blur = 1, shutter = 0.5, fps = 24, seed = 1, denoise = true, look = 'color', plate = 0, grade = {}, type = 'image/webp', quality = 1, name = null }) {
    const city = await film.set(kind), S = city.shots[shot]; let build = 0, key = null;
    if (plate && S.still) {
      key = [kind, shot, spp, blur].join('-');
      if (!E.hasPlate(key + ':hi')) { await steady(key, `${E.W}x${E.H}x${plate}`, async () => { S.frame(0, { still: true }); await E.sample(0, plate, { seed: seed + 100, first: true }); E.keep(key + ':hi'); }); S.frame(0, { still: true }); await E.sample(0, spp, { seed, first: true }); E.keep(key + ':lo'); }
    }
    const T0 = performance.now();
    for (let b = 0; b < blur; b++) { const q = performance.now(); S.frame(t + (blur > 1 ? ((b + 0.5) / blur - 0.5) * shutter / fps : 0)); build += performance.now() - q; await E.sample(b * (spp / blur), spp / blur, { seed, first: b === 0 }); }
    await E.device.queue.onSubmittedWorkDone(); const T1 = performance.now(), f = await E.resolve({ denoise, look, plate: key }), T2 = performance.now(), job = later(f, E.W, E.H, { ...(S.grade?.(t) || {}), ...grade }, type, quality, name);
    return { job, ms: { build: Math.round(build), trace: Math.round(T1 - T0 - build), denoise: Math.round(T2 - T1), all: Math.round(T2 - T0) }, tris: city.live.n };
  },
  dur: async (k, s) => (await film.set(k)).shots[s].dur,
  async set(kind) { if (!sets[kind]) sets = { [kind]: await (kind === 'dawn' ? createDawn(E) : createCity(E, kind)) }; return sets[kind]; },
  // comes back as soon as the card is free; the frame before must be safely down first
  async save(name, o) { const r = await window.film.frame({ ...o, name }), before = last; last = r.job; last.catch(() => {}); await before; return { ...r.ms, tris: r.tris }; },
  async flush() { await last; last = null; },
};
window.ready = true;
