// Shared markup, rendered at build time: the head, the bar, the footer and every list that
// comes from src/js/data.js.
import { readFileSync } from 'node:fs';

// data.js is a browser module in a package without "type": "module", so load its text as ESM
const dataSrc = readFileSync(new URL('../src/js/data.js', import.meta.url), 'utf8');
export const DATA = await import('data:text/javascript;base64,' + Buffer.from(dataSrc).toString('base64'));
const { EVENTS, SCHEDULE, DAYS, PARTNERS, esc, minutes, calendarUrl } = DATA;

export const SITE = {
  // the site's own address, used by search engines and link previews. For another domain set SITE_URL, or change it here
  url: (process.env.SITE_URL || 'https://esummit27-bitmesra.vercel.app').replace(/\/+$/, ''),
  email: 'team.edc@bitmesra.ac.in',
  linkedin: 'https://www.linkedin.com/company/edcbitmesra',
  instagram: 'https://www.instagram.com/edcbitmesra',
};

export const CHAPTERS = [
  ['about', 'About'], ['events', 'Events'], ['schedule', 'Schedule'], ['speakers', 'Speakers'],
  ['brands', 'Partners'], ['venue', 'Venue'], ['register', 'Register'], ['faq', 'Questions'],
];

const ICONS = `<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="192x192" href="/assets/img/icon-192.png">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">`;

// The first script, before anything is drawn. It chooses the animated page (html.gl) or the still one, and while the
// opening runs it ends it for whoever wants that: Skip intro, Escape, or a scroll past the first few pixels. A slow line
// ends it as well: at once if the clip cannot be here within 2.5 s, even at two and a half times the speed it has been coming in at, or then if it is not.
// If the film has arrived, the graphics card is what we wait for, and it gets its time.
// It also sends for what the opening needs, before any other script is here to ask: the first clip (es27clip, taken up by gl/film.js),
// the logo's picture (es27art, gl/stage.js) and the files that draw. A clip nobody will see any more is given up half way.
// (Written into the page on one line, so no comments inside.)
// html.open: the page is in. html.early: until the canvas is ready the hero stands as a picture (js/home.js hands over).
// html.calm: there was never going to be an opening.
function first(d, w, film, art, draw) {
  d.classList.add('js');
  try {
    var kept = function (where, k) { try { return w[where].getItem(k); } catch (e) { return null; } };
    if (matchMedia('(max-width: 999px)').matches) d.classList.add('touch');
    if (!('WebGL2RenderingContext' in w) || matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]still\b/.test(location.search) || kept('localStorage', 'es27-motion') === 'off') return;
    d.classList.add('gl');
    draw.forEach(function (f) { var l = document.createElement('link'); l.rel = 'modulepreload'; l.href = f; document.head.appendChild(l); });
    w.es27art = fetch(art).catch(function () { return null; });
    var line = navigator.connection || {}, clip = w.es27clip = { have: 0, all: 0 }, stop = new AbortController();
    var end = w.es27skip = function (key) {
      if (d.classList.contains('open')) return;
      var at = document.activeElement, go = document.querySelector('[data-find-event]');
      d.classList.add('open'); if (!d.classList.contains('live')) d.classList.add('early');
      if (!clip.here) stop.abort();
      w.dispatchEvent(new Event('es27:skip'));
      if (go && at && (at.hasAttribute('data-skip-film') || (key && at === document.body))) go.focus({ preventScroll: true });
    };
    setTimeout(function () { if (!w.es27) d.classList.remove('gl', 'early'); }, 15000);
    if (location.hash || /[?&](event|topic)=/.test(location.search) || kept('sessionStorage', 'es27-at') || line.saveData || /2g|3g/.test(line.effectiveType)) { d.classList.add('calm'); return end(); }
    addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-skip-film]')) end(); });
    addEventListener('keydown', function (e) { if (e.key === 'Escape') end(true); });
    var past = function () { if (d.classList.contains('open')) removeEventListener('scroll', past); else if (scrollY > 28) end(); };
    addEventListener('scroll', past, { passive: true });
    var send = function () {
      if (clip.url || !innerWidth || !innerHeight || d.classList.contains('open')) return;
      clip.url = film + (innerWidth / innerHeight > 0.8 ? '' : '-tall') + '.mp4'; clip.sent = performance.now();
      clip.got = fetch(clip.url, { signal: stop.signal, priority: 'low' }).then(function (r) {
        if (!r.ok) throw new Error(r.status);
        clip.all = +r.headers.get('content-length') || 0;
        var read = r.body.getReader(), bits = [];
        return read.read().then(function on(x) {
          if (x.done) { clip.here = true; return new Blob(bits, { type: 'video/mp4' }); }
          clip.at = clip.at || performance.now(); clip.have += x.value.length; bits.push(x.value); return read.read().then(on);
        });
      });
      clip.got.catch(function () {});
    };
    send(); addEventListener('resize', send);
    var look = function () {
      if (clip.here || d.classList.contains('open')) return;
      var now = performance.now(), left = Math.max(drawn, clip.sent || now) + 2500 - now;
      if (clip.at) { seen.push([now, clip.have]); if (seen.length > 6) seen.shift(); }
      var a = seen[0], v = a ? Math.max(clip.have / (now - clip.at), (clip.have - a[1]) / (now - a[0] || 1)) : 0;
      if (left < 0 || (seen.length > 5 && (clip.all - clip.have) / v / 2.5 > left)) end(); else setTimeout(look, 100);
    }, drawn = 0, seen = [];
    requestAnimationFrame(function () { drawn = performance.now(); look(); });
  } catch (e) {}
}

