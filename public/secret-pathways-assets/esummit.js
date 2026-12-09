/* =====================================================================
   KAGE — a live Kyoto mountain temple, after dark.
   Everything on this page is generated at runtime: no photographs,
   no video, no external assets beyond three.js and two subset fonts.
   ===================================================================== */
(function () {
'use strict';

/* ------------------------------------------------------------ 0 · basics */
const Q      = new URLSearchParams(location.search);
const qs     = (k, d) => { const v = Q.get(k); return v === null ? d : v; };
const qn     = (k, d) => { const v = Q.get(k); return v === null ? d : parseFloat(v); };
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const COARSE = matchMedia('(hover: none)').matches;

const clamp  = (v, a, b) => v < a ? a : (v > b ? b : v);
const sat    = v => clamp(v, 0, 1);
const lerp   = (a, b, t) => a + (b - a) * t;
const smooth = (e0, e1, x) => { const t = sat((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
const easeOut= t => 1 - Math.pow(1 - t, 3);
const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const TAU    = Math.PI * 2;
/* frame-rate independent damping */
const damp   = (cur, to, rate, dt) => lerp(cur, to, 1 - Math.exp(-rate * dt));

function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
/* classic 2-D gradient noise */
function noise2D(seed) {
  const rnd = mulberry32(seed), p = new Uint8Array(256), perm = new Uint8Array(512);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = (rnd() * (i + 1)) | 0, t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
  const G = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
  const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
  return function (x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const X = xi & 255, Y = yi & 255, xf = x - xi, yf = y - yi;
    const u = fade(xf), v = fade(yf);
    const g = (h, dx, dy) => { const q = G[h & 7]; return q[0] * dx + q[1] * dy; };
    const aa = perm[perm[X] + Y], ab = perm[perm[X] + Y + 1];
    const ba = perm[perm[X + 1] + Y], bb = perm[perm[X + 1] + Y + 1];
    return lerp(lerp(g(aa, xf, yf), g(ba, xf - 1, yf), u),
                lerp(g(ab, xf, yf - 1), g(bb, xf - 1, yf - 1), u), v);
  };
}
function fbm(n, x, y, oct, lac, gain) {
  let a = .5, f = 1, s = 0, m = 0;
  for (let i = 0; i < (oct || 4); i++) { s += a * n(x * f, y * f); m += a; a *= (gain || .5); f *= (lac || 2); }
  return s / m;                                    /* −1 … 1 */
}

/* ------------------------------------------------------------ 1 · canvas */
function cvs(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const hex = (r, g, b) => 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';

/* stacked, up-scaled value noise — 30× faster than a per-pixel fbm and
   indistinguishable once it is multiplied under a dark base colour */
function fbmCanvas(W, H, seed, octaves, baseCells, contrast) {
  const out = cvs(W, H), o = out.getContext('2d');
  o.fillStyle = '#808080'; o.fillRect(0, 0, W, H);
  let cells = baseCells || 3, alpha = 1;
  for (let i = 0; i < (octaves || 5); i++) {
    const n = cvs(cells, cells), nx = n.getContext('2d');
    const im = nx.createImageData(cells, cells), d = im.data, r = mulberry32(seed + i * 977);
    for (let k = 0; k < cells * cells; k++) {
      const v = 128 + (r() - .5) * 255 * (contrast || 1);
      d[k * 4] = d[k * 4 + 1] = d[k * 4 + 2] = clamp(v, 0, 255); d[k * 4 + 3] = 255;
    }
    nx.putImageData(im, 0, 0);
    o.globalAlpha = alpha;
    o.globalCompositeOperation = i === 0 ? 'source-over' : 'overlay';
    o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high';
    o.drawImage(n, 0, 0, W, H);
    cells *= 2; alpha *= .62;
  }
  o.globalAlpha = 1; o.globalCompositeOperation = 'source-over';
  return out;
}

/* height → tangent-space normal map (blur first, then Sobel) */
function normalFromHeight(hc, strength) {
  const W = hc.width, H = hc.height;
  const b = cvs(W, H), bx = b.getContext('2d');
  bx.filter = 'blur(1.1px)'; bx.drawImage(hc, 0, 0); bx.filter = 'none';
  const src = bx.getImageData(0, 0, W, H).data;
  const out = cvs(W, H), ox = out.getContext('2d');
  const im = ox.createImageData(W, H), d = im.data;
  const at = (x, y) => src[(((y + H) % H) * W + ((x + W) % W)) * 4] / 255;
  const s = strength || 2.4;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const gx = (at(x + 1, y) - at(x - 1, y)) * s;
    const gy = (at(x, y + 1) - at(x, y - 1)) * s;
    let nx = -gx, ny = gy, nz = 1;
    const il = 1 / Math.hypot(nx, ny, nz);
    const i = (y * W + x) * 4;
    d[i]     = (nx * il * .5 + .5) * 255;
    d[i + 1] = (ny * il * .5 + .5) * 255;
    d[i + 2] = (nz * il * .5 + .5) * 255;
    d[i + 3] = 255;
  }
  ox.putImageData(im, 0, 0);
  return out;
}

/* ------------------------------------------------------- 2 · surfaces */
/* long, wet, board-formed concrete — the sanctuary walls */
function texWall() {
  const W = 1024, H = 1024;
  const c = cvs(W, H), x = c.getContext('2d');
  x.fillStyle = '#10161a'; x.fillRect(0, 0, W, H);

  /* mottling */
  x.globalCompositeOperation = 'overlay'; x.globalAlpha = .82;
  x.drawImage(fbmCanvas(W, H, 41, 6, 3, 1), 0, 0);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';

  /* board-form seams every sixth */
  const rnd = mulberry32(7);
  for (let i = 1; i < 6; i++) {
    const y = (H / 6) * i;
    x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, y - 1.5, W, 3);
    x.fillStyle = 'rgba(190,205,205,.05)'; x.fillRect(0, y + 2, W, 2);
  }
  /* form-tie dimples */
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    const cx2 = (W / 4) * (j + .5) + (rnd() - .5) * 14, cy = (H / 6) * (i + .5);
    const g = x.createRadialGradient(cx2, cy, 1, cx2, cy, 11);
    g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(.7, 'rgba(0,0,0,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx2, cy, 11, 0, TAU); x.fill();
  }
  /* rain streaks running the full height */
  for (let i = 0; i < 190; i++) {
    const sx = rnd() * W, w = .6 + rnd() * 3.4, top = rnd() * H * .5, len = H * (.4 + rnd() * .7);
    const g = x.createLinearGradient(0, top, 0, top + len);
    const dark = rnd() > .45;
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(.25, dark ? 'rgba(0,0,0,.20)' : 'rgba(170,195,200,.045)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(sx, top, w, len);
  }
  /* fine tooth */
  x.globalAlpha = .16; x.globalCompositeOperation = 'overlay';
  x.drawImage(fbmCanvas(512, 512, 91, 3, 128, 1.4), 0, 0, W, H);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';

  /* height for the normal map: seams + streaks only */
  const h = cvs(W, H), hx = h.getContext('2d');
  hx.fillStyle = '#808080'; hx.fillRect(0, 0, W, H);
  hx.globalAlpha = .5; hx.drawImage(fbmCanvas(W, H, 41, 5, 6, 1), 0, 0); hx.globalAlpha = 1;
  for (let i = 1; i < 6; i++) { hx.fillStyle = '#2a2a2a'; hx.fillRect(0, (H / 6) * i - 2, W, 4); }
  return { map: c, normal: normalFromHeight(h, 2.0) };
}

/* wet slate paving — big slabs, tight joints, standing water */
function texFloor() {
  const W = 1024, H = 1024;
  const c = cvs(W, H), x = c.getContext('2d');
  const rnd = mulberry32(23);
  x.fillStyle = '#0a0f12'; x.fillRect(0, 0, W, H);
  const N = 4, S = W / N;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const t = .82 + rnd() * .36;
    x.fillStyle = hex(12 * t, 17 * t, 20 * t);
    x.fillRect(i * S + 1.5, j * S + 1.5, S - 3, S - 3);
  }
  x.globalCompositeOperation = 'overlay'; x.globalAlpha = .55;
  x.drawImage(fbmCanvas(W, H, 63, 6, 4, 1), 0, 0);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  /* joints */
  x.strokeStyle = 'rgba(0,0,0,.72)'; x.lineWidth = 3;
  for (let i = 0; i <= N; i++) {
    x.beginPath(); x.moveTo(i * S, 0); x.lineTo(i * S, H); x.stroke();
    x.beginPath(); x.moveTo(0, i * S); x.lineTo(W, i * S); x.stroke();
  }
  /* height map: joints recessed, grain */
  const h = cvs(W, H), hx = h.getContext('2d');
  hx.fillStyle = '#8c8c8c'; hx.fillRect(0, 0, W, H);
  hx.globalAlpha = .35; hx.drawImage(fbmCanvas(W, H, 63, 5, 8, 1), 0, 0); hx.globalAlpha = 1;
  hx.strokeStyle = '#303030'; hx.lineWidth = 5;
  for (let i = 0; i <= N; i++) {
    hx.beginPath(); hx.moveTo(i * S, 0); hx.lineTo(i * S, H); hx.stroke();
    hx.beginPath(); hx.moveTo(0, i * S); hx.lineTo(W, i * S); hx.stroke();
  }
  /* roughness: mostly glass, drier patches where the rain missed */
  const r = cvs(512, 512), rx = r.getContext('2d');
  rx.fillStyle = '#1c1c1c'; rx.fillRect(0, 0, 512, 512);
  rx.globalAlpha = .95; rx.globalCompositeOperation = 'lighten';
  rx.drawImage(fbmCanvas(512, 512, 77, 4, 3, 1.5), 0, 0);
  rx.globalAlpha = 1; rx.globalCompositeOperation = 'source-over';
  return { map: c, normal: normalFromHeight(h, 1.5), rough: r };
}

/* tileable lush lawn grass — rich turf blades + dark soil undertone */
function texLawnGrass() {
  const W = 512, H = 512;
  const c = cvs(W, H), x = c.getContext('2d');
  const h = cvs(W, H), hx = h.getContext('2d');
  const r = cvs(W, H), rx = r.getContext('2d');
  const rnd = mulberry32(83);

  /* deep mossy turf base */
  x.fillStyle = '#182812';
  x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'overlay'; x.globalAlpha = .55;
  x.drawImage(fbmCanvas(W, H, 109, 5, 4, 1), 0, 0);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';

  hx.fillStyle = '#585858';
  hx.fillRect(0, 0, W, H);
  rx.fillStyle = '#d4d4d4';
  rx.fillRect(0, 0, W, H);

  /* dense overlapping grass blades wrapped across edges for seamless tiling */
  const N = 4200;
  for (let i = 0; i < N; i++) {
    const bx = rnd() * W, by = rnd() * H;
    const len = 8 + rnd() * 14;
    const ang = -Math.PI / 2 + (rnd() - .5) * 1.15;
    const dx = Math.cos(ang) * len, dy = Math.sin(ang) * len;
    const shade = rnd();
    const col = shade < .35 ? '#162910' : (shade < .78 ? '#28461a' : '#3d6624');
    const w = 1.1 + rnd() * 1.3;

    [-W, 0, W].forEach(ox => {
      [-H, 0, H].forEach(oy => {
        const px = bx + ox, py = by + oy;
        if (px < -20 || px > W + 20 || py < -20 || py > H + 20) return;
        x.strokeStyle = col; x.lineWidth = w;
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + dx, py + dy); x.stroke();

        hx.strokeStyle = shade > .5 ? '#b4b4b4' : '#808080'; hx.lineWidth = w;
        hx.beginPath(); hx.moveTo(px, py); hx.lineTo(px + dx, py + dy); hx.stroke();
      });
    });
  }

  return { map: c, normal: normalFromHeight(h, 2.2), rough: r };
}

/* smooth weathered asphalt campus road texture (dark slate-charcoal aggregate) */
function texCampusRoad() {
  const W = 512, H = 512;
  const c = cvs(W, H), x = c.getContext('2d');
  const h = cvs(W, H), hx = h.getContext('2d');
  const r = cvs(W, H), rx = r.getContext('2d');
  const rnd = mulberry32(137);

  x.fillStyle = '#333944';
  x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'overlay'; x.globalAlpha = .42;
  x.drawImage(fbmCanvas(W, H, 151, 5, 4, 1), 0, 0);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';

  /* subtle longitudinal tire-wear & tarmac sheen bands along X */
  for (let i = 0; i < 6; i++) {
    const by = H * (.16 + i * .14 + (rnd() - .5) * .04);
    const bg = x.createLinearGradient(0, by - 22, 0, by + 22);
    bg.addColorStop(0, 'rgba(68,74,86,0)');
    bg.addColorStop(.5, i % 2 ? 'rgba(72,78,90,.16)' : 'rgba(28,32,40,.18)');
    bg.addColorStop(1, 'rgba(68,74,86,0)');
    x.fillStyle = bg;
    x.fillRect(0, by - 22, W, 44);
  }

  hx.fillStyle = '#808080'; hx.fillRect(0, 0, W, H);
  rx.fillStyle = '#cccccc'; rx.fillRect(0, 0, W, H);

  /* dense fine asphalt mineral aggregate speckles tiled across seams */
  for (let i = 0; i < 12000; i++) {
    const px = rnd() * W, py = rnd() * H;
    const sz = .7 + rnd() * 1.3;
    const t = rnd();
    x.fillStyle = t < .38 ? 'rgba(26,30,36,.65)' : (t < .82 ? 'rgba(72,79,92,.55)' : 'rgba(116,124,138,.45)');
    x.fillRect(px, py, sz, sz);
    hx.fillStyle = t < .45 ? '#666666' : '#a4a4a4';
    hx.fillRect(px, py, sz, sz);
  }
  rx.globalCompositeOperation = 'multiply'; rx.globalAlpha = .30;
  rx.drawImage(fbmCanvas(W, H, 163, 4, 3, 1.2), 0, 0);
  rx.globalAlpha = 1; rx.globalCompositeOperation = 'source-over';
  return { map: c, normal: normalFromHeight(h, 1.4), rough: r };
}

/* alternating painted black & white campus kerb stones */
function texCurbBW() {
  const W = 512, H = 128;
  const c = cvs(W, H), x = c.getContext('2d');
  const h = cvs(W, H), hx = h.getContext('2d');
  const rnd = mulberry32(211);
  const hw = W / 2;

  /* left half: crisp weathered off-white paint; right half: matte charcoal-black */
  x.fillStyle = '#e0e2e8'; x.fillRect(0, 0, hw, H);
  x.fillStyle = '#1b1e25'; x.fillRect(hw, 0, hw, H);

  /* slight top-edge highlight + bottom weathering gradient */
  const vg = x.createLinearGradient(0, 0, 0, H);
  vg.addColorStop(0.0, 'rgba(255,255,255,.16)');
  vg.addColorStop(0.2, 'rgba(0,0,0,0)');
  vg.addColorStop(1.0, 'rgba(0,0,0,.38)');
  x.fillStyle = vg; x.fillRect(0, 0, W, H);

  x.globalCompositeOperation = 'overlay'; x.globalAlpha = .24;
  x.drawImage(fbmCanvas(W, H, 223, 4, 4, 1), 0, 0);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';

  /* fine concrete grit */
  for (let i = 0; i < 1600; i++) {
    const px = rnd() * W, py = rnd() * H;
    x.fillStyle = rnd() > .5 ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.18)';
    x.fillRect(px, py, 1.4, 1.4);
  }

  /* mortar seams between painted curb stones */
  x.fillStyle = 'rgba(10,12,16,.65)';
  x.fillRect(0, 0, 3, H);
  x.fillRect(hw - 2, 0, 4, H);

  hx.fillStyle = '#909090'; hx.fillRect(0, 0, W, H);
  hx.globalAlpha = .28; hx.drawImage(fbmCanvas(W, H, 223, 4, 5, 1), 0, 0); hx.globalAlpha = 1;
  hx.fillStyle = '#303030';
  hx.fillRect(0, 0, 4, H);
  hx.fillRect(hw - 2, 0, 5, H);
  return { map: c, normal: normalFromHeight(h, 1.8) };
}

/* carved ashlar stone texture for the monumental campus stairs */
function texStairStone() {
  const W = 1024, H = 512;
  const c = cvs(W, H), x = c.getContext('2d');
  const h = cvs(W, H), hx = h.getContext('2d');
  const r = cvs(W, H), rx = r.getContext('2d');
  const rnd = mulberry32(277);

  x.fillStyle = '#726a6c'; x.fillRect(0, 0, W, H);
  hx.fillStyle = '#848484'; hx.fillRect(0, 0, W, H);
  rx.fillStyle = '#c8c8c8'; rx.fillRect(0, 0, W, H);

  const rows = 4, cols = 6, rh = H / rows, cw = W / cols;
  for (let row = 0; row < rows; row++) {
    const shift = (row % 2) * (cw * .5);
    for (let col = -1; col <= cols; col++) {
      const bx = col * cw + shift, by = row * rh;
      const t = .80 + rnd() * .38;
      const rr = Math.round(124 * t + rnd() * 14);
      const gg = Math.round(114 * t + rnd() * 12);
      const bb = Math.round(112 * t + rnd() * 12);
      x.fillStyle = 'rgb(' + rr + ',' + gg + ',' + bb + ')';
      x.fillRect(bx + 2, by + 2, cw - 4, rh - 4);

      /* worn lighter stone nosing along top lip of each course */
      const ng = x.createLinearGradient(0, by + 2, 0, by + rh - 2);
      ng.addColorStop(0.00, 'rgba(232,220,210,.28)');
      ng.addColorStop(0.18, 'rgba(232,220,210,.06)');
      ng.addColorStop(0.85, 'rgba(0,0,0,0)');
      ng.addColorStop(1.00, 'rgba(0,0,0,.20)');
      x.fillStyle = ng;
      x.fillRect(bx + 2, by + 2, cw - 4, rh - 4);

      /* height variation per stone block */
      const hv = Math.round(126 + (rnd() - .5) * 32);
      hx.fillStyle = 'rgb(' + hv + ',' + hv + ',' + hv + ')';
      hx.fillRect(bx + 3, by + 3, cw - 6, rh - 6);
    }
  }

  /* fine sandstone & chisel tooth grain */
  x.globalCompositeOperation = 'overlay'; x.globalAlpha = .48;
  x.drawImage(fbmCanvas(W, H, 281, 5, 5, 1), 0, 0);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 9000; i++) {
    const px = rnd() * W, py = rnd() * H;
    const sz = .9 + rnd() * 1.6;
    x.fillStyle = rnd() > .45 ? 'rgba(22,18,20,.42)' : 'rgba(186,174,166,.26)';
    x.fillRect(px, py, sz, sz);
    hx.fillStyle = rnd() > .5 ? '#666666' : '#a8a8a8';
    hx.fillRect(px, py, sz, sz);
  }

  /* crisp recessed ashlar mortar seams */
  x.strokeStyle = 'rgba(10,10,12,.78)'; x.lineWidth = 3.5;
  hx.strokeStyle = '#242424'; hx.lineWidth = 6;
  for (let row = 0; row <= rows; row++) {
    const py = row * rh;
    x.beginPath(); x.moveTo(0, py); x.lineTo(W, py); x.stroke();
    hx.beginPath(); hx.moveTo(0, py); hx.lineTo(W, py); hx.stroke();
    if (row < rows) {
      const shift = (row % 2) * (cw * .5);
      for (let col = 0; col <= cols; col++) {
        const px = (col * cw + shift) % W;
        x.beginPath(); x.moveTo(px, py); x.lineTo(px, py + rh); x.stroke();
        hx.beginPath(); hx.moveTo(px, py); hx.lineTo(px, py + rh); hx.stroke();
      }
    }
  }
  return { map: c, normal: normalFromHeight(h, 2.2), rough: r };
}

/* --------------------------------------------------- temple timber · cedar
   Boards, not a noise field. Three things make sawn wood read as wood and
   none of them is fbm:

     1 · ring geometry. A plank is a flat cut through a round log, so the
         rings meet the face as two branches either side of the pith, and
         wherever the cut runs shallow across a ring the branches close into
         the cathedral arch everyone recognises. Solving the circle for it —
         x = pith ± √(r² − d(y)²), with the cut depth d wandering down the
         board — hands over the arches for free. Drawn strokes only ever give
         stripes, which is what the first pass here did, and stripes on a
         column read as brushed metal.
     2 · the boards themselves. Joints, and a different tone on either side of
         one. A wall with no joint in it is a wall of plastic.
     3 · pores, so the face has tooth rather than a painted finish.

   Broad fbm overlays used to do the work here and they are exactly why the
   hall looked like it was standing under a cloud: at this camera distance a
   noise blotch is dirt, and dirt is not grain. Everything below is structure.

   boards:0 gives a single timber for the columns, sills and rails, which are
   each one stick of wood and must not carry a joint. */
function texWood(seed, opt) {
  const o = opt || {}, W = 512, H = 512;
  const c = cvs(W, H), x = c.getContext('2d');
  const h = cvs(W, H), hx = h.getContext('2d');
  const r = cvs(W, H), rx = r.getContext('2d');
  const rnd = mulberry32(seed || 3);
  const base = o.base || [30, 23, 19];
  x.fillStyle = hex(base[0], base[1], base[2]); x.fillRect(0, 0, W, H);
  hx.fillStyle = '#808080'; hx.fillRect(0, 0, W, H);
  rx.fillStyle = o.rough || '#d6d6d6'; rx.fillRect(0, 0, W, H);

  /* board layout — widths jittered, then normalised so the run closes on the
     tile edge and the map still wraps */
  const nb = o.boards === undefined ? 7 : o.boards;
  const cuts = [0];
  if (nb > 0) {
    const ws = []; let sum = 0;
    for (let i = 0; i < nb; i++) { const v = .70 + rnd() * .60; ws.push(v); sum += v; }
    let acc = 0;
    ws.forEach(v => { acc += v / sum * W; cuts.push(acc); });
  } else cuts.push(W);

  const stroke = (pts, ctx, style, w) => {
    if (pts.length < 2) return;
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.strokeStyle = style; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.stroke();
  };

  for (let b = 0; b < cuts.length - 1; b++) {
    const x0 = cuts[b], x1 = cuts[b + 1], bw = x1 - x0;
    /* every board came off a different part of the log */
    const tone = .80 + rnd() * .44;
    const pith = x0 + bw * (rnd() * 2.8 - .9);        /* usually outside it */
    const d0 = bw * (.12 + rnd() * 1.7);              /* how deep the cut ran */
    const amp = bw * (.10 + rnd() * .40);
    const per = 1 + ((rnd() * 2) | 0), ph = rnd() * TAU;
    const dAt = y => d0 + Math.sin(y / H * TAU * per + ph) * amp;
    const gap = 2.4 + rnd() * 5.0;                    /* ring spacing */

    [x, hx, rx].forEach(d => { d.save(); d.beginPath(); d.rect(x0, 0, bw, H); d.clip(); });
    x.fillStyle = hex(base[0] * tone, base[1] * tone, base[2] * tone);
    x.fillRect(x0, 0, bw, H);

    for (let k = 1; k * gap < bw * 3.4 + d0 + amp; k++) {
      const rr = k * gap * (.88 + rnd() * .24);
      const dark = .42 + rnd() * .38, wide = .8 + rnd() * 1.9;
      for (const side of [-1, 1]) {
        let pts = [];
        const flush = () => {
          /* latewood: a narrow dark band, with the pale earlywood just inside */
          stroke(pts, x, 'rgba(0,0,0,' + dark.toFixed(2) + ')', wide);
          stroke(pts, hx, 'rgba(0,0,0,' + (dark * .8).toFixed(2) + ')', wide);
          stroke(pts.map(q => [q[0] + side * (wide + .6), q[1]]), x,
                 'rgba(150,120,96,' + (dark * .30).toFixed(2) + ')', wide * .7);
          pts = [];
        };
        for (let y = -3; y <= H + 3; y += 3) {
          const d = dAt(y), q = rr * rr - d * d;
          if (q <= 0) { flush(); continue; }
          pts.push([pith + side * Math.sqrt(q), y]);
        }
        flush();
      }
    }
    /* pores — the open tooth of cedar, elongated along the grain */
    for (let i = 0; i < 220; i++) {
      const px2 = x0 + rnd() * bw, py = rnd() * H, ln = 1.5 + rnd() * 6;
      x.fillStyle = 'rgba(0,0,0,' + (.10 + rnd() * .22) + ')';
      x.fillRect(px2, py, .7 + rnd() * .7, ln);
      hx.fillStyle = 'rgba(0,0,0,.22)'; hx.fillRect(px2, py, .8, ln);
    }
    /* the odd knot, where a branch left the trunk */
    if (rnd() > .55) {
      const kx = x0 + bw * (.2 + rnd() * .6), ky = rnd() * H, kr = 2.5 + rnd() * 5;
      for (let i = 5; i >= 1; i--) {
        const t = i / 5;
        x.strokeStyle = 'rgba(0,0,0,' + (.5 - t * .25).toFixed(2) + ')'; x.lineWidth = 1.1;
        x.beginPath(); x.ellipse(kx, ky, kr * t * 1.5, kr * t * 2.4, 0, 0, TAU); x.stroke();
        hx.strokeStyle = 'rgba(0,0,0,.30)'; hx.lineWidth = 1.1;
        hx.beginPath(); hx.ellipse(kx, ky, kr * t * 1.5, kr * t * 2.4, 0, 0, TAU); hx.stroke();
      }
    }
    /* checking: the splits a dried board opens, always along the grain */
    for (let i = 0; i < 5; i++) {
      const sx = x0 + rnd() * bw, sy = rnd() * H, ln = 20 + rnd() * 120;
      const pts = [];
      for (let y = sy; y < sy + ln; y += 6) pts.push([sx + Math.sin(y * .07) * 1.4, y]);
      stroke(pts, x, 'rgba(0,0,0,.62)', .7 + rnd() * 1.2);
      stroke(pts, hx, 'rgba(0,0,0,.55)', .7 + rnd() * 1.2);
    }
    [x, hx, rx].forEach(d => d.restore());

    /* the joint, and the board edge that catches light beside it */
    if (nb > 0) {
      x.fillStyle = 'rgba(0,0,0,.80)'; x.fillRect(x1 - 1.1, 0, 2.2, H);
      x.fillStyle = 'rgba(158,130,106,.14)'; x.fillRect(x1 + 1.1, 0, 1.1, H);
      hx.fillStyle = 'rgba(0,0,0,.85)'; hx.fillRect(x1 - 1.3, 0, 2.6, H);
      hx.fillStyle = 'rgba(255,255,255,.35)'; hx.fillRect(x1 + 1.3, 0, 1.6, H);
      rx.fillStyle = 'rgba(255,255,255,.5)'; rx.fillRect(x1 - 1.6, 0, 3.2, H);
    }
  }

  /* soot, running down the boards rather than pooling in clouds — this is the
     one weathering pass, and it follows the grain because water does */
  for (let i = 0; i < 90; i++) {
    const sx = rnd() * W, top = rnd() * H, ln = H * (.15 + rnd() * .5);
    const g = x.createLinearGradient(0, top, 0, top + ln);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(.3, 'rgba(0,0,0,' + (.10 + rnd() * .16) + ')');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(sx, top, .8 + rnd() * 3.4, ln);
  }
  return { map: c, normal: normalFromHeight(h, o.relief || 2.4), rough: r };
}

/* ------------------------------------------------------------ cut granite
   The lanterns are carved out of one block, so this is a monolith face and
   not coursed masonry: no joints, no bond pattern. What sells it instead is
   grain and wear —

     1 · the speckle. Three mineral populations at three tones: pale feldspar,
         mid quartz, black mica. A granite without visible crystal is grey
         plastic, and it is the one thing a colour ramp cannot fake.
     2 · the chisel. Parallel bruising left by a point on a dressed face, each
         mark a dark gouge with a lit shoulder below it.
     3 · pitting and fracture, and moss keyed to *those* — moss grows where
         water sits, which is the low ground, so it is read out of the height
         field rather than dropped on as its own cloud. That cloud is what
         made this look like weather rather than stone. */
function texStone(seed, opt) {
  const o = opt || {}, W = 512, H = 512;
  const c = cvs(W, H), x = c.getContext('2d');
  const h = cvs(W, H), hx = h.getContext('2d');
  const r = cvs(W, H), rx = r.getContext('2d');
  const rnd = mulberry32(seed || 17);
  const base = o.base || [46, 51, 53];
  x.fillStyle = hex(base[0], base[1], base[2]); x.fillRect(0, 0, W, H);
  hx.fillStyle = '#808080'; hx.fillRect(0, 0, W, H);
  rx.fillStyle = '#e8e8e8'; rx.fillRect(0, 0, W, H);

  /* 1 · crystal */
  const speck = (n, fill, smin, smax, hgt) => {
    for (let i = 0; i < n; i++) {
      const s = smin + rnd() * (smax - smin), px = rnd() * W, py = rnd() * H;
      x.fillStyle = fill(rnd);
      x.beginPath(); x.ellipse(px, py, s, s * (.55 + rnd() * .85), rnd() * TAU, 0, TAU); x.fill();
      if (hgt) {
        hx.fillStyle = hgt;
        hx.beginPath(); hx.ellipse(px, py, s, s * .8, 0, 0, TAU); hx.fill();
      }
    }
  };
  speck(3400, q => 'rgba(206,210,204,' + (.06 + q() * .20) + ')', .6, 2.8, 'rgba(255,255,255,.13)');
  speck(2000, q => 'rgba(126,136,134,' + (.07 + q() * .20) + ')', .8, 3.4, null);
  speck(1300, q => 'rgba(8,10,12,'     + (.14 + q() * .38) + ')', .5, 2.4, 'rgba(0,0,0,.16)');

  /* 2 · the chisel */
  for (let i = 0; i < 220; i++) {
    const py = rnd() * H, px = rnd() * W, len = 5 + rnd() * 24, ang = -.26 + rnd() * .52;
    [[x, 'rgba(0,0,0,.22)', 'rgba(210,216,212,.08)'], [hx, 'rgba(0,0,0,.34)', 'rgba(255,255,255,.26)']]
      .forEach(([d, dk, lt]) => {
        d.save(); d.translate(px, py); d.rotate(ang);
        d.fillStyle = dk; d.fillRect(0, 0, len, 1.5);
        d.fillStyle = lt; d.fillRect(0, 1.5, len, 1.0);
        d.restore();
      });
  }
  /* 3 · pitting and fracture */
  for (let i = 0; i < 260; i++) {
    const px = rnd() * W, py = rnd() * H, rr = .8 + rnd() * rnd() * 5;
    const g = x.createRadialGradient(px - rr * .3, py - rr * .3, rr * .1, px, py, rr);
    g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(.7, 'rgba(0,0,0,.16)');
    g.addColorStop(1, 'rgba(198,204,198,.10)');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, rr, 0, TAU); x.fill();
    hx.fillStyle = 'rgba(0,0,0,.40)'; hx.beginPath(); hx.arc(px, py, rr * .8, 0, TAU); hx.fill();
  }
  for (let i = 0; i < 16; i++) {
    let px = rnd() * W, py = rnd() * H, a = rnd() * TAU;
    const pts = [[px, py]];
    for (let k = 0; k < 24; k++) {
      a += (rnd() - .5) * .9; px += Math.cos(a) * 9; py += Math.sin(a) * 9;
      pts.push([px, py]);
    }
    [[x, 'rgba(0,0,0,.46)'], [hx, 'rgba(0,0,0,.55)']].forEach(([d, st]) => {
      d.beginPath(); d.moveTo(pts[0][0], pts[0][1]);
      pts.forEach(q => d.lineTo(q[0], q[1]));
      d.strokeStyle = st; d.lineWidth = .7 + rnd() * .9; d.stroke();
    });
  }

  /* moss, read out of the low ground of the height field */
  const hd = hx.getImageData(0, 0, W, H).data;
  const im = x.getImageData(0, 0, W, H), rm = rx.getImageData(0, 0, W, H);
  const amt = o.moss === undefined ? 1 : o.moss;
  for (let i = 0; i < W * H; i++) {
    const t = clamp((.5 - hd[i * 4] / 255) * 4.2, 0, 1) * amt;
    if (t <= 0) continue;
    const j = i * 4;
    im.data[j]     = lerp(im.data[j],     30, t * .75);
    im.data[j + 1] = lerp(im.data[j + 1], 44, t * .95);
    im.data[j + 2] = lerp(im.data[j + 2], 28, t * .85);
    /* moss is matte — through the same buffer, because a fillRect per pixel
       is a quarter of a million canvas calls and costs more than the rest of
       this generator put together */
    rm.data[j] = rm.data[j + 1] = rm.data[j + 2] = lerp(rm.data[j], 255, t * .5);
  }
  x.putImageData(im, 0, 0); rx.putImageData(rm, 0, 0);
  return { map: c, normal: normalFromHeight(h, o.relief || 3.2), rough: r };
}

