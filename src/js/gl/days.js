// Three days, three numerals. We stand by the 5, the light goes through its open bowl and we go
// after it; out of the dark comes the 6, and the way on is through the hole in it, to the 7.
// Units: a numeral is 1 tall and its middle is on the z axis. We travel along -z.
import { perspective, lookAt, mat4mul, clamp, mix, lin, smooth } from './mini.js';
import { mesh, track, TAIL } from './solid.js';
import { DAYS } from './days-outline.js';

const AT = [0, -12, -24], LONG = [7, 7, 6], EYE = -0.150, WAY = [0.0, 0.005, 0];      // fronts, depths, and where the openings are
// scroll: arrive, look, go in, come out, and again
const K = { a0: 0, a1: 0.16, in1: 0.27, out1: 0.37, b0: 0.47, b1: 0.62, in2: 0.73, out2: 0.83, c0: 0.93, c1: 1 };

function route(small) {
  // beside a numeral, it stands to the right (or above, on a phone) and its sides run off past the edge
  const by = (k, i, s) => small
    ? [k, 0.44 - 0.30 * s, 0.24 - 0.14 * s, AT[i] + 2.55 - 0.15 * s, 0.03, -0.38, AT[i], 0.03 - 0.03 * s, 58]
    : [k, 1.00 - 0.20 * s, 0.40 - 0.24 * s, AT[i] + 1.78 - 0.16 * s, -0.34 - 0.02 * s, -0.03, AT[i], 0.05 - 0.04 * s, 46];
  const mouth = (k, i) => [k, WAY[i], EYE, AT[i] + 0.42, WAY[i], EYE, AT[i] - 3, i ? -0.05 : 0.05, 84], back = (k, i) => [k, WAY[i], EYE, AT[i] - LONG[i] + 0.4, WAY[i] * 0.5, EYE + 0.05, AT[i + 1], i ? 0.05 : -0.05, 88];
  return track([
    [-0.30, ...by(0, 0, 0).slice(1).map((v, j) => v + [0.55, 0.30, 0.5, 0, 0.1, 0, 0.12, 6][j])],
    by(K.a0, 0, 0), by(K.a1, 0, 1), mouth(K.in1, 0), back(K.out1, 0),
    by(K.b0, 1, 0), by(K.b1, 1, 1), mouth(K.in2, 1), back(K.out2, 1),
    by(K.c0, 2, 0), by(K.c1, 2, 1), [1.32, ...by(0, 2, 1).slice(1).map((v, j) => v + [-0.35, -0.25, 0.1, 0, 0, 0, -0.05, 0][j])],
  ]);
}
// the light cuts along the front edge of each numeral, then leads the way in. On the last one it stops where the cut ends
const rim = DAYS[1].p, over6 = []; for (let i = 106; i >= 64; i--) over6.push([rim[i * 2] * 0.978, rim[i * 2 + 1] * 0.978]);
const CUTS = [[-0.05, K.a1 - 0.02, [[-0.36, 0.489], [0.409, 0.489]]], [K.b0 - 0.05, K.b1 - 0.02, over6], [K.c0 - 0.045, 0.99, [[-0.47, 0.489], [0.469, 0.489], [0.469, 0.254], [0.012, -0.482]]]].map(([a, b, p], i) => {
  const run = [0]; for (let j = 1; j < p.length; j++) run.push(run[j - 1] + Math.hypot(p[j][0] - p[j - 1][0], p[j][1] - p[j - 1][1]));
  return { a, b, at(k) { const d = clamp((k - a) / (b - a)) * run.at(-1); let j = 1; while (j < p.length - 1 && run[j] < d) j++; const t = (d - run[j - 1]) / (run[j] - run[j - 1]); return [mix(p[j - 1][0], p[j][0], t), mix(p[j - 1][1], p[j][1], t), AT[i] + 0.004]; } };
});
const ends = ({ a, b, at }) => [[a, ...at(a)], [b, ...at(b)]];
const fly = track([
  [-0.30, -0.9, 1.7, 0.8], ...ends(CUTS[0]), [K.a1 + 0.05, 0.02, EYE - 0.03, -0.2], [K.in1, 0.0, EYE - 0.05, -3.0], [K.out1, 0.05, EYE - 0.02, -10.4],
  ...ends(CUTS[1]), [K.b1 + 0.05, 0.0, EYE - 0.03, AT[1] - 0.2], [K.in2, 0.0, EYE - 0.06, AT[1] - 3.0], [K.out2, 0.05, EYE, AT[2] + 1.4],
  ...ends(CUTS[2]),
]);
const lamp = (k) => (CUTS.find((c) => k >= c.a && k <= c.b)?.at || fly)(k);