// style: the whole stylesheet, so that the page can be drawn the moment it arrives. code: the script files (build.mjs)
// what previews and search engines read comes before the styles: some of them stop reading early
export function head({ title, description, share = title, style, code }) {
  return `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${title}</title>
<meta name="description" content="${description}">
<meta name="theme-color" content="#070405">
<meta name="color-scheme" content="dark">
<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
<link rel="canonical" href="${SITE.url}/">
<link rel="alternate" type="text/plain" href="/llms.txt" title="E-Summit ’27 in plain text">
<meta property="og:type" content="website">
<meta property="og:site_name" content="E-Summit ’27, BIT Mesra">
<meta property="og:locale" content="en_IN">
<meta property="og:title" content="${share}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${SITE.url}/">
<meta property="og:image" content="${SITE.url}/assets/share/og.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The E-Summit ’27 logo over a city of crystal towers, with founders at work in a garage. 5–7 March 2027, BIT Mesra, Ranchi.">
<meta name="twitter:card" content="summary_large_image">
${ICONS}
<link rel="preload" href="/assets/hero/logo.svg" as="image" type="image/svg+xml" fetchpriority="high">
<link rel="preload" href="/assets/film/idea-tall.webp" as="image" type="image/webp" media="(max-aspect-ratio: 4/5)" fetchpriority="high">
<link rel="preload" href="/assets/film/idea.webp" as="image" type="image/webp" media="not all and (max-aspect-ratio: 4/5)" fetchpriority="high">
<link rel="preload" href="/assets/fonts/stack-notch.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/stack-text.woff2" as="font" type="font/woff2" crossorigin>
${code.now.map((f) => `<link rel="modulepreload" href="${f}">`).join('\n')}
<script>(${String(first).replace(/\n\s*/g, ' ')})(document.documentElement, window, '/assets/film/idea', '/assets/hero/logo-2400.webp', ${JSON.stringify(code.draw)});</script>
<style>${style}</style>`;
}

// a page that is not there: nothing for search engines to keep
export const headLost = () => `<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Page not found, E-Summit ’27</title>
<meta name="robots" content="noindex">
<meta name="theme-color" content="#070405">
<meta name="color-scheme" content="dark">
${ICONS}
<link rel="stylesheet" href="/css/site.css">`;