/* ------------------------------------------- weathered vermilion · the gate
   Not a red cylinder. The gate is a painted timber that has stood out in the
   weather: the lacquer has crazed into a fine net, flaked off the edges back to
   the black wood underneath, and run in streaks where the rain came down it.
   So the wood is drawn first and the paint is laid over it at less than full
   coverage — the grain has to read *through* the red, which is what stops it
   looking like plastic. */
function texLacquer() {
  const W = 512, H = 512;
  const wood = texWood(131, { base: [34, 22, 17], boards: 0 });
  const c = cvs(W, H), x = c.getContext('2d');
  const h = cvs(W, H), hx = h.getContext('2d');
  const r = cvs(W, H), rx = r.getContext('2d');
  const rnd = mulberry32(5);
  x.drawImage(wood.map, 0, 0);
  hx.fillStyle = '#808080'; hx.fillRect(0, 0, W, H);
  rx.fillStyle = '#8c8c8c'; rx.fillRect(0, 0, W, H);   /* lacquer half-holds a sheen */

  /* the coat */
  x.globalAlpha = .80; x.fillStyle = '#7c1610'; x.fillRect(0, 0, W, H);
  x.globalAlpha = 1;
  /* pull the grain back through it */
  x.globalCompositeOperation = 'multiply'; x.globalAlpha = .42;
  x.drawImage(wood.map, 0, 0);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  /* uneven pigment: the brush left it thicker in places */
  x.globalCompositeOperation = 'overlay'; x.globalAlpha = .5;
  x.drawImage(fbmCanvas(W, H, 313, 5, 3, 1), 0, 0);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';

  /* craquelure — a wandering net of hairline cracks in the paint film */
  for (let i = 0; i < 190; i++) {
    let px = rnd() * W, py = rnd() * H, a = rnd() * TAU;
    x.strokeStyle = 'rgba(24,8,6,' + (.28 + rnd() * .4) + ')';
    hx.strokeStyle = 'rgba(0,0,0,.42)';
    x.lineWidth = hx.lineWidth = .5 + rnd() * .7;
    x.beginPath(); hx.beginPath(); x.moveTo(px, py); hx.moveTo(px, py);
    for (let k = 0; k < 5 + rnd() * 9; k++) {
      a += (rnd() - .5) * 1.5; px += Math.cos(a) * (5 + rnd() * 9); py += Math.sin(a) * (5 + rnd() * 9);
      x.lineTo(px, py); hx.lineTo(px, py);
    }
    x.stroke(); hx.stroke();
  }

  /* flaking: islands where the coat has lifted, showing the burnt wood, each
     with the pale shoulder of paint still standing at its edge */
  for (let i = 0; i < 40; i++) {
    const px = rnd() * W, py = rnd() * H, rad = 2 + rnd() * rnd() * 17;
    const pts = [];
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * TAU, rr = rad * (.55 + rnd() * .75);
      pts.push([px + Math.cos(a) * rr, py + Math.sin(a) * rr]);
    }
    const path = d => {
      d.beginPath(); d.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) {
        const p = pts[k], q = pts[(k + 1) % pts.length];
        d.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      }
      d.closePath();
    };
    x.save(); path(x); x.clip(); x.drawImage(wood.map, 0, 0);
    x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, 0, W, H); x.restore();
    path(x); x.strokeStyle = 'rgba(196,110,76,.30)'; x.lineWidth = 1.2; x.stroke();
    path(hx); hx.fillStyle = 'rgba(0,0,0,.34)'; hx.fill();
    hx.strokeStyle = 'rgba(255,255,255,.30)'; hx.lineWidth = 1.6; hx.stroke();
    path(rx); rx.fillStyle = 'rgba(240,240,240,.75)'; rx.fill();   /* bare wood, matte */
  }

  /* rain running down the column */
  for (let i = 0; i < 120; i++) {
    const sx = rnd() * W, w = .6 + rnd() * 2.6, top = rnd() * H, len = H * (.2 + rnd() * .6);
    const g = x.createLinearGradient(0, top, 0, top + len);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(.3, rnd() > .5 ? 'rgba(12,4,4,.24)' : 'rgba(210,150,120,.05)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(sx, top, w, len);
  }
  rx.globalAlpha = .6; rx.globalCompositeOperation = 'multiply';
  rx.drawImage(fbmCanvas(W, H, 401, 4, 6, 1.2), 0, 0);
  rx.globalAlpha = 1; rx.globalCompositeOperation = 'source-over';
  return { map: c, normal: normalFromHeight(h, 2.2), rough: r };
}

/* the shoji screen the sun burns through */
function texShoji() {
  const W = 1024, H = 768, c = cvs(W, H), x = c.getContext('2d');
  x.clearRect(0, 0, W, H);
  x.fillStyle = 'rgba(228,222,206,.055)'; x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(10,8,7,.88)';
  const cols = 12, rows = 9;
  x.lineWidth = 5;
  for (let i = 1; i < cols; i++) { x.beginPath(); x.moveTo(W / cols * i, 0); x.lineTo(W / cols * i, H); x.stroke(); }
  for (let j = 1; j < rows; j++) { x.beginPath(); x.moveTo(0, H / rows * j); x.lineTo(W, H / rows * j); x.stroke(); }
  x.lineWidth = 13; x.strokeStyle = 'rgba(8,6,5,.95)';
  x.strokeRect(0, 0, W, H);
  x.beginPath(); x.moveTo(W / 2, 0); x.lineTo(W / 2, H); x.stroke();
  return c;
}

/* one maple leaf, white on transparent — tinted per instance */
function texLeaf() {
  const S = 128, c = cvs(S, S), x = c.getContext('2d');
  x.translate(S / 2, S * .92); x.scale(S / 2.2, -S / 2.2);
  x.beginPath();
  const lobes = 5, spread = 1.9;
  for (let i = 0; i < lobes; i++) {
    const a = -spread / 2 + spread * (i / (lobes - 1)) + Math.PI / 2;
    const len = i === 2 ? .96 : (i === 1 || i === 3 ? .82 : .60);
    const wob = .17;
    x.moveTo(0, .02);
    x.lineTo(Math.cos(a - wob) * len * .55, Math.sin(a - wob) * len * .55);
    x.lineTo(Math.cos(a) * len, Math.sin(a) * len);
    x.lineTo(Math.cos(a + wob) * len * .55, Math.sin(a + wob) * len * .55);
    x.closePath();
  }
  x.fillStyle = '#fff'; x.fill();
  x.lineWidth = .05; x.strokeStyle = '#fff'; x.stroke();
  x.setTransform(1, 0, 0, 1, 0, 0);
  x.globalCompositeOperation = 'destination-out';
  const rnd = mulberry32(3);
  for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(rnd() * S, rnd() * S, rnd() * 3, 0, TAU); x.fill(); }
  return c;
}

/* lush cascading tropical leaf-tuft cluster — fine overlapping leaflets with transparent gaps */
function texTropicalSpray() {
  const S = 256, c = cvs(S, S), x = c.getContext('2d');
  const rnd = mulberry32(37);

  function drawLeaflet(cx, cy, angle, len, wid, c0, c1, c2) {
    x.save();
    x.translate(cx, cy);
    x.rotate(angle);
    const g = x.createLinearGradient(0, 0, 0, len);
    g.addColorStop(0, c0);
    g.addColorStop(.55, c1);
    g.addColorStop(1, c2);
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(0, 0);
    x.quadraticCurveTo(wid, len * .40, 0, len);
    x.quadraticCurveTo(-wid, len * .40, 0, 0);
    x.closePath();
    x.fill();

    x.strokeStyle = 'rgba(185, 235, 110, 0.28)';
    x.lineWidth = .9;
    x.beginPath(); x.moveTo(0, 1.5); x.lineTo(0, len * .85); x.stroke();
    x.restore();
  }

  function drawTuft(tx, ty, count, lenScale, c0, c1, c2) {
    for (let i = 0; i < count; i++) {
      const t = i / Math.max(1, count - 1);
      /* fan downward and outward like drooping compound leaflets */
      const a = (t - .5) * 2.45 + (rnd() - .5) * .32;
      const len = (24 + rnd() * 20) * lenScale;
      const wid = (4.2 + rnd() * 2.6) * lenScale;
      drawLeaflet(tx + (rnd() - .5) * 8, ty + (rnd() - .5) * 6, a, len, wid, c0, c1, c2);
    }
  }

  /* deep shaded interior sub-tufts */
  const backTufts = [[128, 72], [86, 98], [170, 96], [104, 134], [154, 132], [128, 108]];
  backTufts.forEach(p => drawTuft(p[0], p[1], 11, 1.05, '#0c2206', '#19400c', '#265a13'));

  /* mid-tone overlapping cascading sub-tufts */
  const midTufts = [[128, 56], [76, 86], [180, 88], [94, 122], [164, 120], [128, 148], [66, 126], [190, 124]];
  midTufts.forEach(p => drawTuft(p[0], p[1], 10, .95, '#193d0c', '#326d18', '#4f9624'));

  /* sunlit outer/upper droplet tufts */
  const topTufts = [[128, 44], [88, 70], [168, 72], [112, 98], [148, 96], [82, 114], [174, 112], [128, 130]];
  topTufts.forEach(p => drawTuft(p[0], p[1], 8, .82, '#285713', '#4f9624', '#86cc42'));

  return c;
}

/* sunset sky driven by the supplied panoramic cloud texture, extended seamlessly vertically */
function texSky() {
  const W = 1024, H = 768, c = cvs(W, H), x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0.00, '#4d4172');
  g.addColorStop(0.50, '#a8516d');
  g.addColorStop(1.00, '#f58f5e');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  if (skyImg) {
    const yTop = 395, yBot = 605, bandH = yBot - yTop;
    /* mirror bottom horizon glow smoothly down behind distant ridges (yBot..H) */
    x.save();
    x.translate(0, yBot * 2);
    x.scale(1, -1);
    x.drawImage(skyImg, 0, yBot - bandH, W, bandH);
    x.restore();
    /* mirror top twilight violet clouds smoothly upward for higher-pitched chapters (yTop - bandH..yTop) */
    x.save();
    x.translate(0, yTop * 2);
    x.scale(1, -1);
    x.drawImage(skyImg, 0, yTop, W, bandH);
    x.restore();
    /* fade upper sky gently into deeper twilight purple so high angles look natural */
    const zg = x.createLinearGradient(0, 0, 0, yTop);
    zg.addColorStop(0.00, 'rgba(68, 56, 104, 0.72)');
    zg.addColorStop(0.65, 'rgba(78, 62, 114, 0.24)');
    zg.addColorStop(1.00, 'rgba(78, 62, 114, 0.00)');
    x.fillStyle = zg; x.fillRect(0, 0, W, yTop);
    /* primary sunset cloud band spanning hero view cleanly top-to-horizon */
    x.drawImage(skyImg, 0, yTop, W, bandH);
  }
  return c;
}

/* the wooded ridge the valley closes with — black, ragged, mostly fog */
function texRidge() {
  const W = 2048, H = 512, c = cvs(W, H), x = c.getContext('2d');
  const n = noise2D(1207), rnd = mulberry32(1207);
  x.beginPath(); x.moveTo(0, H);
  for (let i = 0; i <= W; i += 4) {
    const t = i / W;
    const ridge = .46 + .30 * (fbm(n, t * 2.4, .5, 4, 2.1, .55) * .5 + .5)
                      + .16 * (fbm(n, t * 7.5, 3.1, 3, 2.2, .5) * .5 + .5);
    x.lineTo(i, H - ridge * H * .84);
  }
  x.lineTo(W, H); x.closePath();
  x.fillStyle = '#050809'; x.fill();
  /* conifer spikes along the crest so the silhouette reads as forest */
  x.fillStyle = '#050809';
  for (let i = 0; i < 460; i++) {
    const px = rnd() * W, t = px / W;
    const ridge = .46 + .30 * (fbm(n, t * 2.4, .5, 4, 2.1, .55) * .5 + .5)
                      + .16 * (fbm(n, t * 7.5, 3.1, 3, 2.2, .5) * .5 + .5);
    const by = H - ridge * H * .84, hh = 8 + rnd() * 30, ww = 3 + rnd() * 6;
    x.beginPath(); x.moveTo(px, by - hh); x.lineTo(px + ww, by + 4); x.lineTo(px - ww, by + 4);
    x.closePath(); x.fill();
  }
  return c;
}

/* glazed roof tile — half-round caps running down the slope, weathered */
function texRoof() {
  const W = 512, H = 512, c = cvs(W, H), x = c.getContext('2d');
  const h = cvs(W, H), hx = h.getContext('2d');
  x.fillStyle = '#151c20'; x.fillRect(0, 0, W, H);
  hx.fillStyle = '#606060'; hx.fillRect(0, 0, W, H);
  const ribs = 14, s = W / ribs;
  for (let i = 0; i < ribs; i++) {
    const g = x.createLinearGradient(i * s, 0, (i + 1) * s, 0);
    g.addColorStop(0, 'rgba(0,0,0,.62)');  g.addColorStop(.30, 'rgba(148,178,192,.13)');
    g.addColorStop(.66, 'rgba(84,110,124,.05)'); g.addColorStop(1, 'rgba(0,0,0,.62)');
    x.fillStyle = g; x.fillRect(i * s, 0, s, H);
    x.fillStyle = 'rgba(0,0,0,.50)'; x.fillRect(i * s - 3, 0, 6, H);
    x.fillStyle = 'rgba(168,196,208,.09)'; x.fillRect(i * s - 1.2, 0, 1.6, H);
    /* the half-round cap itself, as height: the valley between two tiles is
       the only reason a tiled roof reads as tiled at this distance */
    const hg = hx.createLinearGradient(i * s, 0, (i + 1) * s, 0);
    hg.addColorStop(0, '#2c2c2c'); hg.addColorStop(.5, '#eaeaea'); hg.addColorStop(1, '#2c2c2c');
    hx.fillStyle = hg; hx.fillRect(i * s, 0, s, H);
  }
  /* the courses running down the slope — each tile overlaps the one below */
  const rnd = mulberry32(211);
  for (let y = 0; y < H; y += H / 9) {
    x.fillStyle = 'rgba(0,0,0,.34)'; x.fillRect(0, y, W, 3.5);
    hx.fillStyle = 'rgba(0,0,0,.55)'; hx.fillRect(0, y, W, 3.5);
    hx.fillStyle = 'rgba(255,255,255,.28)'; hx.fillRect(0, y + 3.5, W, 2);
    for (let i = 0; i < 26; i++) {                     /* chipped, mossed edges */
      x.fillStyle = rnd() > .5 ? 'rgba(0,0,0,.30)' : 'rgba(96,116,92,.10)';
      x.fillRect(rnd() * W, y + 1, 2 + rnd() * 9, 2 + rnd() * 3);
    }
  }
  x.globalCompositeOperation = 'overlay'; x.globalAlpha = .46;
  x.drawImage(fbmCanvas(256, 256, 211, 5, 3, 1), 0, 0, W, H);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  hx.globalAlpha = .3; hx.drawImage(fbmCanvas(256, 256, 213, 4, 16, 1.2), 0, 0, W, H);
  hx.globalAlpha = 1;
  return { map: c, normal: normalFromHeight(h, 2.2) };
}

/* -------------------------------------------------------- the blood moon
   A real lunar disc, not a glow sprite and not a noise field. Three things do
   the work, in this order of importance:

     1 · the maria. The dark seas are the Moon's signature and they are not
         fbm — they are a handful of large, lobed, soft-edged basins in a
         layout everyone has known since childhood. Drawn at their real
         near-side positions and blurred, they are what makes the disc read as
         the Moon at a glance instead of as a planet.
     2 · the ray systems. Fine bright streaks thrown out of Tycho and
         Copernicus, straight across the maria. Nothing else on the surface
         looks like this, so nothing else identifies it as fast.
     3 · the craters, thickest in the bright highlands, each with a rim lit
         from the same side as the rest of the frame.

   The tint is measured off the reference plate, not invented: a blood moon
   sits at G/R ≈ B/R ≈ .48 — a rose red with green and blue level. Grading it
   as an orange (blue well under green) is what makes a CG moon read as a
   fireball, and that is what this was doing. The disc is authored here in
   near-neutral albedo and the colour is applied once, on the material. */
function texMoon() {
  const S = 512, c = cvs(S, S), x = c.getContext('2d');
  const R = S / 2 - 1, rnd = mulberry32(91);
  const px = (u, v) => [S / 2 + u * R, S / 2 + v * R];        /* disc coords */

  x.beginPath(); x.arc(S / 2, S / 2, R, 0, TAU); x.closePath();
  x.save(); x.clip();

  /* highland base. The reference disc is very slightly brighter at the limb,
     not darker — during totality the rim keeps its forward scatter — so this
     ramp opens outward instead of falling off. */
  const g = x.createRadialGradient(S * .46, S * .44, S * .05, S / 2, S / 2, R);
  g.addColorStop(0, 'rgb(150,150,150)'); g.addColorStop(.55, 'rgb(158,158,158)');
  g.addColorStop(.86, 'rgb(178,178,178)'); g.addColorStop(1, 'rgb(196,196,196)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);

  /* fine highland mottle */
  x.globalCompositeOperation = 'overlay'; x.globalAlpha = .5;
  x.drawImage(fbmCanvas(256, 256, 517, 6, 4, 1.1), 0, 0, S, S);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';

  /* --- 1 · the maria, at their near-side places (u right, v down) --------- */
  const seas = [
    [-.52, -.06, .46, .80],   /* Oceanus Procellarum */
    [-.26, -.38, .31, .92],   /* Imbrium             */
    [ .13, -.31, .20, .88],   /* Serenitatis         */
    [ .30, -.08, .23, .84],   /* Tranquillitatis     */
    [ .45,  .12, .15, .78],   /* Fecunditatis        */
    [ .27,  .27, .12, .74],   /* Nectaris            */
    [ .57, -.30, .12, .95],   /* Crisium, the one that stands on its own */
    [-.27,  .30, .19, .70],   /* Nubium              */
    [-.47,  .25, .13, .72],   /* Humorum             */
  ];
  const sea = cvs(S, S), sx = sea.getContext('2d');
  seas.forEach(([u, v, rad, dk]) => {
    /* a basin is a cluster of lobes, never a circle */
    for (let i = 0; i < 22; i++) {
      const a = rnd() * TAU, off = rnd() * rad * .66;
      const [bx, by] = px(u + Math.cos(a) * off, v + Math.sin(a) * off * .8);
      const rr = rad * R * (.30 + rnd() * .46);
      const bg = sx.createRadialGradient(bx, by, rr * .2, bx, by, rr);
      bg.addColorStop(0, 'rgba(0,0,0,' + (dk * .14).toFixed(3) + ')');
      bg.addColorStop(1, 'rgba(0,0,0,0)');
      sx.fillStyle = bg; sx.beginPath(); sx.arc(bx, by, rr, 0, TAU); sx.fill();
    }
  });
  /* a sea is dark, not black: the real mare/highland contrast is about 4:3,
     and anything heavier turns the disc into a skull */
  x.save(); x.filter = 'blur(9px)'; x.globalAlpha = .90;
  x.drawImage(sea, 0, 0); x.restore();
  /* mottle riding on top of the basins so their floors are not flat washes */
  x.globalCompositeOperation = 'overlay'; x.globalAlpha = .18;
  x.drawImage(fbmCanvas(256, 256, 811, 4, 11, 1.2), 0, 0, S, S);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';

  /* --- 2 · ray systems, thrown clear across the disc ---------------------- */
  const ray = cvs(S, S), rx2 = ray.getContext('2d');
  [[-.10, .54, 150, 1], [-.28, -.07, 80, .6], [-.46, -.04, 60, .45]].forEach(([u, v, n, str]) => {
    const [ox, oy] = px(u, v);
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, len = R * (.30 + rnd() * rnd() * 1.3);
      /* start clear of the crater — rays converging on a point read as a
         lens flare, and the real ones begin outside the ejecta blanket */
      const t0 = R * (.08 + rnd() * .06);
      const p0 = [ox + Math.cos(a) * t0, oy + Math.sin(a) * t0];
      const p1 = [ox + Math.cos(a) * len, oy + Math.sin(a) * len];
      const rg = rx2.createLinearGradient(p0[0], p0[1], p1[0], p1[1]);
      rg.addColorStop(0, 'rgba(255,255,255,' + (.085 * str).toFixed(3) + ')');
      rg.addColorStop(.4, 'rgba(255,255,255,' + (.055 * str).toFixed(3) + ')');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      rx2.strokeStyle = rg; rx2.lineWidth = .8 + rnd() * 2.4; rx2.lineCap = 'round';
      rx2.beginPath(); rx2.moveTo(p0[0], p0[1]);
      rx2.quadraticCurveTo(ox + Math.cos(a + .06) * len * .55, oy + Math.sin(a + .06) * len * .55,
                           p1[0], p1[1]);
      rx2.stroke();
    }
  });
  x.save(); x.filter = 'blur(2.4px)'; x.globalCompositeOperation = 'lighter';
  x.globalAlpha = .62; x.drawImage(ray, 0, 0); x.restore();

  /* --- 3 · the crater field ----------------------------------------------
     A crater is not a ring. Stroked with a gradient running across it, the
     same circle gives a rim lit on the sun side and thrown into shadow on the
     other — which is the read — where a radial ring gives a bubble. */
  const inSea = (u, v) => seas.some(([su, sv, rad]) =>
    Math.hypot(u - su, (v - sv) * 1.15) < rad * .82);
  for (let i = 0; i < 620; i++) {
    const a = rnd() * TAU, rr = Math.sqrt(rnd()) * .97;
    const u = Math.cos(a) * rr, v = Math.sin(a) * rr;
    /* the seas are young and nearly unmarked — that contrast is the point */
    if (inSea(u, v) && rnd() > .12) continue;
    const [cx2, cy] = px(u, v);
    const big = rnd() > .975;
    const r = (1 + rnd() * rnd() * rnd() * (big ? 34 : 11)) * (S / 512);
    const fade = .55 + .45 * Math.sqrt(Math.max(0, 1 - rr * rr));   /* limb falloff */
    /* foreshortened toward the limb, like anything on a sphere */
    const sq = Math.sqrt(Math.max(0, 1 - rr * rr)) * .72 + .28;
    x.save(); x.translate(cx2, cy); x.rotate(Math.atan2(v, u)); x.scale(sq, 1);
    x.rotate(-Math.atan2(v, u));                       /* keep the sun direction */
    const rimW = Math.max(.8, r * .26);
    const lg = x.createLinearGradient(-r, -r, r, r);   /* sun sits up-left */
    lg.addColorStop(0, 'rgba(255,255,255,' + (.34 * fade).toFixed(3) + ')');
    lg.addColorStop(.5, 'rgba(255,255,255,0)');
    lg.addColorStop(1, 'rgba(0,0,0,' + (.38 * fade).toFixed(3) + ')');
    x.strokeStyle = lg; x.lineWidth = rimW;
    x.beginPath(); x.arc(0, 0, Math.max(.6, r - rimW * .5), 0, TAU); x.stroke();
    if (r > 3) {                                        /* the floor it encloses */
      const fg = x.createLinearGradient(-r, -r, r, r);
      fg.addColorStop(0, 'rgba(0,0,0,' + (.21 * fade).toFixed(3) + ')');
      fg.addColorStop(1, 'rgba(255,255,255,' + (.07 * fade).toFixed(3) + ')');
      x.fillStyle = fg; x.beginPath(); x.arc(0, 0, r - rimW, 0, TAU); x.fill();
    }
    if (r > 13) {                                       /* central peak */
      x.fillStyle = 'rgba(255,255,255,' + (.14 * fade).toFixed(3) + ')';
      x.beginPath(); x.arc(-r * .04, -r * .04, r * .11, 0, TAU); x.fill();
    }
    x.restore();
  }

  /* surface tooth: genuinely fine, or it just adds another layer of cloud
     and the basins disappear under it */
  x.globalCompositeOperation = 'overlay'; x.globalAlpha = .13;
  x.drawImage(fbmCanvas(S, S, 977, 2, 210, 1.3), 0, 0, S, S);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';

  /* the terminator side: the disc is not lit dead-on */
  const sh = x.createRadialGradient(S * .40, S * .38, S * .18, S * .52, S * .56, S * .72);
  sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.30)');
  x.fillStyle = sh; x.fillRect(0, 0, S, S);
  x.restore();

  /* a one-pixel feather on the limb so it is a moon in air, not a cut disc */
  const fe = x.createRadialGradient(S / 2, S / 2, R - 2.5, S / 2, S / 2, R);
  fe.addColorStop(0, 'rgba(0,0,0,1)'); fe.addColorStop(1, 'rgba(0,0,0,0)');
  x.globalCompositeOperation = 'destination-in';
  x.fillStyle = fe; x.fillRect(0, 0, S, S);
  x.globalCompositeOperation = 'source-over';
  return c;
}

