// The films (made by tools/film) on the stage: silent clips, played one after another into a texture,
// so the live logo and stones stand in front of them and bend their light.
// The clips are stored brighter than they look, which keeps their dark parts clean; the shader puts that back.
import { program, imageTexture } from './mini.js';

const LIFT = 1 / 0.65;

export function createScreen(G) {
  const { gl } = G, va = gl.createVertexArray();
  const show = program(G, /* glsl */ `
uniform vec2 uView; uniform vec4 uRect; out vec2 vUv;
void main() { vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1), p = uRect.xy + q * uRect.zw; vUv = q; gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0); }`, /* glsl */ `
uniform sampler2D uT; uniform vec2 uTexel; uniform float uLift, uK, uTop, uFlash, uDeep, uWash; uniform vec4 uShade, uCrop, uTown, uSign; uniform float uWide, uHush; in vec2 vUv; out vec4 o;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  if (uWash > 0.0) { vec3 pale = vec3(1.0, 0.80, 0.90), l = uWash > 0.55 ? mix(pale, vec3(1.0, 0.94, 0.72), (uWash - 0.55) / 0.45) : mix(vec3(0.86, 0.02, 0.42), pale, uWash / 0.55); o = vec4(l * uWash, uWash * uWash * uWash); return; }  // light: pale gold at its fullest, magenta as it goes
  vec2 uv = vUv * uCrop.xy + uCrop.zw; vec3 c = texture(uT, uv).rgb;
  vec3 n = (texture(uT, uv + vec2(uTexel.x, 0.0)).rgb + texture(uT, uv - vec2(uTexel.x, 0.0)).rgb + texture(uT, uv + vec2(0.0, uTexel.y)).rgb + texture(uT, uv - vec2(0.0, uTexel.y)).rgb) * 0.25;
  c = clamp(c + (c - n) * (uTown.z > 0.0 ? 0.75 : 0.45), 0.0, 1.0);
  c = pow(c, vec3(uLift)) * uDeep;
  if (uTown.z > 0.0) {
    // the skyline over the logo. The towers in the middle come up to the brightness of the ones at the sides; now and then a pulse of
    // light runs through the windows, out from the logo; and the few lamps that would shine from right behind the letters stay low
    float up = 1.0 - smoothstep(uTown.w - 0.07, uTown.w + 0.03, vUv.y), side = (vUv.x - 0.5) / 0.32, r = length((vUv - vec2(0.5, uTown.w)) * vec2(uWide, 1.0)), w = (r - uTown.x) / 0.085;
    float low = min(c.r, min(c.g, c.b)), pane = smoothstep(0.035, 0.16, low);
    c *= 1.0 + up * uTown.z * exp(-side * side) * (0.62 + 0.38 * pane);
    c += c * up * pane * uTown.y * exp(-w * w);
    vec2 b = abs((vUv - uSign.xy) / uSign.zw); float hush = (1.0 - smoothstep(0.86, 1.10, b.x)) * (1.0 - smoothstep(0.55, 1.35, b.y)) * uHush, lum = dot(c, vec3(0.35, 0.45, 0.20));
    c *= mix(1.0, min(1.0, 0.085 / max(lum, 1e-3)) * 0.72, hush);
    c *= mix(0.55, 1.0, smoothstep(0.02, 0.15, vUv.y));             // the top of the sky is darker, under the menu
  }
  c = mix(c, vec3(0.055, 0.014, 0.032), uShade.w * smoothstep(uShade.x, uShade.y, vUv.y) * (1.0 - smoothstep(uShade.y, uShade.z, vUv.y)));   // behind the logo on a phone: near-black plum, fullest at the tagline
  c = mix(c, vec3(1.0, 0.93, 0.70), uFlash);
  c += (h(gl_FragCoord.xy) - 0.5) / 255.0;                     // half a step either way, so slow gradients do not band
  o = vec4(max(c, 0.0), 1.0) * uK * (uTop > 0.0 ? smoothstep(0.0, uTop, vUv.y) : 1.0);
}`, 'film');
  const over = () => { gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); };
  return {
    program: show,
    // rect: x, y, w, h on the canvas in its own pixels, y down
    draw(reel, view, rect, { k = 1, top = 0, flash = 0, deep = 1, wash = 0, shade = [0, 1, 2, 0], town = [0, 0, 0, 0], sign = [0, 0, 1, 1], hush = 0 } = {}) {
      if (!reel.tex || k <= 0) return;
      over(); show.use({ uT: reel.tex, uView: view, uRect: rect, uCrop: [1, 1, 0, 0], uTexel: [1 / reel.w, 1 / reel.h], uLift: reel.lift, uK: k, uTop: top, uFlash: flash, uDeep: deep, uWash: wash, uShade: shade, uTown: town, uSign: sign, uHush: hush, uWide: reel.w / reel.h });
      gl.bindVertexArray(va); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND);
    },
    // a plain wash of light over everything
    wash(any, view, k) { if (k > 0.003 && any.tex) this.draw(any, view, [0, 0, view[0], view[1]], { wash: k }); },
  };
}

