// The light behind the page: one soft pool that moves from chapter to chapter.
import { program } from './mini.js';
import { houseLightsGLSL } from '../glsl/houselights.js';

export function createLights(G) {
  const { gl } = G, va = gl.createVertexArray();
  const sky = program(G, /* glsl */ `void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(p, 0.0, 1.0); }`, /* glsl */ `
uniform vec2 uView; uniform float uDPR; uniform vec2 uPool; uniform float uPoolR, uPoolI, uCeil, uShaft; uniform vec3 uTint;
${houseLightsGLSL}
out vec4 o;
void main(){ o = vec4(houseLights(vec2(gl_FragCoord.x / uDPR, uView.y - gl_FragCoord.y / uDPR), uView, uPool, uPoolR, uPoolI, uTint, uCeil, uShaft), 1.0); }`, 'lights');
  const L = { uView: [1, 1], uDPR: 1, uPool: [0, 0], uPoolR: 500, uPoolI: 0.1, uCeil: 0.04, uShaft: 0, uTint: [0.227, 0.024, 0.125] };
  return { program: sky, L, draw() { gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); sky.use(L); gl.bindVertexArray(va); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
}