/* soft round falloff — haze, embers, glows */
function texGlow(inner, mid) {
  const S = 256, c = cvs(S, S), x = c.getContext('2d');
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, inner || 'rgba(255,255,255,1)');
  g.addColorStop(.28, mid || 'rgba(255,255,255,.36)');
  g.addColorStop(.62, 'rgba(255,255,255,.07)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  return c;
}

/* one wisp — a round mote, not a streak. The whole read is a hard bright
   point sitting in a soft halo, so the falloff is deliberately uneven: almost
   all of the light is spent inside the first eighth of the radius and the rest
   is a wide, very faint bloom. A smooth gradient across the full radius gives
   an evenly lit blob with no centre to it. */
function texWisp() {
  const S = 128, c = cvs(S, S), x = c.getContext('2d');
  const g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0,   'rgba(255,255,255,1)');      /* the point itself */
  g.addColorStop(.07, 'rgba(236,250,250,.92)');
  g.addColorStop(.16, 'rgba(190,230,238,.40)');
  g.addColorStop(.34, 'rgba(132,192,212,.13)');
  g.addColorStop(.62, 'rgba(88,146,172,.035)');
  g.addColorStop(1,   'rgba(70,120,142,0)');
  x.fillStyle = g; x.fillRect(0, 0, S, S);
  return c;
}

/* ---------------------------------------------- 3 · the foreground cut-outs
   These are the "transparent PNG" layers: painted at high resolution with
   a ragged alpha edge, then hung in front of the type as real geometry so
   they parallax and sway.                                                */
function texGrassCutout(seed, opt) {
  opt = opt || {};
  const W = opt.w || 1024, H = opt.h || 512;
  const c = cvs(W, H), x = c.getContext('2d');
  const rnd = mulberry32(seed), n = noise2D(seed * 13 + 5);

  /* --- silhouette ------------------------------------------------- */
  const crest = opt.crest !== undefined ? opt.crest : .46;
  const peak  = opt.peak  !== undefined ? opt.peak  : .60;
  const wide  = opt.wide  !== undefined ? opt.wide  : .40;
  const prof = new Float32Array(W);
  for (let i = 0; i < W; i++) {
    const t = i / W;
    let m = Math.exp(-Math.pow((t - crest) / wide, 2) * 2.1);
    m += .46 * Math.exp(-Math.pow((t - crest - (opt.crest2 || .40)) / (wide * .62), 2) * 3.1);
    m += .30 * Math.exp(-Math.pow((t - crest + (opt.crest3 || .46)) / (wide * .70), 2) * 3.4);
    const g = fbm(n, t * 4.2, .5, 4, 2.05, .52) * .5 + .5;
    prof[i] = m * (.80 + .38 * g);
  }
  let pk = 0; for (let i = 0; i < W; i++) pk = Math.max(pk, prof[i]);
  for (let i = 0; i < W; i++) prof[i] *= H * peak / pk;
  const surf = i => H - prof[clamp(i | 0, 0, W - 1)];

  /* --- body ------------------------------------------------------- */
  x.beginPath(); x.moveTo(0, H);
  for (let i = 0; i < W; i += 3) x.lineTo(i, surf(i));
  x.lineTo(W, surf(W - 1)); x.lineTo(W, H); x.closePath();
  const bg = x.createLinearGradient(0, H - H * peak, 0, H);
  bg.addColorStop(0, '#1a2416'); bg.addColorStop(.38, '#0e150c'); bg.addColorStop(1, '#040604');
  x.fillStyle = bg; x.fill();
  x.save(); x.clip();
  x.globalCompositeOperation = 'overlay'; x.globalAlpha = .5;
  x.drawImage(fbmCanvas(1024, 512, seed + 3, 5, 3, 1), 0, 0, W, H);
  x.restore();
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';

  /* --- blades ----------------------------------------------------- */
  const LIGHT = opt.light || [-.42, -.91];            /* light comes from up-left */
  const N = Math.round((opt.blades || 15000) * .55);
  const blades = [];
  for (let k = 0; k < N; k++) {
    const i = (rnd() * W) | 0;
    const s = surf(i);
    /* bias the population toward the silhouette so the edge stays ragged */
    const depth = Math.pow(rnd(), 2.3);
    const by = s + depth * (H - s) + (rnd() - .5) * 6;
    if (by > H + 20) continue;
    blades.push({ i: i, by: by, depth: depth, r: rnd(), r2: rnd(), r3: rnd() });
  }
  blades.sort((a, b) => a.by - b.by);                 /* far (high) first */

  const LEN = (opt.len || 46) * (W / 2048);
  for (let k = 0; k < blades.length; k++) {
    const b = blades[k];
    const bx = b.i + (b.r - .5) * 5;
    const grow = 1 - .52 * b.depth;
    const len = LEN * (.36 + 1.05 * b.r2 * b.r2) * grow;
    let lean = (b.r3 - .5) * 1.5 + (opt.wind || .16);
    /* blades on the sunward flank lean into frame */
    const tipx = bx + lean * len * .95, tipy = b.by - len;
    const cx2 = bx + lean * len * .30, cy2 = b.by - len * .62;
    const w = (.9 + 1.9 * b.r) * grow * (W / 2048);

    /* shade: facing the key light, plus exposure to the sky at the crest */
    const dx = tipx - bx, dy = tipy - b.by, il = 1 / Math.hypot(dx, dy);
    const ndl = sat((-(dx * il) * LIGHT[0] - (dy * il) * LIGHT[1]) * .5 + .5);
    const open = Math.pow(1 - b.depth, 1.35);
    let l = .10 + .46 * open + .34 * ndl * open;
    const warm = sat(open * 1.25 - .42) * (opt.warm !== undefined ? opt.warm : 1);
    const r = (10 + 78 * l + 44 * warm) * (opt.tintR || 1);
    const g = (16 + 106 * l + 24 * warm) * (opt.tintG || 1);
    const bl = (12 + 80 * l + 16 * warm) * (opt.tintB || 1);
    x.fillStyle = hex(r, g, bl);
    x.beginPath();
    x.moveTo(bx - w, b.by);
    x.quadraticCurveTo(cx2 - w * .35, cy2, tipx, tipy);
    x.quadraticCurveTo(cx2 + w * .35, cy2, bx + w, b.by);
    x.closePath(); x.fill();
  }

  /* --- grade: red bounce from the sun, cold sky on the crest ------- */
  x.globalCompositeOperation = 'source-atop';
  const rb = x.createLinearGradient(opt.bounceFrom || W, 0, opt.bounceTo || 0, 0);
  rb.addColorStop(0, 'rgba(180,40,16,.24)'); rb.addColorStop(.55, 'rgba(140,32,14,.07)'); rb.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = rb; x.fillRect(0, 0, W, H);
  const sk = x.createLinearGradient(0, H - H * peak * 1.05, 0, H);
  sk.addColorStop(0, 'rgba(146,182,180,.13)'); sk.addColorStop(.5, 'rgba(0,0,0,0)'); sk.addColorStop(1, 'rgba(0,0,0,.70)');
  x.fillStyle = sk; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'source-over';
  return c;
}

/* wet foreground boulders */
function texRockCutout(seed, opt) {
  opt = opt || {};
  const W = opt.w || 1024, H = opt.h || 682;
  const c = cvs(W, H), x = c.getContext('2d');
  const rnd = mulberry32(seed), n = noise2D(seed * 7 + 11);
  const blobs = opt.blobs || [[.30, .70, .40, .34], [.66, .82, .38, .28], [.46, .96, .52, .34]];

  blobs.forEach((b, bi) => {
    const cx2 = b[0] * W, cy = b[1] * H, rx = b[2] * W * .5, ry = b[3] * H * .8;
    x.beginPath();
    for (let a = 0; a <= 128; a++) {
      const t = a / 128 * TAU;
      const k = 1 + .17 * fbm(n, Math.cos(t) * 1.7 + bi * 9, Math.sin(t) * 1.7, 4, 2.1, .55);
      const px = cx2 + Math.cos(t) * rx * k, py = cy + Math.sin(t) * ry * k;
      a === 0 ? x.moveTo(px, py) : x.lineTo(px, py);
    }
    x.closePath();
    const g = x.createLinearGradient(cx2 - rx, cy - ry, cx2 + rx * .4, cy + ry);
    const s = 1 - bi * .16;
    g.addColorStop(0, hex(30 * s, 39 * s, 40 * s));
    g.addColorStop(.42, hex(14 * s, 19 * s, 20 * s));
    g.addColorStop(1, hex(6, 9, 9));
    x.fillStyle = g; x.fill();
    x.save(); x.clip();
    x.globalCompositeOperation = 'overlay'; x.globalAlpha = .62;
    x.drawImage(fbmCanvas(768, 512, seed + bi * 31, 6, 4, 1.1), 0, 0, W, H);
    x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    /* facets */
    for (let f = 0; f < 26; f++) {
      x.beginPath();
      const fx = cx2 + (rnd() - .5) * rx * 2, fy = cy + (rnd() - .5) * ry * 1.6;
      x.moveTo(fx, fy);
      for (let v = 0; v < 3; v++) x.lineTo(fx + (rnd() - .5) * rx * .8, fy + (rnd() - .5) * ry * .6);
      x.closePath();
      x.fillStyle = rnd() > .5 ? 'rgba(255,255,255,.030)' : 'rgba(0,0,0,.14)';
      x.fill();
    }
    /* wet highlight along the upper rim */
    x.lineWidth = 3 + rnd() * 4; x.strokeStyle = 'rgba(178,206,206,.20)';
    x.beginPath();
    for (let a = 0; a <= 60; a++) {
      const t = Math.PI + a / 60 * Math.PI * .78;
      const k = 1 + .17 * fbm(n, Math.cos(t) * 1.7 + bi * 9, Math.sin(t) * 1.7, 4, 2.1, .55);
      const px = cx2 + Math.cos(t) * rx * k * .97, py = cy + Math.sin(t) * ry * k * .97;
      a === 0 ? x.moveTo(px, py) : x.lineTo(px, py);
    }
    x.stroke();
    x.restore();
  });

  /* a little moss where they meet the ground */
  x.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 2600; i++) {
    const px = rnd() * W, py = H - Math.pow(rnd(), 1.7) * H * .5;
    x.fillStyle = 'rgba(' + (40 + rnd() * 40 | 0) + ',' + (60 + rnd() * 46 | 0) + ',34,' + (.05 + rnd() * .22) + ')';
    x.fillRect(px, py, 1.6 + rnd() * 2.4, 3 + rnd() * 9);
  }
  const rb = x.createLinearGradient(W, 0, 0, 0);
  rb.addColorStop(0, 'rgba(190,48,22,.16)'); rb.addColorStop(.7, 'rgba(0,0,0,0)');
  x.fillStyle = rb; x.fillRect(0, 0, W, H);
  x.globalCompositeOperation = 'source-over';
  return c;
}

/* a maple bough leaning into the top of frame */
function texBranchCutout(seed) {
  const W = 1024, H = 682;
  const c = cvs(W, H), x = c.getContext('2d');
  const rnd = mulberry32(seed);
  const leaves = [];

  function bough(px, py, ang, len, wid, depth) {
    const steps = 7;
    let cx2 = px, cy = py, a = ang;
    x.beginPath(); x.moveTo(cx2, cy);
    for (let s = 0; s < steps; s++) {
      a += (rnd() - .5) * .30;
      cx2 += Math.cos(a) * len / steps; cy += Math.sin(a) * len / steps;
      x.lineTo(cx2, cy);
    }
    x.lineCap = 'round'; x.lineWidth = wid;
    x.strokeStyle = 'rgba(' + (26 + depth * 5 | 0) + ',' + (22 + depth * 4 | 0) + ',' + (22 + depth * 4 | 0) + ',1)';
    x.stroke();
    if (depth < 4 && len > 24) {
      const k = depth === 0 ? 3 : 2;
      for (let i = 0; i < k; i++) bough(cx2, cy, a + (rnd() - .5) * 1.25, len * (.58 + rnd() * .18), wid * .58, depth + 1);
    } else {
      for (let i = 0; i < 9; i++)
        leaves.push([cx2 + (rnd() - .5) * 52, cy + (rnd() - .5) * 52, rnd() * TAU, 8 + rnd() * 14, rnd()]);
    }
  }
  bough(W * 1.02, H * .06, Math.PI * .78, 280, 18, 0);
  bough(W * .86, -H * .02, Math.PI * .62, 220, 12, 1);

  const leafImg = texLeaf();
  const tint = cvs(128, 128), tx = tint.getContext('2d');
  leaves.forEach(l => {
    tx.clearRect(0, 0, 128, 128);
    tx.drawImage(leafImg, 0, 0);
    tx.globalCompositeOperation = 'source-in';
    const v = l[4];
    tx.fillStyle = hex(96 + v * 96, 14 + v * 22, 16 + v * 18);
    tx.fillRect(0, 0, 128, 128);
    tx.globalCompositeOperation = 'source-over';
    x.save(); x.translate(l[0], l[1]); x.rotate(l[2]);
    x.globalAlpha = .78 + v * .22;
    x.drawImage(tint, -l[3], -l[3], l[3] * 2, l[3] * 2);
    x.restore();
  });
  x.globalAlpha = 1;
  return c;
}
/* ================================================================= 4 · gl */
const canvas = document.getElementById('gl');
/* The layout viewport, not the window. On mobile `innerWidth` follows the
   initial containing block, which can run wider than the visual viewport —
   measured at 437 against a 390 screen — while `clientWidth` tracks what CSS
   actually lays out against. Sizing the canvas from `innerWidth` therefore
   renders a frame wider than the phone shows and drops the right edge of the
   scene off-screen, which is how the wordmark lost its last letter. Every
   size, aspect and pointer mapping below goes through these. */
const vpW = () => document.documentElement.clientWidth  || innerWidth;
const vpH = () => document.documentElement.clientHeight || innerHeight;
let renderer, scene, camera, maxAniso = 1;
const HI = qs('q', COARSE ? 'low' : 'high');
const LOW = HI === 'low';
const WANT_POST    = qs('post', '1') !== '0';
const WANT_SHADOW  = qs('shadow', LOW ? '0' : '1') !== '0';
const DPR_CAP      = qn('dpr', LOW ? 1.2 : 1.5);
const MIN_DPR      = 0.85;
/* the renderer trades resolution for frame rate on its own — the scene is
   fill-bound (five big alpha-blended veils plus a bloom chain), so pixels
   are the only knob worth turning on unknown hardware */
const PERF = { scale: 1, acc: 0, n: 0, locked: qs('adapt', '1') === '0' };
/* Adaptive rendering: full quality while interacting/settling, mild DPR
   reduction (1.0 on HiDPI, 0.85 floor on 1x) + ~10 fps after 10s idle,
   paused completely when tab is hidden or canvas is off-screen. */
const ADAPT = {
  idle: false,
  offscreen: false,
  idleMs: 10000,
  idleStep: 95,
  lastInput: performance.now(),
  rafId: 0,
  timerId: 0
};
function cancelScheduledFrame() {
  if (ADAPT.rafId) { cancelAnimationFrame(ADAPT.rafId); ADAPT.rafId = 0; }
  if (ADAPT.timerId) { clearTimeout(ADAPT.timerId); ADAPT.timerId = 0; }
}
function wake(immediate) {
  ADAPT.lastInput = performance.now();
  const wasIdle = ADAPT.idle;
  if (wasIdle) {
    ADAPT.idle = false;
    PERF.acc = 0; PERF.n = 0;
    if (renderer) resize();
  }
  if (!document.hidden && !ADAPT.offscreen && typeof running !== 'undefined') {
    if (!running) {
      running = true;
      tPrev = performance.now();
      queue();
    } else if (wasIdle || immediate) {
      cancelScheduledFrame();
      queue();
    }
  }
}

function initGL() {
  if (qs('nogl', '0') !== '0' || !window.THREE) throw new Error('webgl disabled');
  renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: !WANT_POST, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, DPR_CAP));
  /* updateStyle stays on: the stylesheet sizes the canvas at 100% of the
     initial containing block, which is the very box that runs wide on a
     phone. Writing the CSS size in pixels pins the element to the layout
     viewport the buffer was built for. */
  renderer.setSize(vpW(), vpH(), true);
  renderer.outputEncoding = WANT_POST ? THREE.LinearEncoding : THREE.sRGBEncoding;
  renderer.toneMapping = WANT_POST ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.setClearColor(0x0c0408, 1);
  if (WANT_SHADOW) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; }
  maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  scene = new THREE.Scene();
    /* Density puts the hall back in the air; the colour is what decides how
     dark it is back there. At this depth most of the building's pixel is
     fog rather than its own material — darkening the timber and the tiles
     moved the hall by 0.18 of a luminance unit, the fog colour moves it
     properly. And it reaches by distance, so the foreground does not
     follow it down. */
  scene.fog = new THREE.FogExp2(0x462b38, 0.0074);
  scene.background = new THREE.Color(0x3a1e2d);
  camera = new THREE.PerspectiveCamera(36, vpW() / vpH(), .35, 220);
  scene.add(camera);
}

function tx(canvasEl, o) {
  o = o || {};
  const t = new THREE.CanvasTexture(canvasEl);
  t.wrapS = t.wrapT = o.wrap || THREE.ClampToEdgeWrapping;
  if (o.repeat) t.repeat.set(o.repeat[0], o.repeat[1]);
  t.anisotropy = Math.min(o.aniso || 8, maxAniso);
  if (o.srgb !== false) t.encoding = THREE.sRGBEncoding;
  t.needsUpdate = true;
  return t;
}
/* HDR-bright emitters: values above 1 survive because the scene is rendered
   into a half-float buffer, and they are what the bloom feeds on */
const hdr = (r, g, b) => new THREE.Color().setRGB(r, g, b);

/* A {map, normal, rough} set hung on a standard material at one tiling. The
   colour is a multiplier on an already-dark albedo, so it is how a shared
   board or block library is re-tinted per use rather than regenerated.
   roughness stays at 1: the map carries the variation, and anything less
   scales the whole surface toward a polish it should not have. */
function surface(t, rep, o) {
  o = o || {};
  const wrap = THREE.RepeatWrapping, aniso = o.aniso || 8;
  const m = new THREE.MeshStandardMaterial({
    map: tx(t.map, { wrap: wrap, repeat: rep, aniso: aniso }),
    normalMap: tx(t.normal, { wrap: wrap, repeat: rep, srgb: false, aniso: aniso }),
    normalScale: new THREE.Vector2(o.normal === undefined ? .8 : o.normal,
                                   o.normal === undefined ? .8 : o.normal),
    color: o.color === undefined ? 0xffffff : o.color,
    roughness: o.roughness === undefined ? 1 : o.roughness,
    metalness: o.metalness === undefined ? .02 : o.metalness
  });
  if (t.rough) m.roughnessMap = tx(t.rough, { wrap: wrap, repeat: rep, srgb: false });
  return m;
}
/* The board and block libraries are generated once and shared. buildLantern
   alone is called six times, and a granite per lantern is six pointless
   canvases and six normal-map passes at load. */
const LIB = {};
const lib = (k, f) => (LIB[k] || (LIB[k] = f()));
/* the walls are boarded; a column, a sill and a rail are each one stick of
   wood and must not carry a joint down the middle of them */
const wallWood = () => lib('wallWood', () => texWood(3, { boards: 7 }));
const postWood = () => lib('postWood', () => texWood(29, { boards: 0 }));