const CARET = '<svg class="nav__caret" width="12" height="8" viewBox="0 0 12 8" aria-hidden="true"><path d="m1 1.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="square"/></svg>';
// two bars while things move, a triangle once they are paused
const MOTION = '<svg class="motion__icon" width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path class="motion__pause" d="M3.5 2h3v12h-3zM9.5 2h3v12h-3z" fill="currentColor"/><path class="motion__play" d="m4 2 9.5 6L4 14z" fill="currentColor"/></svg>';

// One bar: across the top on wide screens, along the bottom on small ones (js/nav.js)
export function header() {
  const rows = [['top', 'Top of the page'], ...CHAPTERS].map(([id, name]) => `<li><a class="sheet__row" href="#${id}" data-chapter="${id}">${name}</a></li>`).join('');
  return `<a class="skip" href="#main">Skip to content</a>
<a class="skip skip--2" href="#register">Skip to registration</a>
<button class="btn btn--line motion" type="button" aria-label="Pause motion" data-motion-toggle data-hero-motion hidden>${MOTION}</button>
<header class="bar" data-bar>
  <a class="brand" href="#top">
    <img src="/assets/img/edc-globe-96.webp" width="40" height="40" alt="">
    <span class="brand__name">Entrepreneurship <br>Development Cell <span class="brand__of">BIT Mesra</span><span class="sr-only">, back to the top</span></span>
  </a>
  <nav class="nav" data-nav aria-label="Chapters">
    <button class="nav__btn" type="button" aria-expanded="false" aria-controls="chapters" data-nav-btn><span class="sr-only">Chapters. Now at: </span><span data-nav-name>Top of the page</span>${CARET}</button>
    <a class="btn btn--main btn--small" href="#register" data-nav-cta>Register</a>
    <div class="sheet" id="chapters" data-sheet hidden>
      <ul>${rows}</ul>
      <button class="sheet__motion" type="button" aria-describedby="motion-note" data-motion-toggle>${MOTION}<span data-motion-name>Pause motion</span></button>
      <p class="sheet__note" id="motion-note" data-motion-note>Stops films and scroll effects</p>
    </div>
  </nav>
</header>`;
}

export function footer() {
  const links = [...CHAPTERS.map(([id, name]) => [`#${id}`, name]), ['#contact', 'Contact'], ['?topic=press#register', 'Press']].map(([to, name]) => `<li><a href="${to}">${name}</a></li>`).join('');
  return `<footer class="foot">
  <div class="wrap foot__in">
    <div class="foot__org">
      <img src="/assets/img/edc-globe-96.webp" width="48" height="48" alt="" loading="lazy">
      <p><strong>Entrepreneurship Development Cell</strong><br><a class="link" href="https://bitmesra.ac.in/" rel="noopener" target="_blank">Birla Institute of Technology, Mesra</a><br>Ranchi, Jharkhand 835215</p>
    </div>
    <nav aria-label="Footer"><ul class="foot__links">${links}</ul></nav>
    <ul class="foot__links foot__links--out">
      <li><a href="${SITE.instagram}" rel="noopener" target="_blank">Instagram</a></li>
      <li><a href="${SITE.linkedin}" rel="noopener" target="_blank">LinkedIn</a></li>
      <li><a href="mailto:${SITE.email}">${SITE.email}</a></li>
    </ul>
    <p class="foot__credit">Photographs from E-Summit ’26 and Innovate-a-thon 3.0 by the Photographic Society, BIT&nbsp;Mesra.</p>
  </div>
</footer>`;
}

