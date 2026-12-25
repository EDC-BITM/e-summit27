// Draws the still pictures used where the live canvas is not (no WebGL, reduced motion, phones):
// each stone, the hero and the closing nine. Opened by tools/bake.mjs, never shipped.
import { createGL, target, straightCamera, clamp, qMat3, qMul, qAxis } from '../src/js/gl/mini.js';
import { shape, stoneProgram, ABSORB } from '../src/js/gl/crystal.js';
import { createLights } from '../src/js/gl/lights.js';
import { createFlat } from '../src/js/gl/flat.js';
import { IDS, turned } from '../src/js/gl/stones.js';

const FOV = Math.PI / 6, D = 0.5 / Math.tan(FOV / 2);
const c = document.createElement('canvas'); document.body.append(c);
const G = createGL(c, { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, preserveDrawingBuffer: true }), { gl } = G;
const flat = createFlat(G), stone = stoneProgram(G, 2), lights = createLights(G), A = target(G);
[...flat.first, stone, lights.program].forEach((p) => { while (!p.done) { /* wait */ } p.finish(); });
const shapes = Object.fromEntries(IDS.map((id) => [id, shape(G, id)])), VP = new Float32Array(16), rot = new Float32Array(9);

// list: { id, x, y (0..1), s (of the height), z, q }; pool: the light behind; clear: leave the room out
window.bake = (W, H, list, pool, clear) => {
  c.width = W; c.height = H; A.size(W, H);
  const aspect = W / H;
  straightCamera(VP, { x: 0, y: 0, D, fovY: FOV, aspect, near: 0.02, far: 24 });
  Object.assign(lights.L, { uView: [W, H], uDPR: 1, uPool: [pool.x * W, pool.y * H], uPoolR: pool.r * H, uPoolI: pool.i, uCeil: 0.02, uShaft: 0, uTint: [0.30, 0.02, 0.15] });
  A.bind(); lights.draw(); A.mips();
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  if (!clear) { gl.colorMask(true, true, true, true); flat.copy(A.tex, [W, H]); }
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT);
  stone.use({ uA: A.tex, uB: A.tex, uCrop: [1, 1, 0, 0], uVP: VP });
  for (const o of list) {
    const S = shapes[o.id], k = 1 - (o.z || 0), sc = o.s * k, pos = [(o.x - 0.5) * aspect * k, (0.5 - o.y) * k, (o.z || 0) * D];
    qMat3(rot, turned(o.id, S.flip, o));
    const e = [-pos[0], -pos[1], D - pos[2]], cam = [0, 1, 2].map((a) => (rot[a * 3] * e[0] + rot[a * 3 + 1] * e[1] + rot[a * 3 + 2] * e[2]) / sc), px = Math.max(0.05, D - pos[2]) / D / H / sc;
    stone.set({ uPl: S.planes, uNP: S.np, uRot: rot, uPos: pos, uScale: sc, uCamL: cam, uIor: 1.55, uLod: 0.6, uPx: px, uBevel: Math.max(0.010, px * 1.1), uBackZ: Math.min(-0.25, pos[2] - 0.35 * sc), uLight: 3.0, uTurn: [0, 1], uAlpha: 1, uGrade: 1, uGold: 0, uTone: 0.66, uAbs: ABSORB.clear, uPortal: 0 });
    gl.bindVertexArray(S.va); gl.drawArrays(gl.TRIANGLES, 0, S.count);
  }
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
  return c.toDataURL('image/png');
};
const hero = { x: 0.5, y: 0.40, r: 0.62, i: 0.80 };
window.jobs = () => [
  ...IDS.map((id) => ({ name: `stones/${id}`, W: 960, H: 960, out: 320, list: [{ id, x: 0.5, y: 0.5, s: 0.94, z: 0 }], pool: { x: 0.5, y: 0.5, r: 0.9, i: 0.12 }, clear: true })),
];