/* sweep a polygonal cross-section along a path — kasagi, shimaki, beams */
function sweepPoly(points, profile) {
  const segs = points.length, np = profile.length;
  const pos = [], nor = [], uv = [], idx = [];
  const T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < segs; i++) {
    const p = points[i], a = points[Math.max(0, i - 1)], b = points[Math.min(segs - 1, i + 1)];
    T.subVectors(b, a).normalize();
    B.crossVectors(T, up).normalize();
    N.crossVectors(B, T).normalize();
    for (let j = 0; j < np; j++) {
      const u = profile[j][0], v = profile[j][1], l = Math.hypot(u, v) || 1;
      pos.push(p.x + B.x * u + N.x * v, p.y + B.y * u + N.y * v, p.z + B.z * u + N.z * v);
      nor.push(B.x * u / l + N.x * v / l, B.y * u / l + N.y * v / l, B.z * u / l + N.z * v / l);
      uv.push(j / np, i / (segs - 1));
    }
  }
  for (let i = 0; i < segs - 1; i++) for (let j = 0; j < np; j++) {
    const j2 = (j + 1) % np, a = i * np + j, b = i * np + j2, c = (i + 1) * np + j2, d = (i + 1) * np + j;
    idx.push(a, b, c, a, c, d);
  }
  /* caps */
  [0, segs - 1].forEach((ring, k) => {
    const base = pos.length / 3, p = points[ring];
    pos.push(p.x, p.y, p.z); nor.push(0, 0, k ? 1 : -1); uv.push(.5, .5);
    for (let j = 0; j < np; j++) {
      const a = ring * np + j, b = ring * np + (j + 1) % np;
      k ? idx.push(base, a, b) : idx.push(base, b, a);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
/* A temple roof. The height is a concave function of the Chebyshev distance
   from the ridge out to the eave, and the last fifth of that run flares back
   upward — that lift at the corners is the whole silhouette. Emitted solid:
   a top shell, an underside shell, and a fascia stitching the two rims. */
function roofGeo(A, B, R, Hr, thick, flare) {
  const NX = 52, NZ = 34, FL = flare === undefined ? .30 : flare, e = 1e-3;
  /* The lift has to be weighted toward the corners. Applied evenly along the
     eave it produces a raised rim the whole way round and the roof reads as a
     saucer; concentrated where the two runs meet, it reads as a temple. */
  const hAt = (x, z) => {
    const cx = Math.min(1, Math.abs(x) / A), cz = Math.min(1, Math.abs(z) / B);
    const tx = Math.max(0, (Math.abs(x) - R) / Math.max(A - R, 1e-4));
    const t = Math.min(1, Math.max(tx, cz));
    return Hr * Math.pow(1 - t, 1.45)
         + FL * Hr * smooth(.72, 1, t) * (.52 + .68 * Math.min(cx, cz));
  };
  const pos = [], nor = [], uv = [], idx = [];
  const N = new THREE.Vector3();
  const VPS = (NX + 1) * (NZ + 1);
  for (let k = 0; k < 2; k++) {
    for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) {
      const x = -A + 2 * A * i / NX, z = -B + 2 * B * j / NZ;
      N.set(-(hAt(x + e, z) - hAt(x - e, z)) / (2 * e), 1,
            -(hAt(x, z + e) - hAt(x, z - e)) / (2 * e)).normalize();
      if (k) N.negate();
      pos.push(x, hAt(x, z) - (k ? thick : 0), z);
      nor.push(N.x, N.y, N.z);
      /* one tile every seven metres: at half a metre the ribs land inside a
         pixel at this range and the mip chain averages them to flat grey */
      uv.push(x * .14, z * .14);
    }
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = k * VPS + j * (NX + 1) + i, b = a + 1, c = a + NX + 2, d = a + NX + 1;
      k ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d);
    }
  }
  /* fascia: its own ring of vertices so the eave edge keeps a sideways normal */
  const per = [];
  for (let i = 0; i <= NX; i++) per.push([i, 0]);
  for (let j = 1; j <= NZ; j++) per.push([NX, j]);
  for (let i = NX - 1; i >= 0; i--) per.push([i, NZ]);
  for (let j = NZ - 1; j >= 1; j--) per.push([0, j]);
  const base = pos.length / 3;
  per.forEach(p => {
    const x = -A + 2 * A * p[0] / NX, z = -B + 2 * B * p[1] / NZ;
    const nx = p[0] === 0 ? -1 : (p[0] === NX ? 1 : 0);
    const nz = p[1] === 0 ? -1 : (p[1] === NZ ? 1 : 0);
    const l = Math.hypot(nx, nz) || 1;
    const y = hAt(x, z);
    pos.push(x, y, z, x, y - thick, z);
    nor.push(nx / l, 0, nz / l, nx / l, 0, nz / l);
    uv.push(0, 0, 0, 1);
  });
  for (let i = 0; i < per.length; i++) {
    const a = base + i * 2, b = a + 1;
    const c = base + ((i + 1) % per.length) * 2, d = c + 1;
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

function mergeGeos(list) {
  let vN = 0, iN = 0;
  list.forEach(g => { vN += g.attributes.position.count; iN += g.index.count; });
  const pos = new Float32Array(vN * 3), nor = new Float32Array(vN * 3), uv = new Float32Array(vN * 2);
  const idx = vN > 65535 ? new Uint32Array(iN) : new Uint16Array(iN);
  let vo = 0, io = 0;
  list.forEach(g => {
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    uv.set(g.attributes.uv.array, vo * 2);
    const gi = g.index.array;
    for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo;
    io += gi.length; vo += g.attributes.position.count;
    g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/* ========================================================== 5 · the world */
const WORLD = {};                 /* named handles the page can animate */
const swayers = [];               /* things the wind touches */

/* ---- the site plan, in metres ----------------------------------------
   Everything downstream — camera waypoints, lantern rows, the moon — is
   pinned to these, so the approach can be re-proportioned in one place. */
const PODIUM    = 7.0;            /* how far the hall stands above the court */
const STEPS     = 40;
const STAIR_Z0  = -11.0;          /* the bottom riser                        */
const STAIR_RUN = .55;            /* → the flight tops out at z = −33        */
const STAIR_W   = 8.4;
const TEMPLE_Z  = -44;            /* the hall's centre line                   */

function buildShell() {
  const wallT = texWall();
  const wallMap = tx(wallT.map, { wrap: THREE.RepeatWrapping, repeat: [4, 1.4] });
  const wallNrm = tx(wallT.normal, { wrap: THREE.RepeatWrapping, repeat: [4, 1.4], srgb: false });
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallMap, normalMap: wallNrm, normalScale: new THREE.Vector2(.85, .85),
    roughness: .78, metalness: .05, color: 0x6e7880
  });
  /* The court used to be a roofless box. It is now an open mountain approach:
     nothing encloses the frame but the night, the ridge and the fog. */

  /* the sky, wrapped seamlessly in a 306-degree arc so diagonal camera angles never see an edge */
  const skyMap = tx(texSky());
  skyMap.wrapS = THREE.MirroredRepeatWrapping;
  skyMap.wrapT = THREE.ClampToEdgeWrapping;
  skyMap.repeat.set(-5.2, 1);
  skyMap.offset.set(3.1, 0);
  const sky = new THREE.Mesh(
    new THREE.CylinderGeometry(108, 108, 180, 48, 1, true, Math.PI * .15, Math.PI * 1.70),
    new THREE.MeshBasicMaterial({ color: hdr(1.06, 1.02, 1.04), map: skyMap,
      side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false }));
  sky.position.set(0, 60, 0); sky.renderOrder = 0; scene.add(sky);
  WORLD.sky = sky;

  /* the wooded ridge that closes the valley — softly tinted to sunset plum haze */
  const ridgeMap = tx(texRidge(), { wrap: THREE.RepeatWrapping, repeat: [3.4, 1] });
  const ridgeNearMap = tx(texRidge(), { wrap: THREE.RepeatWrapping, repeat: [2.2, 1] });
  [[-90, 13, 600, 26, 0], [-63, 9.5, 460, 19, 0]].forEach((r, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r[2], r[3]),
      new THREE.MeshBasicMaterial({ map: i ? ridgeNearMap : ridgeMap, transparent: true,
        color: i ? 0x241621 : 0x190e17, depthWrite: false, fog: false }));
    m.position.set(r[4], r[1], r[0]); m.renderOrder = 1; scene.add(m);
  });

  /* floor + grassy lawn + sloped podium embankments */
  const fT = texFloor();
  const gT = texLawnGrass();
  const grassFloorMat = new THREE.MeshStandardMaterial({
    map: tx(gT.map, { wrap: THREE.RepeatWrapping, repeat: [48, 38], aniso: 16 }),
    normalMap: tx(gT.normal, { wrap: THREE.RepeatWrapping, repeat: [48, 38], srgb: false, aniso: 16 }),
    roughnessMap: tx(gT.rough, { wrap: THREE.RepeatWrapping, repeat: [48, 38], srgb: false }),
    normalScale: new THREE.Vector2(.75, .75),
    roughness: .92, metalness: .01, color: 0xa8cc88,
    emissive: 0x0a1607, emissiveIntensity: .18
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(280, 220), grassFloorMat);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -18); floor.receiveShadow = true;
  scene.add(floor);
  WORLD.floor = floor; WORLD.floorMat = grassFloorMat;

  /* central wet-slate stone court walkway leading up to the stairs */
  const walkwayMat = new THREE.MeshStandardMaterial({
    map: tx(fT.map, { wrap: THREE.RepeatWrapping, repeat: [1.5, 4], aniso: 16 }),
    normalMap: tx(fT.normal, { wrap: THREE.RepeatWrapping, repeat: [1.5, 4], srgb: false, aniso: 16 }),
    roughnessMap: tx(fT.rough, { wrap: THREE.RepeatWrapping, repeat: [1.5, 4], srgb: false }),
    normalScale: new THREE.Vector2(.30, .30),
    roughness: .74, metalness: .06, color: 0x69757a
  });
  const walkway = new THREE.Mesh(new THREE.PlaneGeometry(10.8, 28), walkwayMat);
  walkway.rotation.x = -Math.PI / 2; walkway.position.set(0, .012, 3.0); walkway.receiveShadow = true;
  scene.add(walkway);
  WORLD.walkway = walkway;

  /* The podium, campus road & stairs use matte/textured stone and asphalt materials. */
  const rdT = texCampusRoad();
  const roadMat = new THREE.MeshStandardMaterial({
    map: tx(rdT.map, { wrap: THREE.RepeatWrapping, repeat: [36, 2.2], aniso: 16 }),
    normalMap: tx(rdT.normal, { wrap: THREE.RepeatWrapping, repeat: [36, 2.2], srgb: false, aniso: 16 }),
    roughnessMap: tx(rdT.rough, { wrap: THREE.RepeatWrapping, repeat: [36, 2.2], srgb: false }),
    normalScale: new THREE.Vector2(.85, .85), roughness: .86, metalness: .04, color: 0xb8c0cc
  });
  const cbT = texCurbBW();
  const curbMat = new THREE.MeshStandardMaterial({
    map: tx(cbT.map, { wrap: THREE.RepeatWrapping, repeat: [82, 1], aniso: 16 }),
    normalMap: tx(cbT.normal, { wrap: THREE.RepeatWrapping, repeat: [82, 1], srgb: false, aniso: 16 }),
    normalScale: new THREE.Vector2(.75, .75), roughness: .82, metalness: .04, color: 0xd0d4dc
  });
  const stT = texStairStone();
  const stairMat = new THREE.MeshStandardMaterial({
    map: tx(stT.map, { wrap: THREE.RepeatWrapping, repeat: [1, 1], aniso: 16 }),
    normalMap: tx(stT.normal, { wrap: THREE.RepeatWrapping, repeat: [1, 1], srgb: false, aniso: 16 }),
    roughnessMap: tx(stT.rough, { wrap: THREE.RepeatWrapping, repeat: [1, 1], srgb: false }),
    normalScale: new THREE.Vector2(1.15, 1.15), roughness: .84, metalness: .04, color: 0xe6eaf0,
    emissive: 0x2c262c, emissiveIntensity: .18
  });

  /* the structural podium under the hall + full-width asphalt campus road in front */
  const plat = new THREE.Mesh(new THREE.BoxGeometry(42, PODIUM - .03, 24), roadMat);
  plat.position.set(0, (PODIUM - .03) / 2, -45); plat.receiveShadow = true; plat.castShadow = true;
  scene.add(plat);
  const cope = new THREE.Mesh(new THREE.BoxGeometry(43, .34, 25), wallMat);
  cope.position.set(0, PODIUM - .20, -45); cope.receiveShadow = true; scene.add(cope);

  const road = new THREE.Mesh(new THREE.BoxGeometry(250, .36, 13.5), roadMat);
  road.position.set(0, PODIUM - .16, -39.5); road.receiveShadow = true; road.castShadow = true;
  scene.add(road);
  /* alternating black-and-white painted campus curbs along the road edge flanking the stairs */
  [-1, 1].forEach(dir => {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(115, .24, .36), curbMat);
    curb.position.set(dir * 62.45, PODIUM + .06, -32.78);
    curb.receiveShadow = true; curb.castShadow = true;
    scene.add(curb);
  });

  /* Sloped grassy embankments covering the empty ground up to the road curb at z = -33 */
  const SLOPE_Z0 = -13.5, SLOPE_Z1 = -32.8, SLOPE_Z2 = -33.3;
  const slopeN = noise2D(317);
  function slopeHeight(x, z) {
    if (z >= SLOPE_Z0) return 0;
    const t = clamp((SLOPE_Z0 - z) / (SLOPE_Z0 - SLOPE_Z1), 0, 1);
    const s = t * t * (3 - 2 * t);
    const undul = Math.sin(t * Math.PI) * .28 * fbm(slopeN, x * .11, z * .11, 3, 2, .5);
    return clamp(s * (PODIUM - .06) + undul, 0, PODIUM - .04);
  }
  WORLD.slopeY = slopeHeight;

  const grassSlopeMat = new THREE.MeshStandardMaterial({
    map: tx(gT.map, { wrap: THREE.RepeatWrapping, repeat: [1, 1], aniso: 16 }),
    normalMap: tx(gT.normal, { wrap: THREE.RepeatWrapping, repeat: [1, 1], srgb: false, aniso: 16 }),
    roughnessMap: tx(gT.rough, { wrap: THREE.RepeatWrapping, repeat: [1, 1], srgb: false }),
    normalScale: new THREE.Vector2(.75, .75),
    roughness: .92, metalness: .01, color: 0xa8cc88,
    emissive: 0x0a1607, emissiveIntensity: .18
  });
  WORLD.grassMat = grassSlopeMat;

  const NX = 34, NZ = 26;
  [-1, 1].forEach(side => {
    const posA = [], uvA = [], idxA = [];
    for (let iz = 0; iz <= NZ; iz++) {
      const tz = iz / NZ;
      const z = SLOPE_Z0 + tz * (SLOPE_Z2 - SLOPE_Z0);
      const stepAt = clamp((STAIR_Z0 - z) / STAIR_RUN, 0, STEPS);
      const stairHalf = (STAIR_W + (STEPS - stepAt) * .052) / 2;
      const xIn = stairHalf + .38;
      const xOut = 100.0;
      for (let ix = 0; ix <= NX; ix++) {
        const tx2 = ix / NX;
        const xAbs = xIn + tx2 * (xOut - xIn);
        const x = side * xAbs;
        const y = slopeHeight(x, z);
        posA.push(x, y, z);
        uvA.push(x * .173, z * .173);
      }
    }
    for (let iz = 0; iz < NZ; iz++) {
      for (let ix = 0; ix < NX; ix++) {
        const a = iz * (NX + 1) + ix;
        const b = a + 1;
        const c = a + (NX + 1);
        const d = c + 1;
        if (side > 0) {
          idxA.push(a, b, c, b, d, c);
        } else {
          idxA.push(a, c, b, b, c, d);
        }
      }
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.Float32BufferAttribute(posA, 3));
    sg.setAttribute('uv', new THREE.Float32BufferAttribute(uvA, 2));
    sg.setIndex(idxA);
    sg.computeVertexNormals();
    const sm = new THREE.Mesh(sg, grassSlopeMat);
    sm.receiveShadow = true; sm.castShadow = true;
    scene.add(sm);
  });

  /* 3D grass tufts scattered across the slopes and lawn margins so ridges look lush */
  const tuftCanvas = (() => {
    const W = 128, H = 128, c = cvs(W, H), x = c.getContext('2d'), rnd = mulberry32(91);
    for (let i = 0; i < 28; i++) {
      const bx = W * (.18 + rnd() * .64), lean = (rnd() - .5) * 34;
      const h = 48 + rnd() * 62;
      const g = x.createLinearGradient(bx, H, bx + lean, H - h);
      g.addColorStop(0, '#162810'); g.addColorStop(.55, '#2e521c'); g.addColorStop(1, '#588a32');
      x.strokeStyle = g; x.lineWidth = 2.2 + rnd() * 2.0; x.lineCap = 'round';
      x.beginPath(); x.moveTo(bx, H);
      x.quadraticCurveTo(bx + lean * .4, H - h * .55, bx + lean, H - h);
      x.stroke();
    }
    return c;
  })();
  const tuftMat = new THREE.MeshLambertMaterial({
    map: tx(tuftCanvas), alphaTest: .35, side: THREE.DoubleSide,
    color: 0xffffff, emissive: 0x0b1706, emissiveIntensity: .16
  });
  const tuftGeo = new THREE.PlaneGeometry(.95, .68);
  tuftGeo.translate(0, .30, 0);
  WORLD.tuftMat = tuftMat; WORLD.tuftGeo = tuftGeo;
  const tuftN = LOW ? 260 : 520;
  const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftN);
  const trnd = mulberry32(551), tm4 = new THREE.Matrix4(), te = new THREE.Euler(), tq = new THREE.Quaternion(), ts = new THREE.Vector3(), tp = new THREE.Vector3(), tc = new THREE.Color();
  for (let i = 0; i < tuftN; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    /* keep grass strictly on the side slopes before the top road curb (z = -32.8) and clear of stairs */
    const z = -6.0 - trnd() * 25.0;
    const stepAt = clamp((STAIR_Z0 - z) / STAIR_RUN, 0, STEPS);
    const minX = z > STAIR_Z0 ? 5.8 : (STAIR_W + (STEPS - stepAt) * .052) / 2 + 1.45;
    const x = side * (minX + trnd() * 16.5);
    const y = slopeHeight(x, z);
    tp.set(x, y - .04, z);
    te.set((trnd() - .5) * .22, trnd() * TAU, (trnd() - .5) * .18);
    tq.setFromEuler(te);
    const sc = .75 + trnd() * .85;
    ts.set(sc, sc * (.8 + trnd() * .45), sc);
    tm4.compose(tp, tq, ts);
    tuftInst.setMatrixAt(i, tm4);
    const br = .62 + trnd() * .48;
    tc.setRGB(br * .9, br, br * .85);
    tuftInst.setColorAt(i, tc);
  }
  tuftInst.instanceMatrix.needsUpdate = true;
  if (tuftInst.instanceColor) tuftInst.instanceColor.needsUpdate = true;
  tuftInst.frustumCulled = false;
  scene.add(tuftInst);

  /* mobile-only foreground floor 3D grass tufts so front court & Chapter 01 blend organically */
  const mobTuftN = 260;
  const mobTuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, mobTuftN);
  const mrnd = mulberry32(719);
  for (let i = 0; i < mobTuftN; i++) {
    /* cluster half along foreground bottom (Hero) and half along left-front (Chapter 01), clear of stair threshold */
    const cluster = i % 2;
    const z = cluster ? (2.0 + mrnd() * 14.5) : (1.5 + mrnd() * 13.0);
    const x = cluster ? (-10.2 + mrnd() * 8.4) : (-5.5 + mrnd() * 11.2);
    tp.set(x, -.02, z);
    te.set((mrnd() - .5) * .24, mrnd() * TAU, (mrnd() - .5) * .20);
    tq.setFromEuler(te);
    const sc = .60 + mrnd() * .68;
    ts.set(sc * 1.15, sc * (.85 + mrnd() * .45), sc * 1.15);
    tm4.compose(tp, tq, ts);
    mobTuftInst.setMatrixAt(i, tm4);
    const br = .45 + mrnd() * .38;
    tc.setRGB(br * .56, br * .64, br * .34);
    mobTuftInst.setColorAt(i, tc);
  }
  mobTuftInst.instanceMatrix.needsUpdate = true;
  if (mobTuftInst.instanceColor) mobTuftInst.instanceColor.needsUpdate = true;
  mobTuftInst.frustumCulled = false;
  mobTuftInst.visible = false;
  WORLD.mobTuft = mobTuftInst;
  scene.add(mobTuftInst);

  /* The flight. Forty risers merged into one buffer with per-step proportional
     stone-block UVs so carved masonry grain reads cleanly on every tread and riser. */
  const treads = [], cheeks = [];
  for (let i = 0; i < STEPS; i++) {
    const y = (i + 1) * (PODIUM / STEPS), z = STAIR_Z0 - (i + .5) * STAIR_RUN;
    const w = STAIR_W + (STEPS - i) * .052;               /* splayed at the foot */
    const tg = new THREE.BoxGeometry(w, PODIUM / STEPS + .04, STAIR_RUN + .04);
    const uvs = tg.attributes.uv, nrm = tg.attributes.normal;
    const vOff = (i % 4) * .25;
    for (let v = 0; v < uvs.count; v++) {
      const ny = Math.abs(nrm.getY(v)), nz = Math.abs(nrm.getZ(v));
      const uVal = uvs.getX(v) * (w / 4.2);
      const vVal = (ny > .5 ? uvs.getY(v) * .25 : (nz > .5 ? uvs.getY(v) * .22 : uvs.getY(v) * .25)) + vOff;
      uvs.setXY(v, uVal, vVal);
    }
    tg.translate(0, y - (PODIUM / STEPS) / 2, z);
    treads.push(tg);
    [-1, 1].forEach(s => cheeks.push(new THREE.BoxGeometry(.9, 1.5, STAIR_RUN + .06)
      .translate(s * (w / 2 + .45), y - .3, z)));
  }
  const stair = new THREE.Mesh(mergeGeos(treads), stairMat);
  stair.receiveShadow = true; stair.castShadow = true; scene.add(stair);
  const rail = new THREE.Mesh(mergeGeos(cheeks), wallMat);
  rail.receiveShadow = true; rail.castShadow = true; scene.add(rail);
}

/* ------------------------------------------------------- the worship hall
   A two-storey Sanmon on the podium at the head of the flight: charred
   timber, two flaring tiled roofs, a bracket band under each eave, and a
   ground floor lit from inside so the lattice reads as the only warm thing
   for two hundred metres.                                                 */
const SKY_DATA = 'data:image/jpeg;base64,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';
let skyImg = null;
function loadSkyImg() {
  return new Promise(resolve => {
    const img = new Image();
    img.onload = () => { skyImg = img; resolve(); };
    img.onerror = () => { skyImg = null; resolve(); };
    img.src = SKY_DATA;
  });
}
const BUILDING_SRC = '/secret-pathways-assets/generated/bit-building.webp';
const BUILDING_DATA = 'data:image/webp;base64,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';
let buildingImg = null;
function loadBuildingImg() {
  return new Promise(resolve => {
    const img = new Image();
    const finish = ok => { buildingImg = ok ? img : null; resolve(); };
    img.onload = () => finish(true);
    img.onerror = () => {
      if (typeof BUILDING_DATA !== 'undefined' && img.src !== BUILDING_DATA) {
        img.onerror = () => finish(false);
        img.src = BUILDING_DATA;
      } else finish(false);
    };
    img.src = (location.protocol === 'file:' && typeof BUILDING_DATA !== 'undefined')
      ? BUILDING_DATA : BUILDING_SRC;
  });
}

function buildTemple() {
  const g = new THREE.Group();
  const F = PODIUM;
  const bw = (buildingImg && buildingImg.naturalWidth) || 1012;
  const bh = (buildingImg && buildingImg.naturalHeight) || 322;
  const c = cvs(bw, bh), x = c.getContext('2d');
  if (buildingImg) x.drawImage(buildingImg, 0, 0, bw, bh);

  const H = 18.5;
  const W = H * (bw / bh);
  const bldgMat = new THREE.MeshBasicMaterial({
    map: tx(c, { aniso: 4 }),
    color: hdr(1.26, 1.20, 1.12),
    transparent: false,
    alphaTest: .45,
    depthWrite: true,
    toneMapped: false,
    fog: true
  });
  const bldg = new THREE.Mesh(new THREE.PlaneGeometry(W, H), bldgMat);
  bldg.position.set(0, F + H / 2 - .35, TEMPLE_Z + 1.5);
  bldg.renderOrder = 3;
  g.add(bldg);

  /* Seamlessly tile an 8-bay wing slice (x=34..226) past both edges so the
     building spans edge-to-edge on any widescreen viewport without stretching
     the central tower. */
  if (buildingImg) {
    const sx = 34, sw = 192;
    const wc = cvs(sw, bh), wx = wc.getContext('2d');
    wx.drawImage(buildingImg, sx, 0, sw, bh, 0, 0, sw, bh);
    const wingW = H * (sw / bh);
    const reps = 8, extW = wingW * reps;
    const joinX = W * (0.5 - 18 / bw);
    [-1, 1].forEach(dir => {
      const wMap = tx(wc, { wrap: THREE.RepeatWrapping, repeat: [reps, 1], aniso: 4 });
      const wing = new THREE.Mesh(new THREE.PlaneGeometry(extW, H),
        new THREE.MeshBasicMaterial({
          map: wMap, color: hdr(1.26, 1.20, 1.12), transparent: false, alphaTest: .45, depthWrite: true, toneMapped: false, fog: true
        }));
      wing.position.set(dir * (joinX + extW / 2), F + H / 2 - .35, TEMPLE_Z + 1.48);
      wing.renderOrder = 3;
      g.add(wing);
    });
  }
  WORLD.templeTop = F + H;

  scene.add(g); WORLD.temple = g;

  /* subtle warm glow over the top of the steps without tinting the building pink */
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(34, 16),
    new THREE.MeshBasicMaterial({ map: tx(texGlow('rgba(235,175,115,.40)', 'rgba(200,125,85,.15)')),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: .08 }));
  spill.position.set(0, F + 3.0, TEMPLE_Z + 5.6); spill.renderOrder = 2;
  scene.add(spill); WORLD.hallHalo = spill;

  /* light atmospheric sunset haze drifting softly across the building */
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(72, 22),
    new THREE.MeshBasicMaterial({ map: tx(texGlow('rgba(225,155,145,.36)', 'rgba(185,105,120,.15)')),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: .11 }));
  mist.position.set(0, F - 1.4, TEMPLE_Z + 9.0); mist.renderOrder = 2; scene.add(mist);
}

/* --------------------------------------------------- the vermilion moon
   Hung well behind the hall so the roof crosses its lower left — near
   enough to the ridge to sit in the mist, far enough that it never moves
   against the buildings when the rig drifts.                             */
const MOON = { x: 17.9, y: 31.9, z: -72, r: 8.6 };
function buildMoon() {
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(MOON.r * 2, MOON.r * 2),
    /* The whole blood-moon grade lives here, on a near-neutral albedo. The
       plate measures G/R ≈ B/R ≈ .48, but that is a *display* ratio: the map
       is decoded out of sRGB before this multiplies it, so the tint has to be
       written in linear, where the same look is ≈ .21. Reading the ratio
       straight off the reference is what left the moon a pale pink. */
    new THREE.MeshBasicMaterial({ map: tx(texMoon()), color: hdr(3.6, .64, .61),
      transparent: true, depthWrite: false, fog: false, toneMapped: false }));
  disc.position.set(MOON.x, MOON.y, MOON.z); disc.renderOrder = 1;
  scene.add(disc); WORLD.moon = disc;

  /* the air around it — a wide, weak corona that the bloom picks up */
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(MOON.r * 6.4, MOON.r * 6.4),
    new THREE.MeshBasicMaterial({ map: tx(texGlow('rgba(255,124,112,.90)', 'rgba(206,52,48,.26)')),
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: .44 }));
  halo.position.set(MOON.x, MOON.y, MOON.z - .3); halo.renderOrder = 0;
  scene.add(halo); WORLD.moonHalo = halo;
}
/* On a tall frame the rig steps back and its horizontal reach narrows, which
   would slide the moon off the right edge — draw it in by the same amount. */
function placeMoon() {
  if (!WORLD.moon) return;
  const x = MOON.x * (1 - .40 * aspectFix());
  WORLD.moon.position.x = x;
  WORLD.moonHalo.position.x = x;
}

/* Batch all static stone lanterns into 4 InstancedMeshes (vs ~78 draw calls)
   and use 2 regional warm PointLights flanking the approach (vs 6 PointLights). */
function buildLanterns(spots) {
  const N = spots.length;
  const stone = lib('lanternStone', () => surface(lib('granite', () => texStone(17)), [1.5, 1.5],
    { color: 0x9aa5a5, metalness: 0, normal: 1.45 }));
  const dark  = lib('lanternDark', () => surface(postWood(), [.9, .9],
    { color: 0xd8c2b6, metalness: .1, normal: .7 }));
  const paneMat = new THREE.MeshBasicMaterial({ color: hdr(2.3, .30, .085), fog: false, toneMapped: false });
  WORLD.lanternPane = paneMat;

  const stoneParts = [
    new THREE.CylinderGeometry(.44, .52, .26, 16).translate(0, .13, 0),
    new THREE.CylinderGeometry(.15, .18, 1.02, 12).translate(0, .77, 0),
    new THREE.CylinderGeometry(.42, .34, .13, 16).translate(0, 1.34, 0),
    new THREE.CylinderGeometry(.10, .62, .34, 4, 1).rotateY(Math.PI / 4).translate(0, 2.06, 0),
    new THREE.CylinderGeometry(.66, .70, .07, 4, 1).rotateY(Math.PI / 4).translate(0, 1.93, 0),
    new THREE.SphereGeometry(.09, 10, 8).translate(0, 2.28, 0),
    new THREE.ConeGeometry(.055, .16, 8).translate(0, 2.4, 0)
  ];
  const stoneGeo = mergeGeos(stoneParts);
  const boxGeo = new THREE.BoxGeometry(.50, .50, .50).translate(0, 1.66, 0);
  const paneParts = [[0, 0, .256, 0], [0, 0, -.256, Math.PI], [.256, 0, 0, Math.PI / 2], [-.256, 0, 0, -Math.PI / 2]].map(p =>
    new THREE.PlaneGeometry(.34, .34).rotateY(p[3]).translate(p[0], 1.66, p[2])
  );
  const paneGeo = mergeGeos(paneParts);

  const stoneInst = new THREE.InstancedMesh(stoneGeo, stone, N);
  const boxInst   = new THREE.InstancedMesh(boxGeo, dark, N);
  const paneInst  = new THREE.InstancedMesh(paneGeo, paneMat, N);
  stoneInst.castShadow = true; boxInst.castShadow = true;

  const glowMat = new THREE.MeshBasicMaterial({
    map: tx(texGlow('rgba(255,120,60,.9)', 'rgba(255,60,24,.28)')),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: .5
  });
  const glowInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(3.4, 3.4), glowMat, N);
  glowInst.renderOrder = 2; glowInst.frustumCulled = false;

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  const glowCenters = [];
  spots.forEach((sp, i) => {
    const s = sp.s || 1, y = sp.y || 0;
    pos.set(sp.x, y, sp.z); sc.set(s, s, s);
    m4.compose(pos, q, sc);
    stoneInst.setMatrixAt(i, m4);
    boxInst.setMatrixAt(i, m4);
    paneInst.setMatrixAt(i, m4);
    glowCenters.push({ x: sp.x, y: y + 1.66 * s, z: sp.z, s });
    pos.set(sp.x, y + 1.66 * s, sp.z);
    m4.compose(pos, q, sc);
    glowInst.setMatrixAt(i, m4);
  });
  stoneInst.instanceMatrix.needsUpdate = true;
  boxInst.instanceMatrix.needsUpdate = true;
  paneInst.instanceMatrix.needsUpdate = true;
  glowInst.instanceMatrix.needsUpdate = true;
  scene.add(stoneInst); scene.add(boxInst); scene.add(paneInst); scene.add(glowInst);

  WORLD.lanternGlowInst = { mesh: glowInst, list: glowCenters };
  WORLD.lanternLights = WORLD.lanternLights || [];
  [-1, 1].forEach(side => {
    const lt = new THREE.PointLight(0xff5a24, 3.2, 17, 2);
    lt.position.set(side * 5.8, 3.2, -14.2);
    scene.add(lt);
    WORLD.lanternLights.push(lt);
  });
}

