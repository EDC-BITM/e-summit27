'use client';

import type { CSSProperties } from 'react';
import { useEffect, useRef, useState } from 'react';
import './LiquidDrag.css';

export interface LiquidDragItem {
  title: string;
  image: string;
  modelUrl?: string;
  background?: string;
  color?: string;
  imageScale?: number;
  alt?: string;
  kickerLeft?: string;
  brief?: string;
  kickerRight?: string;
  schedule?: string;
  venue?: string;
  ctaLabel?: string;
}

export interface LiquidDragProps {
  items: LiquidDragItem[];
  initialIndex?: number;
  /** External continuous progress ref (0 to items.length - 1), read directly in rAF with zero React re-renders. */
  progressRef?: React.MutableRefObject<number>;
  /** External continuous progress (0 to items.length - 1), e.g. driven by vertical scroll. */
  scrollProgress?: number;
  draggable?: boolean;
  rotateImages?: boolean;
  keyboard?: boolean;
  showArrows?: boolean;
  loop?: boolean;
  duration?: number;
  dragSensitivity?: number;
  distortion?: number;
  dispersion?: number;
  shine?: number;
  titleSize?: number;
  imageSize?: number;
  fontFamily?: string;
  fontWeight?: number;
  maxDpr?: number;
  onIndexChange?: (index: number) => void;
  onStepRequest?: (step: number) => void;
  className?: string;
  style?: CSSProperties;
  ariaLabel?: string;
}

const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

// Vertical ("down to up") liquid wipe shader:
// uv.y = 0.0 at top, uv.y = 1.0 at bottom.
// As progress advances 0 -> 1, edge moves from 1.125 (bottom) up to -0.125 (top).
const fragment = `#version 300 es
precision highp float;
in vec2 uv;
out vec4 fragColor;
uniform sampler2D titleA, titleB, imageA, imageB, infoA, infoB;
uniform vec3 bgA, bgB;
uniform vec2 sizes;
uniform bool rotateImages;
uniform vec3 layoutA, layoutB;
uniform vec3 effects;
uniform float aspect, progress, velocity, pointerX;

float bell(float x) { return exp(-x * x); }

vec3 layer(sampler2D tex, vec2 p, float split, vec3 base) {
  vec2 dx = dFdx(p), dy = dFdy(p);
  vec4 c = textureGrad(tex, p, dx, dy);
  if (split < 0.00005) return c.rgb + base * (1.0 - c.a);
  vec4 r = textureGrad(tex, p - vec2(0.0, split), dx, dy);
  vec4 b = textureGrad(tex, p + vec2(0.0, split), dx, dy);
  return vec3(r.r, c.g, b.b) + base * (1.0 - vec3(r.a, c.a, b.a));
}

vec3 slide(vec2 p, float offset, vec3 bg, sampler2D title, sampler2D product, sampler2D info, vec3 metrics, float split) {
  float scale = min(1.0, aspect / 1.9);
  float unit = min(1.0, aspect * 0.8);
  vec2 light = (p - vec2(0.5, 0.30 - offset * 0.2)) * vec2(aspect, 1.0);
  vec3 color = bg + 0.094 * exp(-2.55 * dot(light, light));

  vec2 t = (p - vec2(0.5, 0.205 + 0.05 * (1.0 - scale) - offset * 0.22)) * vec2(aspect, 1.0);
  float textWidth = min(0.26 * scale * metrics.x, 0.82 * aspect) * sizes.x;
  vec2 q = t / max(0.001, textWidth) * vec2(1.0, metrics.y) + 0.5;
  color = layer(title, q, split / max(0.001, textWidth), color);

  vec2 i = (p - vec2(0.5, 0.56 + 0.02 * (1.0 - scale) - offset * 0.26)) * vec2(aspect, 1.0);
  if (rotateImages) {
    float a = offset * 0.52;
    i = mat2(cos(a), -0.74 * sin(a), 1.35 * sin(a), cos(a)) * i;
  }
  float side = max(0.001, 1.094 * unit * sizes.y * metrics.z);
  color = layer(product, i / side + 0.5, split / side, color);

  vec2 infoUv = p + vec2(0.0, offset * 0.14);
  if (infoUv.x >= 0.0 && infoUv.x <= 1.0 && infoUv.y >= 0.0 && infoUv.y <= 1.0) {
    color = layer(info, infoUv, split * 0.45, color);
  }
  return color;
}

void main() {
  float amount = smoothstep(0.0, 0.18, min(progress, 1.0 - progress));
  float speed = clamp(velocity, -3.0, 3.0);
  float x = uv.x - pointerX;
  float bow = bell(x * 3.45);
  float curl = cos(uv.x * 6.28 - 0.45) * 0.017;
  float edge = 1.125 - 1.25 * progress + amount * (curl + 0.035 * speed - 0.185 * tanh(speed * 0.62) * bow);
  float d = uv.y - edge;
  float w = 1.0 + 0.08 * sin(uv.x * 5.4 - progress * 4.0) - 0.16 * bow;
  float yDist = d / w;
  float lens = bell(yDist * (14.0 + 2.0 * bow));
  float band = bell(yDist * 6.2);
  vec2 p = uv;
  p.y += (yDist * 1.22 * lens - 0.004 * sin(yDist * 48.0) * band + 0.012 * speed * band) * amount * effects.x;
  p.x += (x * 0.023 * lens + 0.013 * sin(uv.x * 7.5 + yDist * 21.0) * band) * amount * effects.x;
  float split = (0.006 * lens + 0.0018 * band) * effects.y * amount;
  float mixEdge = smoothstep(-0.014, 0.014, d);
  vec3 color;
  if (mixEdge < 1.0) color = slide(p, progress, bgA, titleA, imageA, infoA, layoutA, split);
  if (mixEdge > 0.0) {
    vec3 other = slide(p, progress - 1.0, bgB, titleB, imageB, infoB, layoutB, split);
    color = mixEdge == 1.0 ? other : mix(color, other, mixEdge);
  }
  float ridge = yDist + 0.023 * cos(uv.x * 6.28) + 0.008 + 0.008 * sin(uv.x * 14.0);
  float glint = smoothstep(-1.25, 1.25, speed);
  float gleam = 0.19 * bell(ridge * 63.0) + 0.095 * bell(ridge * 34.0);
  gleam += mix(0.23, 0.035, glint) * bell((ridge + 0.083) * 90.0);
  gleam += mix(0.052, 0.223, glint) * bell((ridge - 0.134) * 92.0);
  gleam += 0.075 * bell((ridge - 0.207) * 52.0) + 0.061 * bell((ridge + 0.174) * 44.0);
  color += amount * effects.z * (gleam * (1.0 - color * 0.62) + 0.13 * band * (0.53 - color));
  fragColor = vec4(color, 1.0);
}`;

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

