/* Turns the drawn scene into the final picture: lens blur, light shafts, glow, tone and grain.
   The scene arrives as linear colour with the distance from the camera in alpha. Sky is marked
   as in focus, so the soft edge of a note never averages out to "far away". */

import {
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  ShaderMaterial,
  Vector2,
  WebGLRenderTarget,
  type IUniform,
  type Texture,
  type WebGLRenderer,
} from "three";
import { FullScreenQuad } from "three/examples/jsm/postprocessing/Pass.js";

const VERTEX = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const LENS = /* glsl */ `
  uniform float uFocus;
  uniform float uAperture;
  uniform float uMaxBlur;
  /** Blur radius as a share of the picture height. */
  float blurOf(float d) {
    float b = uAperture * abs(d - uFocus) / max(d, 0.05);
    return d < uFocus ? min(b, uMaxBlur) : min(b * 0.5, 0.0035);
  }
`;

function pass(fragment: string, uniforms: Record<string, IUniform>) {
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: `varying vec2 vUv;\n${fragment}`,
    depthTest: false,
    depthWrite: false,
  });
  return { material, quad: new FullScreenQuad(material) };
}

export function createPicture(renderer: WebGLRenderer, core: Vector2, airMap: Texture) {
  const target = (samples = 0) =>
    new WebGLRenderTarget(1, 1, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, samples, depthBuffer: samples > 0 });
  const scene = target(4);
  scene.depthTexture = new DepthTexture(1, 1);
  // The blur works on small copies: it is soft by nature, and this is where the time went.
  const half = target();
  const lensRaw = target();
  const lens = target();
  const shaftA = target();
  const shaftB = target();
  const steps = Array.from({ length: 5 }, () => target());
  const ups = Array.from({ length: 4 }, () => target());

  const optics = {
    uFocus: { value: 1 },
    uAperture: { value: 0 },
    uMaxBlur: { value: 0.034 },
  };
  const tex = (t: Texture | null = null) => ({ value: t });

  const copy = pass(`uniform sampler2D uFrom; void main() {
    // One broken pixel would grow into a black block further down the chain.
    vec4 c = texture2D(uFrom, vUv);
    bool sound = c.r >= 0.0 && c.g >= 0.0 && c.b >= 0.0 && c.r < 100.0 && c.g < 100.0 && c.b < 100.0;
    gl_FragColor = sound ? c : vec4(0.0, 0.0, 0.0, 10.0);
  }`, { uFrom: tex(scene.texture) });

  // One-pass disc blur: a neighbour counts if its own blur reaches this pixel.
  const blur = pass(
    `${LENS}
    uniform sampler2D uScene; uniform vec2 uPixel;
    void main() {
      vec4 mid = texture2D(uScene, vUv);
      float limit = uMaxBlur / uPixel.y;
      float midSize = blurOf(mid.a) / uPixel.y;
      vec3 sum = min(mid.rgb, vec3(14.0)); float total = 1.0; float near = 0.0;
      float a = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      float r = 0.7;
      for (int i = 0; i < ${40}; i++) {
        if (r > limit) break;
        a += 2.3999632;
        vec4 s = texture2D(uScene, vUv + vec2(cos(a), sin(a)) * uPixel * r);
        float size = blurOf(s.a) / uPixel.y;
        if (s.a > mid.a) size = min(size, midSize * 2.0);
        float m = smoothstep(r - 0.7, r + 0.7, size);
        sum += mix(sum / total, min(s.rgb, vec3(14.0)), m);
        if (s.a < mid.a) near += m;
        total += 1.0;
        r += ${"2.2"} / r;
      }
      gl_FragColor = vec4(sum / total, max(midSize / 1.2, near / total * 6.0));
    }`,
    { ...optics, uScene: tex(half.texture), uPixel: { value: new Vector2() } }
  );

  // Smooths the grain the blur leaves, only as far as the blur itself reaches.
  const smooth = pass(
    `uniform sampler2D uFrom; uniform vec2 uPixel;
    void main() {
      vec4 mid = texture2D(uFrom, vUv);
      float r = clamp(mid.a, 0.0, 2.2);
      vec4 sum = mid * 2.0; float w = 2.0;
      for (int i = 0; i < 16; i++) {
        float a = float(i) * 2.3999632;
        sum += texture2D(uFrom, vUv + vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 16.0) * 1.8 * r * uPixel);
        w += 1.0;
      }
      gl_FragColor = sum / w;
    }`,
    { uFrom: tex(lensRaw.texture), uPixel: { value: new Vector2() } }
  );

  // Light shafts: smear the open sky away from the light; notes in front leave the gaps.
  const shaft = pass(
    `uniform sampler2D uFrom; uniform sampler2D uDepth; uniform vec2 uCore; uniform float uReach; uniform float uFirst;
    void main() {
      vec2 dir = (uCore - vUv) * uReach;
      vec3 sum = vec3(0.0); float w = 0.0;
      for (int i = 0; i < 20; i++) {
        float k = (float(i) + 0.5) / 20.0;
        vec4 s = texture2D(uFrom, vUv + dir * k);
        float open = mix(1.0, step(0.99999, texture2D(uDepth, vUv + dir * k).r), uFirst);
        float fall = 1.0 - k * 0.75;
        sum += min(s.rgb, vec3(6.0)) * open * fall; w += fall;
      }
      gl_FragColor = vec4(sum / w, 1.0);
    }`,
    { uFrom: tex(), uDepth: tex(scene.depthTexture), uCore: { value: core }, uReach: { value: 0 }, uFirst: { value: 1 } }
  );

  const down = pass(
    `uniform sampler2D uFrom; uniform vec2 uPixel; uniform float uFirst;
    void main() {
      vec3 s = texture2D(uFrom, vUv).rgb * 4.0;
      s += texture2D(uFrom, vUv + uPixel * vec2(1, 1)).rgb + texture2D(uFrom, vUv + uPixel * vec2(-1, 1)).rgb;
      s += texture2D(uFrom, vUv + uPixel * vec2(1, -1)).rgb + texture2D(uFrom, vUv + uPixel * vec2(-1, -1)).rgb;
      s /= 8.0;
      float l = max(s.r, max(s.g, s.b));
      s *= mix(1.0, smoothstep(0.35, 1.6, l) * min(1.0, 5.0 / max(l, 0.001)), uFirst);
      gl_FragColor = vec4(s, 1.0);
    }`,
    { uFrom: tex(), uPixel: { value: new Vector2() }, uFirst: { value: 1 } }
  );
  const up = pass(
    `uniform sampler2D uFrom; uniform sampler2D uAdd; uniform vec2 uPixel;
    void main() {
      vec3 s = vec3(0.0);
      for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++)
        s += texture2D(uFrom, vUv + vec2(x, y) * uPixel).rgb * float((2 - abs(x)) * (2 - abs(y)));
      gl_FragColor = vec4(s / 16.0 * 0.9 + texture2D(uAdd, vUv).rgb, 1.0);
    }`,
    { uFrom: tex(), uAdd: tex(), uPixel: { value: new Vector2() } }
  );

  const finish = pass(
    `${LENS}
    uniform sampler2D uScene, uHalf, uLens, uShaft, uGlow, uDepth;
    uniform float uFade; uniform vec2 uFloor;
    uniform float uShafts, uBloom, uExposure, uTall, uEdges;
    float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main() {
      vec4 sharp = texture2D(uScene, vUv);
      vec4 soft = texture2D(uLens, vUv);
      float own = blurOf(sharp.a) * uTall;
      vec3 c = mix(sharp.rgb, texture2D(uHalf, vUv).rgb, smoothstep(0.5, 2.0, own));
      c = mix(c, soft.rgb, clamp(max(smoothstep(2.0, 6.0, own), soft.a - 0.2), 0.0, 1.0));
      c += texture2D(uShaft, vUv).rgb * uShafts * mix(0.35, 1.0, step(0.99999, texture2D(uDepth, vUv).r));
      c += texture2D(uGlow, vUv).rgb * uBloom;
      vec2 q = vUv - 0.5;
      c *= uFade * uExposure * mix(1.0, uEdges, smoothstep(0.2, 0.68, length(q * vec2(1.05, 0.95))));
      c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
      c = pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
      // Fade up from, and at the foot back into, the page's own near-black.
      vec3 ground = vec3(6.0, 5.0, 7.0) / 255.0;
      c = mix(ground, max(c, ground), smoothstep(uFloor.y, uFloor.x, 1.0 - vUv.y));
      float n = hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 17.3) - 1.0;
      gl_FragColor = vec4(c + n * 1.6 / 255.0, 1.0);
    }`,
    {
      ...optics,
      uDepth: tex(scene.depthTexture), uScene: tex(scene.texture), uHalf: tex(half.texture), uLens: tex(lens.texture), uShaft: tex(shaftB.texture), uGlow: tex(ups[0].texture),
      uShafts: { value: 0 }, uBloom: { value: 0 }, uExposure: { value: 1 }, uEdges: { value: 1 }, uFade: { value: 0 }, uFloor: { value: new Vector2(2, 3) }, uTall: { value: 1 },
    }
  );

  const run = (p: ReturnType<typeof pass>, to: WebGLRenderTarget | null) => {
    renderer.setRenderTarget(to);
    p.quad.render(renderer);
  };

  return {
    scene,
    /** Live settings for the last step. */
    finish: finish.material.uniforms,
    /** Off when the machine cannot afford it. */
    glowing: true,
    setSize(w: number, h: number) {
      scene.setSize(w, h);
      half.setSize(w >> 1, h >> 1);
      lensRaw.setSize(w >> 2, h >> 2);
      lens.setSize(w >> 2, h >> 2);
      smooth.material.uniforms.uPixel.value.set(4 / w, 4 / h);
      shaftA.setSize(w >> 3, h >> 3);
      shaftB.setSize(w >> 3, h >> 3);
      steps.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))));
      ups.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 2)), Math.max(2, h >> (i + 2))));
      blur.material.uniforms.uPixel.value.set(4 / w, 4 / h);
      finish.material.uniforms.uTall.value = h;
    },
    render() {
      run(copy, half);
      run(blur, lensRaw);
      run(smooth, lens);

      if (!this.glowing) {
        run(finish, null);
        return;
      }
      const s = shaft.material.uniforms;
      s.uFrom.value = airMap; s.uReach.value = 0.62; s.uFirst.value = 1;
      run(shaft, shaftA);
      s.uFrom.value = shaftA.texture; s.uReach.value = 0.62 / 20; s.uFirst.value = 0;
      run(shaft, shaftB);

      const d = down.material.uniforms;
      steps.forEach((to, i) => {
        const from = i ? steps[i - 1] : half;
        d.uFrom.value = from.texture; d.uFirst.value = i ? 0 : 1;
        d.uPixel.value.set(1 / from.width, 1 / from.height);
        run(down, to);
      });
      const u = up.material.uniforms;
      for (let i = ups.length - 1; i >= 0; i--) {
        const from = i === ups.length - 1 ? steps[i + 1] : ups[i + 1];
        u.uFrom.value = from.texture; u.uAdd.value = steps[i].texture;
        u.uPixel.value.set(1 / from.width, 1 / from.height);
        run(up, ups[i]);
      }
      run(finish, null);
    },
    dispose() {
      [scene, half, lensRaw, lens, shaftA, shaftB, ...steps, ...ups].forEach((t) => t.dispose());
      scene.depthTexture?.dispose();
      [copy, blur, smooth, shaft, down, up, finish].forEach((p) => {
        p.material.dispose();
        p.quad.dispose();
      });
    },
  };
}