function buildMaple(seed, x, z, scale, variant) {
  const side = variant || (x < 0 ? 'left' : 'right');
  const rnd = mulberry32(seed);
  const nz = noise2D(seed + 13);
  const parts = [];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3(), pos = new THREE.Vector3();

  function seg(from, to, r0, r1, radSeg) {
    dir.subVectors(to, from);
    const len = dir.length();
    if (len < 1e-4) return;
    dir.normalize();
    const geo = new THREE.CylinderGeometry(r1, r0, len, radSeg || 7, 1, false);
    Q.setFromUnitVectors(UP, dir);
    pos.addVectors(from, to).multiplyScalar(.5);
    M.compose(pos, Q, new THREE.Vector3(1, 1, 1));
    geo.applyMatrix4(M);
    parts.push(geo);
  }
  function limb(from, to, r0, r1, depth, maxD) {
    seg(from, to, r0, r1, depth === 0 ? 8 : 6);
    if (depth >= maxD) return;
    const baseDir = new THREE.Vector3().subVectors(to, from).normalize();
    const len = from.distanceTo(to) * (.70 + rnd() * .14);
    for (let i = 0; i < 2; i++) {
      const d = baseDir.clone();
      d.x += (rnd() - .5) * .95;
      d.z += (rnd() - .5) * .95;
      d.y += .22 + rnd() * .32;
      d.normalize();
      limb(to, to.clone().addScaledVector(d, len), r1, r1 * .64, depth + 1, maxD);
    }
  }

  const g = new THREE.Group();
  const scTree = scale || 1;
  const rotY = (rnd() - .5) * .22;
  const baseY = WORLD.slopeY ? Math.max(0, WORLD.slopeY(x, z) - .08) : 0;

  /* Slope-conformed grassy root collar sharing the exact ground grass texture & world UVs */
  const moundGrid = new THREE.PlaneGeometry(4.2, 4.2, 22, 22);
  moundGrid.rotateX(-Math.PI / 2);
  const mp = moundGrid.attributes.position;
  const muv = moundGrid.attributes.uv;
  const cosR = Math.cos(rotY), sinR = Math.sin(rotY);
  for (let i = 0; i < mp.count; i++) {
    const lx = mp.getX(i), lz = mp.getZ(i);
    const r2 = (lx * lx + lz * lz) / 2.2;
    const falloff = Math.exp(-r2 * 1.45);
    const wx = x + (lx * cosR + lz * sinR) * scTree;
    const wz = z + (-lx * sinR + lz * cosR) * scTree;
    const groundLocalY = WORLD.slopeY ? (WORLD.slopeY(wx, wz) - baseY) / scTree : 0;
    const swell = (.28 + .10 * fbm(nz, lx * 1.4, lz * 1.4, 3, 2, .5)) * falloff;
    /* taper outer rim slightly below slope so there is never an exposed edge */
    const et = clamp((Math.hypot(lx, lz) - 1.2) / .85, 0, 1);
    const edgeDrop = et * et * (3 - 2 * et) * .10;
    mp.setXYZ(i, lx, groundLocalY + swell - edgeDrop, lz);
    muv.setXY(i, wx * .173, wz * .173);
  }
  moundGrid.computeVertexNormals();
  const mound = new THREE.Mesh(moundGrid,
    WORLD.grassMat || new THREE.MeshStandardMaterial({ color: 0x1c3214, roughness: .94, metalness: 0 }));
  mound.receiveShadow = true;
  g.add(mound);

  /* ring of 3D grass tufts around the trunk & roots to blend the base organically */
  if (WORLD.tuftGeo && WORLD.tuftMat) {
    const baseTufts = 34;
    const btInst = new THREE.InstancedMesh(WORLD.tuftGeo, WORLD.tuftMat, baseTufts);
    const bm4 = new THREE.Matrix4(), be = new THREE.Euler(), bq = new THREE.Quaternion(), bsc = new THREE.Vector3(), bp = new THREE.Vector3(), bc = new THREE.Color();
    for (let i = 0; i < baseTufts; i++) {
      const a = (i / baseTufts) * TAU + (rnd() - .5) * .25;
      const rad = .48 + rnd() * 1.35;
      const lx = Math.cos(a) * rad, lz = Math.sin(a) * rad;
      const wx = x + (lx * cosR + lz * sinR) * scTree;
      const wz = z + (-lx * sinR + lz * cosR) * scTree;
      const r2 = (lx * lx + lz * lz) / 2.2;
      const groundLocalY = WORLD.slopeY ? (WORLD.slopeY(wx, wz) - baseY) / scTree : 0;
      const swell = .22 * Math.exp(-r2 * 1.45);
      bp.set(lx, groundLocalY + swell - .05, lz);
      be.set((rnd() - .5) * .20, rnd() * TAU, (rnd() - .5) * .18);
      bq.setFromEuler(be);
      const tsz = .68 + rnd() * .62;
      bsc.set(tsz, tsz * (.82 + rnd() * .42), tsz);
      bm4.compose(bp, bq, bsc);
      btInst.setMatrixAt(i, bm4);
      const br = .65 + rnd() * .40;
      bc.setRGB(br * .9, br, br * .85);
      btInst.setColorAt(i, bc);
    }
    btInst.instanceMatrix.needsUpdate = true;
    if (btInst.instanceColor) btInst.instanceColor.needsUpdate = true;
    btInst.frustumCulled = false;
    g.add(btInst);
  }

  const barkMat = new THREE.MeshStandardMaterial({
    color: 0x1e1713, roughness: .95, metalness: 0, side: THREE.DoubleSide
  });

  if (side === 'left') {
    /* Left tree (single broad dome): thick fluted/buttressed trunk with spreading scaffold limbs */
    seg(new THREE.Vector3(0, -.05, 0), new THREE.Vector3(0, 1.55, 0), .44, .30, 10);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + (rnd() - .5) * .25;
      seg(
        new THREE.Vector3(Math.cos(a) * .78, -.05, Math.sin(a) * .72),
        new THREE.Vector3(Math.cos(a) * .24, .82, Math.sin(a) * .22),
        .16, .09, 6
      );
    }
    [[-1.05, 2.75, .15], [1.08, 2.75, .12], [-.25, 2.95, -.75], [.25, 2.85, .75]].forEach(t => {
      limb(new THREE.Vector3(0, 1.40, 0), new THREE.Vector3(t[0], t[1], t[2]), .22, .14, 0, 2);
    });
  } else {
    /* Right tree (twin-lobed crown): multi-stemmed trunk with open see-through gaps & pale bark accents */
    const stems = [
      [new THREE.Vector3(-.42, -.05, .10), new THREE.Vector3(-.88, 1.85, .14), .24, .16],
      [new THREE.Vector3(-.02, -.05, -.08), new THREE.Vector3(-.08, 2.15, -.06), .26, .18],
      [new THREE.Vector3(.38, -.05, .08), new THREE.Vector3(.82, 1.78, .12), .23, .15]
    ];
    stems.forEach(st => limb(st[0], st[1], st[2], st[3], 0, 2));

    [-.34, .06].forEach(bx => {
      const patch = new THREE.Mesh(new THREE.CylinderGeometry(.12, .15, .44, 7),
        new THREE.MeshStandardMaterial({ color: 0x4b4a42, roughness: .92 }));
      patch.position.set(bx, .36, .14);
      g.add(patch);
    });
  }

  const trunk = new THREE.Mesh(mergeGeos(parts), barkMat);
  trunk.castShadow = true; trunk.receiveShadow = true;
  g.add(trunk);

  /* 3D canopy lobes: Left = single broad dome (5a3652a8.png), Right = twin-lobed split crown (af9a3544.png) */
  const lobes = side === 'left' ? [
    { c: [ .00,  4.85,  .00], rx: 2.10, ry: 2.00, rz: 1.95, n: 150 }, /* main tall dome peak */
    { c: [-1.58, 4.10,  .12], rx: 1.75, ry: 1.55, rz: 1.62, n: 110 }, /* left upper shoulder */
    { c: [ 1.58, 4.15,  .10], rx: 1.75, ry: 1.58, rz: 1.62, n: 110 }, /* right upper shoulder */
    { c: [-2.35, 2.75,  .22], rx: 1.68, ry: 1.32, rz: 1.55, n: 98 },  /* broad lower-left skirt */
    { c: [ 2.38, 2.72,  .18], rx: 1.75, ry: 1.35, rz: 1.60, n: 102 }, /* broad lower-right skirt */
    { c: [ .00,  3.10, 1.25], rx: 1.95, ry: 1.45, rz: 1.25, n: 96 },  /* front fullness */
    { c: [ .00,  3.25,-1.25], rx: 1.95, ry: 1.45, rz: 1.25, n: 84 }   /* rear fullness */
  ] : [
    { c: [-1.52, 4.55,  .08], rx: 1.72, ry: 1.65, rz: 1.58, n: 118 }, /* upper-left dome */
    { c: [ 1.18, 5.15,  .02], rx: 1.88, ry: 1.92, rz: 1.72, n: 138 }, /* taller upper-right peak */
    { c: [-2.22, 2.85,  .22], rx: 1.60, ry: 1.32, rz: 1.50, n: 96 },  /* lower-left skirt */
    { c: [ 2.15, 2.85,  .18], rx: 1.65, ry: 1.35, rz: 1.52, n: 100 }, /* lower-right skirt */
    { c: [-.15,  3.48,  .78], rx: 1.62, ry: 1.38, rz: 1.28, n: 88 },  /* front mid bridge */
    { c: [ .02,  3.68, -.78], rx: 1.62, ry: 1.40, rz: 1.28, n: 80 }   /* rear mid bridge */
  ];

  /* deep dark-green recessed interior shadow core (well inside the leaf shells
     so smooth geometry never pokes out as bald spots) */
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x040b02, roughness: 1.0, metalness: 0
  });
  const coreGeos = [];
  lobes.forEach((L, li) => {
    const cg = new THREE.SphereGeometry(1, 14, 10);
    const cp = cg.attributes.position;
    for (let i = 0; i < cp.count; i++) {
      const vx = cp.getX(i), vy = cp.getY(i), vz = cp.getZ(i);
      const d = .48 + .14 * fbm(nz, vx * 1.8 + li * 5, vy * 1.8 + vz, 3, 2, .5);
      cp.setXYZ(i, vx * L.rx * d, vy * L.ry * d, vz * L.rz * d);
    }
    cg.translate(L.c[0], L.c[1], L.c[2]);
    cg.computeVertexNormals();
    coreGeos.push(cg);
  });
  const coreMesh = new THREE.Mesh(mergeGeos(coreGeos), coreMat);
  coreMesh.castShadow = false; coreMesh.receiveShadow = true;
  g.add(coreMesh);

  const sprayTex = lib('tropicalSpray', () => tx(texTropicalSpray()));
  const leafGeo = new THREE.PlaneGeometry(1.24, 1.24);
  const leafMat = new THREE.MeshLambertMaterial({
    map: sprayTex,
    color: 0xffffff,
    alphaTest: .42,
    side: THREE.DoubleSide,
    emissive: 0x051003,
    emissiveIntensity: .10
  });

  /* dense two-shell Fibonacci distribution eliminates bald spots while keeping
     natural leaf-edge silhouettes and organic rim gaps */
  const mult = LOW ? 1.05 : 1.50;
  const GOLDEN = 2.399963229728653;
  const samples = [];
  lobes.forEach((L, li) => {
    const layers = [
      { rBase: .72, rJit: .10, share: .42 },
      { rBase: .96, rJit: .14, share: .58 }
    ];
    layers.forEach((lay, lj) => {
      const count = Math.round(L.n * mult * lay.share);
      const off = (li * 13 + lj * 7) * .618;
      for (let i = 0; i < count; i++) {
        const t = (i + .5) / count;
        const cosP = -.78 + t * 1.74 + (rnd() - .5) * .08;
        const clampedCos = clamp(cosP, -.92, .99);
        const sinP = Math.sqrt(Math.max(0, 1 - clampedCos * clampedCos));
        const u = i * GOLDEN + off + (rnd() - .5) * .35;
        const r = lay.rBase + (rnd() - .5) * lay.rJit;
        const lx = L.c[0] + L.rx * r * sinP * Math.cos(u);
        const ly = L.c[1] + L.ry * r * clampedCos;
        const lz = L.c[2] + L.rz * r * sinP * Math.sin(u);
        if (ly < 1.32) continue;
        samples.push({ x: lx, y: ly, z: lz, cx: L.c[0], cy: L.c[1], cz: L.c[2], r });
      }
    });
  });

  const inst = new THREE.InstancedMesh(leafGeo, leafMat, samples.length);
  const m4 = new THREE.Matrix4(), e = new THREE.Euler(), q2 = new THREE.Quaternion(), sc = new THREE.Vector3();
  const col = new THREE.Color();
  const out = new THREE.Vector3();

  samples.forEach((s, i) => {
    pos.set(s.x, s.y, s.z);
    out.set(s.x - s.cx, (s.y - s.cy) * .60 - .35, s.z - s.cz).normalize();
    e.set(
      (rnd() - .5) * .90 - .15,
      Math.atan2(out.x, out.z) + (rnd() - .5) * 1.45,
      (rnd() - .5) * .65
    );
    q2.setFromEuler(e);
    const sz = .90 + rnd() * .56;
    sc.set(sz, sz * (.94 + rnd() * .18), sz);
    m4.compose(pos, q2, sc);
    inst.setMatrixAt(i, m4);

    /* upper/outer sprays get rich forest green; inner/underside sprays get deep canopy shadow */
    const light = clamp((s.y - 1.5) / 5.2 * .52 + (s.r - .66) * 1.15 + (rnd() - .5) * .16, 0, 1);
    col.setRGB(
      .06 + light * .26,
      .18 + light * .42,
      .035 + light * .11
    );
    inst.setColorAt(i, col);
  });

  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.customDepthMaterial = lib('mapleDepthMat', () => new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking, map: sprayTex, alphaTest: .42
  }));
  inst.castShadow = true; inst.receiveShadow = false; inst.frustumCulled = false;

  g.add(inst);
  g.position.set(x, baseY, z);
  g.scale.setScalar(scTree);
  g.rotation.y = rotY;
  scene.add(g);

  /* foliage breathes gently in the wind */
  leafMat.onBeforeCompile = sh => {
    sh.uniforms.uT = WORLD.uT;
    sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n' +
      'vec3 wp = (instanceMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;\n' +
      'float ph = wp.x*1.5 + wp.z*1.2 + wp.y*.6;\n' +
      'transformed.x += sin(uT*1.2 + ph)*0.04;\n' +
      'transformed.z += cos(uT*0.95 + ph*1.3)*0.03;\n');
  };
  return g;
}

function buildRocks() {
  const mat = new THREE.MeshLambertMaterial({ color: 0x141a1c });
  const rnd = mulberry32(404), n = noise2D(88);
  const spots = [[-6.2, -5.4, .95], [-7.4, -2.1, .7], [6.6, -7.2, .8], [8.0, -4.0, 1.05],
                 [-9.0, -8.4, 1.15], [9.6, -9.2, .9], [3.4, -7.8, .55], [-3.2, -8.6, .6]];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
  const geos = spots.map((s, i) => {
    const geo = new THREE.SphereGeometry(s[2], 12, 8);
    const p = geo.attributes.position;
    for (let v = 0; v < p.count; v++) {
      const vx = p.getX(v), vy = p.getY(v), vz = p.getZ(v);
      const d = 1 + .34 * fbm(n, vx * 1.6 + i * 7, vz * 1.6 + vy, 3, 2.2, .5);
      p.setXYZ(v, vx * d, vy * d * .68, vz * d);
    }
    geo.computeVertexNormals();
    P.set(s[0], s[2] * .30, s[1]);
    E.set(rnd(), rnd() * TAU, rnd() * .4);
    Q.setFromEuler(E);
    M.compose(P, Q, S);
    geo.applyMatrix4(M);
    return geo;
  });
  const m = new THREE.Mesh(mergeGeos(geos), mat);
  m.castShadow = true; m.receiveShadow = true;
  scene.add(m);
}

/* ------------------------------- the transparent-PNG foreground layers */
function cutoutMaterial(canvasEl, sway) {
  const mat = new THREE.MeshBasicMaterial({
    map: tx(canvasEl, { aniso: 4 }), transparent: false, depthWrite: true,
    alphaTest: .35, side: THREE.DoubleSide, fog: true, color: 0xffffff
  });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uT = WORLD.uT;
    sh.uniforms.uSway = { value: sway || .07 };
    sh.vertexShader = 'uniform float uT;\nuniform float uSway;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n' +
      'float h = uv.y;\n' +
      'float ph = position.x*0.30 + float(gl_InstanceID)*0.0;\n' +
      'transformed.x += sin(uT*0.85 + ph)*uSway*h*h;\n' +
      'transformed.y += cos(uT*0.62 + ph*1.7)*uSway*0.35*h*h;\n');
    /* These plates are drawn to the edge of their own canvas — the grass runs
       straight off the left and the bottom — so every sheet ends on a hard
       straight line wherever its plane stops. Feathering the alpha at the
       edges lets each one dissolve into the scene instead of being cut out of
       it. Sides get the widest margin because that is where a bank of grass
       is read as ending; the crest needs none, the blades already taper. */
    sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>',
      'float feX = smoothstep(0.0, 0.11, vUv.x) * (1.0 - smoothstep(0.89, 1.0, vUv.x));\n' +
      'float feY = smoothstep(0.0, 0.07, vUv.y);\n' +
      'diffuseColor.a *= feX * feY;\n' +
      '#include <alphatest_fragment>');
  };
  return mat;
}

function buildForeground() {
  /* the plane widths are sized against the frustum at their own depth: a
     26-unit sheet two metres from the lens only shows its middle tenth */
  const layers = [
    /* name        canvas                                                                     x     y     z     w     h   sway */
    ['grassFar',  texGrassCutout(101, { crest: .30, peak: .46, wide: .42, blades: 11000, len: 34, warm: .70, crest2: .46, crest3: .40 }),
                  -3.4,  2.30, -0.4, 24, 12, .040],
    ['rockLeft',  texRockCutout(404, { blobs: [[.24, .78, .48, .38], [.58, .94, .46, .30], [.84, 1.06, .42, .28]] }),
                  -7.2,  2.20,  1.8, 17, 11.3, .010],
    ['grassMid',  texGrassCutout(202, { crest: .60, peak: .55, wide: .40, blades: 13000, len: 40, warm: .95, crest2: -.44, crest3: .34 }),
                   3.9,  2.31,  3.6, 15,  7.5, .062],
    ['grassNear', texGrassCutout(303, { crest: .42, peak: .62, wide: .48, blades: 16000, len: 50, warm: .85, crest2: .42, crest3: .44 }),
                  -1.9,  2.37,  5.6, 12,  6, .092],
    ['rockNear',  texRockCutout(606, { blobs: [[.18, .86, .54, .44], [.54, 1.02, .50, .36], [.86, .92, .40, .32]] }),
                  -6.6,  1.45,  6.0, 9, 6, .008],
    /* mobile-only extra foreground grass vector sheets for Hero center-front & Chapter 01 approach */
    ['grassMob1', texGrassCutout(707, { w: 512, h: 256, crest: .52, peak: .54, wide: .52, blades: 6500, len: 38, warm: .75, crest2: .36, crest3: .38 }),
                   0.8,  1.60,  9.6, 11, 4.6, .072, true],
    ['grassMob2', texGrassCutout(808, { w: 512, h: 256, crest: .44, peak: .58, wide: .54, blades: 6500, len: 42, warm: .82, crest2: .40, crest3: .42 }),
                  -1.0,  1.25, 12.8, 12, 4.6, .085, true],
    ['grassMob3', texGrassCutout(707, { w: 512, h: 256, crest: .48, peak: .56, wide: .54, blades: 6500, len: 40, warm: .78, crest2: .38, crest3: .36 }),
                  -4.6,  1.55, 12.6, 13, 5.0, .078, true],
    ['grassMob4', texGrassCutout(808, { w: 512, h: 256, crest: .55, peak: .56, wide: .56, blades: 6500, len: 44, warm: .84, crest2: -.36, crest3: .40 }),
                  -5.6,  1.25, 14.8, 12, 4.6, .090, true]
  ];
  WORLD.fg = [];
  layers.forEach(L => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(L[5], L[6], 12, 12), cutoutMaterial(L[1], L[7]));
    m.position.set(L[2], L[3], L[4]);
    m.userData.basePos = { x: L[2], y: L[3], z: L[4] };
    m.userData.mobileOnly = !!L[8];
    if (m.userData.mobileOnly) m.visible = false;
    m.renderOrder = 20 + WORLD.fg.length;
    m.name = L[0];
    m.frustumCulled = false;
    scene.add(m);
    WORLD.fg.push(m);
  });
  placeForegroundMobile();
}

/* On narrow mobile viewports fitAspect steps the camera back (+Z) and widens
   FOV, leaving a bare gap below the foreground grass over the front court;
   pull foreground grass forward and expand lawn texture over that floor area. */
function placeForegroundMobile() {
  const mob = vpW() <= 820 ? aspectFix() : 0;
  WORLD.isMob = mob > 0;
  if (WORLD.fg) {
    /* [dx, dy, dz, scaleY] */
    const OFF = {
      grassFar:  [ 0.0, -0.15, 3.6, 1.10 ],
      rockLeft:  [ 2.4, -0.15, 2.6, 1.00 ],
      grassMid:  [-1.0, -0.22, 4.8, 1.18 ],
      grassNear: [ 0.7, -0.20, 5.0, 1.20 ],
      rockNear:  [ 3.1, -0.25, 4.0, 1.00 ]
    };
    WORLD.fg.forEach(m => {
      if (m.userData.mobileOnly) {
        m.visible = WORLD.isMob;
        return;
      }
      const b = m.userData.basePos;
      const o = OFF[m.name];
      if (!b || !o) return;
      m.position.set(b.x + mob * o[0], b.y + mob * o[1], b.z + mob * o[2]);
      m.scale.set(1, lerp(1, o[3], mob), 1);
    });
  }
  if (WORLD.mobTuft) WORLD.mobTuft.visible = WORLD.isMob;
  if (WORLD.walkway) {
    const sy = lerp(1, 0.22, mob);
    WORLD.walkway.scale.y = sy;
    WORLD.walkway.position.z = -11.0 + 14.0 * sy;
  }
  if (WORLD.floorMat) {
    const rx = lerp(48, 22, mob), ry = lerp(38, 18, mob);
    [WORLD.floorMat.map, WORLD.floorMat.normalMap, WORLD.floorMat.roughnessMap].forEach(t => {
      if (t) t.repeat.set(rx, ry);
    });
  }
}

/* --------------------------------------------------- the giant wordmark */
const WORD_Z = 3.0;
const WORD_LOGO_SRC = '/secret-pathways-assets/generated/esummit-logo.webp';
const WORD_LOGO_DATA = 'data:image/webp;base64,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';
let wordImg = null;
function loadWordmarkImg() {
  return new Promise(resolve => {
    const img = new Image();
    const finish = ok => { wordImg = ok ? img : null; resolve(); };
    img.onload = () => finish(true);
    img.onerror = () => {
      if (typeof WORD_LOGO_DATA !== 'undefined' && img.src !== WORD_LOGO_DATA) {
        img.onerror = () => finish(false);
        img.src = WORD_LOGO_DATA;
      } else finish(false);
    };
    img.src = (location.protocol === 'file:' && typeof WORD_LOGO_DATA !== 'undefined')
      ? WORD_LOGO_DATA : WORD_LOGO_SRC;
  });
}
function buildWordmark() {
  const w = (wordImg && wordImg.naturalWidth) || 815;
  const h = (wordImg && wordImg.naturalHeight) || 184;
  const P = 24, cw = w + P * 2, ch = h + P * 2;
  const c = cvs(cw, ch), x = c.getContext('2d');
  if (wordImg) {
    /* soft layered drop shadow so white/crimson wordmark separates crisply from the building */
    x.save();
    x.shadowColor = 'rgba(10, 3, 8, 0.85)';
    x.shadowBlur = 20;
    x.shadowOffsetX = 0;
    x.shadowOffsetY = 5;
    x.drawImage(wordImg, P, P, w, h);
    x.shadowColor = 'rgba(18, 6, 14, 0.55)';
    x.shadowBlur = 8;
    x.shadowOffsetY = 2;
    x.drawImage(wordImg, P, P, w, h);
    x.restore();
    x.drawImage(wordImg, P, P, w, h);
  }

  const group = new THREE.Group();
  WORD.glyphs = [];
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch),
    new THREE.MeshBasicMaterial({ map: tx(c, { aniso: 16 }), color: hdr(1.28, 1.24, 1.26),
      transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false, opacity: 1 }));
  mesh.position.set(w / 2, h / 2, 0);
  mesh.renderOrder = 12;
  mesh.frustumCulled = false;
  mesh.userData.baseY = mesh.position.y;
  group.add(mesh);
  WORD.glyphs.push(mesh);

  group.position.z = WORD_Z;
  scene.add(group);
  WORD.group = group;
  WORD.ink = { xMin: 0, xMax: w, cx: w / 2, w: w, asc: h };
}
const WORD = { glyphs: [], group: null, ink: null, reveal: 0 };

/* --------------------------------------------------------- atmospherics */
function buildAtmosphere() {
  /* drifting haze slabs */
  const hazeTex = tx(texGlow('rgba(220,110,145,.45)', 'rgba(160,60,95,.16)'));
  WORLD.haze = [];
  const rnd = mulberry32(66);
  for (let i = 0; i < (LOW ? 4 : 6); i++) {
    const s = 12 + rnd() * 15;
    const h = new THREE.Mesh(new THREE.PlaneGeometry(s, s * .55),
      new THREE.MeshBasicMaterial({ map: hazeTex, transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, fog: false, opacity: .05 + rnd() * .07 }));
    h.position.set((rnd() - .5) * 44, 1.5 + rnd() * 10, -38 + rnd() * 40);
    h.renderOrder = 4;
    h.userData = { sp: .06 + rnd() * .12, ph: rnd() * TAU, x0: h.position.x };
    scene.add(h); WORLD.haze.push(h);
  }

  /* embers around the lantern and the disc */
  const N = LOW ? 220 : 460;
  const pos = new Float32Array(N * 3), seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (rnd() - .5) * 30; pos[i * 3 + 1] = rnd() * 11; pos[i * 3 + 2] = -26 + rnd() * 36;
    seed[i] = rnd();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const emb = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { uT: WORLD.uT, uTex: { value: tx(texGlow('rgba(255,190,140,1)', 'rgba(255,120,60,.35)')) },
      uSize: { value: vpH() * .5 } },
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader:
      'attribute float aSeed; uniform float uT; uniform float uSize; varying float vA;\n' +
      'void main(){ vec3 p=position;\n' +
      ' p.y = mod(p.y + uT*(0.14+aSeed*0.28), 11.5);\n' +
      ' p.x += sin(uT*0.36 + aSeed*22.0)*0.85;\n' +
      ' p.z += cos(uT*0.29 + aSeed*17.0)*0.7;\n' +
      ' vec4 mv = modelViewMatrix * vec4(p,1.0);\n' +
      ' vA = (0.25+aSeed*0.75) * smoothstep(11.5,7.0,p.y) * smoothstep(0.0,1.4,p.y);\n' +
      ' gl_PointSize = uSize*(0.010+aSeed*0.020)/max(-mv.z,0.6);\n' +
      ' gl_Position = projectionMatrix * mv; }',
    fragmentShader:
      'uniform sampler2D uTex; varying float vA;\n' +
      'void main(){ vec4 t=texture2D(uTex, gl_PointCoord);\n' +
      ' gl_FragColor = vec4(t.rgb*vec3(1.6,0.78,0.42), t.a*vA*0.75); }'
  }));
  emb.frustumCulled = false; emb.renderOrder = 5;
  scene.add(emb); WORLD.embers = emb;
}

/* ====================================================== 6b · the leaf fall
   The maples shed all the way through the chapter. The fall is anchored to
   the rig rather than to the court: every leaf keeps a real world position so
   its drift is honest, but any leaf that ends up further than LEAF_R from the
   camera in x or z is wrapped back across it. That way the count is what one
   screenful needs — a hundred and seventy — instead of what filling the whole
   valley would cost, and the frame is never empty however far the walk goes.

   A falling leaf is read by its tumble, not by its path. Each one turns on
   two axes at its own rate, so it presents its face, thins to an edge and
   comes back — which is the whole reason these are instanced quads and not
   points, since a point sprite cannot turn away from the camera. */
/* LEAF_AHEAD/LEAF_SPREAD is the disc leaves are recycled into, hung down the
   camera's own sight line; LEAF_R is only the far backstop for a rig that has
   walked out from under its weather. */
