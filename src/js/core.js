// Scroll, the one frame loop, and moving around the page.
import Lenis from 'lenis';

const root = document.documentElement;
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isSmall = () => innerWidth < 1000;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private windows */ } },
};

/* ---------- motion can be switched off for good: no films, no scroll effects, no smooth scroll ---------- */
export const motion = { paused: reducedMotion || store.get('es27-motion') === 'off' };
export let lenis = motion.paused ? null : new Lenis({ lerp: 0.1, smoothWheel: true, syncTouch: false, anchors: false, autoRaf: false });
// js/home.js hears this: it takes the canvas away, or loads the page again with it
export function setPaused(on) {
  motion.paused = on; store.set('es27-motion', on ? 'off' : 'on');
  if (on) { lenis?.destroy(); lenis = null; }
  root.classList.toggle('is-paused', on);
  dispatchEvent(new CustomEvent('es27:motion'));
}
root.classList.toggle('is-paused', motion.paused);
// Test hook: ?debug exposes the scroller so positions can be set exactly
if (lenis && new URLSearchParams(location.search).has('debug')) window.__lenis = lenis;

/* ---------- frame loop: the next frame is booked first, and one failing layer cannot stop the rest ---------- */
const layers = new Set();
// fn(time, milliseconds since the last frame, where the page is). The page is asked where it is once a frame, before anything on it is changed: asking later makes the browser lay it out again
export function onFrame(fn) { layers.add(fn); return () => layers.delete(fn); }
let last = 0, y = 0, moved = true;
function loop(t) {
  requestAnimationFrame(loop);
  const dt = last ? t - last : 16.7; last = t;
  try { lenis?.raf(t); } catch (e) { console.error(e); }
  moved = true;
  for (const fn of layers) { if (moved) { y = scrollY; moved = false; } try { fn(t, dt, y); } catch (e) { layers.delete(fn); console.error(e); } }
}
requestAnimationFrame(loop);

// the last moment of the night's running order (js/gl/night.js)
export const LAST = 12.6;

/* ---------- where a link lands: its first line of content, clear of the bar ---------- */
export function landing(el) {
  if (!el || el.id === 'top') return 0;
  const top = (n) => n.getBoundingClientRect().top + scrollY, bar = isSmall() ? 0 : 72;
  const max = root.scrollHeight - innerHeight;
  let y;
  const night = root.classList.contains('gl') && !root.classList.contains('unlit');
  if (el.id === 'events') y = night ? top(el) : top(el.querySelector('.title')) - bar - 48;
  // with the night on, the section is one pinned picture: go to the moment the big screen says what E-Summit is
  else if (el.id === 'about') y = night ? top(el) + (el.offsetHeight - innerHeight) * (3.2 / LAST) : top(el.querySelector('.lead')) - innerHeight * 0.24;
  else if (el.id === 'venue') y = top(el) - (isSmall() ? 24 : 0);
  else if (el.matches('section')) y = top(el.querySelector('h2')) - bar - 48;
  else y = top(el) - bar - 24;
  return Math.round(clamp(y, 0, max));
}

const hooks = new Set();
export const onJump = (fn) => hooks.add(fn);         // called with the new position before a cut is uncovered
let trip = 0;
const settle = (el, focus) => {
  const f = focus?.() || el;
  if (!f) return;
  if (f === el && !f.matches('a, button, input, select, textarea')) f.setAttribute('tabindex', '-1');
  f.focus({ preventScroll: true });
};
export const jump = (y) => { moved = true; if (lenis) { lenis.resize(); lenis.scrollTo(y, { immediate: true, force: true }); } else scrollTo(0, y); };
const cut = (y) => { jump(y); hooks.forEach((fn) => fn(y)); };

// short trips glide; long ones are cut across the page by one straight edge. at: land on this part of it instead
export async function travel(el, { focus, at = el, instant = false } = {}) {
  const id = ++trip, y = landing(at), far = Math.abs(y - scrollY);
  if (!lenis || instant) { cut(y); settle(el, focus); return; }
  if (far <= innerHeight * 2.5) {
    await new Promise((r) => { lenis.scrollTo(y, { duration: 0.9, easing: (t) => 1 - Math.pow(1 - t, 4), force: true, onComplete: r }); setTimeout(r, 1000); });
    if (id === trip) settle(el, focus);
    return;
  }
  const plate = document.createElement('div');
  plate.className = 'plate';
  document.body.append(plate);
  const run = (from, to, ms, easing) => plate.animate([{ transform: `translateX(${from}%)` }, { transform: `translateX(${to}%)` }], { duration: ms, easing, fill: 'forwards' }).finished.catch(() => {});
  const dir = y > scrollY ? 1 : -1;
  await run(-110 * dir, 0, 200, 'cubic-bezier(.65,0,.35,1)');
  cut(landing(at));
  await new Promise((r) => { let n = 0; const t = setTimeout(r, 120); const f = () => (++n > 2 ? (clearTimeout(t), r()) : requestAnimationFrame(f)); requestAnimationFrame(f); });
  if (id === trip) settle(el, focus);
  await run(0, 110 * dir, 250, 'cubic-bezier(.16,1,.3,1)');
  plate.remove();
}
