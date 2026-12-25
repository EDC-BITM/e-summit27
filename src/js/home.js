import { reducedMotion, lenis, onFrame, travel, landing, jump, motion, onJump, isSmall } from './core.js';
import { initNav } from './nav.js';
import { initNight } from './night.js';
import { initRegister } from './register.js';
import { DAYS, SCHEDULE, eventById, minutes } from './data.js';

window.es27 = true;                                          // the page's own safety timer can stand down
const root = document.documentElement, $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const params = new URLSearchParams(location.search);
const nav = initNav();

/* ---------- text arrives once, as a block ---------- */
if (!motion.paused) {
  root.classList.add('rise');
  const io = new IntersectionObserver((list) => {
    for (const e of list) if (e.isIntersecting || e.boundingClientRect.top < 0) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.01 });
  $$('[data-rise], [data-logos]').forEach((el) => io.observe(el));
}

/* ---------- the reader's place ---------- */
// The page is longer with the canvas than without it. What is being read is the last landmark to have passed the upper
// part of the screen; where a picture is pinned, that is its whole section.
const MARKS = 'main > section, main > figure, main li:not(.panel li), main h2, main h3, main dl, main details, main .field, .arrive > div';
const PINNED = '.hero, .night, .days, .lull';
function place() {
  const spot = { at: 0, top: 0 };
  $$(MARKS).forEach((el, at) => {
    const r = el.getBoundingClientRect();
    if (r.height && r.top <= innerHeight * 0.4 && !el.parentElement.closest(PINNED)) Object.assign(spot, { at, top: r.top });
  });
  return spot;
}
function whereIs({ at, top }) {
  const el = $$(MARKS)[at];
  if (!el || el.matches('.hero')) return 0;
  const y = el.getBoundingClientRect().top + scrollY, h = el.offsetHeight;
  return Math.max(0, Math.round(root.classList.contains('gl') && el.matches(PINNED) && !(el.matches('.night') && root.classList.contains('unlit')) ? y + (h - innerHeight) / 2 : y - Math.max(top, -h * 0.6)));
}
// be there from the first frame, and hold while fonts settle
function hold(y) {
  history.scrollRestoration = 'manual';
  let on = true;
  const go = () => { const to = y(); if (Math.abs(to - scrollY) > 2) jump(to); };
  ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((t) => addEventListener(t, () => { on = false; }, { once: true, passive: true }));
  go();
  const t0 = performance.now(), stop = onFrame((t) => { if (!on || t - t0 > 2500) { stop(); return; } go(); });
}

/* ---------- the stage ---------- */
let stage = null, night = null;
const canvas = $('[data-stage]'), heroMeta = $('[data-hero-meta]'), panel = $('[data-reg]'), say = $('[data-say]'), cap = $('.lull__cap');
const slots = new Map($$('[data-stone-link]').map((a) => [a.dataset.stoneLink, a.parentElement]));
const seen = {
  hero(k) { heroMeta.style.opacity = k; heroMeta.style.visibility = k < 0.02 ? 'hidden' : ''; },
  day(n) { $$('[data-day]').forEach((li, i) => li.classList.toggle('is-on', i === n)); },
  landed(bits, ids) { ids.forEach((id, i) => slots.get(id)?.classList.toggle('is-landed', !!(bits & (1 << i)))); },
  panel(waiting) { panel.classList.toggle('is-waiting', waiting && !panel.contains(document.activeElement)); },
  ready() { root.classList.add('told'); },
  say(k) { if (root.classList.contains('nohall')) return; say.style.opacity = Math.max(k, 0.002); say.style.transform = `translateY(${(1 - k) * 14}px)`; },
  cap(k) { if (root.classList.contains('nohall')) return; cap.style.opacity = Math.max(k, 0.002); },
  // the hall cannot be drawn: its photographs stand on the page instead
  nohall() { const at = place(); root.classList.add('nohall'); say.removeAttribute('style'); cap.removeAttribute('style'); stage?.remeasure(); night?.measure(); if (scrollY > 4) jump(whereIs(at)); nav.measure(); },
  // the logo is built: the rest of the page may come in, and Skip intro hands its place to the first button
  open() { const skip = document.activeElement?.matches('[data-skip-film]'); root.classList.add('open'); heroMeta.inert = false; if (skip) $('[data-find-event]').focus({ preventScroll: true }); },
};
panel.addEventListener('focusin', () => panel.classList.remove('is-waiting'));