const LEAF_AHEAD = 11, LEAF_SPREAD = 12, LEAF_R = 30;
function buildLeafFall() {
  const N = LOW ? 110 : 260;
  const mat = new THREE.MeshLambertMaterial({
    map: tx(texLeaf()), alphaTest: .42, side: THREE.DoubleSide,
    color: 0x40080a,
    /* green and blue driven to nothing: the composite tone-maps at the end,
       and an emissive red with any green in it comes back out of that pink */
    emissive: 0x780200, emissiveIntensity: .72
  });
  const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(.40, .40), mat, N);
  inst.frustumCulled = false; inst.renderOrder = 5;
  inst.castShadow = inst.receiveShadow = false;
  const rnd = mulberry32(404), list = [];
  for (let i = 0; i < N; i++) list.push({
    x: (rnd() - .5) * 2 * LEAF_R, z: (rnd() - .5) * 2 * LEAF_R, y: rnd() * 26,
    fall: .5 + rnd() * .9,
    sway: .45 + rnd() * 1.5, swayPh: rnd() * TAU, swayAmp: .30 + rnd() * .95,
    spin: (rnd() - .5) * 2.6, roll: rnd() * TAU, rollSp: .5 + rnd() * 2.0,
    tilt: rnd() * TAU, s: .55 + rnd() * .9
  });
  scene.add(inst);
  WORLD.leaves = { mesh: inst, list: list };
}
const LEAF_M = new THREE.Matrix4(), LEAF_Q = new THREE.Quaternion();
const LEAF_E = new THREE.Euler(), LEAF_P = new THREE.Vector3(), LEAF_S = new THREE.Vector3();
const LEAF_F = new THREE.Vector3();
function updateLeaves(dt) {
  const LV = WORLD.leaves; if (!LV) return;
  const cy = camera.position.y, L = LV.list;
  /* Respawn ahead of the rig, not around it. A band centred on the camera
     spends nearly all of itself behind and beside the frustum — of a couple of
     hundred leaves only a dozen were ever on screen. Recycling them into the
     cone the camera is actually looking down puts the same count in frame
     several times over, and costs nothing. */
  camera.getWorldDirection(LEAF_F);
  LEAF_F.y = 0;
  if (LEAF_F.lengthSq() < 1e-6) LEAF_F.set(0, 0, -1); else LEAF_F.normalize();
  const fx = camera.position.x + LEAF_F.x * LEAF_AHEAD;
  const fz = camera.position.z + LEAF_F.z * LEAF_AHEAD;
  const seed = !LV.seeded; LV.seeded = true;
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    l.y -= l.fall * dt;
    l.roll += l.rollSp * dt;
    l.tilt += l.spin * dt;
    if (seed || l.y < cy - 10) {                /* back to the top of the band */
      l.y = seed ? cy - 10 + Math.random() * 26 : cy + 16;
      const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * LEAF_SPREAD;
      l.x = fx + Math.cos(a) * r;
      l.z = fz + Math.sin(a) * r;
    }
    /* the far wrap is a backstop for a rig that has walked away from its own
       leaves — it sits well outside the fog, so nothing is seen to jump */
    const cx = camera.position.x, cz = camera.position.z;
    if (l.x - cx > LEAF_R) l.x -= 2 * LEAF_R; else if (l.x - cx < -LEAF_R) l.x += 2 * LEAF_R;
    if (l.z - cz > LEAF_R) l.z -= 2 * LEAF_R; else if (l.z - cz < -LEAF_R) l.z += 2 * LEAF_R;
    /* the side-slip of a leaf shedding air off one edge, then the other */
    const sw = Math.sin(clock * l.sway + l.swayPh);
    LEAF_P.set(l.x + sw * l.swayAmp, l.y,
               l.z + Math.cos(clock * l.sway * .7 + l.swayPh) * l.swayAmp * .6);
    LEAF_E.set(l.roll, l.tilt, sw * .55);
    LEAF_Q.setFromEuler(LEAF_E);
    LEAF_S.setScalar(l.s);
    LEAF_M.compose(LEAF_P, LEAF_Q, LEAF_S);
    LV.mesh.setMatrixAt(i, LEAF_M);
  }
  LV.mesh.instanceMatrix.needsUpdate = true;
}

/* ==================================================== 6c · the cursor wisps
   A drift of cold motes that follows the pointer.

   It hangs as a child of the camera, so the pointer maps straight into camera
   space through the frustum's own half-height. Unprojecting onto a world
   plane each frame would instead pin the trail to the court, and the rig is
   always drifting — the wisps would swim across the screen whenever the
   camera moved rather than staying under the hand.

   Emission is by distance travelled, not elapsed time. A slow hand then lays
   a continuous drift and a fast one throws the motes apart, which is how a
   moving source actually sheds them; emitting on a timer gives an evenly
   spaced string of beads at every speed. */
const WISP_D = 3.4;
const WISP = { list: [], i: 0, acc: 0, ex: 0, ey: 0, lx: 0, ly: 0, idle: 0, seen: false };
function buildWisps() {
  if (COARSE) return;
  /* The motes are round, so nothing here is oriented: no per-particle angle,
     no rotated lookup. They are also small — a few pixels of core inside a
     faint halo — which is what lets the count go up without the additive fill
     that a screenful of big sprites costs. */
  const N = LOW ? 90 : 190;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(N), 1));
  g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(N), 1));
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { uTex: { value: tx(texWisp()) }, uPx: { value: vpH() } },
    transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, depthTest: false, fog: false,
    vertexShader:
      'attribute float aA; attribute float aS;\n' +
      'uniform float uPx; varying float vA;\n' +
      'void main(){ vA = aA;\n' +
      ' vec4 mv = modelViewMatrix * vec4(position,1.0);\n' +
      ' gl_PointSize = uPx * aS / max(-mv.z, 0.4);\n' +
      ' gl_Position = projectionMatrix * mv; }',
    fragmentShader:
      'uniform sampler2D uTex; varying float vA;\n' +
      'void main(){ if (vA <= 0.0) discard;\n' +
      ' vec4 t = texture2D(uTex, gl_PointCoord);\n' +
      ' gl_FragColor = vec4(t.rgb, t.a * vA); }'
  }));
  pts.frustumCulled = false; pts.renderOrder = 9;
  pts.layers.set(1);                    /* near the lens: never in the mirror */
  camera.add(pts);
  WISP.mesh = pts;
  for (let i = 0; i < N; i++) WISP.list.push({ life: 0, max: 1, vx: 0, vy: 0, sz: 0, ph: 0 });
}
/* the pointer, in camera space, on the plane the trail hangs on */
function wispPoint(nx, ny) {
  const hh = Math.tan(camera.fov * Math.PI / 360) * WISP_D;
  return [nx * hh * camera.aspect, ny * hh];
}
function updateWisps(dt) {
  if (!WISP.mesh) return;
  const g = WISP.mesh.geometry;
  const P = g.attributes.position.array, A = g.attributes.aA.array;
  const S = g.attributes.aS.array;
  const L = WISP.list, N = L.length;

  const pt = wispPoint(RIG.tmx, RIG.tmy);
  if (!WISP.seen) { WISP.ex = WISP.lx = pt[0]; WISP.ey = WISP.ly = pt[1]; WISP.seen = true; }
  /* the emitter trails the pointer slightly, which is what gives the drift
     its lag on a fast flick instead of snapping rigidly to the cursor */
  WISP.ex = damp(WISP.ex, pt[0], 16, dt);
  WISP.ey = damp(WISP.ey, pt[1], 16, dt);

  const dx = WISP.ex - WISP.lx, dy = WISP.ey - WISP.ly;
  const moved = Math.hypot(dx, dy);
  const ang = moved > 1e-5 ? Math.atan2(dy, dx) : 0;
  const spawn = (x, y, a, weak) => {
    const i = WISP.i; WISP.i = (i + 1) % N;      /* slot and state must pair:
       advancing first would put the position in the next slot and the life in
       this one, and every mote appears where the one before it started */
    const w = L[i], k = i * 3;
    /* The plane the trail hangs on is only about 2.2 units tall, so the
       scatter has to be read against that: a few hundredths of a unit is a
       thread stitched to the cursor, not a drift of motes. */
    P[k] = x + (Math.random() + Math.random() - 1) * .30;
    P[k + 1] = y + (Math.random() + Math.random() - 1) * .30;
    P[k + 2] = -WISP_D + (Math.random() - .5) * .9;
    w.life = 0; w.max = (weak ? 2.1 : 1.45) + Math.random() * 1.3;
    w.vx = -Math.cos(a) * .09 + (Math.random() - .5) * .38;
    w.vy = -Math.sin(a) * .09 + (Math.random() - .5) * .32 + .02;
    w.sz = (weak ? .018 : .024) + Math.random() * .026;
    w.ph = Math.random() * TAU;
  };

  WISP.acc += moved;
  const STEP = .030;
  let guard = 0;
  while (WISP.acc >= STEP && guard++ < 14) {
    WISP.acc -= STEP;
    /* lay each one at the distance along the segment it is actually owed, so a
       flick draws a spaced-out line instead of a clump at one end of it */
    const t = moved > 1e-6 ? Math.min(1, guard * STEP / moved) : 0;
    spawn(WISP.lx + dx * t, WISP.ly + dy * t, ang, false);
  }
  /* the faintest breath when the hand is still, so the cursor keeps an aura.
     Rarely, and barely buoyant: emit often here and a stationary pointer
     grows a permanent column of smoke up the middle of the frame. */
  WISP.idle += dt;
  if (WISP.idle > .42) { WISP.idle = 0; spawn(WISP.ex, WISP.ey, Math.random() * TAU, true); }
  WISP.lx = WISP.ex; WISP.ly = WISP.ey;

  for (let i = 0; i < N; i++) {
    const w = L[i], k = i * 3;
    if (w.life >= w.max) { A[i] = 0; continue; }
    w.life += dt;
    const u = w.life / w.max;
    /* curl, so the drift frays rather than blowing along one straight line */
    P[k]     += (w.vx + Math.sin(clock * 1.3 + w.ph) * .17) * dt;
    P[k + 1] += (w.vy + Math.cos(clock * 1.1 + w.ph * 1.7) * .14) * dt;
    /* light damping: they have to coast to carry the scatter outward, where
       the old rate stopped every mote within a tenth of a unit of its spawn */
    w.vx *= 1 - .5 * dt; w.vy = w.vy * (1 - .5 * dt) + .022 * dt;    /* it rises */
    A[i] = smooth(0, .12, u) * (1 - smooth(.22, 1, u)) * .9;
    S[i] = w.sz * (1 + u * .55);       /* a mote softens, it does not swell */
  }
  g.attributes.position.needsUpdate = true;
  g.attributes.aA.needsUpdate = true;
  g.attributes.aS.needsUpdate = true;
}

/* ====================================================== cloth · the plates
   Canvas UI's Cloth, ported off React and off the experimental html-in-canvas
   path it ships with. That path exists so the effect can hang arbitrary live
   HTML on the fabric — it captures the subtree with drawElementImage(), which
   is Chrome-behind-a-flag only, and the component falls back to a flat render
   everywhere else.

   Here the fabric only ever carries a still, so the capture is not needed at
   all: the plate is drawn cover-cropped into a 2-D canvas with the card's own
   two scrims baked on, and that canvas is uploaded straight to the texture.
   The simulation, both shader passes and the option set are the component's,
   unchanged. The result is that the effect runs in every WebGL2 browser
   rather than one flag.

   The grid is the component's 96 squared. Three of these on one page is a
   third of a million cell updates a second, so each one hard-stops when its
   card leaves the viewport and again once the wind dies and the fabric has
   settled — both already in the component, and both load-bearing here. */
const CLOTH_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aGrid;
layout(location = 1) in vec4 aData;
layout(location = 2) in vec2 aOffset;
uniform vec2 uRes; uniform vec2 uOut; uniform float uBleed; uniform float uFocal;
out vec2 vUv; out vec3 vNormal; out float vFold; out vec2 vLocal;
void main () {
  vUv = aGrid;
  float z = aData.x;
  vec2 nxy = aData.yz;
  vNormal = vec3(nxy, sqrt(max(1.0 - dot(nxy, nxy), 0.04)));
  vFold = aData.w;
  vLocal = aGrid * uRes;
  vec2 px = vLocal + aOffset + vec2(uBleed);
  vec2 ndc = (px / uOut) * 2.0 - 1.0;
  ndc.y = -ndc.y;
  float w = (uFocal - z) / uFocal;
  gl_Position = vec4(ndc, -z / uFocal, w);
}`;
const CLOTH_SDF = `
float fabricDist (vec2 p, vec2 size, float radius) {
  vec2 half_ = size * 0.5;
  float r = min(radius, min(half_.x, half_.y));
  vec2 q = abs(p - half_) - (half_ - vec2(r));
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}`;
const CLOTH_FRAG = `#version 300 es
precision highp float;
in vec2 vUv; in vec3 vNormal; in float vFold; in vec2 vLocal;
out vec4 outColor;
uniform sampler2D uContent; uniform float uMaxX; uniform float uLight;
uniform float uSheen; uniform vec3 uBacking; uniform vec2 uRes;
uniform float uRadius; uniform float uDark; uniform float uEdge;
${CLOTH_SDF}
void main () {
  vec2 uv = clamp(vUv, vec2(0.001), vec2(uMaxX - 0.001, 0.999));
  vec4 tex = texture(uContent, uv);
  vec3 fabric = mix(uBacking, tex.rgb, tex.a);
  vec3 n = normalize(vNormal);
  vec3 lightDir = normalize(vec3(-0.3, 0.42, 0.86));
  float diffFlat = 0.58 + 0.42 * lightDir.z;
  float diff = 0.58 + 0.42 * dot(n, lightDir);
  float shade = mix(1.0, (diff / diffFlat) * vFold, uLight);
  vec3 lit = fabric * shade;
  vec3 halfway = normalize(lightDir + vec3(0.0, 0.0, 1.0));
  float specFlat = pow(halfway.z, 34.0);
  float spec = max(pow(max(dot(n, halfway), 0.0), 34.0) - specFlat, 0.0) / (1.0 - specFlat);
  lit += uSheen * spec * mix(vec3(1.0), fabric, 0.35);
  float broadFlat = pow(halfway.z, 6.0);
  float broad = max(pow(max(dot(n, halfway), 0.0), 6.0) - broadFlat, 0.0) / (1.0 - broadFlat);
  lit += uDark * uLight * 0.3 * broad * vec3(1.0);
  float d = fabricDist(vLocal, uRes, uRadius);
  float hemT = smoothstep(0.0, 6.0, -d);
  lit *= mix(1.0, mix(0.93, 1.0, hemT), uLight * (1.0 - uDark));
  lit += vec3(uDark * uLight * 0.08 * (1.0 - hemT));
  /* The card's outline, drawn here rather than as a rule on the box: off the
     same distance field that cuts the fabric out, so it rides every fold,
     takes the perspective with it and rounds itself on the corners. A CSS
     outline can only ever trace the flat rectangle the cloth has left. */
  /* A hairline: the band is under a pixel wide and pulled tight against the
     cut, so it reads as an edge on the fabric rather than a drawn stroke. */
  float rim = smoothstep(1.05, 0.2, abs(d + 0.7));
  lit += rim * uEdge * vec3(0.874, 0.906, 0.878);

  float alpha = clamp(0.5 - d, 0.0, 1.0);
  outColor = vec4(clamp(lit, 0.0, 1.0), 1.0) * alpha;
}`;
const CLOTH_SHADOW_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aGrid;
layout(location = 1) in vec4 aData;
layout(location = 2) in vec2 aOffset;
uniform vec2 uRes; uniform vec2 uOut; uniform float uBleed;
out vec2 vLocal; out float vLift;
void main () {
  float z = aData.x;
  vLift = z;
  vLocal = aGrid * uRes;
  vec2 px = vLocal + aOffset + vec2(uBleed) + vec2(10.0, 14.0) + vec2(0.3, 0.42) * z;
  vec2 ndc = (px / uOut) * 2.0 - 1.0;
  ndc.y = -ndc.y;
  gl_Position = vec4(ndc, 0.0, 1.0);
}`;
const CLOTH_SHADOW_FRAG = `#version 300 es
precision highp float;
in vec2 vLocal; in float vLift;
out vec4 outColor;
uniform float uShadow; uniform vec2 uRes; uniform float uRadius; uniform float uDark;
${CLOTH_SDF}
void main () {
  float d = fabricDist(vLocal, uRes, uRadius);
  float a = uShadow * smoothstep(0.0, 30.0, -d);
  a *= mix(1.0, 0.55, clamp(vLift / 50.0, 0.0, 1.0));
  a *= mix(1.0, 0.55, uDark);
  outColor = vec4(vec3(uDark) * a, a);
}`;

const CL_SEG = 96, CL_NODES = CL_SEG + 1, CL_DT = 1 / 120;
const CL_WAVE = 30, CL_STIFF = 0.55, CL_GAIN = 5.0, CL_BLEED = 48;
const CLOTH_DEFAULTS = {
  pin: 'top', wind: 3, speed: .5, amplitude: 30, drape: 40, brush: 2.05,
  brushSize: 150, damping: 1, light: .5, sheen: .1, shadow: .25,
  cornerRadius: 20, backing: 'auto', perspective: 1200
};

function createCloth(output, plate, options) {
  const config = Object.assign({}, CLOTH_DEFAULTS, options || {});
  const wrapper = output.parentElement || output;
  output.style.top = output.style.left = -CL_BLEED + 'px';
  output.style.width = 'calc(100% + ' + CL_BLEED * 2 + 'px)';
  output.style.height = 'calc(100% + ' + CL_BLEED * 2 + 'px)';

  const gl = output.getContext('webgl2', { alpha: true, depth: false, stencil: false,
    antialias: true, premultipliedAlpha: true });
  if (!gl || gl.isContextLost()) return null;

  const compile = (type, text) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, text); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error('Cloth:', gl.getShaderInfoLog(sh));
    return sh;
  };
  const link = (v, f) => {
    const prog = gl.createProgram();
    const vs = compile(gl.VERTEX_SHADER, v), fs = compile(gl.FRAGMENT_SHADER, f);
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    const u = {}, n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const info = gl.getActiveUniform(prog, i);
      u[info.name] = gl.getUniformLocation(prog, info.name); }
    return { program: prog, vert: vs, frag: fs, uniforms: u };
  };
  const cloth = link(CLOTH_VERT, CLOTH_FRAG);
  const shadow = link(CLOTH_SHADOW_VERT, CLOTH_SHADOW_FRAG);

  const gridVerts = new Float32Array(CL_NODES * CL_NODES * 2);
  for (let y = 0; y < CL_NODES; y++) for (let x = 0; x < CL_NODES; x++) {
    const i = (y * CL_NODES + x) * 2;
    gridVerts[i] = x / CL_SEG; gridVerts[i + 1] = y / CL_SEG;
  }
  const idx = new Uint32Array(CL_SEG * CL_SEG * 6);
  let o = 0;
  for (let y = 0; y < CL_SEG; y++) for (let x = 0; x < CL_SEG; x++) {
    const a = y * CL_NODES + x, b = a + 1, c = a + CL_NODES, d = c + 1;
    idx[o++] = a; idx[o++] = c; idx[o++] = b; idx[o++] = b; idx[o++] = c; idx[o++] = d;
  }
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const gridBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, gridBuf);
  gl.bufferData(gl.ARRAY_BUFFER, gridVerts, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const dataBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, dataBuf);
  gl.bufferData(gl.ARRAY_BUFFER, CL_NODES * CL_NODES * 16, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 0, 0);
  const offBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, offBuf);
  gl.bufferData(gl.ARRAY_BUFFER, CL_NODES * CL_NODES * 8, gl.DYNAMIC_DRAW);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 0, 0);
  const idxBuf = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
  gl.bindVertexArray(null);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
    new Uint8Array([0, 0, 0, 0]));

  /* the one place this differs from the component: the plate goes straight in */
  function upload() {
    const c = plate();
    if (!c || !c.width) return;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  }

  function syncSize() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.max(1, Math.round(output.clientWidth * dpr));
    const h = Math.max(1, Math.round(output.clientHeight * dpr));
    if (output.width !== w || output.height !== h) { output.width = w; output.height = h; }
  }

  let hCur = new Float32Array(CL_NODES * CL_NODES);
  let hPrev = new Float32Array(CL_NODES * CL_NODES);
  let hNext = new Float32Array(CL_NODES * CL_NODES);
  const vData = new Float32Array(CL_NODES * CL_NODES * 4);
  const oData = new Float32Array(CL_NODES * CL_NODES * 2);
  const zF = new Float32Array(CL_NODES * CL_NODES);
  const rowF = new Float32Array(CL_NODES), colF = new Float32Array(CL_NODES);
  const hang = new Float32Array(CL_NODES);
  for (let a = 0; a < CL_NODES; a++) hang[a] = Math.pow(a / CL_SEG, 1.3);

  let simTime = Math.random() * 60, gust = .5, energy = 1;
  let edge = .048, edgeTo = .048;   /* barely there at rest, found on hover */
  const ptr = { x: -1e5, y: -1e5, inside: false };
  const touch = { x: -1e5, y: -1e5, vx: 0, vy: 0, s: 0 };
  const axisA = (x, y) => config.pin === 'top' ? y : config.pin === 'bottom' ? CL_SEG - y
    : config.pin === 'left' ? x : CL_SEG - x;
  const axisB = (x, y) => (config.pin === 'top' || config.pin === 'bottom') ? x : y;

  function stepSim(dt) {
    simTime += dt * Math.max(config.speed, 0);
    const t = simTime, windAmp = CL_GAIN * Math.max(config.wind, 0) * gust;
    const kb1 = (Math.PI * 2) / (CL_SEG / 1.5), kb2 = (Math.PI * 2) / (CL_SEG / 3.8);
    const ka = (Math.PI * 2) / (CL_SEG / 2.2);
    const w1 = CL_WAVE * kb1, w2 = CL_WAVE * kb2, drift = 1.8 * Math.sin(.23 * t);
    for (let b = 0; b < CL_NODES; b++)
      rowF[b] = Math.sin(kb1 * b - w1 * t + drift) + .45 * Math.sin(kb2 * b + w2 * t * .8 + 3);
    for (let a = 0; a < CL_NODES; a++)
      colF[a] = (.7 + .3 * Math.sin(ka * a - 1.7 * t)) * hang[a];
    const c2 = CL_WAVE * CL_WAVE, dt2 = dt * dt;
    const decay = Math.exp(-Math.min(Math.max(config.damping, .05), 8) * dt);
    for (let y = 0; y < CL_NODES; y++) {
      const up = Math.max(y - 1, 0) * CL_NODES, down = Math.min(y + 1, CL_SEG) * CL_NODES;
      const row = y * CL_NODES;
      for (let x = 0; x < CL_NODES; x++) {
        const i = row + x;
        const h = hCur[i];
        const lap = hCur[row + Math.max(x - 1, 0)] + hCur[row + Math.min(x + 1, CL_SEG)]
          + hCur[up + x] + hCur[down + x] - 4 * h;
        const force = windAmp * rowF[axisB(x, y)] * colF[axisA(x, y)];
        const next = 2 * h - hPrev[i] + dt2 * (c2 * lap - CL_STIFF * h + force);
        let v = h + (next - h) * decay;
        if (v > 3.5) v = 3.5; else if (v < -3.5) v = -3.5;
        hNext[i] = v;
      }
    }
    for (let b = 0; b < CL_NODES; b++) {
      let x = b, y = 0;
      if (config.pin === 'bottom') y = CL_SEG;
      else if (config.pin === 'left') { x = 0; y = b; }
      else if (config.pin === 'right') { x = CL_SEG; y = b; }
      hNext[y * CL_NODES + x] = 0;
    }
    const spent = hPrev; hPrev = hCur; hCur = hNext; hNext = spent;
  }

  function imprint(delta, width, height) {
    if (config.brush <= 0 || touch.s < .01) return;
    const cw = width / CL_SEG, ch = height / CL_SEG;
    const rx = Math.max(config.brushSize, 12) / cw, ry = Math.max(config.brushSize, 12) / ch;
    const gx = touch.x / cw, gy = touch.y / ch;
    const x0 = Math.max(Math.ceil(gx - 2.5 * rx), 0), x1 = Math.min(Math.floor(gx + 2.5 * rx), CL_SEG);
    const y0 = Math.max(Math.ceil(gy - 2.5 * ry), 0), y1 = Math.min(Math.floor(gy + 2.5 * ry), CL_SEG);
    const lift = 1.1 * Math.min(config.brush, 3) * touch.s, rate = Math.min(delta * 4, 1);
    for (let y = y0; y <= y1; y++) {
      const oy = (y - gy) / ry, row = y * CL_NODES;
      for (let x = x0; x <= x1; x++) {
        const ox = (x - gx) / rx, g = Math.exp(-(ox * ox + oy * oy));
        if (g < .02) continue;
        const i = row + x, pull = rate * g, goal = lift * g;
        hCur[i] += (goal - hCur[i]) * pull;
        hPrev[i] += (goal - hPrev[i]) * pull;
      }
    }
  }

  function foreshorten(stride, lineStride, ds, anchor, comp) {
    const ds2 = ds * ds;
    for (let l = 0; l < CL_NODES; l++) {
      const base = l * lineStride;
      oData[(base + anchor * stride) * 2 + comp] = 0;
      let cum = 0;
      for (let k = anchor + 1; k < CL_NODES; k++) {
        const i = base + k * stride, dz = zF[i] - zF[i - stride];
        cum += ds - Math.sqrt(Math.max(ds2 - dz * dz, 0));
        oData[i * 2 + comp] = -cum;
      }
      cum = 0;
      for (let k = anchor - 1; k >= 0; k--) {
        const i = base + k * stride, dz = zF[i] - zF[i + stride];
        cum += ds - Math.sqrt(Math.max(ds2 - dz * dz, 0));
        oData[i * 2 + comp] = cum;
      }
    }
  }

  function compose(width, height) {
    const amp = Math.max(config.amplitude, 0);
    const drape = config.drape * (.3 + .7 * gust);
    const cw = width / CL_SEG, ch = height / CL_SEG;
    let e = 0;
    for (let y = 0; y < CL_NODES; y++) {
      const row = y * CL_NODES;
      for (let x = 0; x < CL_NODES; x++) {
        const i = row + x, h = hCur[i];
        if (Math.abs(h) > e) e = Math.abs(h);
        zF[i] = amp * Math.tanh(h) + drape * hang[axisA(x, y)];
      }
    }
    energy = e;
    for (let y = 0; y < CL_NODES; y++) {
      const up = Math.max(y - 1, 0) * CL_NODES, down = Math.min(y + 1, CL_SEG) * CL_NODES;
      const row = y * CL_NODES;
      for (let x = 0; x < CL_NODES; x++) {
        const i = row + x;
        const l = row + Math.max(x - 1, 0), r = row + Math.min(x + 1, CL_SEG);
        const dzdx = (zF[r] - zF[l]) / (2 * cw), dzdy = (zF[down + x] - zF[up + x]) / (2 * ch);
        const inv = 1 / Math.hypot(dzdx, dzdy, 1);
        const curve = zF[l] + zF[r] + zF[up + x] + zF[down + x] - 4 * zF[i];
        let fold = 1 - curve * .01;
        if (fold < .86) fold = .86; else if (fold > 1.06) fold = 1.06;
        const q = i * 4;
        vData[q] = zF[i]; vData[q + 1] = -dzdx * inv; vData[q + 2] = -dzdy * inv; vData[q + 3] = fold;
      }
    }
    const mid = CL_SEG >> 1;
    if (config.pin === 'top' || config.pin === 'bottom') {
      foreshorten(CL_NODES, 1, ch, config.pin === 'top' ? 0 : CL_SEG, 1);
      foreshorten(1, CL_NODES, cw, mid, 0);
    } else {
      foreshorten(1, CL_NODES, cw, config.pin === 'left' ? 0 : CL_SEG, 0);
      foreshorten(CL_NODES, 1, ch, mid, 1);
    }
  }

  const backing = config.backing === 'auto' ? [.02, .026, .035] : config.backing;

  function draw() {
    const resW = Math.max(wrapper.clientWidth, 1), resH = Math.max(wrapper.clientHeight, 1);
    const outW = Math.max(output.clientWidth, 1), outH = Math.max(output.clientHeight, 1);
    const light = Math.min(Math.max(config.light, 0), 1);
    const radius = Math.max(config.cornerRadius, 0);
    const lum = .299 * backing[0] + .587 * backing[1] + .114 * backing[2];
    const dark = Math.min(Math.max((.5 - lum) / .35, 0), 1);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, output.width, output.height);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, dataBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, vData);
    gl.bindBuffer(gl.ARRAY_BUFFER, offBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, oData);

    gl.useProgram(shadow.program);
    gl.uniform2f(shadow.uniforms.uRes, resW, resH);
    gl.uniform2f(shadow.uniforms.uOut, outW, outH);
    gl.uniform1f(shadow.uniforms.uBleed, CL_BLEED);
    gl.uniform1f(shadow.uniforms.uShadow, Math.min(Math.max(config.shadow, 0), 1));
    gl.uniform1f(shadow.uniforms.uRadius, radius);
    gl.uniform1f(shadow.uniforms.uDark, dark);
    gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_INT, 0);

    gl.useProgram(cloth.program);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(cloth.uniforms.uContent, 0);
    gl.uniform2f(cloth.uniforms.uRes, resW, resH);
    gl.uniform2f(cloth.uniforms.uOut, outW, outH);
    gl.uniform1f(cloth.uniforms.uBleed, CL_BLEED);
    gl.uniform1f(cloth.uniforms.uFocal, Math.max(config.perspective, 200));
    gl.uniform1f(cloth.uniforms.uMaxX, 1);
    gl.uniform1f(cloth.uniforms.uLight, light);
    gl.uniform1f(cloth.uniforms.uSheen, Math.max(config.sheen, 0));
    gl.uniform1f(cloth.uniforms.uRadius, radius);
    gl.uniform1f(cloth.uniforms.uDark, dark);
    gl.uniform1f(cloth.uniforms.uEdge, edge);
    gl.uniform3f(cloth.uniforms.uBacking, backing[0], backing[1], backing[2]);
    gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);
  }

  let raf = 0, last = performance.now(), debt = 0, running = false, visible = false, dead = false;
  function frame(now) {
    if (dead) return;
    if (!visible) { running = false; return; }
    const delta = Math.min((now - last) / 1000, 1 / 12);
    if (ADAPT.idle && !ptr.inside && energy < .02 && (now - last) < ADAPT.idleStep) {
      raf = requestAnimationFrame(frame);
      return;
    }
    last = now;
    const width = Math.max(wrapper.clientWidth, 1), height = Math.max(wrapper.clientHeight, 1);
    if (!REDUCE) {
      const t = simTime;
      const target = Math.max(.55 + .35 * Math.sin(t * .31 + 1.3)
        + .25 * Math.sin(t * .83) * (.5 + .5 * Math.sin(t * .17)), .15);
      gust += (target - gust) * Math.min(delta * 2, 1);
      const sT = ptr.inside && config.brush > 0 ? 1 : 0;
      touch.s += (sT - touch.s) * Math.min(delta * (ptr.inside ? 8 : 2.5), 1);
      const om = 14;
      touch.vx += ((ptr.x - touch.x) * om * om - 2 * om * touch.vx) * delta;
      touch.vy += ((ptr.y - touch.y) * om * om - 2 * om * touch.vy) * delta;
      touch.x += touch.vx * delta; touch.y += touch.vy * delta;
      imprint(delta, width, height);
      edge += (edgeTo - edge) * Math.min(delta * 5, 1);
      debt = Math.min(debt + delta, CL_DT * 5);
      while (debt >= CL_DT) { stepSim(CL_DT); debt -= CL_DT; }
    }
    compose(width, height);
    draw();
    if (REDUCE || (config.wind <= .001 && energy < .004 && touch.s < .01)) { running = false; return; }
    raf = requestAnimationFrame(frame);
  }
  function start() {
    if (dead || running || !visible) return;
    running = true; last = performance.now(); raf = requestAnimationFrame(frame);
  }

  const ro = new ResizeObserver(() => { syncSize(); upload(); start(); });
  ro.observe(output);
  const io = new IntersectionObserver(es => {
    visible = es[es.length - 1] ? es[es.length - 1].isIntersecting : false;
    if (visible) start();
  });
  io.observe(output);
  const onMove = e => {
    const r = wrapper.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    if (touch.s < .01) { touch.x = x; touch.y = y; touch.vx = touch.vy = 0; }
    ptr.x = x; ptr.y = y; ptr.inside = true; start();
  };
  const onLeave = () => { ptr.inside = false; };
  wrapper.addEventListener('pointermove', onMove, { passive: true });
  wrapper.addEventListener('pointerleave', onLeave, { passive: true });
  const onHidden = () => { if (document.hidden) { running = false; cancelAnimationFrame(raf); } else start(); };
  document.addEventListener('visibilitychange', onHidden);

  syncSize(); upload(); compose(Math.max(wrapper.clientWidth, 1), Math.max(wrapper.clientHeight, 1));
  return { refresh(){ syncSize(); upload(); start(); }, wake: start,
           setEdge(v){ edgeTo = v; start(); } };
}

