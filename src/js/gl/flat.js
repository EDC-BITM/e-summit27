// The flat pieces of the scene: the photograph the opening flies out of, the ripple, and copies between buffers.
import { program } from './mini.js';
import { VEIL } from './crystal.js';

const FULL = /* glsl */ `void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.0, 1.0); }`;

export const PCOL = 24;     // columns in the photograph's mesh, so it can take the curve of the film

export function createFlat(G) {
  const { gl } = G;
  const va = gl.createVertexArray();
  const copy = program(G, FULL, /* glsl */ `uniform sampler2D uA; uniform vec2 uView; out vec4 o; void main(){ o = texture(uA, gl_FragCoord.xy / uView); }`, 'copy');

  // the blow, seen in the air: one ring runs out from the letters and bends what is behind it
  const ripple = program(G, FULL, /* glsl */ `uniform sampler2D uA; uniform vec2 uView; uniform vec4 uRing; out vec4 o;
void main(){
  vec2 p = gl_FragCoord.xy, d = p - uRing.xy; float r = length(d), w = 0.055 * uView.y, k = (r - uRing.z) / w;
  vec2 b = d / max(r, 1.0) * exp(-k * k) * uRing.w * uView.y;
  o = vec4(texture(uA, (p - b) / uView).rgb, 1.0);
  o.rgb += (vec3(0.30, 0.03, 0.16) * exp(-k * k * 3.0) + vec3(0.35, 0.10, 0.24) * exp(-k * k * 60.0)) * uRing.w * 11.0;
}`, 'ripple');

  // the photograph: mesh points arrive already projected (x, y in clip space, and w)
  const photo = program(G, /* glsl */ `
uniform vec3 uQ[${(PCOL + 1) * 2}];
uniform vec4 uCrop;
out vec2 vUv;
void main() {
  int c = gl_VertexID >> 1, r = gl_VertexID & 1;
  vec3 q = uQ[gl_VertexID];
  vUv = vec2(float(c) / ${PCOL}.0, float(r)) * uCrop.xy + uCrop.zw;
  gl_Position = vec4(q.xy * q.z, 0.0, q.z);
}`, /* glsl */ `
uniform sampler2D uT; uniform float uAlpha, uVeil;
in vec2 vUv; out vec4 o;
${VEIL}
void main() { o = vec4(veil(texture(uT, vUv).rgb, uVeil), 1.0) * uAlpha; }`, 'photo');

  const over = () => { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); };
  const strip = (n, inst) => { gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(va); if (inst) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, n, inst); else gl.drawArrays(gl.TRIANGLE_STRIP, 0, n); gl.disable(gl.BLEND); };
  return {
    first: [copy, ripple], later: [photo],
    ripple(tex, view, ring) { gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); ripple.use({ uA: tex, uView: view, uRing: ring }); gl.bindVertexArray(va); gl.drawArrays(gl.TRIANGLES, 0, 3); },
    copy(tex, view, blended = false) {
      if (blended) over(); else gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE);
      copy.use({ uA: tex, uView: view });
      gl.bindVertexArray(va); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
    },
    photo(tex, points, crop, alpha, veil = 0) { if (alpha < 1) over(); else gl.disable(gl.BLEND); photo.use({ uT: tex, uQ: points, uCrop: crop, uAlpha: alpha, uVeil: veil }); strip((PCOL + 1) * 2); },
  };
}
