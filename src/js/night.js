// The night on the page: when its picture shows, which moment of it, and which words stand on it.
// The picture itself is in gl/night.js and arrives after the opening has played.
import { clamp, jump, LAST } from './core.js';
import { isTall } from './gl/night-frame.js';

export function initNight(el, { small = false, dark }) {
  let cv = el.querySelector('[data-night-gl]'); const pin = cv.parentElement;
  const words = el.querySelector('.say'), title = el.querySelector('.say__title'), who = el.querySelector('.night__who');
  const beats = [...el.querySelectorAll('[data-beat]')].map((n) => { const [from, to] = n.dataset.beat.split(' ').map(Number); return { n, from, to, on: false }; });
  let begin = null, scene = null, wanted = false, gone = false, top = 0, unit = 1, tall = false, H = 1, p = 0, t0 = 0, on = false, lean = 0, leanTo = 0, waiting = [], shownK = -1, liftY = -1, foot = 0, box = null;

  function measure(shape = false) {
    { const w = pin.offsetWidth || 1, h = pin.offsetHeight || 1; box = [(who.offsetLeft + who.offsetWidth / 2) / w, 1 - (who.offsetTop + who.offsetHeight / 2) / h, (who.offsetWidth / 2 + 170) / w, (who.offsetHeight / 2 + 80) / h]; }
    const r = el.getBoundingClientRect(); H = pin.offsetHeight; top = r.top + scrollY; unit = Math.max(1, (r.height - H) / LAST);
    if (shape && scene) turned(scene);
  }
  // turned from upright to wide: the pictures are cut differently, so it is set up again
  function turned(old) {
    if (isTall(cv.clientWidth / cv.clientHeight) === tall) return false;
    show(false); const c = cv.cloneNode(); scene = null; wanted = false; cv.replaceWith(c); cv = c; old.lose(); listen(); load(); return true;
  }
  const show = (k) => { if (k !== on) { on = k; cv.classList.toggle('is-on', k); } };
  // work that would hold up a frame waits for one that has time to spare, but never for long
  const calm = (wait = 260) => new Promise((r) => waiting.push({ r, at: performance.now(), wait }));

  // comes back when everything is fetched and in place. The trial drawings are left for when the opening is over: it has the graphics card to itself
  async function load() {
    if (wanted || gone) return; wanted = true;
    try {
      const { createNight } = await import('./gl/night.js');
      if (gone) return;
      const mine = cv; tall = isTall(cv.clientWidth / cv.clientHeight);
      const s = await createNight(cv, { tall, small, calm });
      if (gone || mine !== cv) { s?.lose(); return; }
      if (!s) { gone = true; dark(); return; }
      tryOut(s, mine);
    } catch (e) { console.error(e); if (!gone) { gone = true; dark(); } }
  }
  async function tryOut(s, mine) {
    try {
      if (!document.documentElement.classList.contains('open')) await new Promise((r) => { begin = r; });
      await s.warm(); if (gone || mine !== cv) { s.lose(); return; }
      // tried out before anyone sees it: a slower machine starts with a lighter picture
      for (let i = 0; i < 5; i++) { let c = 99; for (let j = 0; j < 4 && c > 9; j++) { await calm(); if (gone || mine !== cv) { s.lose(); return; } c = Math.min(c, await s.cost(j % 2 ? 6.2 : 9.9)); } (s.tried ||= []).push(+c.toFixed(1)); if (c <= 10 || !s.ease()) break; }
      if (!turned(s)) scene = s;
    } catch (e) { console.error(e); if (!gone) { gone = true; dark(); } }
  }
  const listen = () => { const c = cv; c.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (!gone && c === cv) { gone = true; scene = null; show(false); dark(); } }); };
  listen();
  // reached by keyboard, the picture goes to the moment these words belong to
  el.addEventListener('focusin', (e) => { const b = beats.find((q) => q.n.contains(e.target)); if (b && !b.on && el.querySelector('.is-on, .night__gl.is-on')) jump(top + (b.from + Math.min(0.6, (b.to - b.from) * 0.5)) * unit); });

  /* ---------- fewer pixels and simpler people when a machine cannot keep up ---------- */
  const gaps = [], rests = []; let bad = 0, rest = 17, drops = 0;
  // what this screen manages when the night is not being drawn
  function resting(dt) { rests.push(dt); if (rests.length > 40) { rests.sort((x, y) => x - y); rest = Math.max(6, Math.min(34, rests[20])); rests.length = 0; } }
  function govern(dt) {
    if (dt < 250) gaps.push(dt); if (gaps.length < 30) return;
    const a = gaps.splice(0).sort((x, y) => x - y), slow = a[20] / rest;
    bad = slow > 1.35 ? bad + 1 : 0; if (bad > (drops ? 3 : 1) && scene.ease()) { bad = 0; drops++; }   // the first look already chose the right size, so a second drop needs a long slow spell
  }

  measure();
  let y0 = -1, still = 0;
  return {
    load, measure, get scene() { return scene; }, get p() { return p; },
    point(x) { leanTo = clamp(x * 2 - 1, -1, 1); },
    // returns true while the picture covers the whole screen
    frame(t, dt, y) {
      if (Math.abs(y - y0) < 0.5) still += dt; else still = 0; y0 = y;
      if (begin && (y > top - 4 * H || document.documentElement.classList.contains('open'))) { begin(); begin = null; }
      if (waiting.length && (still > 60 || t - waiting[0].at > waiting[0].wait || y > top - 2 * H)) waiting.shift().r();
      const at = (y - top) / unit, inside = y >= top - 0.5 && y < top + unit * LAST + H;
      const goal = clamp(at, 0, LAST), far = Math.abs(goal - p) > 1.2 || !on; p = far ? goal : p + (goal - p) * (1 - Math.exp(-Math.min(dt, 60) / 70)); if (Math.abs(goal - p) < 0.0005) p = goal;
      for (const b of beats) { const k = inside && p >= b.from && p < b.to; if (k !== b.on) b.n.classList.toggle('is-on', b.on = k); }
      // the headline comes up like a dawn, bottom edge first; when the events arrive it leaves with the scroll, just ahead of them
      const k = Math.round(clamp((p - 8.7) / 0.9) * 500) / 500, lift = Math.round(Math.max(0, y - top - unit * LAST + H));
      if (k !== shownK) { shownK = k; title.style.setProperty('--k', k); title.classList.toggle('is-up', k > 0); }
      if (lift !== liftY && inside) { liftY = lift; words.style.transform = lift ? `translateY(${-lift}px)` : ''; foot = clamp((lift / H - 0.5) * 2); }
      if (!scene || !inside) { show(false); if (!waiting.length) resting(dt); return false; }
      t0 ||= t; lean += (leanTo - lean) * (1 - Math.exp(-dt / 300));
      scene.draw(p, (t - t0) / 1000 + 4, lean, foot, box); show(true); if (!far) govern(dt);
      return y <= top + unit * LAST;
    },
    lose() { gone = true; scene?.lose(); scene = null; show(false); begin?.(); begin = null; waiting.forEach((w) => w.r()); waiting = []; },
  };
}
