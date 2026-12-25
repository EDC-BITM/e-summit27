// A very small WebGL2 layer: programs, render targets, vertex arrays and the little matrix maths
// the page needs. It replaces a general-purpose 3D library (540 KB) with what is actually used.

export function createGL(canvas, attrs) {
  const gl = canvas.getContext('webgl2', attrs);
  if (!gl) return null;
  return { gl, par: gl.getExtension('KHR_parallel_shader_compile'), aniso: gl.getExtension('EXT_texture_filter_anisotropic') };
}

/* ---------- programs ---------- */
// Nothing is compiled until begin(): the driver works on as many at once as it is given, and what the first scene needs must not wait behind what it does not.
export function program(G, vs, fs, name = '') {
  const { gl, par } = G;
  let p = null, shaders = null, u = null;
  const self = {
    name,
    begin() {
      if (p) return self;
      p = gl.createProgram();
      shaders = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, '#version 300 es\nprecision highp float;\nprecision highp int;\n' + src);
        gl.compileShader(s);
        gl.attachShader(p, s);
        return s;
      });
      gl.linkProgram(p);           // no status query here: that would block until the driver is done
      return self;
    },
    get done() { return u !== null || !par || gl.getProgramParameter(self.begin() && p, par.COMPLETION_STATUS_KHR); },
    finish() {
      if (u) return self;
      self.begin();
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        throw new Error(`${name}: ${shaders.map((s) => gl.getShaderInfoLog(s)).join('\n')} ${gl.getProgramInfoLog(p)}`);
      }
      shaders.forEach((s) => gl.deleteShader(s));
      u = {};
      let unit = 0;
      gl.useProgram(p);
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const info = gl.getActiveUniform(p, i);
        const key = info.name.replace(/\[0\]$/, '');
        const loc = gl.getUniformLocation(p, info.name);
        const entry = { loc, type: info.type, unit: -1 };
        if (info.type === gl.SAMPLER_2D || info.type === gl.SAMPLER_2D_ARRAY) { entry.unit = unit; gl.uniform1i(loc, unit++); }
        u[key] = entry;
      }
      return self;
    },
    use(values) {
      gl.useProgram(p);
      if (values) self.set(values);
      return self;
    },
    set(values) {
      for (const k in values) {
        const e = u[k];
        if (!e) continue;
        const v = values[k];
        switch (e.type) {
          case gl.FLOAT: if (typeof v === 'number') gl.uniform1f(e.loc, v); else gl.uniform1fv(e.loc, v); break;
          case gl.FLOAT_VEC2: gl.uniform2fv(e.loc, v); break;
          case gl.FLOAT_VEC3: gl.uniform3fv(e.loc, v); break;
          case gl.FLOAT_VEC4: gl.uniform4fv(e.loc, v); break;
          case gl.FLOAT_MAT3: gl.uniformMatrix3fv(e.loc, false, v); break;
          case gl.FLOAT_MAT4: gl.uniformMatrix4fv(e.loc, false, v); break;
          case gl.INT: gl.uniform1i(e.loc, v); break;
          case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + e.unit); gl.bindTexture(gl.TEXTURE_2D, v); break;
          case gl.SAMPLER_2D_ARRAY: gl.activeTexture(gl.TEXTURE0 + e.unit); gl.bindTexture(gl.TEXTURE_2D_ARRAY, v); break;
        }
      }
      return self;
    },
  };
  return self;
}

/* ---------- vertex arrays ---------- */
// attrs: [[location, Float32Array, size, divisor?], ...]
export function vao(G, attrs, index) {
  const { gl } = G;
  const va = gl.createVertexArray();
  const bufs = [];
  gl.bindVertexArray(va);
  for (const [loc, data, size, div = 0] of attrs) {
    const b = gl.createBuffer();
    bufs.push(b);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    if (div) gl.vertexAttribDivisor(loc, div);
  }
  if (index) {
    const b = gl.createBuffer();
    bufs.push(b);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
  }
  gl.bindVertexArray(null);
  return { va, dispose() { gl.deleteVertexArray(va); bufs.forEach((b) => gl.deleteBuffer(b)); } };
}

