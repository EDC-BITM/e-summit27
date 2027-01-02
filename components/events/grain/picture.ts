/* The last steps of the grain picture: tone, and the way it fades into the page.
   No lens blur and no glow: every grain stays sharp. */

import { type Color, HalfFloatType, LinearFilter, ShaderMaterial, Vector2, WebGLRenderTarget, type IUniform, type WebGLRenderer } from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

function pass(fragment: string, uniforms: Record<string, IUniform>) {
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `varying vec2 vUv;\n${fragment}`,
    depthTest: false,
    depthWrite: false,
  });
  return { material, quad: new FullScreenQuad(material) };
}

export function createGrainPicture(renderer: WebGLRenderer, ground: Color) {
  const scene = new WebGLRenderTarget(1, 1, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, samples: 4 });

  const finish = pass(
    `uniform sampler2D uScene; uniform vec2 uFloor; uniform vec3 uGround;
    uniform float uFade, uEdges;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main() {
      vec3 c = texture2D(uScene, vUv).rgb;
      vec2 q = vUv - 0.5;
      c *= uFade * mix(1.0, uEdges, smoothstep(0.25, 0.72, length(q * vec2(1.05, 0.95))));
      c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
      c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
      c = mix(uGround, max(c, uGround), smoothstep(uFloor.y, uFloor.x, 1.0 - vUv.y));
      // Two throws of the dice for every colour: the dark glow shows no bands.
      vec3 a = vec3(hash(gl_FragCoord.xy), hash(gl_FragCoord.xy + 17.3), hash(gl_FragCoord.xy + 41.9));
      vec3 b = vec3(hash(gl_FragCoord.yx + 5.1), hash(gl_FragCoord.yx + 29.7), hash(gl_FragCoord.yx + 71.1));
      gl_FragColor = vec4(c + (a - b) / 255.0, 1.0);
    }`,
    {
      uScene: { value: scene.texture }, uFloor: { value: new Vector2(2, 3) }, uGround: { value: ground.clone().convertLinearToSRGB() },
      uFade: { value: 1 }, uEdges: { value: 1 },
    }
  );

  return {
    scene,
    finish: finish.material.uniforms,
    setSize(w: number, h: number) {
      scene.setSize(w, h);
    },
    render() {
      renderer.setRenderTarget(null);
      finish.quad.render(renderer);
    },
    dispose() {
      scene.dispose();
      finish.material.dispose();
      finish.quad.dispose();
    },
  };
}