/* the plate: the card's own still, cover-cropped, carrying the two scrims the
   CSS used to lay over it — baked in so they ripple with the cloth instead of
   sitting flat on top of it */
function clothPlate(img, w, h) {
  const c = cvs(Math.max(1, w | 0), Math.max(1, h | 0)), x = c.getContext('2d');
  const s = Math.max(c.width / img.width, c.height / img.height);
  const dw = img.width * s, dh = img.height * s;
  x.drawImage(img, (c.width - dw) / 2, (c.height - dh) / 2, dw, dh);
  let g = x.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(.36, 'rgba(3,6,9,.05)'); g.addColorStop(1, 'rgba(3,6,9,.73)');
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  g = x.createLinearGradient(0, 0, 0, c.height);
  g.addColorStop(.46, 'rgba(4,6,9,0)'); g.addColorStop(1, 'rgba(4,6,9,.80)');
  x.fillStyle = g; x.fillRect(0, 0, c.width, c.height);
  return c;
}

function buildCardCloth() {
  if (COARSE) return;                     /* no pointer to brush it with */
  $$('.cards .card-fr').forEach(fr => {
    const url = (getComputedStyle(fr).backgroundImage.match(/url\(["']?([^"')]+)/) || [])[1];
    if (!url) return;
    const img = new Image();
    img.onload = () => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5);
      let plate = null, pw = 0, ph = 0;
      const get = () => {
        const w = Math.round(fr.clientWidth * dpr), h = Math.round(fr.clientHeight * dpr);
        if (!plate || w !== pw || h !== ph) { plate = clothPlate(img, w, h); pw = w; ph = h; }
        return plate;
      };
      const out = document.createElement('canvas');
      out.className = 'cloth-out'; out.setAttribute('aria-hidden', 'true');
      fr.appendChild(out);
      const inst = createCloth(out, get, { wind: 3, speed: .5, amplitude: 30, drape: 40,
        brush: 2.05, brushSize: 150, damping: 1, light: .5, sheen: .1, shadow: .25,
        cornerRadius: 20, perspective: 1200, pin: 'top' });
      /* only hide the card's own painting once the fabric is really carrying it */
      if (!inst) { out.remove(); return; }
      fr.classList.add('on-cloth');
      const card = fr.closest('.card') || fr;
      card.addEventListener('pointerenter', () => inst.setEdge(.185), { passive: true });
      card.addEventListener('pointerleave', () => inst.setEdge(.048), { passive: true });
    };
    img.onerror = () => {};
    img.src = url;
  });
}

function buildLights() {
  scene.add(new THREE.HemisphereLight(0xd89eb0, 0x182012, .30));

  const key = new THREE.DirectionalLight(0xffe0d0, 1.32);
  key.position.set(2.6, 21, 2.5);
  key.target.position.set(0, 2.2, -12.5); scene.add(key.target);
  if (WANT_SHADOW) {
    key.castShadow = true;
    const S = LOW ? 1024 : 2048;
    key.shadow.mapSize.set(S, S);
    const c = key.shadow.camera;
    c.left = -26; c.right = 26; c.top = 34; c.bottom = -16; c.near = 3; c.far = 78;
    key.shadow.bias = -0.0012; key.shadow.normalBias = .035; key.shadow.radius = 3.6;
  }
  scene.add(key); WORLD.key = key;

  /* sunset rim: coral-pink edge light across the roofs and tree crowns */
  const moonKey = new THREE.DirectionalLight(0xff8a84, .66);
  moonKey.position.set(26, 30, -60);
  moonKey.target.position.set(0, 8, -40); scene.add(moonKey.target);
  scene.add(moonKey);

  /* The hall's own lamps. */
  const hallL = new THREE.PointLight(0xff8a26, 2.5, 24, 2);
  hallL.position.set(0, PODIUM + 1.2, TEMPLE_Z + 8.6); scene.add(hallL); WORLD.hallLight = hallL;

  const fill = new THREE.PointLight(0xa4c8d8, 1.05, 32, 2);
  fill.position.set(-1, 13.5, -16.0); scene.add(fill);

  /* the flight is the spine of the composition — without a lamp of its own it
     falls into the same black as the ground and the eye has nothing to climb */
  const stairL = new THREE.PointLight(0xffa049, 4.2, 17, 2);
  stairL.position.set(0, 7.6, -26.0); scene.add(stairL);
}
/* ====================================================== 6 · planar mirror */
/* ================================================== 7 · post-processing */
const POST = { levels: [] };
const QUAD_VS = 'varying vec2 vUv;\nvoid main(){ vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }';

function initPost() {
  POST.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  POST.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  POST.quad.frustumCulled = false;
  POST.qScene = new THREE.Scene(); POST.qScene.add(POST.quad);
  POST.up = new THREE.ShaderMaterial({
    uniforms: { tS: { value: null }, uAmt: { value: 1 } }, vertexShader: QUAD_VS,
    fragmentShader: 'uniform sampler2D tS; uniform float uAmt; varying vec2 vUv;\nvoid main(){ gl_FragColor = vec4(texture2D(tS,vUv).rgb*uAmt, 1.0); }',
    blending: THREE.AdditiveBlending, transparent: true, depthTest: false, depthWrite: false
  });
  if (!WANT_POST) return;
  const w = renderer.domElement.width, h = renderer.domElement.height;
  const O = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.HalfFloatType, depthBuffer: false, stencilBuffer: false };
  POST.scene = new THREE.WebGLRenderTarget(w, h, Object.assign({}, O, { depthBuffer: true, samples: 0 }));
  let lw = Math.max(2, w >> 1), lh = Math.max(2, h >> 1);
  const N = 3;
  for (let i = 0; i < N; i++) {
    POST.levels.push({ a: new THREE.WebGLRenderTarget(lw, lh, O), b: new THREE.WebGLRenderTarget(lw, lh, O), w: lw, h: lh });
    lw = Math.max(2, lw >> 1); lh = Math.max(2, lh >> 1);
  }
  POST.bright = new THREE.ShaderMaterial({
    uniforms: { tS: { value: null }, uThr: { value: .86 }, uKnee: { value: .50 } },
    vertexShader: QUAD_VS,
    fragmentShader:
      'uniform sampler2D tS; uniform float uThr; uniform float uKnee; varying vec2 vUv;\n' +
      'void main(){ vec3 c = texture2D(tS, vUv).rgb;\n' +
      ' float l = dot(c, vec3(0.2126,0.7152,0.0722));\n' +
      ' float k = smoothstep(uThr, uThr+uKnee, l);\n' +
      ' gl_FragColor = vec4(c*k, 1.0); }'
  });
  POST.blur = new THREE.ShaderMaterial({
    uniforms: { tS: { value: null }, uDir: { value: new THREE.Vector2(1, 0) } },
    vertexShader: QUAD_VS,
    fragmentShader:
      'uniform sampler2D tS; uniform vec2 uDir; varying vec2 vUv;\n' +
      'void main(){ vec3 c = texture2D(tS, vUv).rgb * 0.2270270270;\n' +
      ' c += texture2D(tS, vUv + uDir*1.3846153846).rgb * 0.3162162162;\n' +
      ' c += texture2D(tS, vUv - uDir*1.3846153846).rgb * 0.3162162162;\n' +
      ' c += texture2D(tS, vUv + uDir*3.2307692308).rgb * 0.0702702703;\n' +
      ' c += texture2D(tS, vUv - uDir*3.2307692308).rgb * 0.0702702703;\n' +
      ' gl_FragColor = vec4(c, 1.0); }'
  });
  POST.comp = new THREE.ShaderMaterial({
    uniforms: {
      tS: { value: null }, tB: { value: null }, uRes: { value: new THREE.Vector2(w, h) },
      uT: { value: 0 }, uBloom: { value: .34 }, uCA: { value: 1 },
      uExp: { value: .71 }, uFade: { value: 1 }, uSat: { value: 1.14 }
    },
    vertexShader: QUAD_VS,
    fragmentShader:
      'uniform sampler2D tS; uniform sampler2D tB; uniform vec2 uRes;\n' +
      'uniform float uT, uBloom, uCA, uExp, uFade, uSat;\n' +
      'varying vec2 vUv;\n' +
      'vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }\n' +
      'void main(){\n' +
      ' vec2 d = vUv - 0.5; float r2 = dot(d,d);\n' +
      ' float ca = uCA * (0.30 + r2*2.6) * 0.0013;\n' +
      ' vec3 c;\n' +
      ' c.r = texture2D(tS, vUv + d*ca).r;\n' +
      ' c.g = texture2D(tS, vUv).g;\n' +
      ' c.b = texture2D(tS, vUv - d*ca).b;\n' +
      ' c += texture2D(tB, vUv).rgb * uBloom;\n' +
      ' c *= uExp;\n' +
      ' c = aces(c);\n' +
      ' float l = dot(c, vec3(0.2126,0.7152,0.0722));\n' +
      ' c = mix(vec3(l), c, uSat);\n' +
      ' c = mix(c, c*vec3(0.88,0.96,1.06), smoothstep(0.55,0.0,l)*0.38);\n' +    /* gentle cool-lavender shadows */
      ' c = mix(c, c*vec3(1.06,1.01,0.96), smoothstep(0.45,1.0,l)*0.32);\n' +   /* warm peach-pink sunset highs */
      ' c *= uFade;\n' +
      ' vec3 e = pow(max(c,0.0), vec3(1.0/2.2));\n' +
      ' e = clamp((e - 0.30) * 1.00 + 0.30, 0.0, 1.0);\n' +
      ' gl_FragColor = vec4( e, 1.0 );\n' +
      '}'
  });
}
function pass(mat, target, additive) {
  POST.quad.material = mat;
  renderer.setRenderTarget(target || null);
  if (!additive) renderer.clear(true, false, false);
  renderer.render(POST.qScene, POST.cam);
}
function renderPost() {
  const L = POST.levels;
  POST.bright.uniforms.tS.value = POST.scene.texture;
  pass(POST.bright, L[0].a);
  for (let i = 0; i < L.length; i++) {
    if (i > 0) { POST.up.blending = THREE.NoBlending; POST.up.uniforms.uAmt.value = 1; POST.up.uniforms.tS.value = L[i - 1].a; pass(POST.up, L[i].a); }
    POST.blur.uniforms.tS.value = L[i].a; POST.blur.uniforms.uDir.value.set(1 / L[i].w, 0); pass(POST.blur, L[i].b);
    POST.blur.uniforms.tS.value = L[i].b; POST.blur.uniforms.uDir.value.set(0, 1 / L[i].h); pass(POST.blur, L[i].a);
  }
  POST.up.blending = THREE.AdditiveBlending; POST.up.uniforms.uAmt.value = .58;
  for (let i = L.length - 1; i > 0; i--) { POST.up.uniforms.tS.value = L[i].a; pass(POST.up, L[i - 1].a, true); }
  POST.comp.uniforms.tS.value = POST.scene.texture;
  POST.comp.uniforms.tB.value = L[0].a;
  pass(POST.comp, null);
}

/* ================================================= 8 · the camera rig */
const CAM = [
  { p: [  0.0, 4.05, 13.6 ], t: [  0.0, 6.60, -18.0 ], fov: 36 },  /* 0 hero        */
  { p: [ -5.6, 2.35, 11.6 ], t: [  1.2, 5.60, -14.0 ], fov: 48 },  /* 1 the sanmon  */
  { p: [  1.2, 3.60,  2.2 ], t: [ -0.6, 7.50, -22.0 ], fov: 40 },  /* 2 gardens     */
  { p: [  5.2, 2.10, -3.4 ], t: [ -2.6, 7.00, -20.0 ], fov: 46 },  /* 3 craft       */
  { p: [  0.0, 7.60, -16.0 ], t: [  0.0, 13.0, -40.0 ], fov: 42 }, /* 4 afterlight  */
  { p: [  0.0, 10.5, -20.0 ], t: [  0.0, 3.00, -34.0 ], fov: 46 }  /* 5 footer      */
];
const RIG = { prog: 0, smooth: 0, mx: 0, my: 0, tmx: 0, tmy: 0, intro: 0, focus: -1, focusAmt: 0 };
let curveP, curveT, tmpCam;

function buildRig() {
  curveP = new THREE.CatmullRomCurve3(CAM.map(c => new THREE.Vector3(c.p[0], c.p[1], c.p[2])), false, 'catmullrom', .42);
  curveT = new THREE.CatmullRomCurve3(CAM.map(c => new THREE.Vector3(c.t[0], c.t[1], c.t[2])), false, 'catmullrom', .42);
  tmpCam = new THREE.PerspectiveCamera(CAM[0].fov, vpW() / vpH(), .35, 220);
  camera.layers.enable(1); camera.layers.enable(2);
}
const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _d = new THREE.Vector3();
/* Every waypoint is composed for a wide frame. On a tall one the same
   numbers crop the gate in half, so the rig steps back along its own view
   axis and opens up a little instead of letting the sides fall away. */
function aspectFix() { return clamp((1.62 - vpW() / vpH()) / 1.05, 0, 1); }
function fitAspect(p, t, fov) {
  const nf = aspectFix();
  if (nf <= 0) return fov;
  _d.subVectors(p, t).normalize();
  p.addScaledVector(_d, nf * 8.2);
  p.y += nf * 1.1;
  return fov * (1 + nf * .40);
}
function applyCamera() {
  const N = CAM.length - 1;
  const u = clamp(RIG.smooth / N, 0, 1);
  curveP.getPoint(u, _p); curveT.getPoint(u, _t);
  const i = clamp(Math.floor(RIG.smooth), 0, N - 1), f = clamp(RIG.smooth - i, 0, 1);
  let fov = lerp(CAM[i].fov, CAM[i + 1].fov, f);

  fov = fitAspect(_p, _t, fov);

  /* the opening dolly: a long lens easing in from further back */
  const io = 1 - RIG.intro;
  _p.z += io * 5.6; _p.y += io * 0.65; fov += io * 8;

  /* parallax — a hand-held drift, never enough to break the frame */
  const par = 1 - smooth(0, 1.6, RIG.smooth) * .55;
  _p.x += RIG.mx * 0.62 * par; _p.y += RIG.my * 0.34 * par;
  _t.x -= RIG.mx * 0.20 * par; _t.y -= RIG.my * 0.12 * par;

  camera.position.copy(_p);
  camera.lookAt(_t);
  if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
}

/* ============================================== 9 · scroll ↔ chapters */
const SECS = [].slice.call(document.querySelectorAll('[data-cam]'));
let anchors = [], maxScroll = 1, activeSec = 0;
function measure() {
  maxScroll = Math.max(1, document.documentElement.scrollHeight - vpH());
  anchors = SECS.map((el, i) => {
    if (i === 0) return 0;
    if (i === SECS.length - 1) return maxScroll;
    return clamp(el.offsetTop + el.offsetHeight * .5 - vpH() * .5, 0, maxScroll);
  });
  for (let i = 1; i < anchors.length; i++) anchors[i] = Math.max(anchors[i], anchors[i - 1] + 1);
}
function progressFor(y) {
  if (y <= anchors[0]) return 0;
  for (let i = 0; i < anchors.length - 1; i++)
    if (y <= anchors[i + 1]) return i + (y - anchors[i]) / (anchors[i + 1] - anchors[i]);
  return anchors.length - 1;
}

/* ============================================ 10 · the wordmark layout */
function layoutWord() {
  if (!WORD.group) return;
  const c = CAM[0];
  const hp = new THREE.Vector3(c.p[0], c.p[1], c.p[2]);
  const ht = new THREE.Vector3(c.t[0], c.t[1], c.t[2]);
  tmpCam.fov = fitAspect(hp, ht, c.fov);
  tmpCam.aspect = vpW() / vpH();
  tmpCam.position.copy(hp);
  tmpCam.lookAt(ht);
  tmpCam.updateProjectionMatrix(); tmpCam.updateMatrixWorld(true);
  const hit = (nx, ny) => {
    const v = new THREE.Vector3(nx, ny, .5).unproject(tmpCam).sub(tmpCam.position).normalize();
    return tmpCam.position.clone().addScaledVector(v, (WORD_Z - tmpCam.position.z) / v.z);
  };
  const L = hit(-1, 0), R = hit(1, 0);
  /* Judge the frame by its shape, not its width. What forces the word up and
     in is a *tall* frame, and a 768-wide tablet held upright is as tall as a
     phone — on a width test it took the desktop baseline and sat below the
     fold with only the top of the G showing. */
  const asp = vpW() / vpH();
  const narrow = asp < 1.05;
  /* Cap desktop height against viewport height so 16:9 screens keep clear of
     both the hero paragraph and the bottom-right preview card. */
  const maxW = (R.x - L.x) * (narrow ? .93 : .84);
  const maxH = (hit(0, 1).y - hit(0, -1).y) * (narrow ? .54 : .29);
  const s = Math.min(maxW / WORD.ink.w, maxH / WORD.ink.asc);
  /* on a tall frame the mounds sit near mid-height, so the baseline has to
     ride above them or the whole word disappears into the grass */
  const base = hit(0, narrow ? -.08 : -.34);
  WORD.group.scale.setScalar(s);
  WORD.group.position.set(-WORD.ink.cx * s, base.y, WORD_Z);
  WORD.rise = WORD.ink.asc * s * 1.25;
}

/* =================================================== 11 · page wiring */
const $  = s => document.querySelector(s);
const $$ = s => [].slice.call(document.querySelectorAll(s));
const nav = $('#nav'), preEl = $('#pre'), preFill = $('#pre-fill'), prePct = $('#pre-pct');

function wireReveals() {
  splitHeadingWords();
  const groups = new Map();
  const items = $$('[data-rv], .mask-line');
  items.forEach(el => {
    const key = el.parentElement;
    const arr = groups.get(key) || []; arr.push(el); groups.set(key, arr);
  });
  groups.forEach(arr => arr.forEach((el, i) => el.dataset.rvd = i * 85));
  const io = new IntersectionObserver(es => {
    es.forEach(e => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const d = parseFloat(e.target.dataset.rvd || 0);
      setTimeout(() => e.target.classList.add('rv-in'), REDUCE ? 0 : d);
    });
  }, { rootMargin: '0px 0px -10% 0px', threshold: .04 });
  items.forEach(el => { if (!el.closest('#hero')) io.observe(el); });
}

/* Word-level masks let every display heading arrive at a human reading pace.
   The original text remains the accessible label, while the visual words are
   explicitly presentational. The existing section observer still controls
   when each heading starts. */
function splitHeadingWords() {
  if (REDUCE) return;
  $$('h1.display, h2.display').forEach(heading => {
    const lines = heading.querySelectorAll('.mask-line');
    const targets = lines.length ? [].slice.call(lines) : [heading];
    targets.forEach(target => {
      if (target.dataset.wordReady === 'true') return;
      const phrase = target.textContent.replace(/\s+/g, ' ').trim();
      if (!phrase) return;
      target.dataset.wordReady = 'true';
      target.classList.add('word-reveal');
      target.setAttribute('aria-label', phrase);
      target.textContent = '';
      phrase.split(' ').forEach((word, i) => {
        if (i) target.appendChild(document.createTextNode(' '));
        const mask = document.createElement('span');
        const inner = document.createElement('span');
        mask.className = 'word-mask'; mask.setAttribute('aria-hidden', 'true');
        inner.className = 'word'; inner.textContent = word;
        inner.style.setProperty('--word-delay', (i * 72) + 'ms');
        mask.appendChild(inner); target.appendChild(mask);
      });
    });
  });
}

/* ------------------------------------------------------ leaving the hero
   Everything along the foot of the hero is spent the moment the walk starts:
   the cue has been read, the four chapters have been offered, the preview has
   been seen, and the scrim under them is only there to hold the type off the
   sanctuary. Letting the block slide away together reads as the page moving;
   giving each piece its own window empties the foot one element at a time
   instead, which reads as the hero standing down.

   The preview window is not staggered with the rest. It is the largest,
   flattest thing in the frame and a slow fade just dims it in place, so it
   goes early, goes quickly, and dissolves rather than fades: the blur is what
   makes the frame look like it is letting go of it rather than turning it
   down.

   Nothing is written until the scroll actually leaves zero, and everything is
   handed back the moment it returns: these elements carry the page's own
   entrance reveal, and an inline opacity set at rest would pre-empt it. */
function wireHeroExit() {
  const hero = $('#hero'); if (!hero) return;
  /* at = where in the exit it starts, span = how long it takes to go */
  const seq = [
    { el: $('.peek'),      at: .00, span: .26, blur: 10 },
    { el: $('.hero-cue'),  at: .10, span: .30, shift: true },
    ...$$('.chip').map((el, i) => ({ el: el, at: .20 + i * .10, span: .30, shift: true })),
    { el: $('.chapters'),  at: .60, span: .30 },  /* shifting it carries the chips twice */
    { el: $('.hero-side'), at: .70, span: .30 }   /* its transform is the centring -50% */
  ].filter(o => o.el);
  let on = false;
  const apply = () => {
    const t = clamp(scrollY / Math.max(1, vpH() * .58), 0, 1);
    if (t <= 0) {
      if (!on) return;
      seq.forEach(o => {
        o.el.style.opacity = ''; o.el.style.transform = ''; o.el.style.filter = '';
        o.el.style.pointerEvents = ''; o.el.style.transition = '';
      });
      on = false; return;
    }
    on = true;
    seq.forEach(o => {
      /* these carry the reveal's own .9s opacity transition, which would
         animate every value written here — the fade would then trail the
         scroll by most of a second and stop reading as scroll-driven */
      o.el.style.transition = 'none';
      const a = 1 - smooth(o.at, o.at + o.span, t);
      o.el.style.opacity = a.toFixed(3);
      if (o.shift) o.el.style.transform = 'translate3d(0,' + ((1 - a) * 15).toFixed(1) + 'px,0)';
      if (o.blur) o.el.style.filter = a > .999 ? '' : 'blur(' + ((1 - a) * o.blur).toFixed(1) + 'px)';
      o.el.style.pointerEvents = a < .05 ? 'none' : '';
    });
  };
  addEventListener('scroll', apply, { passive: true });
  addEventListener('resize', apply, { passive: true });
  apply();
}

