import * as THREE from "three";

/*
 * Procedural, tileable textures drawn into canvases at start-up, so the map
 * ships no image files. Everything tiles seamlessly because the noise
 * lattice wraps at the texture size.
 */

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tileable fractal value noise, values roughly 0..1. */
function fbm(size: number, seed: number, base = 4, octaves = 5) {
  const out = new Float32Array(size * size);
  const rand = rng(seed);
  let amp = 0.5;
  let total = 0;
  for (let o = 0; o < octaves; o++) {
    const cells = base << o;
    const lattice = Float32Array.from({ length: cells * cells }, rand);
    const step = size / cells;
    for (let y = 0; y < size; y++) {
      const gy = y / step;
      const y0 = Math.floor(gy) % cells;
      const y1 = (y0 + 1) % cells;
      const fy = gy - Math.floor(gy);
      const sy = fy * fy * (3 - 2 * fy);
      for (let x = 0; x < size; x++) {
        const gx = x / step;
        const x0 = Math.floor(gx) % cells;
        const x1 = (x0 + 1) % cells;
        const fx = gx - Math.floor(gx);
        const sx = fx * fx * (3 - 2 * fx);
        const a = lattice[y0 * cells + x0] + (lattice[y0 * cells + x1] - lattice[y0 * cells + x0]) * sx;
        const b = lattice[y1 * cells + x0] + (lattice[y1 * cells + x1] - lattice[y1 * cells + x0]) * sx;
        out[y * size + x] += (a + (b - a) * sy) * amp;
      }
    }
    total += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

function canvas(size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  return [c, c.getContext("2d")!] as const;
}

function finish(c: HTMLCanvasElement, srgb = true, anisotropy = 8) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = anisotropy;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Paints a per-pixel colour from a noise field. */
function paint(size: number, fn: (i: number, x: number, y: number) => [number, number, number]) {
  const [c, ctx] = canvas(size);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      const [r, g, b] = fn(i, x, y);
      img.data.set([r, g, b, 255], i * 4);
    }
  ctx.putImageData(img, 0, 0);
  return c;
}

/** Normal map from a height field (Sobel), for bumpy surfaces. */
function normalFrom(h: Float32Array, size: number, strength: number) {
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  const c = paint(size, (_, x, y) => {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
    const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1);
    return [(-dx / l) * 127.5 + 127.5, (dy / l) * 127.5 + 127.5, (1 / l) * 127.5 + 127.5];
  });
  return finish(c, false);
}

const clamp255 = (v: number) => Math.max(0, Math.min(255, v));

/** Grey detail noise (0.5 = neutral) used to break up flat colours on buildings and the ground. */
export function detailNoise() {
  const size = 256;
  const n = fbm(size, 11, 8, 5);
  return finish(paint(size, (i) => Array(3).fill(clamp255(n[i] * 255)) as [number, number, number]), false);
}

/** Mown grass with clumps and dry patches. */
export function grassTextures() {
  const size = 512;
  const n = fbm(size, 3, 8, 6);
  const fine = fbm(size, 5, 64, 3);
  const rand = rng(9);
  const map = paint(size, (i) => {
    const v = n[i] * 0.6 + fine[i] * 0.4;
    const blade = rand() * 0.18;
    return [clamp255(62 + v * 60 + blade * 50), clamp255(96 + v * 70 + blade * 60), clamp255(38 + v * 30)];
  });
  return { map: finish(map), normal: normalFrom(fine, size, 3) };
}

/** Worn asphalt: dark grain with lighter aggregate. */
export function asphaltTextures() {
  const size = 256;
  const n = fbm(size, 21, 8, 4);
  const fine = fbm(size, 23, 128, 2);
  const rand = rng(29);
  const map = paint(size, (i) => {
    const v = 58 + n[i] * 26 + fine[i] * 22 + (rand() < 0.03 ? 30 : 0);
    return [v, v, v + 3];
  });
  return { map: finish(map), normal: normalFrom(fine, size, 2.5) };
}

/** Concrete pavers for footpaths (1 texture tile = 2 m). */
export function paverTextures() {
  const size = 256;
  const n = fbm(size, 41, 8, 4);
  const tiles = 4;
  const step = size / tiles;
  const height = new Float32Array(size * size);
  const map = paint(size, (i, x, y) => {
    const row = Math.floor(y / step);
    const xs = x + (row % 2 ? step / 2 : 0);
    const gx = xs % step;
    const gy = y % step;
    const joint = gx < 3 || gy < 3;
    height[i] = joint ? 0 : 1;
    const t = rng(Math.floor(xs / step) * 97 + row * 13)() * 18;
    const v = joint ? 95 : 168 + n[i] * 34 + t;
    return [v, v - 4, v - 10];
  });
  return { map: finish(map), normal: normalFrom(height, size, 1.2) };
}

/** Black-and-white painted kerb stones. */
export function kerbTexture() {
  const [c, ctx] = canvas(64);
  ctx.fillStyle = "#ece9e0";
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = "#1c1c1e";
  ctx.fillRect(32, 0, 32, 64);
  return finish(c, true, 4);
}

/** Ripples for ponds and the river. */
export function waterNormal() {
  const size = 256;
  return normalFrom(fbm(size, 61, 16, 4), size, 6);
}

/** Bare earth for playgrounds and cricket grounds. */
export function dirtTextures() {
  const size = 256;
  const n = fbm(size, 71, 8, 5);
  const fine = fbm(size, 73, 64, 3);
  const map = paint(size, (i) => {
    const v = n[i] * 0.7 + fine[i] * 0.3;
    return [clamp255(150 + v * 50), clamp255(118 + v * 42), clamp255(84 + v * 30)];
  });
  return { map: finish(map), normal: normalFrom(fine, size, 2) };
}

/** Soft round sprite for lamp glows at night. */
export function glowSprite() {
  const [c, ctx] = canvas(64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return finish(c);
}
