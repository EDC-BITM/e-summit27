interface SponsorEntry {
  name: string;
  logo: string;
}

interface RowInfo {
  dir: number;
  Lv: number;
  stag: number;
}

interface TileState {
  el: HTMLElement;
  row: number;
  cx: number;
  gy: number;
  start: number;
  ang: number;
  live: boolean;
  vis: boolean | null;
  x0: number;
  seen: boolean;
  far: number;
  to: number;
}

declare global {
  interface Window {
    coinStage?: { u: number };
  }
}

export function mountSponsorsGrid(): () => void {
  let destroyed = false;
  let rafId = 0;

  /* ============================================================
     Sponsors section: liquid drops leave the coin's rim, set into cards and form three rows as you scroll
     (scrubbed by scroll position, so it also plays in reverse).
     Once the rows have formed they keep sliding sideways FOREVER on their
     own (time-based, no scrolling needed): rows 1 and 3 go left, row 2 goes right.
     ============================================================ */
  const SPONSORS: SponsorEntry[] = [
    { name: "bmw", logo: "/assets/sponsors/bmw motorrad.jpg" },
    { name: "beardo", logo: "/assets/sponsors/beardo.jpg" },
    { name: "angelone", logo: "/assets/sponsors/angelone.png" },
    { name: "bigfm", logo: "/assets/sponsors/bigfm.jpg" },
    { name: "gfg", logo: "/assets/sponsors/gfg.jpg" },
    { name: "inc42", logo: "/assets/sponsors/inc42.png" },
    { name: "coinbase", logo: "/assets/sponsors/coinbase.png" },
    { name: "mahindra", logo: "/assets/sponsors/mahindra.jpg" },
    { name: "blogadda", logo: "/assets/sponsors/blogadda.jpg" },
    { name: "nikon", logo: "/assets/sponsors/nikon.png" },
    { name: "nissan", logo: "/assets/sponsors/nissan.png" },
    { name: "pizzahut", logo: "/assets/sponsors/pizzahut.jpg" },
    { name: "plum", logo: "/assets/sponsors/plum.avif" },
    { name: "puma", logo: "/assets/sponsors/puma.png" },
    { name: "rapido", logo: "/assets/sponsors/rapido.jpg" },
    { name: "starbucks", logo: "/assets/sponsors/starbucks.jpg" },
    { name: "subway", logo: "/assets/sponsors/subway.png" },
    { name: "toi", logo: "/assets/sponsors/toi.jpg" },
    { name: "unstop", logo: "/assets/sponsors/unstop.png" },
    { name: "winkies", logo: "/assets/sponsors/winkies.png" },
    { name: "nexus", logo: "/assets/sponsors/nexus.jpg" },
    { name: "ocean", logo: "/assets/sponsors/ocean.jpg" },
    { name: "ongc", logo: "/assets/sponsors/ongc.jpg" },
    { name: "uco", logo: "/assets/sponsors/uco.png" },
  ];

  const BASE = "";
  const section = document.getElementById("sponsors");
  const grid = document.getElementById("sponsor-grid");
  if (!section || !grid || !SPONSORS.length) return () => {};
  const gridEl = grid;
  const sectionEl = section;
  gridEl.innerHTML = "";

  const OPEN_START = 0.36;
  const SPREAD_END = 0.88;
  const PER_WAVE = 10;
  const WAVE_GAP = 0.6;
  const PINCH = 0.36;
  const SET = 0.56;
  const FLY = 0.6;
  const RING_SCALE = 0.5;
  const MAX_ROWS = 3;
  const SPEED = 60;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cl = (x: number) => Math.max(0, Math.min(1, x));
  const lerp = (a: number, b: number, x: number) => a + (b - a) * x;
  const sm = (x: number, a: number, b: number) => {
    const t = cl((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  const wrap = (x: number, L: number) => (((x + L / 2) % L) + L) % L - L / 2;

  const templates = SPONSORS.map((s) => {
    const el = document.createElement("div");
    el.className = "sp-tile" + (s.logo ? " has-logo" : "");
    el.title = s.name;
    if (s.logo) {
      const img = document.createElement("img");
      img.src = BASE + s.logo;
      img.alt = s.name;
      img.loading = "lazy";
      img.decoding = "async";
      img.draggable = false;
      el.appendChild(img);
    } else {
      const n = document.createElement("span");
      n.className = "sp-name";
      n.textContent = s.name;
      el.appendChild(n);
    }
    return el;
  });

  let W = 0;
  let H = 0;
  let pitch = 0;
  let tiles: TileState[] = [];
  let rowInfo: RowInfo[] = [];
  let secTop = 0;
  let secLen = 1;
  let target = 0;
  let shown = -1;
  let clock = 0;
  let running = false;
  let onScreen = false;
  let lastT = 0;
  let lastClock = -1;
  let lastDrawnU = -1;
  let assigned = -1;

  function layout() {
    W = document.documentElement.clientWidth;
    H = innerHeight;
    const n = templates.length;
    const rows = Math.min(MAX_ROWS, n);
    const topPad = H * 0.24;
    const botPad = H * 0.04;
    const availH = H - topPad - botPad;
    pitch = Math.min(availH / rows, 230, Math.max(W / 3.2, 90));
    const size = pitch * 0.86;
    gridEl.style.setProperty("--sp-size", size.toFixed(1) + "px");
    gridEl.style.setProperty("--sp-label", size > 90 ? "1" : "0");

    const counts = Array.from({ length: rows }, (_, r) => Math.floor(n / rows) + (r < n % rows ? 1 : 0));
    const cy = topPad + availH / 2 - H / 2;
    gridEl.replaceChildren();
    tiles = [];
    rowInfo = [];
    let first = 0;
    counts.forEach((cnt, r) => {
      const L = cnt * pitch;
      const K = Math.max(1, Math.ceil((W + 2 * pitch) / L));
      rowInfo.push({ dir: r % 2 ? 1 : -1, Lv: L * K, stag: (r % 2) * 0.5 * pitch });
      const y = (r - (rows - 1) / 2) * pitch + cy;
      for (let i = 0; i < K * cnt; i++) {
        const el = templates[first + (i % cnt)].cloneNode(true) as HTMLElement;
        gridEl.appendChild(el);
        tiles.push({
          el,
          row: r,
          cx: (i - (K * cnt - 1) / 2) * pitch,
          gy: y,
          start: 0,
          ang: 0,
          live: false,
          vis: null,
          x0: 0,
          seen: false,
          far: 0,
          to: 0,
        });
      }
      first += cnt;
    });

    secTop = sectionEl.getBoundingClientRect().top + scrollY;
    secLen = Math.max(1, sectionEl.offsetHeight - H);
    shown = -1;
    lastDrawnU = -1;
    lastClock = -1;
    assigned = -1;
    update();
  }

  const MAX_DROPS = 40;
  const liquid = (() => {
    const canvas = document.createElement("canvas");
    canvas.className = "sp-liquid";
    canvas.setAttribute("aria-hidden", "true");
    let gl: WebGL2RenderingContext | null = null;
    let loc: Record<string, WebGLUniformLocation | null> | null = null;
    let tried = false;
    let shownNow = false;
    const a = new Float32Array(MAX_DROPS * 4);
    const b = new Float32Array(MAX_DROPS * 4);
    const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0); }`;
    const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uDpr, uTime; uniform vec3 uCoin; uniform int uCount;
uniform vec4 uA[${MAX_DROPS}];
uniform vec4 uB[${MAX_DROPS}];
out vec4 o;
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  vec2 q = p - uCoin.xy;
  float lc = max(length(q), 1e-3), dc = lc - uCoin.z;
  float d = dc; vec2 g = q / lc; vec3 m = vec3(0.0, 0.5, 1.0);
  for (int i = 0; i < uCount; i++) {
    vec4 A = uA[i], B = uB[i];
    vec2 r = p - A.xy, s = vec2(r.x < 0.0 ? -1.0 : 1.0, r.y < 0.0 ? -1.0 : 1.0);
    vec2 e = abs(r) - (A.zw - B.x);
    vec2 w = max(e, 0.0); float l = length(w);
    float di = l + min(max(e.x, e.y), 0.0) - B.x;
    vec2 gi = s * (l > 1e-4 ? w / l : (e.x > e.y ? vec2(1, 0) : vec2(0, 1)));
    float k = max(B.y, 0.01), h = clamp(0.5 + 0.5 * (d - di) / k, 0.0, 1.0);
    d = mix(d, di, h) - k * h * (1.0 - h);
    g = mix(g, gi, h);
    m = mix(m, vec3(B.z, clamp(r.y / A.w * 0.5 + 0.5, 0.0, 1.0), B.w), h);
  }
  float alpha = (1.0 - smoothstep(-0.6, 0.6, d)) * smoothstep(0.0, 3.0, dc - d)
              * smoothstep(-0.07 * uCoin.z, 0.0, dc) * m.z;
  if (alpha < 0.003) { o = vec4(0.0); return; }
  float t = clamp(-d / (uCoin.z * 0.13), 0.0, 1.0), dome = sqrt(1.0 - (1.0 - t) * (1.0 - t));
  vec2 rip = vec2(sin(p.y * 0.07 + uTime * 2.1 + p.x * 0.03), cos(p.x * 0.06 - uTime * 1.7 + p.y * 0.04)) * 0.2;
  vec3 n = normalize(vec3(g * (1.0 - t) * 1.2 + rip, dome + 0.25));
  float sky = 0.5 - 0.5 * n.y;
  float band = smoothstep(0.42, 0.5, sky) * (1.0 - smoothstep(0.6, 0.8, sky));
  vec3 metal = mix(vec3(0.16, 0.13, 0.15), vec3(0.72, 0.71, 0.73), smoothstep(0.15, 0.95, sky)) + band * 0.22;
  metal += vec3(0.55, 0.03, 0.2) * pow(1.0 - n.z, 2.0) * smoothstep(-0.2, 0.8, n.y);
  float spec = pow(max(dot(n, normalize(vec3(-0.45, -0.65, 0.75))), 0.0), 36.0);
  metal += spec * 0.9;
  vec3 card = mix(vec3(0.102, 0.016, 0.063), vec3(0.271, 0.039, 0.133), m.y);
  vec3 wet = card + spec * vec3(0.9, 0.5, 0.65) * (1.0 - m.x);
  vec3 col = mix(metal, wet, smoothstep(0.0, 0.8, m.x));
  col = mix(col, vec3(0.5, 0.04, 0.2), smoothstep(-2.0, -0.5, d) * m.x);
  o = vec4(min(col, 1.0) * alpha, alpha);
}`;
    function init() {
      tried = true;
      const ctx = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
      if (!ctx) return;
      const prog = ctx.createProgram();
      if (!prog) return;
      (
        [
          [ctx.VERTEX_SHADER, VERT],
          [ctx.FRAGMENT_SHADER, FRAG],
        ] as const
      ).forEach(([type, src]) => {
        const sh = ctx.createShader(type);
        if (!sh) return;
        ctx.shaderSource(sh, src);
        ctx.compileShader(sh);
        ctx.attachShader(prog, sh);
        if (!ctx.getShaderParameter(sh, ctx.COMPILE_STATUS)) console.warn("sponsors liquid:", ctx.getShaderInfoLog(sh));
      });
      ctx.linkProgram(prog);
      if (!ctx.getProgramParameter(prog, ctx.LINK_STATUS)) return;
      ctx.useProgram(prog);
      ctx.bindVertexArray(ctx.createVertexArray());
      const uniforms: Record<string, WebGLUniformLocation | null> = {};
      ["uRes", "uDpr", "uTime", "uCoin", "uCount", "uA", "uB"].forEach((n) => {
        uniforms[n] = ctx.getUniformLocation(prog, n);
      });
      loc = uniforms;
      canvas.addEventListener("webglcontextlost", () => {
        gl = null;
      });
      gridEl.before(canvas);
      gl = ctx;
    }
    return {
      ready() {
        if (!tried) init();
        return !!gl;
      },
      set(i: number, x: number, y: number, hw: number, hh: number, corner: number, melt: number, solid: number, opacity: number) {
        a.set([x, y, hw, hh], i * 4);
        b.set([corner, melt, solid, opacity], i * 4);
      },
      render(count: number, cx: number, cy: number, r: number, time: number) {
        if (!gl || !loc || (!count && !shownNow)) return;
        shownNow = count > 0;
        canvas.style.visibility = shownNow ? "visible" : "hidden";
        if (!count) return;
        const dpr = Math.min(devicePixelRatio || 1, 1.25);
        const w = Math.round(W * dpr);
        const h = Math.round(H * dpr);
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        gl.viewport(0, 0, w, h);
        gl.uniform2f(loc.uRes, w, h);
        gl.uniform1f(loc.uDpr, dpr);
        gl.uniform1f(loc.uTime, time);
        gl.uniform3f(loc.uCoin, cx, cy, r);
        gl.uniform1i(loc.uCount, count);
        gl.uniform4fv(loc.uA, a);
        gl.uniform4fv(loc.uB, b);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
      destroy() {
        if (gl) {
          try {
            gl.getExtension("WEBGL_lose_context")?.loseContext();
          } catch {
            // ignore context loss errors
          }
          gl = null;
        }
        canvas.remove();
      },
    };
  })();

  let life = 1;
  function assign() {
    if (assigned === clock) return;
    assigned = clock;
    const TAU = Math.PI * 2;
    const coinY = H * 0.1;
    const seen: TileState[] = [];
    tiles.forEach((t) => {
      const ri = rowInfo[t.row];
      t.x0 = wrap(t.cx + ri.stag + ri.dir * clock * SPEED, ri.Lv);
      t.seen = Math.abs(t.x0) < W / 2 + pitch / 2;
      t.far = Math.hypot(t.x0, t.gy - coinY);
      t.to = Math.atan2(t.gy - coinY, t.x0);
      if (t.seen) seen.push(t);
    });
    seen.sort((p, q) => q.far - p.far);
    const waves = Math.max(1, Math.ceil(seen.length / PER_WAVE));
    const JITTER = 0.1;
    life = (SPREAD_END - OPEN_START) / (1 + (waves - 1) * WAVE_GAP + JITTER);
    for (let w = 0; w < waves; w++) {
      const group = seen.slice(Math.round((w * seen.length) / waves), Math.round(((w + 1) * seen.length) / waves));
      const n = group.length;
      const base = ((w % 2) * 0.5 * TAU) / n;
      group.sort((p, q) => p.to - q.to);
      let best = 0;
      let bestCost = Infinity;
      for (let r = 0; r < n; r++) {
        const cost = group.reduce((sum, t, k) => sum + wrap(base + ((k + r) * TAU) / n - t.to, TAU) ** 2, 0);
        if (cost < bestCost) {
          bestCost = cost;
          best = r;
        }
      }
      group.forEach((t, k) => {
        t.ang = base + ((k + best) * TAU) / n;
        t.start = OPEN_START + life * (w * WAVE_GAP + (JITTER * ((k * 7) % n)) / n);
        t.el.style.zIndex = String(waves - w);
      });
    }
  }

  let drops = 0;
  function draw(u: number, time: number) {
    const live = u >= SPREAD_END;
    if (u === lastDrawnU && !drops && (!live || clock === lastClock)) return;
    lastDrawnU = u;
    lastClock = clock;
    drops = 0;
    const off = clock * SPEED;
    if (!live) assign();
    const wet = !live && u > OPEN_START - 0.1 && liquid.ready();
    const size = pitch * 0.86;
    const half = (size * RING_SCALE) / 2;
    const coinR = Math.min(H * 0.27, W * 0.36);
    const coinY = H * 0.1;
    const ring = coinR + half + Math.min(H * 0.02, W * 0.02);
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      const el = t.el;
      const q = live ? 1 : cl((u - t.start) / life);
      const solid = sm(q, PINCH, SET);
      const opacity = live ? 1 : wet ? sm(q, SET - 0.1, SET) : sm(q, 0.05, 0.25);
      const visible = live || (t.seen && opacity > 0);
      if (visible !== t.vis) {
        t.vis = visible;
        el.style.visibility = visible ? "visible" : "hidden";
      }
      if (live !== t.live) {
        t.live = live;
        el.classList.toggle("is-live", live);
        if (live) el.style.opacity = "";
      }
      if (live) {
        const ri = rowInfo[t.row];
        const x = wrap(t.cx + ri.stag + ri.dir * off, ri.Lv);
        el.style.transform = `translate3d(${x.toFixed(1)}px,${t.gy.toFixed(1)}px,0)`;
        continue;
      }
      if (!t.seen || q <= 0) continue;
      const ooze = sm(q, 0, 0.46);
      const fly = sm(q, FLY, 1);
      const dist = lerp(coinR * 0.8, ring, ooze);
      const x = lerp(Math.cos(t.ang) * dist, t.x0, fly);
      const y = lerp(coinY + Math.sin(t.ang) * dist, t.gy, fly);
      if (visible) {
        el.style.opacity = opacity.toFixed(3);
        el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${lerp(RING_SCALE, 1, fly).toFixed(3)})`;
      }
      if (wet && q < FLY && drops < MAX_DROPS) {
        const h = half * lerp(lerp(0.35, 0.9, sm(q, 0, 0.36)), 1, solid);
        const wob = 0.13 * (1 - solid) * Math.sin(time * 3.4 + i * 1.9);
        const hw = h * (1 + wob);
        const hh = h * (1 - wob);
        const melt = coinR * 0.42 * sm(q, 0, 0.14) * (1 - sm(q, 0.26, PINCH + 0.08));
        liquid.set(drops++, W / 2 + x, H / 2 + y, hw, hh, Math.min(hw, hh) * lerp(1, 0.34, solid), melt, solid, 1 - sm(q, SET, FLY));
      }
    }
    liquid.render(drops, W / 2, H / 2 + coinY, coinR, time);
  }

  function update() {
    target = reduced ? 1 : cl((scrollY - secTop) / secLen);
    kick();
  }

  function kick() {
    if (!destroyed && !running && (onScreen || shown < 0)) {
      running = true;
      lastT = performance.now();
      rafId = requestAnimationFrame(tick);
    }
  }

  function tick(now: number) {
    const dt = Math.min((now - lastT) / 1000, 0.05);
    lastT = now;
    const stage = window.coinStage;
    if (stage && stage.u >= 0 && !reduced) shown = stage.u;
    else shown = shown < 0 || reduced ? target : shown + (target - shown) * 0.2;
    if (Math.abs(target - shown) < 0.0004) shown = target;
    if (!reduced) clock += dt * sm(shown, SPREAD_END, SPREAD_END + 0.1);
    draw(shown, now / 1000);
    if (!destroyed && (onScreen || shown !== target)) rafId = requestAnimationFrame(tick);
    else running = false;
  }

  gridEl.style.left = "50%";
  gridEl.style.top = "50%";
  gridEl.style.right = "auto";
  gridEl.style.bottom = "auto";
  gridEl.style.width = "0";
  gridEl.style.height = "0";

  const io = new IntersectionObserver(
    ([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen) kick();
    },
    { rootMargin: "100px 0px" }
  );
  io.observe(sectionEl);

  const onResize = () => {
    if (document.documentElement.clientWidth === W && Math.abs(innerHeight - H) < 120) {
      secTop = sectionEl.getBoundingClientRect().top + scrollY;
      update();
      return;
    }
    layout();
  };
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", onResize, { passive: true });
  layout();

  return () => {
    destroyed = true;
    if (rafId) cancelAnimationFrame(rafId);
    io.disconnect();
    window.removeEventListener("scroll", update);
    window.removeEventListener("resize", onResize);
    liquid.destroy();
    gridEl.innerHTML = "";
  };
}
