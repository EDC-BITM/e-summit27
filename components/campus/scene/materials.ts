import * as THREE from "three";

/*
 * Material tweaks injected into three.js's physically based shaders, the way
 * game engines layer detail on top of a base material:
 *  - weathered(): triplanar detail noise, rain streaks and ground grime, so
 *    plaster and concrete don't look like flat CG colour
 *  - windowGlass(): reflective panes; a random subset glows at night
 *  - striped(): mowing stripes on lawns and pitches
 */

type Shared = { uNight: { value: number }; uTime: { value: number } };

/** Uniforms shared by every material that reacts to time of day or animates. */
export const shared: Shared = { uNight: { value: 0 }, uTime: { value: 0 } };

const worldVaryings = /* glsl */ `
varying vec3 vWPos;
varying vec3 vWNrm;
`;

const worldVertex = /* glsl */ `
{
  vec4 wp = vec4(transformed, 1.0);
  vec3 wn = objectNormal;
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
    wn = mat3(instanceMatrix) * wn;
  #endif
  vWPos = (modelMatrix * wp).xyz;
  vWNrm = normalize(mat3(modelMatrix) * wn);
}
`;

function injectWorld(shader: THREE.WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${worldVaryings}`)
    .replace("#include <project_vertex>", `#include <project_vertex>\n${worldVertex}`);
  shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${worldVaryings}`);
}

export function weathered<T extends THREE.MeshStandardMaterial>(
  mat: T,
  noise: THREE.Texture,
  o: { scale?: number; amount?: number; grime?: number; key: string },
) {
  const uniforms = {
    uNoise: { value: noise },
    uScale: { value: o.scale ?? 0.08 },
    uAmount: { value: o.amount ?? 0.6 },
    uGrime: { value: o.grime ?? 1 },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    injectWorld(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>\nuniform sampler2D uNoise;\nuniform float uScale;\nuniform float uAmount;\nuniform float uGrime;`,
      )
      .replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        {
          vec3 w = abs(vWNrm);
          w /= (w.x + w.y + w.z);
          float n = texture2D(uNoise, vWPos.zy * uScale).r * w.x
                  + texture2D(uNoise, vWPos.xz * uScale).r * w.y
                  + texture2D(uNoise, vWPos.xy * uScale).r * w.z;
          float big = texture2D(uNoise, vWPos.xz * uScale * 0.07).r;
          diffuseColor.rgb *= mix(1.0, 0.72 + n * 0.5 + (big - 0.5) * 0.25, uAmount);
          // rain streaks and grime on walls (vertical surfaces only)
          float vert = 1.0 - w.y;
          float streak = texture2D(uNoise, vec2((vWPos.x + vWPos.z) * 0.45, vWPos.y * 0.018)).r;
          float grime = smoothstep(0.5, 0.85, streak) * 0.22 + (1.0 - smoothstep(0.0, 1.8, vWPos.y)) * 0.3;
          diffuseColor.rgb *= 1.0 - uGrime * vert * grime;
        }`,
      );
  };
  mat.customProgramCacheKey = () => `weathered-${o.key}`;
  return mat;
}

/** Reflective window panes. Vertices with aLit = 1 glow warm at night. */
export function windowGlass() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.35, envMapIntensity: 1.5 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = shared.uNight;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float aLit;\nvarying float vLit;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLit = aLit;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uNight;\nvarying float vLit;")
      .replace(
        "#include <emissivemap_fragment>",
        "#include <emissivemap_fragment>\ntotalEmissiveRadiance += vLit * uNight * vec3(1.0, 0.68, 0.36) * 2.4;",
      );
  };
  mat.customProgramCacheKey = () => "window-glass";
  return mat;
}

/** Mowing stripes in world space. */
export function striped<T extends THREE.MeshStandardMaterial>(mat: T, width = 6, strength = 0.12) {
  mat.onBeforeCompile = (shader) => {
    injectWorld(shader);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>\ndiffuseColor.rgb *= 1.0 + ${strength.toFixed(3)} * (step(0.5, fract((vWPos.x * 0.8 + vWPos.z * 0.6) / ${(width * 2).toFixed(1)})) - 0.5);`,
    );
  };
  mat.customProgramCacheKey = () => `striped-${width}-${strength}`;
  return mat;
}

/** Soft pulsing ring under a venue pin. */
export function pulseRing(color: string) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 1 }, uPhase: { value: 0 } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uPhase;
      varying vec2 vUv;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        float ring = smoothstep(uPhase - 0.12, uPhase, r) * (1.0 - smoothstep(uPhase, uPhase + 0.03, r));
        float a = ring * (1.0 - uPhase) * uOpacity;
        if (a < 0.002) discard;
        gl_FragColor = vec4(uColor, a);
      }`,
  });
}

/**
 * Game-style mission marker: a column of light with bands scrolling up it,
 * brightest at the rim and fading out with height. For an open cylinder
 * whose uv.y runs 0 (ground) to 1 (top).
 */
export function missionBeacon(color: string) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 }, uTime: shared.uTime, uNight: shared.uNight },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;
      uniform float uNight;
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float rim = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float fade = pow(1.0 - vUv.y, 1.7) * smoothstep(0.0, 0.02, vUv.y);
        float bands = 0.7 + 0.3 * sin(vUv.y * 70.0 - uTime * 3.5);
        // additive light needs more strength against a bright daytime scene
        float a = (0.1 + rim * rim * 0.8) * fade * bands * uOpacity * mix(1.6, 0.8, uNight);
        gl_FragColor = vec4(uColor, a);
      }`,
  });
}