/* ---------- render targets ---------- */
// Ten bits a channel, so the very dark gradients behind the page do not band.
export function target(G) {
  const { gl } = G;
  const t = { w: 0, h: 0, tex: null, fbo: null, mipped: false };
  t.size = (w, h) => {
    if (w === t.w && h === t.h) return false;
    if (t.tex) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); }
    t.w = w; t.h = h; t.mipped = false;
    t.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.texStorage2D(gl.TEXTURE_2D, Math.min(5, 1 + Math.floor(Math.log2(Math.max(w, h)))), gl.RGB10_A2, w, h);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.MIRRORED_REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.MIRRORED_REPEAT);
    t.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
    // the band overlaps itself, so targets carry a depth buffer
    t.depth && gl.deleteRenderbuffer(t.depth);
    t.depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, t.depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return true;
  };
  // smooth: draw with four samples a pixel, for scenes with real edges in them. Settle it with resolve().
  let ms = null;
  t.bind = (smooth = false) => {
    if (smooth && (!ms || ms.w !== t.w || ms.h !== t.h)) {
      if (ms) { gl.deleteFramebuffer(ms.fbo); gl.deleteRenderbuffer(ms.c); gl.deleteRenderbuffer(ms.d); }
      ms = { w: t.w, h: t.h, fbo: gl.createFramebuffer(), c: gl.createRenderbuffer(), d: gl.createRenderbuffer() };
      const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
      gl.bindFramebuffer(gl.FRAMEBUFFER, ms.fbo);
      gl.bindRenderbuffer(gl.RENDERBUFFER, ms.c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGB10_A2, t.w, t.h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, ms.c);
      gl.bindRenderbuffer(gl.RENDERBUFFER, ms.d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, t.w, t.h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, ms.d);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, smooth ? ms.fbo : t.fbo); gl.viewport(0, 0, t.w, t.h); t.mipped = false;
  };
  t.resolve = () => {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms.fbo); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.fbo);
    gl.blitFramebuffer(0, 0, t.w, t.h, 0, 0, t.w, t.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
  };
  // the crystals read softened copies of the scene behind them
  t.mips = () => { if (t.mipped) return; gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.generateMipmap(gl.TEXTURE_2D); t.mipped = true; };
  return t;
}

export function imageTexture(G, source, { srgb = false, mips = true } = {}) {
  const { gl, aniso } = G;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  return tex;
}

/* ---------- maths ---------- */
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const lin = (x, a, b) => clamp((x - a) / (b - a));
export const smooth = (x, a = 0, b = 1) => { const t = lin(x, a, b); return t * t * (3 - 2 * t); };
export const smoother = (x, a = 0, b = 1) => { const t = lin(x, a, b); return t * t * t * (t * (t * 6 - 15) + 10); };
export const outCubic = (x) => 1 - Math.pow(1 - x, 3);
export const outExpo = (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x));
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function mat4mul(o, a, b) {
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  }
  return o;
}

// A camera that looks straight down -z from (x, y, D). When it leans (lx, ly) the frustum shears,
// so everything on the z = 0 plane (the logo) stays put and only depth moves.
export function straightCamera(o, { x, y, D, fovY, aspect, near, far, lx = 0, ly = 0 }) {
  const f = 1 / Math.tan(fovY / 2), a = f / aspect;
  const cx = x + lx, cy = y + ly;
  const A = (far + near) / (near - far), B = (2 * far * near) / (near - far);
  const sx = -(a * lx) / D, sy = -(f * ly) / D;
  o.fill(0);
  o[0] = a; o[5] = f; o[8] = sx; o[9] = sy; o[10] = A; o[11] = -1; o[14] = B;
  // times translate(-c)
  o[12] = a * -cx + sx * -D;
  o[13] = f * -cy + sy * -D;
  o[14] += A * -D;
  o[15] = D;
  return o;
}

export function lookAt(eye, at, up = [0, 1, 0]) {
  const s3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const n3 = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const x3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const d3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const z = n3(s3(eye, at)), x = n3(x3(up, z)), y = x3(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -d3(x, eye), -d3(y, eye), -d3(z, eye), 1]);
}
export function perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0]);
}

/* quaternions as [x, y, z, w] */
export function qAxis(ax, ay, az, a) { const l = Math.hypot(ax, ay, az) || 1, s = Math.sin(a / 2) / l; return [ax * s, ay * s, az * s, Math.cos(a / 2)]; }
export function qMul(a, b) {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}
export function qSlerp(a, b, t) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const k = d < 0 ? -1 : 1; d = Math.abs(d);
  let s0 = 1 - t, s1 = t;
  if (d < 0.9995) { const th = Math.acos(d), sn = Math.sin(th); s0 = Math.sin((1 - t) * th) / sn; s1 = Math.sin(t * th) / sn; }
  const o = [a[0] * s0 + b[0] * s1 * k, a[1] * s0 + b[1] * s1 * k, a[2] * s0 + b[2] * s1 * k, a[3] * s0 + b[3] * s1 * k];
  const l = Math.hypot(...o); return [o[0] / l, o[1] / l, o[2] / l, o[3] / l];
}
// column-major rotation matrix
export function qMat3(o, q) {
  const [x, y, z, w] = q;
  o[0] = 1 - 2 * (y * y + z * z); o[1] = 2 * (x * y + z * w); o[2] = 2 * (x * z - y * w);
  o[3] = 2 * (x * y - z * w); o[4] = 1 - 2 * (x * x + z * z); o[5] = 2 * (y * z + x * w);
  o[6] = 2 * (x * z + y * w); o[7] = 2 * (y * z - x * w); o[8] = 1 - 2 * (x * x + y * y);
  return o;
}
// the rotation that takes unit vector a onto unit vector b
export function qBetween(a, b) {
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  if (d < -0.9999) return Math.abs(a[0]) < 0.9 ? qAxis(0, -a[2], a[1], Math.PI) : qAxis(-a[2], 0, a[0], Math.PI);
  const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const w = 1 + d, l = Math.hypot(c[0], c[1], c[2], w);
  return [c[0] / l, c[1] / l, c[2] / l, w / l];
}
