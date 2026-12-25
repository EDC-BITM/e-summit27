'use client';

import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import './Spotlight.css';

const MAX = 8;

const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 uResolution;
uniform float uTime, uWidth, uSoftness, uReach, uHaze, uDust, uIntensity;
uniform float uAngles[${MAX}];
uniform float uX[${MAX}];
uniform int uCount;
uniform vec3 uColor;
out vec4 fragColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uResolution.y - gl_FragCoord.y) / uResolution.y;
  float aspect = uResolution.x / uResolution.y;
  float soft = clamp(uSoftness * 4.0, 0.05, 1.0);
  float smoke = 0.65 * noise(p * vec2(9.0, 6.0) + vec2(uTime * 0.12, -uTime * 0.09))
              + 0.35 * noise(p * vec2(21.0, 14.0) - vec2(uTime * 0.17, uTime * 0.12));
  // faint haze hanging along the top
  float level = uHaze * 0.14 * exp(-p.y * 7.0) * (0.6 + 0.8 * noise(p * 3.0 + vec2(uTime * 0.05, 0.0)));

  for (int i = 0; i < ${MAX}; i++) {
    if (i >= uCount) break;
    vec2 delta = p - vec2(uX[i] * aspect, -0.01);
    vec2 aim = vec2(sin(uAngles[i]), cos(uAngles[i]));
    float along = dot(delta, aim);
    if (along <= 0.0) continue;
    float edge = (delta.x * aim.y - delta.y * aim.x) / (0.028 + along * uWidth * 0.26);
    float body = 1.0 - smoothstep(1.0 - soft, 1.0 + soft, abs(edge));
    float streak = 0.72 + 0.56 * noise(vec2(edge * 3.2 + float(i) * 11.0, uTime * 0.2));
    float fog = mix(1.0, 0.45 + 1.1 * smoke, uHaze * smoothstep(0.05, 0.55, along));
    float beam = clamp(body * streak * fog * exp(-along * 2.4 / uReach) * uIntensity, 0.0, 1.0);
    beam += uHaze * 0.06 * exp(-edge * edge * 0.22 - along * 1.4) * smoothstep(0.0, 0.2, along) * (1.0 - beam);
    level += beam * (1.0 - level);
  }

  if (uDust > 0.0) {
    vec2 g = p * 42.0 + vec2(uTime * 0.3, uTime * 0.14);
    vec2 cell = floor(g);
    vec2 offset = vec2(hash(cell), hash(cell + 17.3)) * 0.6 + 0.2;
    float mote = 1.0 - smoothstep(0.0, 0.1, length(fract(g) - offset));
    level += level * mote * step(hash(cell + 5.1), uDust * 0.35) * 3.0;
  }

  // faint wisps of smoke along the top
  float bank = noise(p * vec2(3.0, 6.0) + vec2(uTime * 0.07, 0.0));
  level += uHaze * 0.05 * bank * (1.0 - smoothstep(0.02, 0.22, p.y)) * (1.0 - level);

  float grain = (hash(gl_FragCoord.xy) - 0.5) / 128.0;
  float alpha = clamp(level + grain, 0.0, 1.0);
  fragColor = vec4(uColor * alpha, alpha);
}`;

const toRgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

const compile = (gl: WebGL2RenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
  return shader;
};

export interface SpotlightProps {
  count?: number;
  dust?: number;
  haze?: number;
  interactive?: boolean;
  reach?: number;
  softness?: number;
  sway?: number;
  width?: number;
  speed?: number;
  intensity?: number;
  color?: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

export function Spotlight({
  count = 3,
  dust = 0,
  haze = 1,
  interactive = false,
  reach = 1.3,
  softness = 0.15,
  sway = 2,
  width = 0.5,
  speed = 1,
  intensity = 1,
  color = '#b4c5f2', // 6-digit hex
  className = '',
  style,
  children,
}: SpotlightProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: true });
    if (!gl) return;

    const program = gl.createProgram();
    const vs = compile(gl, gl.VERTEX_SHADER, VERTEX);
    const fs = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
    if (!program || !vs || !fs) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(program));
      return;
    }
    gl.useProgram(program);
    const u = (name: string) => gl.getUniformLocation(program, name);
    const uResolution = u('uResolution');
    const uTime = u('uTime');
    const uAngles = u('uAngles');

    const total = Math.max(1, Math.min(MAX, Math.round(count)));
    gl.uniform1i(u('uCount'), total);
    gl.uniform1f(u('uWidth'), width);
    gl.uniform1f(u('uSoftness'), softness);
    gl.uniform1f(u('uReach'), Math.max(0.1, reach));
    gl.uniform1f(u('uHaze'), haze);
    gl.uniform1f(u('uDust'), dust);
    gl.uniform1f(u('uIntensity'), intensity);
    gl.uniform3fv(u('uColor'), toRgb(color));

    // lamp positions across the top, as fractions of the width
    const xs = new Float32Array(MAX);
    for (let i = 0; i < total; i++) xs[i] = total === 1 ? 0.5 : 0.138 + (0.734 * i) / (total - 1);
    gl.uniform1fv(u('uX'), xs);

    // at t = 0 the outer beams lean inward; each lamp then sweeps at its own pace
    const search = (i: number, t: number) =>
      (0.5 - xs[i]) * 0.48 + 0.08 * sway * (i % 2 ? -1 : 1) * Math.sin(t * (0.5 + (i % 3) * 0.09));

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const angles = new Float32Array(MAX);
    for (let i = 0; i < total; i++) angles[i] = search(i, 0);
    let pointer: { x: number; y: number } | null = null;
    let time = 0;
    let last = 0;
    let raf = 0;
    let visible = true;

    const draw = () => {
      gl.uniform2f(uResolution, canvas.width, canvas.height);
      gl.uniform1f(uTime, time);
      gl.uniform1fv(uAngles, angles);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const frame = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      time += dt * speed;
      const ease = 1 - Math.exp(-dt / 0.55);
      for (let i = 0; i < total; i++) {
        let target = search(i, time);
        if (pointer) {
          const sx = xs[i] * host.clientWidth;
          const safeY = Math.max(pointer.y, host.clientHeight * 0.35);
          const toward = Math.atan2(pointer.x - sx, safeY);
          target = target * 0.62 + toward * 0.38;
        }
        angles[i] = interactive ? angles[i] + (target - angles[i]) * ease : target;
      }
      draw();
      raf = visible ? requestAnimationFrame(frame) : 0;
    };

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(host.clientWidth * ratio));
      canvas.height = Math.max(1, Math.round(host.clientHeight * ratio));
      gl.viewport(0, 0, canvas.width, canvas.height);
      draw();
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      const rect = host.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      pointer = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height ? { x, y } : null;
    };

    const onLeave = () => {
      pointer = null;
    };

    const sizes = new ResizeObserver(resize);
    sizes.observe(host);
    const views = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf && !reduced) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    });
    views.observe(host);
    if (interactive && !reduced) {
      window.addEventListener('pointermove', onMove, { passive: true });
      window.addEventListener('blur', onLeave);
      document.documentElement.addEventListener('mouseleave', onLeave);
    }
    resize();

    return () => {
      cancelAnimationFrame(raf);
      sizes.disconnect();
      views.disconnect();
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('blur', onLeave);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      gl.deleteProgram(program);
    };
  }, [count, dust, haze, interactive, reach, softness, sway, width, speed, intensity, color]);

  return (
    <div ref={hostRef} className={`spotlight ${className}`} style={style}>
      <canvas ref={canvasRef} className="spotlight__canvas" aria-hidden="true" />
      {children && <div className="spotlight__content">{children}</div>}
    </div>
  );
}

export default Spotlight;