// leaving the canvas behind changes the page's length: keep the reader's place
function plain() {
  if (!root.classList.contains('gl')) return;
  const at = place();
  root.classList.remove('gl', 'live', 'told', 'early', 'handing', 'unlit', 'nohall'); say.removeAttribute('style'); cap.removeAttribute('style');
  heroMeta.removeAttribute('style'); heroMeta.inert = false; panel.classList.remove('is-waiting'); slots.forEach((li) => li.classList.add('is-landed'));
  if (scrollY > 4) jump(whereIs(at));
  nav.measure();
}
// While the canvas gets ready the hero stands as a picture (html.early). When the canvas shows the same view, the picture fades off it.
let sameSince = 0;
function handOver(t) {
  if (stage.film.city.tex) sameSince ||= t;
  if (!(sameSince && t - sameSince > 900) && scrollY < 3) return;
  root.classList.replace('early', 'handing');
  setTimeout(() => root.classList.remove('handing'), 700);
}
let frameOff = null;
const narrow = matchMedia('(max-width: 999px)');
// a tab opened in the background, or a folded pane, has no size at first: nothing can be measured until it does
const sized = () => innerWidth > 0 && innerHeight > 0;
const whenSized = () => new Promise((go) => { const look = () => { if (sized()) { removeEventListener('resize', look); go(true); } }; addEventListener('resize', look); });
// building the canvas keeps the browser busy for a good while: the garage and the date go up first, and they are up when the browser says so
const painted = () => new Promise((go) => {
  if (document.hidden) { go(); return; }
  const t = setTimeout(go, 1500), up = () => { clearTimeout(t); setTimeout(go, 0); };
  try { new PerformanceObserver((l, o) => { if (l.getEntriesByName('first-contentful-paint').length) { o.disconnect(); up(); } }).observe({ type: 'paint', buffered: true }); } catch { requestAnimationFrame(() => requestAnimationFrame(up)); }
});
// The browser makes a small drawing program the first time it meets a kind of shape, and the page stands still for it: up to a tenth of a second for the arrow in the bar.
// Kinds that would first turn up in the middle of a scroll are drawn here once, too faint to see, while nothing on the page is moving yet
function rehearse() {
  const box = document.createElement('div'); box.className = 'rehearse'; box.inert = true; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<a class="link">a</a><p class="seg"><input type="checkbox" checked><span>a</span></p><div class="campus"></div>'; 
  document.body.append(box); root.classList.add('rehearsing');
  setTimeout(() => { box.remove(); root.classList.remove('rehearsing'); }, 400);
}
async function boot() {
  if (!sized()) { await whenSized(); root.classList.toggle('touch', narrow.matches); if (!root.classList.contains('calm')) root.classList.remove('open', 'early'); nav.measure(); }
  const small = root.classList.contains('touch');
  // with the still hero up there is something to look at, so a slow line gets longer
  let gave = false; const giveUp = () => { if (!stage) { gave = true; plain(); } }, timer = [setTimeout(() => { if (!root.classList.contains('early')) giveUp(); }, 6000), setTimeout(giveUp, 25000)];
  try {
    const [{ createStage }] = await Promise.all([import('./gl/stage.js'), painted().then(rehearse)]);
    if (gave) return;
    const first = $('[data-hero-first] img');
    const s = await createStage(canvas, { small, intro: !root.classList.contains('open'), first: () => first.complete && first.naturalWidth > 0, seen });
    timer.forEach(clearTimeout);
    if (!s || gave || motion.paused) { s?.lose(); plain(); return; }
    stage = s; if (params.has('debug')) window.__stage = s;
    if (root.classList.contains('open')) s.skipOpening();     // somebody skipped it while it was loading
    night = initNight($('[data-night]'), { small, dark }); if (params.has('debug')) window.__night = night;
    let y0 = scrollY;
    frameOff = onFrame((t, dt, y) => {
      if (!sized()) return;
      s.veil(night.frame(t, dt, y)); s.frame(t, dt, y, (y - y0) / innerHeight / Math.max(0.008, dt / 1000) * 0.12); y0 = y;
      if (s.live && !root.classList.contains('live')) root.classList.add('live');
      if (s.live && root.classList.contains('early')) handOver(t);
    });
    s.finish().then(() => night?.load()).then(() => s.hall()).catch((e) => { console.error(e); lose(); });
  } catch (e) { timer.forEach(clearTimeout); console.error(e); plain(); }
}
function lose() { frameOff?.(); night?.lose(); night = null; stage?.lose(); stage = null; plain(); }
// the night cannot be drawn here: its words go back to standing on the page, and the rest of the canvas stays
function dark() {
  const at = place(); night = { frame: () => false, measure() {}, lose() {}, load() {}, point() {} };
  root.classList.add('unlit'); stage?.remeasure(); if (scrollY > 4) jump(whereIs(at)); nav.measure();
}
if (root.classList.contains('gl')) {
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lose(); });
  boot();
}
onJump((y) => stage?.snap(y));
addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; stage?.point(e.clientX / innerWidth, e.clientY / innerHeight); night?.point(e.clientX / innerWidth); }, { passive: true });
addEventListener('es27:skip', () => { heroMeta.inert = false; stage?.skipOpening(); });    // sent by the first script in the head
heroMeta.inert = root.classList.contains('gl') && !root.classList.contains('open');         // not there to be found before it is there to be seen
// pointing at an event wakes its stone
document.addEventListener('pointerover', (e) => { if (e.pointerType !== 'mouse') return; const at = e.target.closest?.('.flag, [data-stone-link]'); stage?.touch(at ? at.dataset.stoneLink || at.id : ''); }, { passive: true });

