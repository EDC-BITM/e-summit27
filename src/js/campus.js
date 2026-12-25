// The campus map: two drawings of the same ground, one in shade and one lit. The base is drawn
// from OpenStreetMap (tools/map.mjs). A hall is pinned only where the open map names its building.
import { esc } from './data.js';
import SHAPES from './campus-shapes.js';

const BOX = { x: -500, y: 120, w: 1600, h: 870 };       // the part of the map the drawings show
export const PLACES = [
  { id: 'gp-birla', name: 'GP Birla Auditorium', at: [373.4, 300.1], match: ['GP Birla Auditorium'], about: 'The campus auditorium, on the north side. It shares the closing evening with CAT Hall.' },
  { id: 'lower-lawn', name: 'Lower Lawn', at: [372.4, 606.2], match: ['Lower Lawn'], about: 'Between Hostel 3 and Hostel 4, just north of the Upper Lawn.' },
  { id: 'upper-lawn', name: 'Upper Lawn', at: [393, 672.1], match: ['Upper Lawn'], about: 'Beside Hostel 1 and Hostel 2.' },
  { id: 'lh12', name: 'Lecture Halls 1 and 2', short: 'LH1 and LH2', at: [402.6, 786.2], match: ['LH1', 'LH2'], about: 'One building holds both halls, in the academic block near the Inner Canteen.' },
];
// walking directions to the pin itself: the drawing's own scale, turned back into degrees (tools/gen-campus-map.mjs)
export const walkTo = ({ at: [x, y] }) => `https://www.google.com/maps/dir/?api=1&destination=${(23.4295 - y * 0.025 * Math.cos((23.417 * Math.PI) / 180) / 1000).toFixed(5)},${(85.4295 + x / 40000).toFixed(5)}&travelmode=walking`;
export const placeFor = (venue) => PLACES.find((p) => p.match.some((m) => String(venue || '').includes(m)));

const img = (n, cls) => `<img class="smap__layer ${cls}" src="/assets/map/${n}.svg" alt="" width="${BOX.w}" height="${BOX.h}" decoding="async">`;
const lights = (list) => `<svg class="smap__layer smap__layer--lit smap__places" viewBox="${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}">${list.map((p) => `<path d="${SHAPES[p.id]}"/>`).join('')}</svg>`;
const RIVER = [692, 357, -75];                          // a straight reach of it, and which way it runs
const CLOSER = { lh12: 5 };                             // a small building needs a closer look

// focus: a place to look at closely; otherwise the whole campus, middle: where its centre line sits (0..1)
export function drawCampus(host, { focus = null, middle = 0.61 } = {}) {
  const near = focus ? PLACES.find((p) => p.id === focus) : null, show = focus === null ? PLACES : near ? [near] : [];
  host.classList.add('smap');
  host.innerHTML = img('dim', 'smap__layer--dim') + img('lit', 'smap__layer--lit') + lights(show) + (near ? '' : `<span class="smap__river" data-at="${RIVER.slice(0, 2)}" style="rotate:${RIVER[2]}deg">River</span>`) +
    show.map((p) => `<span class="smap__pin" data-at="${p.at}"><i></i><b>${esc(p.short || p.name)}</b></span>`).join('');
  const place = () => {
    const W = host.clientWidth, H = host.clientHeight; if (!W) return;
    const s = Math.max(W / BOX.w, H / BOX.h) * (near ? CLOSER[near.id] || 1.9 : 1), w = BOX.w * s, h = BOX.h * s;
    const at = near ? near.at : [400, BOX.y + BOX.h / 2], cx = (at[0] - BOX.x) * s, cy = (at[1] - BOX.y) * s;
    const x = Math.min(0, Math.max(W - w, W * (near ? 0.45 : middle) - cx)), y = Math.min(0, Math.max(H - h, H / 2 - cy));
    for (const el of host.querySelectorAll('.smap__layer')) Object.assign(el.style, { width: `${w}px`, height: `${h}px`, left: `${x}px`, top: `${y}px` });
    for (const el of host.querySelectorAll('[data-at]')) { const [a, b] = el.dataset.at.split(',').map(Number); el.style.left = `${x + (a - BOX.x) * s}px`; el.style.top = `${y + (b - BOX.y) * s}px`; }
    const g = PLACES[0].at;
    host.style.setProperty('--ox', `${(g[0] - BOX.x) * s}px`); host.style.setProperty('--oy', `${(g[1] - BOX.y) * s}px`);
  };
  place();
  host._ro?.disconnect(); (host._ro = new ResizeObserver(place)).observe(host);
  if (near || focus !== null) host.classList.add('is-open');
}