/* ---------- lists ---------- */
const dash = (t) => String(t).replace(/\s*–\s*/, '–');
// a hall name opens the campus map (js/home.js)
export const hall = (venue) => `<button type="button" class="hall" data-hall="${esc(venue)}">${esc(venue)}<span class="sr-only"> (show on the campus map)</span></button>`;
const still = (id) => `<img class="still" src="/assets/stones/${id}.webp" width="320" height="320" alt="" loading="lazy" decoding="async">`;
const when = (e) => `<time datetime="${DAYS[e.day].iso}">${DAYS[e.day].short}</time>, <span class="nw">${esc(dash(e.time))}</span>`;
const register = (e) => `<a class="btn btn--line" href="?event=${e.id}#register" data-register="${e.id}">${e.apply ? 'Apply to pitch' : 'Register'}<span class="sr-only"> ${e.apply ? 'at' : 'for'} ${esc(e.title)}</span></a>`;
const times = (e) => { const c = clashLine(e); return `<p class="meta">${when(e)}, ${hall(e.venue)}</p>${c ? `<p class="clash">${esc(c)}</p>` : ''}`; };
const acts = (e, cls = 'acts') => `<p class="${cls}">${register(e)}${cal(e)}<button class="link share" type="button" data-share="${e.id}">Share<span class="sr-only"> ${esc(e.title)}</span></button></p>`;
const cal = (e) => `<a class="link" href="${esc(calendarUrl(e.title, e.day, e.time, e.venue))}" target="_blank" rel="noopener">Add to calendar<span class="sr-only">: ${esc(e.title)} (opens Google Calendar)</span></a>`;

// the nine stones, each a link to its event
export function stonesRow() {
  return `<ul class="nine" data-nine>${EVENTS.map((e) => `<li><a href="#${e.id}" data-stone-link="${e.id}"><span class="nine__stone" data-slot="${e.id}"><span class="nine__rise">${still(e.id)}<img class="gold" src="/assets/stones/gold/${e.id}.webp" width="320" height="320" alt="" loading="lazy" decoding="async"></span></span><span class="nine__name">${esc(e.title)}</span></a></li>`).join('')}</ul>`;
}
export function flagshipList() {
  return EVENTS.filter((e) => e.flagship).map((e) => `<li class="flag" id="${e.id}" data-event data-roles="${e.roles.join(' ')}">
            <h4 class="flag__title">${esc(e.title)}</h4>
            <div class="flag__top">${times(e)}<span class="flag__stone" data-slot="${e.id}">${still(e.id)}</span></div>
            <p class="flag__desc">${esc(e.desc)}</p>
            <p class="flag__detail">${esc(e.detail)}</p>${e.see ? `
            <p class="flag__more"><a class="link" href="#${e.see.id}">${esc(e.see.text)}</a></p>` : ''}${e.open ? `
            <p class="flag__more">${esc(e.open)}</p>` : ''}
            ${acts(e)}
          </li>`).join('\n          ');
}
export function otherList() {
  return EVENTS.filter((e) => !e.flagship).sort((a, b) => a.day - b.day || minutes(a.time)[0] - minutes(b.time)[0]).map((e) => `<li class="row" id="${e.id}" data-event data-roles="${e.roles.join(' ')}">
            <img class="row__stone" src="/assets/stones/${e.id}.webp" width="320" height="320" alt="" loading="lazy" decoding="async">
            <div class="row__main"><h4 class="row__title">${esc(e.title)}</h4><div class="row__top">${times(e)}</div><p class="row__desc">${esc(e.desc)}</p></div>
            ${acts(e, 'acts acts--row')}
          </li>`).join('\n          ');
}