// Pause: the same page without the canvas. Play: load it again with the canvas, at the same place and without the opening.
const PLACE = 'es27-at';
addEventListener('es27:motion', async () => {
  if (!motion.paused) {
    try { sessionStorage.setItem(PLACE, JSON.stringify(place())); } catch { /* it starts from the top */ }
    history.replaceState(null, '', location.pathname + (params.has('debug') ? '?debug' : ''));
    location.reload(); return;
  }
  stage?.still(true); root.classList.remove('rise'); campus.classList.add('is-open');
  const pic = $('[data-hero-still] img'); pic.loading = 'eager';
  await Promise.race([pic.decode().catch(() => {}), new Promise((r) => setTimeout(r, 700))]);
  lose();
});

/* ---------- keep every measurement true when the page changes ---------- */
let w0 = innerWidth, h0 = innerHeight, tm = 0, reshaped = false;
function later() {
  clearTimeout(tm);
  tm = setTimeout(() => {
    if (!sized()) return;
    if (reshaped) { reshaped = false; root.classList.toggle('touch', narrow.matches); stage?.resize(narrow.matches); night?.measure(true); } else { stage?.remeasure(); night?.measure(); }
    nav.measure();
  }, 120);
}
addEventListener('resize', () => {
  // phones fire this whenever the address bar slides: only a real change of shape counts
  if (innerWidth === w0 && (root.classList.contains('touch') || innerHeight === h0)) return;
  w0 = innerWidth; h0 = innerHeight;
  reshaped = true; later();
});
new ResizeObserver(later).observe($('main'));
document.fonts?.ready.then(() => { if (sized()) stage?.remeasure(); nav.measure(); });