// clips: { name: url }. Names ending in * go round for ever.
export function createReel(G, clips) {
  const { gl } = G, held = {}, has = {}; let tex = null, w = 16, h = 9, lift = 1, now = null, queue = [], running = true, dead = false, size = '', posterFor = 0, blank = false;
  const clean = (n) => n.replace('*', '');
  function player(url) {
    const v = document.createElement('video'); v.muted = true; v.defaultMuted = true; v.playsInline = true; v.preload = 'auto'; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.disablePictureInPicture = true; v.src = url;
    const p = { v, fresh: false, seen: false }; let up; p.ready = new Promise((go) => { up = go; });
    // a loaded clip has no picture to give until its first frame has really been put up: asking sooner gives black
    const hook = () => { p.seen = p.fresh = true; up(); if (!dead) v.requestVideoFrameCallback(hook); };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(hook); else p.poll = true;
    v.addEventListener('loadeddata', () => { if (p.poll) { p.seen = p.fresh = true; up(); } }, { once: true }); return p;
  }
  // the whole clip comes down first: it then starts, repeats and seeks without asking the network again
  function load(name) {
    const sent = window.es27clip;           // the first one was sent for by the script in the head
    return held[name] ||= (sent?.url === clips[name] ? sent.got : fetch(clips[name]).then((r) => { if (!r.ok) throw new Error(`${clips[name]} ${r.status}`); return r.blob(); })).then(async (b) => { if (dead) return null; const url = URL.createObjectURL(b.type.startsWith('video') ? b : new Blob([b], { type: 'video/mp4' })), c = { url, a: player(url), b: null }; await Promise.race([c.a.ready, new Promise((r) => setTimeout(r, 2500))]); has[name] = c; return c; }).catch((e) => { if (e?.name !== 'AbortError') console.warn(e); return null; });
  }
  function take(p) {
    const { v } = p; if (!p.seen || v.readyState < 2) return false; if (p.poll ? v.currentTime === p.at : !p.fresh) return false;
    p.fresh = false; p.at = v.currentTime; if (!tex || size !== `${v.videoWidth}x${v.videoHeight}`) { if (tex) gl.deleteTexture(tex); tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x); w = v.videoWidth; h = v.videoHeight; size = `${w}x${h}`; }
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.BROWSER_DEFAULT_WEBGL);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, v); lift = LIFT; posterFor++; blank = false; return true;
  }
  const go = (p) => { const r = p.v.play(); if (r) r.catch((e) => { if (e?.name === 'NotAllowedError') p.stuck = true; }); };            // some phones will not start a film by themselves
  function start(name) {
    const loop = name.endsWith('*'), n = clean(name), c = has[n]; if (!c) return false;
    // a clip that repeats has two players, so its first frame is waiting when its last one is shown
    if (loop && !c.b) c.b = player(c.url); if (now) now.p.v.pause(); c.a.v.currentTime > 0 && (c.a.v.currentTime = 0); c.a.fresh = true; now = { name: n, loop, c, p: c.a }; if (running) go(c.a); return true;
  }
  const self = {
    get tex() { return blank ? null : tex; }, get w() { return w; }, get h() { return h; }, get lift() { return lift; }, get name() { return now?.name || ''; }, get time() { return now ? now.p.v.currentTime : 0; }, get left() { return now ? now.p.v.duration - now.p.v.currentTime : 0; }, get moving() { return !!now && running; }, get stuck() { return !!now?.p.stuck; },
    load, has: (n) => !!has[n],
    // a still picture to stand in until a clip is here. Whatever was on before it goes dark at once.
    async poster(url) {
      const id = ++posterFor; if (now) { now.p.v.pause(); now = null; queue = []; } blank = true;
      const b = await fetch(url).then((r) => r.blob()).then((x) => createImageBitmap(x, { colorSpaceConversion: 'none' })).catch(() => null); if (!b || dead) return false; if (id !== posterFor) { b.close(); return false; }
      if (tex) gl.deleteTexture(tex); tex = imageTexture(G, b, { mips: false }); w = b.width; h = b.height; size = ''; lift = 1; blank = false; b.close(); return true;
    },
    // show a clip's first frame and hold it
    cue(name) { const c = has[name]; if (!c) return false; if (now) now.p.v.pause(); now = { name, loop: false, c, p: c.a, held: true }; c.a.fresh = true; return true; },
    play(...names) { queue = names; self.next(); },
    next() { while (queue.length) { if (start(queue[0])) { queue.shift(); return true; } load(clean(queue[0])); return false; } return false; },
    run(on) { if (on === running) return; running = on; if (!now || now.held) return; if (on) go(now.p); else now.p.v.pause(); },
    // once a frame: change clips in time, and take the newest picture. True if there was one.
    tick() {
      if (dead) return false; if (!now) { if (queue.length) self.next(); if (!now) return false; }
      const { v } = now.p, left = v.duration - v.currentTime;
      if (!now.held && running && (v.ended || left < 0.045)) {
        if (now.loop) { const c = now.c, o = now.p === c.a ? c.b : c.a; if (o.seen && o.v.readyState >= 2) { const was = now.p; o.fresh = true; now.p = o; go(o); setTimeout(() => { was.v.pause(); was.v.currentTime = 0; }, 80); } else if (v.ended) { v.currentTime = 0; go(now.p); } } else if (queue.length) self.next();
      }
      return take(now.p);
    },
    lose() { dead = true; for (const n in has) { const c = has[n]; for (const p of [c.a, c.b]) if (p) { p.v.pause(); p.v.removeAttribute('src'); p.v.load(); } URL.revokeObjectURL(c.url); } },
  };
  return self;
}