/* the timetable: one ordered list a day, in start order; wide screens place it on an hour grid */
const T0 = 600, STEP = 5; // 10:00 AM, five-minute rows
function lanes(rows) {
  const it = rows.map((r) => ({ r, a: minutes(r.time)[0], b: minutes(r.time)[1] }));
  let group = [], end = -1;
  const close = () => { const n = Math.max(...group.map((g) => g.lane + 1)); group.forEach((g) => { g.of = n; }); group = []; };
  for (const g of it) {
    if (group.length && g.a >= end) close();
    const used = group.filter((o) => o.b > g.a).map((o) => o.lane);
    g.lane = 0; while (used.includes(g.lane)) g.lane++;
    group.push(g); end = Math.max(...group.map((o) => o.b));
  }
  if (group.length) close();
  return it;
}
// what else runs while this runs
function during(day, r) {
  const [a0, a1] = minutes(r.time);
  return SCHEDULE[day].filter((o) => o !== r).filter((o) => { const [b0, b1] = minutes(o.time); return a0 < b1 && b0 < a1; });
}
const clash = (day, r) => during(day, r).map((o) => `${o.title}, ${dash(o.time)}, ${o.venue}`);
// the same, as a line for an event's own entry: "Same time as Fault Lines. Overlaps Capital Eleven, 11 AM to 1 PM."
function clashLine(e) {
  const r = SCHEDULE[e.day].find((o) => o.id === e.id), [a0, a1] = minutes(r.time), same = [], part = {};
  const clock = (m) => `${((Math.floor(m / 60) + 11) % 12) + 1}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''} ${m < 720 ? 'AM' : 'PM'}`;
  for (const o of during(e.day, r)) {
    const [b0, b1] = minutes(o.time), name = o.kind === 'Keynote' ? 'the keynote' : o.title;
    if (a0 === b0 && a1 === b1) same.push(name); else (part[`${clock(Math.max(a0, b0))} to ${clock(Math.min(a1, b1))}`] ||= []).push(name);
  }
  const all = (l) => l.join(', ').replace(/, ([^,]*)$/, ' and $1');
  return [same.length && `Same time as ${all(same)}.`, ...Object.entries(part).map(([t, l]) => `Overlaps ${all(l)}, ${t}.`)].filter(Boolean).join(' ');
}
export function timetable() {
  const hours = Array.from({ length: 10 }, (_, i) => 10 + i);
  const axis = `<div class="tt__axis" aria-hidden="true">${hours.map((h) => `<span style="grid-row:${((h * 60 - T0) / STEP) + 1}">${((h + 11) % 12) + 1} ${h < 12 ? 'AM' : 'PM'}</span>`).join('')}</div>`;
  const days = Object.entries(SCHEDULE).map(([d, rows]) => `<section class="tt__day" aria-labelledby="day-${d}">
            <h3 class="tt__date" id="day-${d}"><time datetime="${DAYS[d].iso}">${DAYS[d].date}</time></h3>
            <ol class="tt__list">
              ${lanes(rows).map(({ r, a, b, lane, of }) => {
                const open = r.kind === 'Opening', c = r.id ? clash(d, r) : [], span = 6 / of;
                const place = `grid-row:${(a - T0) / STEP + 1}/${open ? 'span 1' : (b - T0) / STEP + 1};grid-column:${lane * span + 1}/span ${span}`;
                const flag = EVENTS.find((e) => e.id === r.id)?.flagship;
                return `<li class="slot${r.id ? ' slot--event' : ''}${flag ? ' slot--flag' : ''}${open ? ' slot--line' : ''}" style="${place}"><p class="slot__time"><span class="nw">${esc(dash(r.time).replaceAll(':00 ', ' ')).replace('–', '–</span><wbr><span class="nw">')}</span>${flag ? ' <span class="slot__flag">Flagship</span>' : ''}</p><p class="slot__title">${r.id ? `<a href="#${r.id}">${esc(r.title)}</a>` : esc(r.title)}</p>${hall(r.venue)}${c.length ? `<p class="sr-only">At the same time: ${esc(c.join('; '))}.</p>` : ''}</li>`;
              }).join('\n              ')}
            </ol>
          </section>`).join('\n          ');
  const jump = Object.entries(DAYS).map(([d, { short }]) => `<a class="btn btn--line" href="#day-${d}">${short.replace(/ \w+$/, '<span class="sr-only">$&</span>')}</a>`).join('');
  return `<nav class="tt__jump" aria-label="Go to a day">${jump}</nav>
      <div class="tt">${axis}${days}</div>`;
}
const SYMBOLS = ['unstop'];          // logos that do not spell the name: it is printed under them
export function partners() {
  return `<ul class="logos" data-logos>${PARTNERS.map(([f, n, s], i) => `<li style="--s:${s};--i:${(i % 6) + Math.floor(i / 6)}"><img src="/assets/sponsors-mono/${f}.webp" alt="${SYMBOLS.includes(f) ? '' : esc(n)}" width="320" height="160" loading="lazy" decoding="async">${SYMBOLS.includes(f) ? `<span>${esc(n)}</span>` : ''}</li>`).join('')}</ul>`;
}
