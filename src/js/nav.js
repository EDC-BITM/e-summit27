// The bar: brand, the chapter you are in, and Register. Across the top on wide screens, along the
// bottom on small ones.
import { onFrame, setPaused, motion, reducedMotion, isSmall } from './core.js';

export function initNav() {
  const bar = document.querySelector('[data-bar]'), nav = bar.querySelector('[data-nav]');
  const btn = nav.querySelector('[data-nav-btn]'), name = nav.querySelector('[data-nav-name]'), sheet = nav.querySelector('[data-sheet]');
  const rows = [...sheet.querySelectorAll('[data-chapter]')], cta = nav.querySelector('[data-nav-cta]');
  const label = { ...Object.fromEntries(rows.map((a) => [a.dataset.chapter, a.textContent])), top: 'Menu' };
  const pause = document.querySelector('[data-hero-motion]');

  /* ---------- where are we ---------- */
  let marks = [], open = [], here = '', solid = null;
  const measure = () => {
    const y = (el) => el.getBoundingClientRect().top + scrollY;
    marks = rows.map((a) => a.dataset.chapter).map((id) => ({ id, y: id === 'top' ? -1e9 : y(id === 'schedule' ? document.querySelector('.days') : document.getElementById(id)) })).sort((a, b) => a.y - b.y);
    // stretches where the picture fills the screen: the bar steps back until something reaches it
    const gl = document.documentElement.classList.contains('gl'), until = { '.night': '#events-title', '.end': '.end__date' };
    open = ['.hero', '.lull--2', '.lull--3', '.night', '.days', '.end'].map((n) => {
      const el = document.querySelector(n), a = y(el);
      return [a, until[n] ? y(document.querySelector(until[n])) - 44 : /lull|days/.test(n) && gl ? a + el.offsetHeight - innerHeight + 24 : a + el.offsetHeight];
    });
  };
  const update = (at = scrollY) => {
    const y = at + innerHeight * 0.45, top = at + 36;
    let id = 'top'; for (const m of marks) if (m.y <= y) id = m.id;
    if (id !== here) {
      here = id; name.textContent = label[id];
      rows.forEach((a) => { if (a.dataset.chapter === id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
      cta.hidden = id === 'register';
    }
    pause.classList.toggle('is-gone', at > innerHeight * 0.16);      // it leaves with the date and the buttons
    const pic = isSmall() ? at < innerHeight * 0.5 : open.some(([a, b]) => top >= a && top < b);
    const s = !pic || !sheet.hidden; if (s !== solid) bar.classList.toggle('is-solid', solid = s);
  };
  let y0 = -1; onFrame((t, dt, y) => { if (y !== y0) { y0 = y; update(y); } });

  /* ---------- the chapter list ---------- */
  let timer;
  const show = (on, back = false) => {
    if (on === !sheet.hidden && !timer) return;
    clearTimeout(timer); timer = 0;
    btn.setAttribute('aria-expanded', String(on));
    if (on) { sheet.hidden = false; void sheet.offsetWidth; sheet.classList.add('is-open'); }
    else { sheet.classList.remove('is-open'); timer = setTimeout(() => { sheet.hidden = true; timer = 0; update(); }, 180); if (back) btn.focus(); }
    update();
  };
  btn.addEventListener('click', () => show(btn.getAttribute('aria-expanded') !== 'true'));
  sheet.addEventListener('click', (e) => { if (e.target.closest('a')) show(false); });
  addEventListener('pointerdown', (e) => { if (!nav.contains(e.target)) show(false); });
  nav.addEventListener('focusout', (e) => { if (e.relatedTarget && !nav.contains(e.relatedTarget)) show(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') show(false, true); });

  /* ---------- pause: one setting, on the hero and in the list ---------- */
  const row = sheet.querySelector('[data-motion-toggle]');
  const paint = () => { const t = motion.paused ? 'Play motion' : 'Pause motion'; pause.setAttribute('aria-label', t); row.querySelector('[data-motion-name]').textContent = t; };
  if (reducedMotion) { row.hidden = true; sheet.querySelector('[data-motion-note]').hidden = true; }
  else { pause.hidden = false; for (const b of [pause, row]) b.addEventListener('click', () => { setPaused(!motion.paused); paint(); }); }
  paint();

  /* ---------- the bottom bar makes room for the keyboard ---------- */
  const typing = (el) => el?.matches?.('input:not([type="radio"]), select, textarea');
  addEventListener('focusin', (e) => bar.classList.toggle('is-typing', !!typing(e.target)));
  addEventListener('focusout', () => bar.classList.remove('is-typing'));

  measure(); update();
  return { measure() { measure(); update(); }, get here() { return here; } };
}