function makeProgram(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  if (!program) return null;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) continue;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  gl.useProgram(program);
  return program;
}

interface CacheEntry {
  title: WebGLTexture | null;
  product: WebGLTexture | null;
  info: WebGLTexture | null;
  image: HTMLImageElement;
  bg: number[];
  metrics: number[];
  ready: boolean;
}

function createRenderer(canvas: HTMLCanvasElement, items: LiquidDragItem[], refresh: () => void) {
  const context = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
  if (!context) return null;
  const gl = context;
  const program = makeProgram(gl);
  if (!program) return null;

  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  for (const key of [
    'aspect',
    'progress',
    'velocity',
    'pointerX',
    'bgA',
    'bgB',
    'layoutA',
    'layoutB',
    'sizes',
    'rotateImages',
    'effects',
  ]) {
    uniforms[key] = gl.getUniformLocation(program, key);
  }
  ['titleA', 'imageA', 'titleB', 'imageB', 'infoA', 'infoB'].forEach((name, i) =>
    gl.uniform1i(gl.getUniformLocation(program, name), i)
  );
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  const buffer = document.createElement('canvas');
  const ctx = buffer.getContext('2d');
  const swatchCanvas = document.createElement('canvas');
  swatchCanvas.width = swatchCanvas.height = 1;
  const swatch = swatchCanvas.getContext('2d', { willReadFrequently: true });
  const cache = new Map<number, CacheEntry>();
  let lastFont = '';
  let lastInfoKey = '';

  function upload(texture: WebGLTexture | null) {
    if (!texture) return;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, buffer);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  function paintTitle(index: number, entry: CacheEntry) {
    if (!ctx || !swatch) return;
    const { title, color, background } = items[index];
    const mark = title.endsWith('™');
    const text = mark ? title.slice(0, -1) : title;
    buffer.width = Math.round(clamp(canvas.width * 1.5, 960, 1536));
    buffer.height = Math.round(buffer.width / 3);
    swatch.fillStyle = background || '#060507';
    swatch.fillRect(0, 0, 1, 1);
    entry.bg = Array.from(swatch.getImageData(0, 0, 1, 1).data.slice(0, 3), (v) => v / 255);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, buffer.width, buffer.height);
    ctx.font = lastFont;
    if ('letterSpacing' in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '-8px';
    }
    const width = ctx.measureText(text).width;
    const fullWidth = Math.max(730, width + (mark ? 132 : 48));
    const h = ctx.measureText('H').actualBoundingBoxAscent || 140;
    const scale = buffer.width / fullWidth;
    ctx.translate(buffer.width / 2, buffer.height / 2);
    ctx.scale(scale, scale);
    ctx.fillStyle = color || '#f7f5f1';
    ctx.fillText(text, -(width + 8) / 2, h / 2);
    if (mark) {
      ctx.font = 'bold 46px Arial, sans-serif';
      if ('letterSpacing' in ctx) {
        (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
      }
      ctx.fillText('™', width / 2 + 4, -h / 2 + 32);
    }
    entry.metrics = [fullWidth / 200, buffer.width / buffer.height, items[index].imageScale ?? 1];
    upload(entry.title);
  }

  function wrapLines(text: string, maxWidth: number) {
    if (!ctx) return [text];
    const words = text.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const test = current ? `${current} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function paintInfo(index: number, entry: CacheEntry, fontFamily: string) {
    if (!ctx) return;
    const item = items[index];
    const aspect = canvas.width / Math.max(1, canvas.height);
    const w = Math.round(clamp(canvas.width, 960, 1920));
    const h = Math.max(480, Math.round(w / Math.max(0.5, aspect)));
    const scale = w / 1440;
    buffer.width = w;
    buffer.height = h;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    if ('letterSpacing' in ctx) {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '-0.3px';
    }

    const color = item.color || '#240612';
    const isWide = aspect >= 1.1;

    if (isWide) {
      const maxCol = w * 0.24;
      const centerY = h * 0.56;

      if (item.brief || item.kickerLeft) {
        const leftX = w * 0.055;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        const kickerSize = Math.round(13 * scale);
        const bodySize = Math.round(23 * scale);
        const lineH = Math.round(bodySize * 1.32);

        ctx.font = `600 ${bodySize}px ${fontFamily}`;
        const lines = item.brief ? wrapLines(item.brief, maxCol) : [];
        const totalH = (item.kickerLeft ? kickerSize + 10 * scale : 0) + lines.length * lineH;
        let y = centerY - totalH / 2;

        if (item.kickerLeft) {
          ctx.save();
          ctx.globalAlpha = 0.68;
          ctx.fillStyle = color;
          ctx.font = `600 ${kickerSize}px ${fontFamily}`;
          ctx.fillText(item.kickerLeft.toUpperCase(), leftX, y);
          ctx.restore();
          y += kickerSize + 10 * scale;
        }

        ctx.fillStyle = color;
        ctx.font = `600 ${bodySize}px ${fontFamily}`;
        for (const line of lines) {
          ctx.fillText(line, leftX, y);
          y += lineH;
        }
      }

      if (item.schedule || item.venue || item.kickerRight) {
        const rightX = w * 0.915;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        const kickerSize = Math.round(13 * scale);
        const bodySize = Math.round(23 * scale);
        const venueSize = Math.round(19 * scale);
        const lineH = Math.round(bodySize * 1.32);

        ctx.font = `600 ${bodySize}px ${fontFamily}`;
        const lines = item.schedule ? wrapLines(item.schedule, maxCol) : [];
        const totalH =
          (item.kickerRight ? kickerSize + 10 * scale : 0) +
          lines.length * lineH +
          (item.venue ? venueSize + 8 * scale : 0);
        let y = centerY - totalH / 2;

        if (item.kickerRight) {
          ctx.save();
          ctx.globalAlpha = 0.68;
          ctx.fillStyle = color;
          ctx.font = `600 ${kickerSize}px ${fontFamily}`;
          ctx.fillText(item.kickerRight.toUpperCase(), rightX, y);
          ctx.restore();
          y += kickerSize + 10 * scale;
        }

        ctx.fillStyle = color;
        ctx.font = `600 ${bodySize}px ${fontFamily}`;
        for (const line of lines) {
          ctx.fillText(line, rightX, y);
          y += lineH;
        }

        if (item.venue) {
          ctx.save();
          ctx.globalAlpha = 0.78;
          ctx.fillStyle = color;
          ctx.font = `500 ${venueSize}px ${fontFamily}`;
          ctx.fillText(item.venue, rightX, y + 6 * scale);
          ctx.restore();
        }
      }
    }

    if (item.ctaLabel) {
      const btnScale = isWide ? scale : Math.max(scale, h / 900);
      const isSoon = item.ctaLabel.toLowerCase().startsWith('coming soon');
      const btnH = Math.round(48 * btnScale);
      const bottomPad = Math.round(clamp(h * 0.04, 20 * btnScale, 42 * btnScale));

      if (isSoon) {
        const headlinePx = 0.26 * Math.min(1, aspect / 1.9) * 0.95 * h;
        let soonFontSize = Math.max(Math.round(20 * btnScale), Math.round(headlinePx * 0.3));
        if ('letterSpacing' in ctx) {
          (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${(0.04 * soonFontSize).toFixed(1)}px`;
        }
        ctx.font = `700 ${soonFontSize}px ${fontFamily}`;
        const measuredW = ctx.measureText(item.ctaLabel).width;
        const maxSoonW = w * 0.84;
        if (measuredW > maxSoonW && measuredW > 0) {
          soonFontSize = Math.round(soonFontSize * (maxSoonW / measuredW));
          if ('letterSpacing' in ctx) {
            (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${(0.04 * soonFontSize).toFixed(1)}px`;
          }
          ctx.font = `700 ${soonFontSize}px ${fontFamily}`;
        }
        const soonY = h - Math.max(Math.round(h * 0.05), Math.round(soonFontSize * 0.55));
        ctx.save();
        ctx.globalAlpha = 0.92;
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(item.ctaLabel, Math.round(w / 2), soonY);
        ctx.restore();
      } else {
        const btnFontSize = Math.round(15 * btnScale);
        if ('letterSpacing' in ctx) {
          (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0.2px';
        }
        ctx.font = `600 ${btnFontSize}px ${fontFamily}`;
        const labelW = ctx.measureText(item.ctaLabel).width;
        const btnW = Math.round(labelW + 64 * btnScale);
        const bx = Math.round((w - btnW) / 2);
        const by = h - bottomPad - btnH;
        const br = Math.round(10 * btnScale);

        ctx.save();
        ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
        ctx.shadowBlur = 24 * btnScale;
        ctx.shadowOffsetY = 10 * btnScale;
        ctx.beginPath();
        ctx.roundRect(bx, by, btnW, btnH, br);
        ctx.fillStyle = 'rgba(12, 8, 14, 0.84)';
        ctx.fill();
        ctx.restore();

        ctx.beginPath();
        ctx.roundRect(bx, by, btnW, btnH, br);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.34)';
        ctx.lineWidth = Math.max(1, btnScale);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `600 ${btnFontSize}px ${fontFamily}`;
        ctx.fillText(item.ctaLabel, bx + btnW / 2, by + btnH / 2 + 0.5 * btnScale);
      }
    }

    upload(entry.info);
  }

  function load(index: number) {
    const cached = cache.get(index);
    if (cached) return cached;
    const image = new Image();
    const entry: CacheEntry = {
      title: gl.createTexture(),
      product: gl.createTexture(),
      info: gl.createTexture(),
      image,
      bg: [],
      metrics: [],
      ready: false,
    };
    cache.set(index, entry);
    paintTitle(index, entry);
    paintInfo(index, entry, 'Clash Display, Arial, sans-serif');
    const drawProductSource = (source: CanvasImageSource, natW: number, natH: number) => {
      if (!ctx) return;
      const side = Math.round(clamp(canvas.width * 1.25, 768, 1280));
      buffer.width = buffer.height = side;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, side, side);
      const scale = (0.8 * side) / Math.max(natW, natH * 1.5);
      const w = natW * scale;
      const h = natH * scale;
      const x = (side - w) / 2;
      const y = (side - h) / 2;

      ctx.shadowColor = 'rgba(0,0,0,0.28)';
      ctx.shadowBlur = side * 0.045;
      ctx.shadowOffsetY = side * 0.024;
      ctx.drawImage(source, x, y, w, h);
      ctx.shadowBlur = side * 0.012;
      ctx.shadowOffsetY = side * 0.013;
      ctx.shadowColor = 'rgba(0,0,0,0.18)';
      ctx.drawImage(source, x, y, w, h);

      upload(entry.product);
      entry.ready = true;
      refresh();
    };

    const modelUrl = items[index].modelUrl;
    if (modelUrl) {
      let cancelled = false;
      (async () => {
        try {
          const [THREE, { GLTFLoader }, { RoomEnvironment }, { MeshoptDecoder }] = await Promise.all([
            import('three'),
            import('three/examples/jsm/loaders/GLTFLoader.js'),
            import('three/examples/jsm/environments/RoomEnvironment.js'),
            import('three/examples/jsm/libs/meshopt_decoder.module.js'),
          ]);
          if (cancelled || !cache.has(index)) return;

          const sizePx = 768;
          const offCanvas = document.createElement('canvas');
          offCanvas.width = offCanvas.height = sizePx;
          const threeRenderer = new THREE.WebGLRenderer({
            canvas: offCanvas,
            alpha: true,
            antialias: true,
            preserveDrawingBuffer: true,
          });
          threeRenderer.setSize(sizePx, sizePx, false);
          threeRenderer.setClearColor(0x000000, 0);
          threeRenderer.toneMapping = THREE.ACESFilmicToneMapping;
          threeRenderer.toneMappingExposure = 1.15;

          const scene = new THREE.Scene();
          const pmrem = new THREE.PMREMGenerator(threeRenderer);
          const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
          pmrem.dispose();
          scene.environment = envTex;

          const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 50);
          camera.position.set(0, 0.04, 5.0);
          camera.lookAt(0, 0, 0);

          // Obsidian-and-crimson studio lighting matching the other event icons
          const keyL = new THREE.DirectionalLight(0xffd6e4, 2.2);
          keyL.position.set(3.5, 4.5, 5.0);
          const crimsonRim = new THREE.DirectionalLight(0xe00948, 3.6);
          crimsonRim.position.set(-4.0, 1.5, -2.5);
          const pinkFill = new THREE.DirectionalLight(0xff165d, 2.4);
          pinkFill.position.set(3.0, -3.0, 2.5);
          scene.add(keyL, crimsonRim, pinkFill, new THREE.AmbientLight(0x280612, 0.55));

          const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
          const gltf = await loader.loadAsync(modelUrl);
          if (cancelled || !cache.has(index)) {
            envTex.dispose();
            threeRenderer.dispose();
            return;
          }

          const model = gltf.scene;
          model.traverse((o) => {
            if ((o as import('three').Mesh).isMesh) {
              const mesh = o as import('three').Mesh;
              const mat = mesh.material as import('three').MeshStandardMaterial;
              if (mat) {
                mat.color.setHex(0x2a0c18);
                mat.metalness = 0.92;
                mat.roughness = 0.28;
                mat.envMapIntensity = 0.9;
                mat.normalScale?.set(0.4, 0.4);
              }
            }
          });

          const box = new THREE.Box3().setFromObject(model);
          const center = box.getCenter(new THREE.Vector3());
          const size = box.getSize(new THREE.Vector3());
          model.position.copy(center.negate());

          const orient = new THREE.Group();
          orient.add(model);
          if (size.x <= size.y && size.x <= size.z) orient.rotation.y = Math.PI / 2;
          else if (size.y <= size.x && size.y <= size.z) orient.rotation.x = Math.PI / 2;

          const maxDim = Math.max(size.x, size.y, size.z) || 1;
          orient.scale.setScalar(2.15 / maxDim);

          const holder = new THREE.Group();
          holder.add(orient);
          holder.rotation.y = -0.32;
          holder.rotation.x = 0.14;
          scene.add(holder);

          threeRenderer.render(scene, camera);
          drawProductSource(offCanvas, sizePx, sizePx);

          model.traverse((obj) => {
            if ((obj as import('three').Mesh).isMesh) {
              const mesh = obj as import('three').Mesh;
              mesh.geometry?.dispose();
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              mats.forEach((m) => m?.dispose());
            }
          });
          envTex.dispose();
          threeRenderer.dispose();
        } catch {
          image.crossOrigin = 'anonymous';
          image.decoding = 'async';
          image.onload = () => drawProductSource(image, image.naturalWidth, image.naturalHeight);
          image.src = items[index].image;
        }
      })();
      entry.image.onload = () => {
        cancelled = true;
      };
      return entry;
    }

    image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    image.onload = () => drawProductSource(image, image.naturalWidth, image.naturalHeight);
    image.src = items[index].image;
    return entry;
  }

  function remove(entry: CacheEntry, index: number) {
    entry.image.onload = null;
    if (entry.title) gl.deleteTexture(entry.title);
    if (entry.product) gl.deleteTexture(entry.product);
    if (entry.info) gl.deleteTexture(entry.info);
    cache.delete(index);
  }

  function bind(entry: CacheEntry, start: number, infoUnit: number) {
    gl.activeTexture(gl.TEXTURE0 + start);
    gl.bindTexture(gl.TEXTURE_2D, entry.title);
    gl.activeTexture(gl.TEXTURE0 + start + 1);
    gl.bindTexture(gl.TEXTURE_2D, entry.product);
    gl.activeTexture(gl.TEXTURE0 + infoUnit);
    gl.bindTexture(gl.TEXTURE_2D, entry.info);
  }

  return {
    resetFont() {
      lastFont = '';
      lastInfoKey = '';
    },
    draw(
      position: number,
      speed: number,
      x: number,
      options: Required<
        Pick<
          LiquidDragProps,
          'distortion' | 'dispersion' | 'shine' | 'titleSize' | 'imageSize' | 'fontFamily' | 'fontWeight' | 'rotateImages'
        >
      >,
      at: (n: number) => number
    ) {
      const { distortion, dispersion, shine, titleSize, imageSize, fontFamily, fontWeight } = options;
      const font = `${fontWeight} 200px ${fontFamily}`;
      if (lastFont !== font) {
        lastFont = font;
        cache.forEach((entry, index) => paintTitle(index, entry));
      }
      const infoKey = `${fontFamily}|${Math.round((canvas.width / Math.max(1, canvas.height)) * 20)}`;
      if (lastInfoKey !== infoKey) {
        lastInfoKey = infoKey;
        cache.forEach((entry, index) => paintInfo(index, entry, fontFamily));
      }
      const base = Math.floor(position);
      const progress = position - base;
      const current = at(base);
      const next = at(base + 1);
      const a = load(current);
      const b = progress ? load(next) : a;
      if (!a.ready || !b.ready) return false;
      bind(a, 0, 4);
      bind(b, 2, 5);
      gl.uniform3fv(uniforms.bgA, a.bg);
      gl.uniform3fv(uniforms.bgB, b.bg);
      gl.uniform3fv(uniforms.layoutA, a.metrics);
      gl.uniform3fv(uniforms.layoutB, b.metrics);
      gl.uniform2f(uniforms.sizes, titleSize, imageSize);
      gl.uniform1i(uniforms.rotateImages, options.rotateImages ? 1 : 0);
      gl.uniform3f(uniforms.effects, distortion, dispersion, shine);
      gl.uniform1f(uniforms.aspect, canvas.width / canvas.height);
      gl.uniform1f(uniforms.progress, progress);
      gl.uniform1f(uniforms.velocity, speed);
      gl.uniform1f(uniforms.pointerX, x);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return true;
    },
    dispose() {
      cache.forEach(remove);
      gl.deleteProgram(program);
    },
  };
}

export default function LiquidDrag({
  items,
  initialIndex = 0,
  progressRef,
  scrollProgress,
  draggable = true,
  rotateImages = false,
  keyboard = true,
  showArrows = true,
  loop = true,
  duration = 0.85,
  dragSensitivity = 1,
  distortion = 1,
  dispersion = 1,
  shine = 1,
  titleSize = 1,
  imageSize = 1,
  fontFamily = 'Inter, Helvetica Neue, Arial, sans-serif',
  fontWeight = 700,
  maxDpr = 2,
  onIndexChange,
  onStepRequest,
  className = '',
  style,
  ariaLabel = 'Events carousel',
}: LiquidDragProps) {
  const root = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLCanvasElement>(null);
  const controls = useRef<{ go: (step: number) => void; refresh: () => void; setScrollTarget: (v: number) => void } | null>(null);
  const options = {
    draggable,
    rotateImages,
    loop,
    duration,
    dragSensitivity,
    distortion,
    dispersion,
    shine,
    titleSize,
    imageSize,
    fontFamily,
    fontWeight,
    maxDpr,
    onIndexChange,
    onStepRequest,
    scrollDriven: scrollProgress !== undefined || progressRef !== undefined,
  };
  const latest = useRef(options);
  const count = items.length;
  const start = clamp(Math.round(initialIndex), 0, Math.max(0, count - 1));
  const [index, setIndex] = useState(start);
  const [fallback, setFallback] = useState(true);
  const playlist = JSON.stringify(items);

  useEffect(() => {
    latest.current = options;
  });

  useEffect(() => {
    if (scrollProgress !== undefined) {
      controls.current?.setScrollTarget(scrollProgress);
    }
  }, [scrollProgress]);

  useEffect(() => {
    controls.current?.refresh();
  }, [loop, titleSize, imageSize, rotateImages, distortion, dispersion, shine, fontFamily, fontWeight, maxDpr]);

  useEffect(() => {
    if (!count) return;
    const hostEl = root.current;
    const canvasEl = surface.current;
    if (!hostEl || !canvasEl) return;
    const host: HTMLDivElement = hostEl;
    const canvas: HTMLCanvasElement = canvasEl;
    const slides: LiquidDragItem[] = JSON.parse(playlist);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const at = (n: number) => (latest.current.loop ? ((n % count) + count) % count : clamp(n, 0, count - 1));
    let frame = 0;
    let last = performance.now();
    let selected = start;
    const initialPos = progressRef?.current ?? scrollProgress ?? start;
    let position = initialPos;
    let target = initialPos;
    let velocity = 0;
    let pointerX = 0.5;
    let drag: { id: number; y: number; origin: number; time: number; speed: number; bounds: DOMRect } | null = null;
    let tween: { from: number; to: number; start: number; length: number; momentum: number | null } | null = null;

    function refresh() {
      if (!frame) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    }

    let renderer = createRenderer(canvas, slides, refresh);
    // Preload all slide textures so fast scrolling never hits an unready slide or flashes fallback.
    if (renderer) {
      for (let idx = 0; idx < count; idx++) {
        renderer.draw(idx, 0, 0.5, { ...latest.current }, at);
      }
    }
    setIndex(at(Math.round(position)));

    function tick(now: number) {
      frame = 0;
      const dt = clamp((now - last) / 1000, 0.001, 0.033);
      last = now;
      const opts = latest.current;
      const before = position;

      if (opts.scrollDriven) {
        if (progressRef) {
          target = clamp(progressRef.current, 0, Math.max(0, count - 1));
        }
        if (!renderer || motion.matches) {
          position = target;
          velocity = 0;
        } else {
          const alpha = 1 - Math.exp(-12 * dt);
          const nextPos = position + (target - position) * alpha;
          const instVel = (nextPos - position) / dt;
          position = nextPos;
          velocity += (instVel - velocity) * (1 - Math.exp(-10 * dt));
          if (Math.abs(target - position) < 0.0002 && Math.abs(velocity) < 0.002) {
            position = target;
            velocity = 0;
          }
        }
        const nearest = at(Math.round(position));
        if (nearest !== selected) {
          selected = nearest;
          setIndex(nearest);
          opts.onIndexChange?.(nearest);
        }
      } else if (drag && renderer && !motion.matches) {
        const offset = position - target;
        const decay = Math.exp(-20 * dt);
        const travel = (velocity + 20 * offset) * dt;
        position = target + (offset + travel) * decay;
        velocity = (velocity - 20 * travel) * decay;
        if (Math.abs(target - position) < 0.0001 && Math.abs(velocity) < 0.001) {
          position = target;
          velocity = 0;
        }
      } else if (tween) {
        const t =
          !renderer || motion.matches || tween.length <= 0 ? 1 : clamp((now - tween.start) / tween.length, 0, 1);
        let ease = t * t * (3 - 2 * t);
        if (tween.momentum !== null) {
          const slope = 1 - tween.momentum;
          ease = (1 - (1 + 7 * t * slope) * Math.exp(-7 * t)) / (1 - (1 + 7 * slope) * Math.exp(-7));
        }
        position = tween.from + (tween.to - tween.from) * ease;
        velocity += ((position - before) / dt - velocity) * (1 - Math.exp(-dt / 0.035));
        if (t === 1) {
          selected = position = target = at(tween.to);
          tween = null;
          velocity = 0;
        }
      }

      const width = host.clientWidth;
      const height = host.clientHeight;
      if (width && height && renderer) {
        const dpr = Math.min(
          window.devicePixelRatio || 1,
          Math.max(0.5, opts.maxDpr),
          Math.sqrt(2400000 / (width * height))
        );
        const w = Math.round(width * dpr);
        const h = Math.round(height * dpr);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const ready = renderer.draw(position, velocity, pointerX, opts, at);
        if (!tween && !drag) setFallback(!ready);
      } else if (!renderer) {
        setFallback(true);
      }

      const needsMore = opts.scrollDriven
        ? renderer && !motion.matches && (position !== target || Math.abs(velocity) > 0.002)
        : tween || (drag && renderer && !motion.matches && (position !== target || Math.abs(velocity) > 0.001));
      if (needsMore) refresh();
    }

    function setScrollTarget(v: number) {
      target = clamp(v, 0, Math.max(0, count - 1));
      refresh();
    }

    function animate(to: number, release: boolean) {
      const opts = latest.current;
      const lead = target - position;
      target = opts.loop ? to : at(to);
      const next = at(target);
      const distance = Math.min(1, Math.abs(target - position));
      const length = Math.max(0, opts.duration) * (release ? 800 : 1000 * Math.sqrt(distance));
      tween = {
        from: position,
        to: target,
        start: performance.now(),
        length: position === target ? 0 : length,
        momentum: release && distance > 0 ? clamp((1.38 * lead) / (target - position), 0, 1) : null,
      };
      if (next !== selected) {
        selected = next;
        setIndex(next);
        opts.onIndexChange?.(next);
      }
      refresh();
    }

    function go(step: number) {
      if (count < 2 || drag) return;
      if (latest.current.scrollDriven) {
        latest.current.onStepRequest?.(step);
        return;
      }
      pointerX = 0.5;
      const next = (tween?.to ?? selected) + step;
      if (Math.abs(next - position) > 2 || (!latest.current.loop && at(next) !== next)) return;
      animate(next, false);
    }

    function down(e: PointerEvent) {
      if (
        latest.current.scrollDriven ||
        !e.isPrimary ||
        e.button !== 0 ||
        !latest.current.draggable ||
        count < 2 ||
        (e.target as Element | null)?.closest('button, a')
      )
        return;
      const bounds = host.getBoundingClientRect();
      host.setPointerCapture(e.pointerId);
      host.style.cursor = 'grabbing';
      host.focus({ preventScroll: true });
      drag = { id: e.pointerId, y: e.clientY, origin: position, time: e.timeStamp, speed: 0, bounds };
      tween = null;
      velocity = 0;
      target = position;
      pointerX = clamp((e.clientX - bounds.left) / bounds.width, 0, 1);
    }

    function move(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return;
      const { bounds, origin, y } = drag;
      const delta = ((y - e.clientY) * latest.current.dragSensitivity) / bounds.height;
      const value = clamp(origin + delta, Math.ceil(origin) - 1, Math.floor(origin) + 1);
      const next = latest.current.loop ? value : at(value);
      const speed = ((next - target) * 1000) / Math.max(8, e.timeStamp - drag.time);
      drag.speed = 0.4 * drag.speed + 0.6 * speed;
      drag.time = e.timeStamp;
      pointerX = clamp((e.clientX - bounds.left) / bounds.width, 0, 1);
      target = next;
      refresh();
    }

    function up(e: PointerEvent) {
      if (!drag || drag.id !== e.pointerId) return;
      const { origin, speed, time } = drag;
      const delta = target - origin;
      const flick = e.timeStamp - time < 100 && Math.abs(speed) > 0.55 && Math.abs(delta) > 0.025;
      const advance = e.type === 'pointerup' && (Math.abs(delta) > 0.15 || flick);
      const to = advance ? (delta > 0 ? Math.floor(origin) + 1 : Math.ceil(origin) - 1) : Math.round(origin);
      drag = null;
      host.style.cursor = latest.current.draggable ? 'grab' : '';
      animate(to, true);
    }

    function lost(event: Event) {
      event.preventDefault();
      renderer?.dispose();
      renderer = null;
      setFallback(true);
    }

    function restored() {
      renderer = createRenderer(canvas, slides, refresh);
      refresh();
    }

    function fontsReady() {
      renderer?.resetFont();
      refresh();
    }

    function onExternalScroll() {
      if (progressRef) refresh();
    }

    controls.current = { go, refresh, setScrollTarget };
    const observer = new ResizeObserver(refresh);
    observer.observe(host);
    if (progressRef) {
      window.addEventListener('scroll', onExternalScroll, { passive: true });
    }
    document.fonts?.addEventListener('loadingdone', fontsReady);
    host.addEventListener('pointerdown', down);
    host.addEventListener('pointermove', move);
    host.addEventListener('pointerup', up);
    host.addEventListener('pointercancel', up);
    host.addEventListener('lostpointercapture', up);
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    refresh();

    return () => {
      controls.current = null;
      if (drag) host.style.cursor = latest.current.draggable ? 'grab' : '';
      observer.disconnect();
      if (progressRef) {
        window.removeEventListener('scroll', onExternalScroll);
      }
      document.fonts?.removeEventListener('loadingdone', fontsReady);
      host.removeEventListener('pointerdown', down);
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerup', up);
      host.removeEventListener('pointercancel', up);
      host.removeEventListener('lostpointercapture', up);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      cancelAnimationFrame(frame);
      renderer?.dispose();
    };
  }, [playlist, count, start]);

  if (!count) return null;
  const item = items[index] ?? items[start];
  const canDrag = draggable && scrollProgress === undefined && progressRef === undefined && count > 1;

  const handlePrev = () => controls.current?.go(-1);
  const handleNext = () => controls.current?.go(1);

  return (
    <div
      ref={root}
      className={`liquid-drag ${className}`}
      role="region"
      aria-label={ariaLabel}
      aria-roledescription="carousel"
      tabIndex={keyboard && count > 1 ? 0 : undefined}
      onKeyDown={(e) => {
        if (!keyboard || count < 2 || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
          e.preventDefault();
          controls.current?.go(e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1);
        }
      }}
      style={{
        touchAction: canDrag ? 'pan-x pinch-zoom' : 'auto',
        cursor: canDrag ? 'grab' : undefined,
        background: item.background || '#060507',
        ...style,
      }}
    >
      <canvas
        ref={surface}
        aria-hidden="true"
        className="liquid-drag__canvas"
        style={{ visibility: fallback ? 'hidden' : 'visible' }}
      />
      {fallback && (
        <div className="liquid-drag__fallback" aria-hidden="true">
          <span
            style={{
              fontFamily,
              fontWeight,
              color: item.color || '#f7f5f1',
              fontSize: `min(${titleSize * 12}cqw, ${titleSize * 18}cqh)`,
            }}
          >
            {item.title}
          </span>
          <img
            alt=""
            src={item.image}
            draggable={false}
            style={{ transform: `translate(-50%, -50%) scale(${imageSize * (item.imageScale ?? 1)})` }}
          />
        </div>
      )}
      <span className="liquid-drag__status" aria-live="polite" aria-atomic="true">
        {index + 1} of {count}. {item.title} {item.alt}
      </span>
      {showArrows &&
        count > 1 &&
        [-1, 1].map((step) => (
          <button
            key={step}
            type="button"
            className={`liquid-drag__arrow liquid-drag__${step < 0 ? 'prev' : 'next'}`}
            aria-label={step < 0 ? 'Previous event' : 'Next event'}
            disabled={!loop && (index + step < 0 || index + step >= count)}
            onClick={step < 0 ? handlePrev : handleNext}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              style={{ transform: step < 0 ? 'rotate(-90deg)' : 'rotate(90deg)' }}
            >
              <path d="M5 12h14m-6-6 6 6-6 6" />
            </svg>
          </button>
        ))}
    </div>
  );
}