/* ---------- links inside the page ---------- */
const reg = initRegister($('[data-contact-form]'), { reach: (el) => jump(landing(el)), small: isSmall });
const role = $('[data-filter]');
function reveal(el) {
  // an event the filter has hidden comes back before we go to it
  if (el?.matches('[data-event]') && el.hidden) { $('input[value="all"]', role).checked = true; filter(); }
}
// what a link says about the form: ?event=b-plan, ?topic=press, ?topic=investor&event=capital-eleven, ?topic=other&about=access
const asked = (q) => Object.fromEntries(['event', 'topic', 'about'].map((k) => [k, q.get(k)]).filter(([, v]) => v));
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href]');
  if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button > 0) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || url.pathname !== location.pathname || !url.hash) return;
  const el = document.getElementById(decodeURIComponent(url.hash.slice(1)));
  if (!el) return;
  e.preventDefault();
  const q = asked(url.searchParams), skip = a.classList.contains('skip');
  if (q.event || q.topic) reg.pick(q);
  // the address stays shareable: ?event=b-plan#register
  history.pushState(null, '', location.pathname + (q.event || q.topic ? `?${new URLSearchParams(q)}` : '') + (el.id === 'top' ? '' : url.hash));
  reveal(el);
  let to = {};
  if (el.id === 'register' && !skip) to = reg.arrive();
  else if (a.hasAttribute('data-find-event')) to = { focus: $('[data-stone-link]') };
  else if (el.id === 'schedule' && today && isSmall() && a.closest('.hero')) to = { at: $(`#day-${today}`) };
  travel(el, { at: to.at || el, focus: () => to.focus, instant: skip });
});
addEventListener('popstate', () => { const el = document.getElementById(location.hash.slice(1) || 'top'); reveal(el); travel(el, { instant: true }); });

// arriving: back from a reload, or on a link to a part of the page
let back = null; try { back = JSON.parse(sessionStorage.getItem(PLACE)); sessionStorage.removeItem(PLACE); } catch { /* none */ }
if (back) hold(() => whereIs(back));
else if (location.hash.length > 1 || params.has('event') || params.has('topic')) {
  const el = document.getElementById(location.hash.slice(1) || 'register'), q = asked(params);
  const to = el?.id === 'register' && (q.event || q.topic) ? reg.arrive() : {};
  if (el) hold(() => landing(to.at || el));
  // after the browser's own jump to the address, which takes the focus away
  const land = () => setTimeout(() => { if (document.activeElement === document.body) to.focus?.focus({ preventScroll: true }); }, 60);
  if (document.readyState === 'complete') land(); else addEventListener('load', land);
}

/* ---------- events: who are you ---------- */
const HINTS = {
  all: 'Showing all nine events.',
  founders: 'Have a working product or MVP? Capital Eleven. Starting from an idea? B-Plan.',
  investors: 'Hear founders pitch at Capital Eleven on Saturday. Pitch to them at Reverse Shark Tank on Sunday.',
  students: 'UI/UX Arena and four competitions. If your team has a working product or MVP, look at Capital Eleven too.',
};
// for investors the two buttons say so, and open the form their way
const doors = $$('[data-register]').map((a) => ({ a, e: eventById(a.dataset.register), html: a.innerHTML, href: a.getAttribute('href') })).filter((d) => d.e.invest);
function filter() {
  const v = $('input:checked', role).value, inv = v === 'investors', on = [];
  for (const li of $$('[data-event]')) { const yes = v === 'all' || li.dataset.roles.split(' ').includes(v); li.hidden = !yes; if (yes) on.push(li.id); }
  $$('[data-list]').forEach((ol) => { ol.hidden = $(`#${ol.getAttribute('aria-labelledby')}`).hidden = !$('[data-event]:not([hidden])', ol); });
  doors.forEach(({ a, e, html, href }) => { a.innerHTML = inv ? `Take part as an investor<span class="sr-only"> at ${e.title}</span>` : html; a.setAttribute('href', inv ? `?topic=investor&event=${e.id}#register` : href); });
  slots.forEach((li, id) => li.classList.toggle('is-off', !on.includes(id)));
  $('[data-filter-hint]').textContent = HINTS[v];
  stage?.dim(on);
}
role.addEventListener('change', filter);
if ($('input:checked', role).value !== 'all') filter();