export function createDays(G, kit) {
  const { gl } = G, { solid, wake, head, rush, rushVa, count, empty } = kit, body = mesh(G, DAYS);
  const part = new Float32Array(52), off = new Float32Array(39), spin = new Float32Array(52), way = new Float32Array(9), VP = new Float32Array(16), trail = new Float32Array((TAIL + 1) * 3);
  const routes = [route(false), route(true)];
  return {
    day: (k) => (k > -0.12 && k < K.a1 + 0.035 ? 0 : k > K.b0 - 0.035 && k < K.b1 + 0.035 ? 1 : k > K.c0 - 0.035 ? 2 : -1),
    draw({ k, dy, view, aspect, turn, small, tex, time, ptr }) {
      const s = routes[small ? 1 : 0](k), eye = s.slice(0, 3), at = s.slice(3, 6);
      const through = (a, b) => smooth(k, a - 0.055, a - 0.005) * (1 - smooth(k, b - 0.015, b + 0.03)), inside = Math.max(through(K.in1, K.out1), through(K.in2, K.out2));
      eye[0] += ptr[0] * 0.10 * (1 - inside); eye[1] -= ptr[1] * 0.07 * (1 - inside);
      mat4mul(VP, perspective((s[7] * Math.PI) / 180, aspect, 0.03, 60), lookAt(eye, at, [Math.sin(s[6]), Math.cos(s[6]), 0]));
      for (let c = 0; c < 4; c++) VP[c * 4 + 1] -= 2 * dy * VP[c * 4 + 3];                // it scrolls in and out with its section
      off.fill(0);
      for (let i = 0; i < 3; i++) {
        const d = eye[2] - AT[i], lit = 1 - smooth(d, 4.2, 6.5);
        part.set([0, -LONG[i], lit, i * 0.31], i * 4);
        off[i * 3 + 2] = d > 6.5 || d < -LONG[i] - 0.05 ? 900 : AT[i];
      }
      const L = lamp(k), px1 = view[1] / 900, w = VP[3] * L[0] + VP[7] * L[1] + VP[11] * L[2] + VP[15];
      const s0 = eye[2] - 0.4, s1 = L[2]; for (let i = 0; i < 3; i++) way.set([mix(eye[0], L[0], i / 2), EYE - 0.10, mix(s0, s1, i / 2)], i * 3);

      gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.CULL_FACE);
      gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      solid.use({ uVP: VP, uPart: part, uOff: off, uSpin: spin, uWave: [0, 0], uWay: way, uSun: [0, 0, 0, 0], uBars: 1.25, uIn: inside, uBev: 0.022, uT: tex, uFace: [1, 0.965, 0.98, 1], uEye: eye, uSpark: [...L, mix(0.42, 1.2, inside)], uTurn: turn, uFlat: 0, uTime: time * 0.35 + k * 6, uPulse: 0.8, uFade: 7.5 });
      gl.bindVertexArray(body.va); gl.drawArrays(gl.TRIANGLES, 0, body.count);
      gl.disable(gl.CULL_FACE); gl.depthMask(false);

      gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);           // the light covers what it crosses: added to magenta, gold would turn orange
      if (inside > 0.01) { rush.use({ uVP: VP, uView: view, uTime: k * 9, uLen: 2.6, uWide: 1.6 * px1, uK: inside * 0.7 }); gl.bindVertexArray(rushVa.va); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count); }
      gl.bindVertexArray(empty);
      for (let i = 0; i <= TAIL; i++) trail.set(lamp(k - (i / TAIL) * 0.055), i * 3);
      wake.use({ uVP: VP, uView: view, uTr: trail, uWide: 17 * px1, uK: 2 }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, (TAIL + 1) * 2);
      head.use({ uVP: VP, uView: view, uAt: L, uSize: clamp(70 / Math.max(w, 0.3), 30, 110) * px1 * (1.7 + 0.9 * smooth(k, 0.95, 1)), uK: 1, uSoft: 0 }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
    },
  };
}