function wireNav() {
  let last = 0;
  const rail = $('#rail');
  const names = ['The Hidden Gate', 'The Sanmon', 'Still Gardens', 'Sacred Craft', 'Afterlight', 'Colophon'];
  SECS.forEach((s, i) => {
    const b = document.createElement('button');
    b.innerHTML = '<i></i>'; b.title = names[i] || '';
    b.setAttribute('aria-label', names[i] || 'section');
    b.addEventListener('click', () => scrollTo({ top: anchors[i], behavior: REDUCE ? 'auto' : 'smooth' }));
    rail.appendChild(b);
  });
  const dots = $$('#rail button');
  const links = $$('.nav-link');
  const burger = $('.nav-burger');
  const closeMenu = () => {
    nav.classList.remove('menu-open');
    burger.classList.remove('active');
    burger.setAttribute('aria-expanded', 'false');
    document.documentElement.classList.remove('nav-open');
  };
  const setMenu = open => {
    /* clear the scroll-hide before the sheet opens: leaving it set would ease
       the bar back down on close, promoting it again under the outgoing sheet */
    if (open) nav.classList.remove('hide');
    nav.classList.toggle('menu-open', open);
    burger.classList.toggle('active', open);
    burger.setAttribute('aria-expanded', String(open));
    document.documentElement.classList.toggle('nav-open', open);
  };
  burger.setAttribute('aria-controls', 'navlinks');
  burger.setAttribute('aria-expanded', 'false');
  burger.addEventListener('click', () => {
    if (vpW() > 820) return;
    setMenu(!nav.classList.contains('menu-open'));
  });
  links.forEach(link => link.addEventListener('click', closeMenu));
  addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
  addEventListener('resize', () => { if (vpW() > 820) closeMenu(); }, { passive:true });
  /* Which chapter each link actually points at, read off its href. The old
     rule was positional — link i lit for section i+1 — which silently assumed
     one link per section in matching order. With five links over four chapters
     every entry past the third lit for its neighbour: standing in Afterlight
     highlighted Stories. Reading the destination cannot drift. */
  const linkSec = links.map(l => SECS.indexOf(document.querySelector(l.getAttribute('href'))));
  window.addEventListener('scroll', () => {
    const y = scrollY;
    nav.classList.toggle('stuck', y > 40);
    /* and don't even mark it hidden while the menu is open, or the class lands
       the moment the sheet closes and the bar blinks away under the thumb */
    nav.classList.toggle('hide',
      !nav.classList.contains('menu-open') && y > last + 4 && y > vpH() * .8);
    last = y;
    const a = Math.round(progressFor(y));
    if (a !== activeSec) {
      activeSec = a;
      dots.forEach((d, i) => d.classList.toggle('on', i === a));
      links.forEach((l, i) => l.classList.toggle('on', linkSec[i] === a));
    }
  }, { passive: true });
  $$('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const t = document.querySelector(a.getAttribute('href'));
    if (!t) return;
    e.preventDefault();
    scrollTo({ top: a.getAttribute('href') === '#top' ? 0 : t.offsetTop - 40, behavior: REDUCE ? 'auto' : 'smooth' });
  }));
}

function wireFocus() {
  const set = i => { RIG.focus = i; };
  $$('[data-chip]').forEach(el => {
    el.addEventListener('mouseenter', () => { set(+el.dataset.chip); $$('[data-chip]').forEach(o => o.classList.toggle('on', o === el)); });
    el.addEventListener('mouseleave', () => { set(-1); el.classList.remove('on'); });
  });
  $$('[data-les]').forEach(el => {
    el.addEventListener('mouseenter', () => set(+el.dataset.les % 4));
    el.addEventListener('mouseleave', () => set(-1));
  });
}

function wireCursor() {
  const dot = $('#cursor');
  if (COARSE) { dot.style.display = 'none'; return; }
  let x = vpW() / 2, y = vpH() / 2, tx2 = x, ty = y, rafId = 0;
  const tick = () => {
    rafId = 0;
    if (document.hidden) return;
    x = lerp(x, tx2, .18); y = lerp(y, ty, .18);
    dot.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    if (Math.abs(tx2 - x) > .15 || Math.abs(ty - y) > .15) rafId = requestAnimationFrame(tick);
  };
  const kick = () => { if (!rafId && !document.hidden) rafId = requestAnimationFrame(tick); };
  addEventListener('pointermove', e => {
    tx2 = e.clientX; ty = e.clientY;
    RIG.tmx = (e.clientX / vpW()) * 2 - 1;
    RIG.tmy = -((e.clientY / vpH()) * 2 - 1);
    kick();
  }, { passive: true });
  $$('[data-cursor]').forEach(el => {
    el.addEventListener('mouseenter', () => dot.classList.add('act'));
    el.addEventListener('mouseleave', () => dot.classList.remove('act'));
  });
}

function makeGrain() {
  const S = 180, c = cvs(S, S), x = c.getContext('2d');
  const im = x.createImageData(S, S), d = im.data, r = mulberry32(9);
  for (let i = 0; i < S * S; i++) {
    const v = 110 + r() * 90;
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  $('#grain').style.backgroundImage = 'url(' + c.toDataURL('image/png') + ')';
}

/* ============================================ 12 · the card viewports */
const CARDS = [];
function buildCards() {
  const defs = [
    { p: [-2.0, 1.60, -2.0], t: [0, 10.0, -34.0], fov: 40 },    /* the long climb */
    { p: [4.2, 2.90, -9.5], t: [6.4, 2.90, -14.4], fov: 40 },   /* lantern court  */
    { p: [3.4, 2.40, 2.0], t: [-1.0, -.60, -6.0], fov: 40 },    /* the wet court  */
    { p: [0.6, 3.40, -12.0], t: [0, 12.0, -40.0], fov: 26 }     /* hero window    */
  ];
  const cardIO = new IntersectionObserver(es => {
    es.forEach(e => {
      const C = CARDS.find(c => c.wrap === e.target);
      if (C) { C.inView = e.isIntersecting; C.rectDirty = true; }
    });
  }, { rootMargin: '60px 0px 60px 0px' });
  addEventListener('scroll', () => CARDS.forEach(c => { c.rectDirty = true; }), { passive: true });
  $$('[data-view]').forEach(el => {
    const d = defs[+el.dataset.view]; if (!d) return;
    const c = new THREE.PerspectiveCamera(d.fov, 4 / 5, .3, 200);
    c.position.set(d.p[0], d.p[1], d.p[2]);
    c.lookAt(d.t[0], d.t[1], d.t[2]);
    c.layers.set(0);
    c.userData = { home: c.position.clone(), look: new THREE.Vector3(d.t[0], d.t[1], d.t[2]), push: 0, want: 0 };
    const fr = el.querySelector('[data-frame]') || el;
    const card = { cam: c, el: fr, wrap: el, peekEl: el.closest('.peek'), rect: null, rectDirty: true, inView: false };
    CARDS.push(card);
    cardIO.observe(el);
    el.addEventListener('mouseenter', () => c.userData.want = 1);
    el.addEventListener('mouseleave', () => c.userData.want = 0);
  });
}
/* A render target keeps its own viewport/scissor — renderer.setScissor()
   only ever reaches the default framebuffer, so the region has to be set on
   whichever surface we are actually drawing into, and re-bound to take. */
const _push = new THREE.Vector3();
function setRegion(rt, x, y, w, h) {
  if (rt) {
    const pr = renderer.getPixelRatio();
    rt.viewport.set(x * pr, y * pr, w * pr, h * pr);
    rt.scissor.set(x * pr, y * pr, w * pr, h * pr);
    rt.scissorTest = true;
    renderer.setRenderTarget(rt);
  } else {
    renderer.setViewport(x, y, w, h);
    renderer.setScissor(x, y, w, h);
    renderer.setScissorTest(true);
  }
}
function clearRegion(rt) {
  if (rt) {
    rt.viewport.set(0, 0, rt.width, rt.height);
    rt.scissor.set(0, 0, rt.width, rt.height);
    rt.scissorTest = false;
    renderer.setRenderTarget(rt);
  } else {
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, vpW(), vpH());
    renderer.setScissor(0, 0, vpW(), vpH());
  }
}
function cardBuffer(C, w, h) {
  const pr = Math.min(renderer.getPixelRatio(), 1.5);
  const W = Math.max(8, Math.round(w * pr)), H = Math.max(8, Math.round(h * pr));
  if (C.rt && C.rt.width === W && C.rt.height === H) return C.rt;
  if (C.rt) C.rt.dispose();
  C.rt = new THREE.WebGLRenderTarget(W, H, {
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
    type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false
  });
  C.dirty = true;
  return C.rt;
}
function aimCard(C, aspect) {
  const c = C.cam, u = c.userData;
  c.aspect = aspect; c.updateProjectionMatrix();
  _push.subVectors(u.look, u.home).normalize();
  c.position.copy(u.home).addScaledVector(_push, u.push * .55);
  c.lookAt(u.look);
}
function renderCards(rt) {
  if (!CARDS.length) return;
  let drew = false;
  for (let i = 0; i < CARDS.length; i++) {
    const C = CARDS[i];
    if (!C.inView) continue;
    /* a card carrying cloth has no background left of its own, so the blit
       would show through the fabric's rounded corners and past its edges */
    if (C.el.classList.contains('on-cloth')) continue;
    if (C.wrap.hasAttribute('data-rv') && !C.wrap.classList.contains('rv-in')) continue;
    if (C.peekEl && C.peekEl.style.opacity !== '' && +C.peekEl.style.opacity < .995) continue;
    if (C.rectDirty || !C.rect) { C.rect = C.el.getBoundingClientRect(); C.rectDirty = false; }
    const r = C.rect;
    if (r.bottom < -40 || r.top > vpH() + 40 || r.width < 4) continue;
    if (!WANT_POST) {                              /* debug path: straight in */
      setRegion(rt, r.left, vpH() - r.bottom, r.width, r.height);
      renderer.clear(true, true, false);
      aimCard(C, r.width / r.height);
      renderer.render(scene, C.cam);
      drew = true; continue;
    }
    const buf = cardBuffer(C, r.width, r.height);
    const u = C.cam.userData;
    if (C.dirty || Math.abs(u.push - u.want) > .002 || (!ADAPT.idle && (FRAME + i * 7) % 120 === 0)) {
      aimCard(C, r.width / r.height);
      renderer.setRenderTarget(buf);
      renderer.clear(true, true, false);
      renderer.render(scene, C.cam);
      C.dirty = false;
    }
    setRegion(rt, r.left, vpH() - r.bottom, r.width, r.height);
    POST.up.blending = THREE.NoBlending;
    POST.up.uniforms.uAmt.value = 1;
    POST.up.uniforms.tS.value = buf.texture;
    pass(POST.up, rt);
    drew = true;
  }
  if (drew) clearRegion(rt);
}

/* ==================================================== 13 · the machine */
let running = false, tPrev = 0, clock = 0, fadeIn = 0;
const INTRO = { t0: 0 };

function resize() {
  const w = vpW(), h = vpH();
  document.documentElement.style.setProperty('--vw', w + 'px');
  const nativeDpr = devicePixelRatio || 1;
  const maxDpr = Math.min(nativeDpr, DPR_CAP);
  const activeDpr = Math.max(Math.min(maxDpr, MIN_DPR), Math.min(maxDpr, maxDpr * PERF.scale));
  const idleDpr = nativeDpr > 1.05 ? Math.min(activeDpr, 1.0) : Math.min(activeDpr, MIN_DPR);
  renderer.setPixelRatio(ADAPT.idle ? Math.max(MIN_DPR, idleDpr) : activeDpr);
  renderer.setSize(w, h, true);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  const pw = renderer.domElement.width, ph = renderer.domElement.height;
  if (WANT_POST && POST.scene) {
    POST.scene.setSize(pw, ph);
    POST.comp.uniforms.uRes.value.set(pw, ph);
    let lw = Math.max(2, pw >> 1), lh = Math.max(2, ph >> 1);
    POST.levels.forEach(L => { L.a.setSize(lw, lh); L.b.setSize(lw, lh); L.w = lw; L.h = lh; lw = Math.max(2, lw >> 1); lh = Math.max(2, lh >> 1); });
  }
  CARDS.forEach(C => { C.dirty = true; C.rectDirty = true; });
  if (WANT_SHADOW && WORLD.key) WORLD.key.shadow.needsUpdate = true;
  if (WORLD.embers) WORLD.embers.material.uniforms.uSize.value = h * renderer.getPixelRatio() * .5;
  if (WISP.mesh) WISP.mesh.material.uniforms.uPx.value = h * renderer.getPixelRatio();
  placeMoon();
  placeForegroundMobile();
  layoutWord();
  measure();
}

const _lgM = new THREE.Matrix4(), _lgP = new THREE.Vector3(), _lgS = new THREE.Vector3();
function updateWorld(dt) {
  WORLD.uT.value = clock;

  /* the focused chapter warms the lanterns and swells the disc */
  RIG.focusAmt = damp(RIG.focusAmt, RIG.focus >= 0 ? 1 : 0, 5, dt);
  const pulse = Math.sin(clock * 1.9) * .5 + .5;
  const f = RIG.focusAmt;
  if (WORLD.hallHalo) WORLD.hallHalo.material.opacity = .08 + f * .06 + Math.sin(clock * .6) * .02;
  if (WORLD.hallLight) WORLD.hallLight.intensity = 2.0 * (1 + f * .25) * (1 + Math.sin(clock * .43) * .045);
  /* the moon only breathes — the haze in front of it is what actually moves */
  if (WORLD.moonHalo) WORLD.moonHalo.material.opacity = .44 + f * .10 + Math.sin(clock * .34) * .05;
  if (WORLD.lanternLights) WORLD.lanternLights.forEach((l, i) => {
    l.intensity = 3.2 * (1 + f * .55) * (.86 + .22 * Math.sin(clock * (2.3 + i * .7) + i * 2.1) + .1 * pulse);
  });
  if (WORLD.lanternGlowInst) {
    const lg = WORLD.lanternGlowInst;
    for (let i = 0; i < lg.list.length; i++) {
      const c = lg.list[i];
      _lgP.set(c.x, c.y, c.z);
      _lgS.set(c.s, c.s, c.s);
      _lgM.compose(_lgP, camera.quaternion, _lgS);
      lg.mesh.setMatrixAt(i, _lgM);
    }
    lg.mesh.instanceMatrix.needsUpdate = true;
  }

  /* haze slides across the courtyard */
  if (WORLD.haze) WORLD.haze.forEach(h => {
    h.position.x = h.userData.x0 + Math.sin(clock * h.userData.sp + h.userData.ph) * 5.5;
    h.quaternion.copy(camera.quaternion);
  });

  /* ripples on the standing water */
  if (WORLD.ripples) WORLD.ripples.forEach(r => {
    const u = r.userData;
    u.t += dt * u.sp;
    if (u.t > 4) { u.t = 0; u.x = (Math.random() - .5) * 22; u.z = -8 + Math.random() * 22; }
    const k = u.t / 4;
    const s = .3 + k * 4.2;
    r.scale.set(s, s, 1);
    r.position.set(u.x, .02, u.z);
    r.material.opacity = Math.sin(k * Math.PI) * .16;
  });

  /* the type rises from behind the grass, then dissolves as you close on it */
  if (WORD.group) {
    const near = smooth(0.02, 0.92, RIG.smooth);
    WORD.glyphs.forEach((g, i) => {
      const st = clamp((WORD.reveal - i * .075) / .62, 0, 1);
      const e = easeOut(st);
      g.position.y = g.userData.baseY - (1 - e) * (WORD.ink.asc * 1.15);
      g.material.opacity = e * (1 - near * .96);
      g.visible = g.material.opacity > .004;
    });
  }
  /* the cut-out layers dissolve as the camera reaches them, so the path can
     walk straight through the garden instead of steering around the veil */
  if (WORLD.fg) WORLD.fg.forEach(m => {
    const a = smooth(.9, 4.6, camera.position.z - m.position.z);
    m.material.opacity = a;
    const needT = a < .995;
    if (m.material.transparent !== needT) { m.material.transparent = needT; m.material.needsUpdate = true; }
    m.visible = (!m.userData.mobileOnly || WORLD.isMob) && a > .006;
  });
  updateLeaves(dt);
  updateWisps(dt);
  if (CARDS.length) CARDS.forEach(C => { const u = C.cam.userData; u.push = damp(u.push, u.want, 3.4, dt); });
}

let FRAME = 0;
const PERF_HUD = (() => {
  let on = qs('perf', '0') === '1', el = null, frames = 0, acc = 0, fps = 0;
  function ensure() {
    if (el) return el;
    el = document.createElement('div');
    el.id = 'perf-hud';
    el.style.cssText = 'position:fixed;bottom:14px;right:14px;z-index:9999;padding:8px 11px;' +
      'background:rgba(5,7,10,.82);border:1px solid rgba(223,231,224,.18);border-radius:6px;' +
      'font:500 11px/1.45 ui-monospace,SFMono-Regular,Consolas,monospace;color:#dfe7e0;' +
      'pointer-events:none;white-space:pre;backdrop-filter:blur(6px);';
    document.body.appendChild(el);
    return el;
  }
  function set(v) {
    on = !!v;
    if (el) el.style.display = on ? 'block' : 'none';
    else if (on) ensure();
  }
  addEventListener('keydown', e => {
    if (e.key && e.key.toLowerCase() === 'p' && !e.metaKey && !e.ctrlKey && !e.altKey) set(!on);
  });
  return {
    tick(dt) {
      frames++; acc += dt;
      if (acc >= .4) { fps = Math.round(frames / acc); frames = 0; acc = 0; }
      if (!renderer) return;
      const r = renderer.info.render, m = renderer.info.memory;
      const snap = {
        fps, calls: r.calls, triangles: r.triangles,
        geometries: m.geometries, textures: m.textures,
        dpr: +renderer.getPixelRatio().toFixed(2),
        res: renderer.domElement.width + 'x' + renderer.domElement.height
      };
      window.__perf = snap;
      if (!on) return;
      ensure().style.display = 'block';
      el.textContent =
        'FPS: ' + snap.fps + '  DPR: ' + snap.dpr + ' (' + snap.res + ')\n' +
        'Draws: ' + snap.calls + '  Tris: ' + snap.triangles.toLocaleString() + '\n' +
        'Geos: ' + snap.geometries + '  Tex: ' + snap.textures + '  [P]';
    },
    toggle: () => set(!on)
  };
})();

function render() {
  FRAME++;
  renderer.info.autoReset = false;
  renderer.info.reset();
  renderer.setRenderTarget(WANT_POST ? POST.scene : null);
  renderer.clear(true, true, false);
  renderer.render(scene, camera);
  renderCards(WANT_POST ? POST.scene : null);
  renderer.setRenderTarget(null);
  if (WANT_POST) {
    POST.comp.uniforms.uT.value = clock;
    POST.comp.uniforms.uFade.value = fadeIn;
    renderPost();
  }
}

function frame(now) {
  ADAPT.rafId = 0; ADAPT.timerId = 0;
  if (!running || document.hidden || ADAPT.offscreen) { running = false; return; }
  const raw = (now - tPrev) / 1000 || 0;
  const dt = Math.min(raw, .085);             /* animation never jumps … */
  tPrev = now; clock += dt;
  fadeIn = INTRO.t0 ? sat((now - INTRO.t0) / 700) : 1;

  RIG.prog = progressFor(scrollY);
  RIG.smooth = REDUCE ? RIG.prog : damp(RIG.smooth, RIG.prog, 5.2, dt);
  RIG.mx = damp(RIG.mx, RIG.tmx, 2.6, dt);
  RIG.my = damp(RIG.my, RIG.tmy, 2.6, dt);
  if (INTRO.t0) {
    const el = (now - INTRO.t0) / 1000;
    RIG.intro = sat(el / 2.4);
    WORD.reveal = Math.min(1.2, el / 1.5);
  }

  /* Enter idle mode once intro & camera damping settle and 10s elapse with no input */
  const settling = (RIG.intro < .999) || (WORD.reveal < 1.199) ||
    Math.abs(RIG.prog - RIG.smooth) > .0008 ||
    Math.abs(RIG.tmx - RIG.mx) > .002 || Math.abs(RIG.tmy - RIG.my) > .002;
  if (settling) ADAPT.lastInput = now;
  if (!ADAPT.idle && !PERF.locked && !settling && (now - ADAPT.lastInput) > ADAPT.idleMs) {
    ADAPT.idle = true;
    PERF.acc = 0; PERF.n = 0;
    resize();
  }

  /* Disable adaptive DPR decline while idle and enforce MIN_DPR (0.85) floor */
  if (!PERF.locked && !ADAPT.idle && clock > 2.2) {
    PERF.acc += raw; PERF.n++;      /* … but the governor reads the truth */
    if (PERF.n >= 40 || PERF.acc > .9) {
      const avg = PERF.acc / PERF.n; PERF.acc = 0; PERF.n = 0;
      const capDpr = Math.min(devicePixelRatio || 1, DPR_CAP);
      const minScale = Math.min(1, MIN_DPR / Math.max(.01, capDpr));
      if (avg > .0230 && PERF.scale > minScale) {
        PERF.scale = Math.max(minScale, PERF.scale * (avg > .05 ? .72 : .88));
        resize();
      } else if (avg < .0138 && PERF.scale < 1) {
        PERF.scale = Math.min(1, PERF.scale + .08);
        resize();
      }
    }
  }

  applyCamera();
  updateWorld(dt);
  render();
  PERF_HUD.tick(raw);
  queue();
}
const TIMER = qs('driver', 'raf') === 'timer';
function queue() {
  if (!running || document.hidden || ADAPT.offscreen) return;
  cancelScheduledFrame();
  if (TIMER || ADAPT.idle) {
    ADAPT.timerId = setTimeout(() => frame(performance.now()), ADAPT.idle ? ADAPT.idleStep : 16);
  } else {
    ADAPT.rafId = requestAnimationFrame(frame);
  }
}

/* ======================================================== 14 · booting */
const JOBS = [
  ['Reading the type', () => Promise.all([loadWordmarkImg(), loadBuildingImg(), loadSkyImg()])],
  ['Pouring the ground', () => { initGL(); WORLD.uT = { value: 0 }; buildRig(); buildLights(); }],
  ['Cutting the approach', () => buildShell()],
  ['Raising the hall', () => buildTemple()],
  ['Placing the stones', () => {
    buildRocks();
    const stepAt   = z => Math.max(0, (STAIR_Z0 - z) / STAIR_RUN - .5);
    const cheekTop = z => (stepAt(z) + 1) * (PODIUM / STEPS) + .45;
    const cheekX   = z => (STAIR_W + (STEPS - stepAt(z)) * .052) / 2 + .45;
    const lanternSpots = [
      { x: 7.4, z: -7.0, s: 1.15, y: 0 },
      { x: -7.6, z: -5.2, s: 1.0, y: 0 }
    ];
    [-14.4, -23.5].forEach((z, i) => {
      const sc = i ? .95 : .90, y = cheekTop(z), cx = cheekX(z);
      lanternSpots.push({ x: cx, z, s: sc, y });
      lanternSpots.push({ x: -cx, z, s: sc, y });
    });
    buildLanterns(lanternSpots);
  }],
  ['Growing the maples', () => {
    buildMaple(72, -11.6, -21.0, 1.28, 'left');
    buildMaple(71,  11.6, -21.0, 1.28, 'right');
  }],
  ['Painting the near grass', () => buildForeground()],
  ['Cutting the word', () => buildWordmark()],
  ['Raising the mist', () => { buildAtmosphere(); buildLeafFall(); buildWisps(); }],
  ['Polishing the water', () => {
    initPost(); buildCards(); buildCardCloth();
    WORLD.fg.forEach(m => m.layers.set(1));
    WORD.glyphs.forEach(m => m.layers.set(2));
    if (WORLD.rain) WORLD.rain.layers.set(1);
    /* the fall is all around the rig, including behind it — mirroring it
       would drop leaves into the water that are nowhere near the water */
    if (WORLD.leaves) WORLD.leaves.mesh.layers.set(1);
    if (WORLD.ripples) WORLD.ripples.forEach(r => r.layers.set(1));
    layoutWord(); measure();
    /* nothing that casts a shadow ever moves, so bake it once */
    if (WANT_SHADOW && WORLD.key) { WORLD.key.shadow.autoUpdate = false; WORLD.key.shadow.needsUpdate = true; }
  }]
];

function boot() {
  makeGrain();
  wireReveals(); wireNav(); wireHeroExit(); wireFocus(); wireCursor();
  document.body.classList.add('is-locked');
  let i = 0;
  const step = () => {
    const j = JOBS[i];
    const done = () => {
      i++;
      const p = i / JOBS.length;
      preFill.style.right = ((1 - p) * 100).toFixed(1) + '%';
      prePct.textContent = Math.round(p * 100);
      if (i < JOBS.length) setTimeout(step, 16); else setTimeout(start, 220);
    };
    let r;
    try { r = j[1](); }
    catch (err) {
      console.error('[kage] job "' + j[0] + '" failed', err);
      if (i <= 1) return fallback(err);          /* no renderer, no scene */
    }
    (r && r.then) ? r.then(done, done) : done();
  };
  setTimeout(step, 60);
}

function fallback(err) {
  document.documentElement.classList.add('no-webgl');
  document.body.classList.add('no-webgl');
  document.body.classList.remove('is-locked');
  preEl.classList.add('done');
  $$('[data-rv], .mask-line').forEach(e => e.classList.add('rv-in'));
  window.__kage = window.__secret = { fallback: true, error: String(err && err.message || err) };
}

function start() {
  const onInteract = () => wake(false);
  ['scroll', 'pointermove', 'pointerdown', 'wheel', 'touchstart', 'touchmove', 'keydown', 'focus'].forEach(ev =>
    addEventListener(ev, onInteract, { passive: true }));
  addEventListener('resize', () => { wake(true); resize(); }, { passive: true });
  addEventListener('orientationchange', () => setTimeout(() => { wake(true); resize(); }, 250));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { running = false; cancelScheduledFrame(); }
    else wake(true);
  });
  if (canvas && 'IntersectionObserver' in window) {
    new IntersectionObserver(es => {
      const vis = es[es.length - 1] ? es[es.length - 1].isIntersecting : true;
      ADAPT.offscreen = !vis;
      if (!vis) { running = false; cancelScheduledFrame(); }
      else wake(true);
    }, { threshold: 0.01 }).observe(canvas);
  }
function disposeAll() {
  if (scene) {
    scene.traverse(obj => {
      if (obj.geometry) obj.geometry.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach(m => {
        if (!m) return;
        ['map', 'normalMap', 'roughnessMap', 'emissiveMap'].forEach(k => { if (m[k]) m[k].dispose(); });
        m.dispose();
      });
    });
  }
  if (POST.scene) POST.scene.dispose();
  POST.levels.forEach(L => { L.a.dispose(); L.b.dispose(); });
  CARDS.forEach(C => { if (C.rt) C.rt.dispose(); });
  if (renderer) renderer.dispose();
}

  addEventListener('pagehide', () => { running = false; cancelScheduledFrame(); disposeAll(); });
  resize();

  const shot = Q.get('shot');
  if (shot !== null) {                       /* deterministic states for review */
    RIG.intro = 1; WORD.reveal = 1.2; fadeIn = 1; INTRO.t0 = 0;
    const n = clamp(parseInt(shot, 10) || 0, 0, SECS.length - 1);
    scrollTo(0, anchors[n]);
    RIG.smooth = RIG.prog = progressFor(anchors[n]);
    $$('[data-rv], .mask-line').forEach(e => e.classList.add('rv-in'));
    document.body.classList.remove('is-locked');
    preEl.classList.add('done');
  } else {
    preEl.classList.add('done');
    setTimeout(() => {
      document.body.classList.remove('is-locked');
      $('#hero').querySelectorAll('[data-rv], .mask-line').forEach((e, i) =>
        setTimeout(() => e.classList.add('rv-in'), REDUCE ? 0 : 120 + i * 95));
    }, REDUCE ? 0 : 340);
  }
  ADAPT.lastInput = performance.now();
  running = !document.hidden; tPrev = performance.now();
  INTRO.t0 = shot !== null ? 0 : (REDUCE ? performance.now() - 4000 : performance.now());
  queue();
  window.__kage = window.__secret = { RIG: RIG, WORLD: WORLD, WORD: WORD, CAM: CAM, POST: POST, PERF: PERF, ADAPT: ADAPT, renderer: renderer, scene: scene, camera: camera, anchors: () => anchors, wake: wake };
}

if (document.readyState === 'complete' || document.readyState === 'interactive') setTimeout(boot, 0);
else addEventListener('DOMContentLoaded', boot);
})();