/* ---------- passing things on: an event to a friend, the facts to a newsroom ---------- */
const said = Object.assign(document.createElement('span'), { className: 'said' });
said.setAttribute('role', 'status');
async function copy(b, text, done) {
  said.textContent = ''; if (said.previousSibling !== b) b.after(said);
  let word = done; try { await navigator.clipboard.writeText(text); } catch { word = 'Copy did not work in this browser'; }
  setTimeout(() => { said.textContent = word; }, 60);
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-share]'), ev = b && eventById(b.dataset.share);
  if (!ev) return;
  const url = `${location.origin}/${ev.id}`, text = `${ev.title} at E-Summit ’27: ${DAYS[ev.day].date}, ${ev.time.replace(' – ', '–')}, ${ev.venue}, BIT Mesra, Ranchi.`;
  if (navigator.share) navigator.share({ title: `${ev.title}, E-Summit ’27`, text, url }).catch(() => {});
  else copy(b, `${text}\n${url}`, 'Link copied');
});
const facts = $('[data-facts]'), factsBtn = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn--line', innerHTML: 'Copy these facts<i aria-hidden="true" data-t="Copy these facts"></i>' });
facts.after(Object.assign(document.createElement('p'), { className: 'acts' })); facts.nextSibling.append(factsBtn);
factsBtn.addEventListener('click', () => copy(factsBtn, facts.textContent.replace(/\s+/g, ' ').trim(), 'Copied'));

/* ---------- during the weekend: what is on now ---------- */
// ?now=2027-03-06T11:30 stands in for the clock
const ist = () => params.get('now') || new Date(Date.now() + 198e5).toISOString();
let today = Object.keys(DAYS).find((d) => ist().startsWith(DAYS[d].iso));
function clock() {
  const t = ist(), m = +t.slice(11, 13) * 60 + +t.slice(14, 16);
  today = Object.keys(DAYS).find((d) => t.startsWith(DAYS[d].iso));
  for (const d in SCHEDULE) $$(`[aria-labelledby="day-${d}"] .slot`).forEach((li, i) => {
    const [a, b] = minutes(SCHEDULE[d][i].time), on = d === today && m >= a && m < b;
    if (on === li.classList.contains('is-now')) return;
    li.classList.toggle('is-now', on);
    if (on) $('.slot__time', li).insertAdjacentHTML('beforeend', ' <span class="slot__now" aria-hidden="true">Now</span>'); else $('.slot__now', li).remove();
  });
}
if (today) { clock(); setInterval(clock, 60000); }

/* ---------- the campus ---------- */
const campus = $('[data-campus]');
new IntersectionObserver(([e], io) => {
  if (!e.isIntersecting) return; io.disconnect();
  import('./campus.js').then((m) => {
    m.drawCampus(campus, { middle: isSmall() ? 0.42 : 0.62 });
    if (motion.paused) { campus.classList.add('is-open'); return; }
    new IntersectionObserver(([f], io2) => { if (f.isIntersecting) { io2.disconnect(); campus.classList.add('is-open'); } }, { threshold: 0.45 }).observe(campus);
  });
}, { rootMargin: '900px' }).observe(campus);

const dialog = $('[data-hall-dialog]'), way = $('[data-hall-way]'), wayHome = way.getAttribute('href');
let opener = null;
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-hall]');
  if (!b) return;
  opener = b;
  const m = await import('./campus.js'), venue = b.dataset.hall, place = m.placeFor(venue);
  $('[data-hall-title]').textContent = venue;
  $('[data-hall-note]').textContent = place ? place.about : `${venue} is not on our map yet. Every E-Summit hall is on the BIT Mesra campus.`;
  way.href = place ? m.walkTo(place) : wayHome; const to = $('[data-hall-to]'); to.textContent = `Directions to ${place ? place.short || place.name : 'BIT Mesra'}`; to.closest('.btn')?.querySelector('i')?.setAttribute('data-t', to.textContent);       // the button shows its words twice, see .btn in site.css
  dialog.showModal();
  m.drawCampus($('[data-hall-map]'), { focus: place ? place.id : '' });
  lenis?.stop();
});
dialog.addEventListener('close', () => { lenis?.start(); opener?.focus({ preventScroll: true }); });
dialog.addEventListener('click', (e) => { if (e.target === dialog || e.target.closest('[data-hall-close]')) dialog.close(); });

if (reducedMotion || !root.classList.contains('gl')) slots.forEach((li) => li.classList.add('is-landed'));
