/* The last steps of the grain picture: a tight glow round the brightest sparkles, then tone.
   No lens blur: every grain stays sharp. */

import { HalfFloatType, LinearFilter, ShaderMaterial, Vector2, WebGLRenderTarget, type IUniform, type WebGLRenderer } from "three";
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

const LEVELS = 5;

export function createGrainPicture(renderer: WebGLRenderer) {
  const target = (samples = 0) =>
    new WebGLRenderTarget(1, 1, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, samples, depthBuffer: samples > 0 });
  const scene = target(4);
  const downs = Array.from({ length: LEVELS }, () => target());
  const ups = Array.from({ length: LEVELS - 1 }, () => target());

  const down = pass(
    `uniform sampler2D uFrom; uniform vec2 uPixel; uniform float uFirst;
    vec3 take(vec2 o) {
      vec3 s = texture2D(uFrom, vUv + o * uPixel).rgb;
      // Also stops one broken pixel from spreading.
      s = all(greaterThanEqual(s, vec3(0.0))) ? min(s, vec3(12.0)) : vec3(0.0);
      float l = max(s.r, max(s.g, s.b));
      return s * mix(1.0, smoothstep(0.75, 2.2, l), uFirst);
    }
    void main() {
      vec3 s = take(vec2(0.0)) * 4.0 + take(vec2(1, 1)) + take(vec2(-1, 1)) + take(vec2(1, -1)) + take(vec2(-1, -1));
      gl_FragColor = vec4(s / 8.0, 1.0);
    }`,
    { uFrom: { value: null }, uPixel: { value: new Vector2() }, uFirst: { value: 1 } }
  );
  const up = pass(
    `uniform sampler2D uFrom; uniform sampler2D uAdd; uniform vec2 uPixel;
    void main() {
      vec3 s = vec3(0.0);
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++)
        s += texture2D(uFrom, vUv + vec2(x, y) * uPixel).rgb * float((2 - abs(x)) * (2 - abs(y)));
      gl_FragColor = vec4(s / 16.0 * 0.8 + texture2D(uAdd, vUv).rgb, 1.0);
    }`,
    { uFrom: { value: null }, uAdd: { value: null }, uPixel: { value: new Vector2() } }
  );
  const finish = pass(
    `uniform sampler2D uScene, uGlow; uniform vec2 uFloor;
    uniform float uFade, uBloom, uTrue, uExposure, uEdges;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main() {
      vec3 g = texture2D(uGlow, vUv).rgb;
      // The glow round hot pink would look red; keep it pink.
      g.b = max(g.b, g.r * 0.24);
      vec3 c = texture2D(uScene, vUv).rgb;
      // On an object the glow stays round the surface, not on it, so its colours stay exact.
      c += g * uBloom * (1.0 - uTrue * smoothstep(0.25, 1.2, max(c.r, c.g)));
      vec2 q = vUv - 0.5;
      c *= uFade * uExposure * mix(1.0, uEdges, smoothstep(0.25, 0.72, length(q * vec2(1.05, 0.95))));
      c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
      c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
      vec3 ground = vec3(6.0, 5.0, 7.0) / 255.0;
      c = mix(ground, max(c, ground), smoothstep(uFloor.y, uFloor.x, 1.0 - vUv.y));
      gl_FragColor = vec4(c + (hash(gl_FragCoord.xy) - 0.5) * 2.0 / 255.0, 1.0);
    }`,
    {
      uScene: { value: scene.texture }, uGlow: { value: ups[0].texture }, uFloor: { value: new Vector2(2, 3) },
      uFade: { value: 1 }, uBloom: { value: 0 }, uTrue: { value: 0 }, uExposure: { value: 1 }, uEdges: { value: 1 },
    }
  );
  const run = (p: ReturnType<typeof pass>, to: WebGLRenderTarget | null) => {
    renderer.setRenderTarget(to);
    p.quad.render(renderer);
  };

  return {
    scene,
    finish: finish.material.uniforms,
    glowing: true,
    setSize(w: number, h: number) {
      scene.setSize(w, h);
      downs.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
      ups.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
    },
    render() {
      if (this.glowing) {
        downs.forEach((to, i) => {
          const from = i ? downs[i - 1] : scene;
          const u = down.material.uniforms;
          u.uFrom.value = from.texture;
          u.uFirst.value = i ? 0 : 1;
          u.uPixel.value.set(1 / from.width, 1 / from.height);
          run(down, to);
        });
        for (let i = ups.length - 1; i >= 0; i--) {
          const from = i === ups.length - 1 ? downs[i + 1] : ups[i + 1];
          const u = up.material.uniforms;
          u.uFrom.value = from.texture;
          u.uAdd.value = downs[i].texture;
          u.uPixel.value.set(1 / from.width, 1 / from.height);
          run(up, ups[i]);
        }
      }
      run(finish, null);
    },
    dispose() {
      [scene, ...downs, ...ups].forEach((t) => t.dispose());
      [down, up, finish].forEach((p) => {
        p.material.dispose();
        p.quad.dispose();
      });
    },
  };
}
