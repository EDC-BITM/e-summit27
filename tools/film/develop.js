// The second thread: grades a frame, packs it and hands it over to be written down.
// a little light spills round anything bright, then the curve film uses for its highlights
function develop(f, w, h, { exposure = 1.45, spill = 0.09, lift = 1 } = {}) {
  const out = new Uint8ClampedArray(w * h * 4), n = w * h, levels = [];
  let sw = w, sh = h, src = f, st = 4;
  for (let l = 0; l < 5; l++) { const nw = Math.max(1, sw >> 1), nh = Math.max(1, sh >> 1), d = new Float32Array(nw * nh * 3); for (let y = 0; y < nh; y++) for (let x = 0; x < nw; x++) { const o = (y * nw + x) * 3, a = (y * 2 * sw + x * 2) * st, b = a + st, c = a + sw * st, e = c + st; for (let k = 0; k < 3; k++) { let v = (src[a + k] + src[b + k] + src[c + k] + src[e + k]) / 4; if (l === 0) v = Math.min(v, 12); d[o + k] = v; } } levels.push({ d, w: nw, h: nh }); src = d; sw = nw; sh = nh; st = 3; }
  const blur = ({ d, w: a, h: b }) => { const t = new Float32Array(d.length), K = [0.227, 0.1946, 0.1216, 0.054, 0.0162]; for (const [s, q, dx] of [[d, t, 1], [t, d, 0]]) for (let y = 0; y < b; y++) for (let x = 0; x < a; x++) for (let k = 0; k < 3; k++) { let v = 0; for (let i = -4; i <= 4; i++) { const X = dx ? Math.min(a - 1, Math.max(0, x + i)) : x, Y = dx ? y : Math.min(b - 1, Math.max(0, y + i)); v += s[(Y * a + X) * 3 + k] * K[Math.abs(i)]; } q[(y * a + x) * 3 + k] = v; } };
  const use = levels.slice(1); use.forEach(blur);
  // gather the levels from the smallest up, so each spread is smooth
  for (let i = use.length - 2; i >= 0; i--) { const A = use[i], B = use[i + 1]; for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) { const u = Math.min(B.w - 1.001, Math.max(0, (x + 0.5) / 2 - 0.5)), v = Math.min(B.h - 1.001, Math.max(0, (y + 0.5) / 2 - 0.5)), x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, a = (y0 * B.w + x0) * 3; for (let k = 0; k < 3; k++) A.d[(y * A.w + x) * 3 + k] = (A.d[(y * A.w + x) * 3 + k] + ((B.d[a + k] * (1 - fx) + B.d[a + 3 + k] * fx) * (1 - fy) + (B.d[a + B.w * 3 + k] * (1 - fx) + B.d[a + B.w * 3 + 3 + k] * fx) * fy)) * 0.62; } }
  const S = use[0], T = new Float32Array(4096); for (let i = 0; i < 4096; i++) { const x = i / 4095; T[i] = 255 * Math.pow(x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055, lift); }
  for (let i = 0; i < n; i++) {
    const x = i % w, y = (i / w) | 0, u = Math.min(S.w - 1.001, Math.max(0, (x + 0.5) / 4 - 0.5)), v = Math.min(S.h - 1.001, Math.max(0, (y + 0.5) / 4 - 0.5)), x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, a = (y0 * S.w + x0) * 3, q = [0, 0, 0];
    for (let k = 0; k < 3; k++) { const b = ((S.d[a + k] * (1 - fx) + S.d[a + 3 + k] * fx) * (1 - fy) + (S.d[a + S.w * 3 + k] * (1 - fx) + S.d[a + S.w * 3 + 3 + k] * fx) * fy); q[k] = Math.max(0, f[i * 4 + k] * (1 - spill) + b * spill) * exposure; }
    // the ACES fit, gentle on saturated pinks
    const r = 0.59719 * q[0] + 0.35458 * q[1] + 0.04823 * q[2], g = 0.076 * q[0] + 0.90834 * q[1] + 0.01566 * q[2], b = 0.0284 * q[0] + 0.13383 * q[1] + 0.83777 * q[2], c = (z) => (z * (z + 0.0245786) - 0.000090537) / (z * (0.983729 * z + 0.4329510) + 0.238081), R = c(r), G = c(g), Bq = c(b);
    const O = [1.60475 * R - 0.53108 * G - 0.07367 * Bq, -0.10208 * R + 1.10813 * G - 0.00605 * Bq, -0.00327 * R - 0.07276 * G + 1.07602 * Bq], Y = 0.3 * O[0] + 0.5 * O[1] + 0.2 * O[2]; for (let k = 0; k < 3; k++) O[k] = Y + (O[k] - Y) * 1.10; O[2] *= 0.90 + 0.10 * Math.min(1, Y * 1.4);
    // gold light stays gold: the film curve would burn it to white. Only the very hottest of it does.
    const top = Math.max(q[0], q[1], q[2]), ye = Math.min(1, Math.max(0, ((Math.min(q[0], q[1]) - q[2]) / Math.max(top, 1e-4) - 0.18) / 0.30));
    if (ye > 0) { const m = c(top) * 1.02, hot = 0.75 * Math.min(1, Math.max(0, (top - 9) / 60)); for (let k = 0; k < 3; k++) { const e = Math.pow(q[k] / top, 0.92) * m; O[k] += (e + (m - e) * hot - O[k]) * ye; } }
    for (let k = 0; k < 3; k++) out[i * 4 + k] = T[Math.min(4095, Math.max(0, (O[k] * 4095) | 0))]; out[i * 4 + 3] = 255;
  }
  return new ImageData(out, w, h);
}
onmessage = async ({ data: { id, f, w, h, grade, type, quality, name } }) => {
  try {
    const T = performance.now(), c = new OffscreenCanvas(w, h); c.getContext('2d').putImageData(develop(f, w, h, grade), 0, 0);
    const blob = await c.convertToBlob({ type, quality });
    if (name) { const r = await fetch('/out/' + name, { method: 'PUT', body: blob }); if (!r.ok) throw new Error('not saved: ' + name); }
    postMessage({ id, blob: name ? null : blob, ms: Math.round(performance.now() - T) });
  } catch (e) { postMessage({ id, error: String(e.message || e) }); }
};
