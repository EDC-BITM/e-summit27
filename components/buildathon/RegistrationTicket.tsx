"use client";

import { useSceneReady } from "@/components/AfterPageReveal";
import { useEffect, useRef, type PointerEvent } from "react";

// The ticket's warp and random dithering, in the original 741 × 425 design space.
const fragment = `#version 300 es
precision highp float;
uniform float t;
out vec4 color;

float hash21(vec2 p) {
  p = fract(p * vec2(0.3183099, 0.3678794)) + 0.1;
  p += dot(p, p + 19.19);
  return fract(p.x * p.y);
}

void main() {
  vec2 uv = (gl_FragCoord.xy * .5 - vec2(370.5, 212.5)) * .003;
  for (float i = 1.; i < 6.; i++) {
    uv.x += .6 / i * cos(i * 2.5 * uv.y + t);
    uv.y += .6 / i * cos(i * 1.5 * uv.x + t);
  }
  float shape = .15 / max(.001, abs(sin(t - uv.y - uv.x)));
  float grain = step(hash21(gl_FragCoord.xy), smoothstep(.02, 1., shape));
  color = vec4(mix(vec3(239,103,28), vec3(255,198,145), grain) / 255., 1.);
}`;

function useTicketTexture() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const ready = useSceneReady(canvas);
  useEffect(() => {
    if (!ready) return;
    const node = canvas.current;
    const gl = node?.getContext("webgl2", { antialias: false });
    if (!node || !gl) return;
    const program = gl.createProgram();
    if (!program) return;
    function attach(type: number, source: string) {
      if (!gl || !program) return;
      const shader = gl.createShader(type);
      if (!shader) return;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, `#version 300 es
      void main() {
        vec2 pos = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
        gl_Position = vec4(pos, 0., 1.);
      }`);
    attach(gl.FRAGMENT_SHADER, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }
    gl.useProgram(program);
    const time = gl.getUniformLocation(program, "t");
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    let frame = 0;
    const draw = () => {
      cancelAnimationFrame(frame);
      if (!visible) return;
      gl.uniform1f(time, motion.matches ? 0 : performance.now() * .0002);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!motion.matches) frame = requestAnimationFrame(draw);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      draw();
    });
    observer.observe(node);
    motion.addEventListener("change", draw);
    return () => {
      observer.disconnect();
      motion.removeEventListener("change", draw);
      cancelAnimationFrame(frame);
      gl.useProgram(null);
      gl.deleteProgram(program);
    };
  }, [ready]);
  return canvas;
}

function tilt(event: PointerEvent<HTMLDivElement>) {
  if (event.pointerType === "touch" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const card = event.currentTarget;
  const rect = card.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  card.style.transform = `perspective(1200px) rotateX(${9 - y * 18}deg) rotateY(${x * 18 - 9}deg) scale(1.02)`;
  card.style.setProperty("--glare", `${x * 100}% ${y * 100}%`);
}

export function RegistrationTicket() {
  const canvas = useTicketTexture();
  return (
    <div className="bd-ticket" onPointerMove={tilt} onPointerLeave={(event) => {
      event.currentTarget.style.removeProperty("transform");
      event.currentTarget.style.removeProperty("--glare");
    }}>
      <canvas ref={canvas} width={1482} height={850} aria-hidden="true" />
      <p>E-Summit ’27 presents<br />Buildathon</p>
      <h2 id="register-heading">Ready to<br />build?</h2>
      <p>BIT Mesra · 5–7 Mar 2027</p>
      <div className="bd-stub"><span aria-hidden="true">2027</span>Team pass</div>
    </div>
  );
}
