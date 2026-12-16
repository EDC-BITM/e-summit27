/* GradientText — Vanilla JS port of the React Bits <GradientText /> component.
   Mounts onto [data-gradient-text] elements. */

export interface GradientTextOptions {
  colors?: string | string[];
  animationSpeed?: number;
  variant?: "linear" | "flow" | "conic";
  angle?: number;
  direction?: "horizontal" | "vertical" | "diagonal";
  scale?: number;
  yoyo?: boolean;
  glow?: number;
  showBorder?: boolean;
  borderWidth?: number;
  pauseOnHover?: boolean;
  followPointer?: boolean;
}

const VARIANTS = ["linear", "flow", "conic"] as const;
const ANGLES: Record<string, number> = { horizontal: 90, vertical: 180, diagonal: 135 };
const TAU = Math.PI * 2;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function parseBool(val: unknown, fallback: boolean): boolean {
  if (val === undefined || val === null || val === "") return fallback;
  if (typeof val === "boolean") return val;
  return val === "true" || val === "1";
}

function parseColors(raw: unknown): string[] {
  const def = ["#5227FF", "#FF9FFC", "#B497CF"];
  if (Array.isArray(raw)) {
    return raw.length > 1 ? raw.map(String) : [String(raw[0] || "#ffffff"), String(raw[0] || "#ffffff")];
  }
  if (typeof raw === "string" && raw.trim()) {
    try {
      const parsed: unknown = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) {
        const list = parsed.map(String);
        return list.length > 1 ? list : [list[0], list[0]];
      }
    } catch {
      const list = raw
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);
      if (list.length) return list.length > 1 ? list : [list[0], list[0]];
    }
  }
  return def;
}

function mountGradientText(root: HTMLElement | null, options?: GradientTextOptions): (() => void) | null {
  if (!root || root.dataset.gtMounted === "1") return null;
  root.dataset.gtMounted = "1";

  const ds = root.dataset;
  const opts = options || {};
  const palette = parseColors(opts.colors !== undefined ? opts.colors : ds.colors);
  const speed = Math.max(0.2, Number(opts.animationSpeed !== undefined ? opts.animationSpeed : ds.animationSpeed || 8) || 8);
  const variantRaw = String(opts.variant !== undefined ? opts.variant : ds.variant || "linear");
  const variant = (VARIANTS as readonly string[]).includes(variantRaw) ? variantRaw : "linear";
  const baseAngle = Number(opts.angle !== undefined ? opts.angle : ds.angle || 90);
  const dir = opts.direction !== undefined ? opts.direction : ds.direction;
  const angle = dir && ANGLES[dir] !== undefined ? ANGLES[dir] : Number.isFinite(baseAngle) ? baseAngle : 90;
  const scale = clamp(Number(opts.scale !== undefined ? opts.scale : ds.scale || 3) || 3, 1, 6);
  const yoyo = parseBool(opts.yoyo !== undefined ? opts.yoyo : ds.yoyo, true);
  const glow = clamp(Number(opts.glow !== undefined ? opts.glow : ds.glow || 0) || 0, 0, 1);
  const showBorder = parseBool(opts.showBorder !== undefined ? opts.showBorder : ds.showBorder, false);
  const borderWidth = Number(opts.borderWidth !== undefined ? opts.borderWidth : ds.borderWidth || 1.5) || 1.5;
  const pauseOnHover = parseBool(opts.pauseOnHover !== undefined ? opts.pauseOnHover : ds.pauseOnHover, false);
  const followPointer = parseBool(opts.followPointer !== undefined ? opts.followPointer : ds.followPointer, false);

  const textHTML = root.innerHTML;
  root.classList.add("gradient-text");
  if (showBorder) root.classList.add("gradient-text--border");

  const loop = palette.concat([palette[0]]);
  root.style.setProperty("--gt-gradient", "linear-gradient(" + angle + "deg, " + loop.join(", ") + ")");
  root.style.setProperty("--gt-border", borderWidth + "px");
  root.style.setProperty("--gt-glow", String(glow));

  const inner = document.createElement("span");
  inner.className = "gradient-text__inner";

  const content = document.createElement("span");
  content.className = "gradient-text__content";
  content.innerHTML = textHTML;
  inner.appendChild(content);

  if (glow > 0) {
    const glowEl = document.createElement("span");
    glowEl.className = "gradient-text__glow";
    glowEl.setAttribute("aria-hidden", "true");
    glowEl.innerHTML = textHTML;
    inner.appendChild(glowEl);
  }

  root.innerHTML = "";
  root.appendChild(inner);

  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const state = { time: 0, inside: false, visible: true, x: 0.5, y: 0.5, px: 0.5, py: 0.5, vx: 0, vy: 0, pull: 0 };
  let raf = 0;
  let last = 0;
  let lastPaint = 0;
  let alive = true;

  function paint() {
    if (!root) return;
    const cycle = state.time / speed;
    let image: string;
    if (variant === "flow") {
      const blobs = palette.map((color, i) => {
        const spin = cycle * TAU;
        const rate = 0.55 + ((i * 0.618) % 1) * 0.5;
        let x = 50 + 44 * Math.sin(spin * rate + i * 2.1);
        let y = 50 + 40 * Math.sin(spin * (rate * 0.83 + 0.21) + i * 1.3);
        if (i === 0) {
          x += (state.px * 100 - x) * state.pull;
          y += (state.py * 100 - y) * state.pull;
        }
        return (
          "radial-gradient(ellipse " +
          (22 + 12 * scale).toFixed(1) +
          "% " +
          (60 + 30 * scale).toFixed(1) +
          "% at " +
          x.toFixed(2) +
          "% " +
          y.toFixed(2) +
          "%, " +
          color +
          " 0%, transparent 100%)"
        );
      });
      image = blobs.join(", ") + ", linear-gradient(" + angle + "deg, " + palette.join(", ") + ")";
    } else if (variant === "conic") {
      const sway = yoyo ? Math.sin(cycle * Math.PI) * 50 : cycle * 360;
      const cx = 50 + (state.px * 100 - 50) * state.pull;
      const cy = 260 + (state.py * 100 - 260) * state.pull;
      const conicStops = loop
        .map((color, i) => color + " " + ((i / palette.length) * 60 * (3 / scale)).toFixed(2) + "deg")
        .join(", ");
      image =
        "repeating-conic-gradient(from " +
        (sway - 30).toFixed(2) +
        "deg at " +
        cx.toFixed(2) +
        "% " +
        cy.toFixed(2) +
        "%, " +
        conicStops +
        ")";
    } else {
      const period = 100 * scale;
      let offset: number;
      if (yoyo) {
        const swing = cycle % 2;
        const t = swing < 1 ? swing : 2 - swing;
        offset = (0.5 - Math.cos(Math.PI * t) / 2) * (period - 100);
      } else {
        offset = (cycle % 1) * period;
      }
      offset += (state.px - 0.5) * period * 0.5 * state.pull;
      const stops = loop
        .map((color, i) => color + " " + ((i / (loop.length - 1)) * period - offset).toFixed(2) + "%")
        .join(", ");
      image = "repeating-linear-gradient(" + angle + "deg, " + stops + ")";
    }
    root.style.setProperty("--gt-gradient", image);
  }

  function isHidden(): boolean {
    if (!root) return true;
    const style = getComputedStyle(root);
    return style.visibility === "hidden" || style.opacity === "0";
  }

  function tick(now: number) {
    raf = 0;
    if (!alive) return;
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    const paused = reduce || (pauseOnHover && state.inside);
    if (!paused) state.time += dt;
    const target = followPointer && state.inside ? 1 : 0;
    state.pull += (target - state.pull) * (1 - Math.exp(-dt * 6));
    const stiffness = 160;
    state.vx += ((state.x - state.px) * stiffness - state.vx * 2 * Math.sqrt(stiffness)) * dt;
    state.vy += ((state.y - state.py) * stiffness - state.vy * 2 * Math.sqrt(stiffness)) * dt;
    state.px += state.vx * dt;
    state.py += state.vy * dt;
    const settling = Math.abs(state.pull - target) > 0.001 || Math.abs(state.vx) + Math.abs(state.vy) > 0.001;
    // Skip DOM gradient mutation while overlay ancestor is hidden, and throttle CSS gradient paints to ~30fps
    if (!isHidden() && (settling || now - lastPaint >= 32)) {
      lastPaint = now;
      paint();
    }
    if (!state.visible || (paused && !settling)) return;
    raf = requestAnimationFrame(tick);
  }

  function wake() {
    if (raf || !alive) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }

  function locate(event: PointerEvent) {
    if (!root) return;
    const rect = root.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    state.x = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    state.y = clamp((event.clientY - rect.top) / rect.height, 0, 1);
  }

  function onEnter(event: PointerEvent) {
    locate(event);
    if (!state.inside) {
      state.px = state.x;
      state.py = state.y;
    }
    state.inside = true;
    wake();
  }

  function onMove(event: PointerEvent) {
    locate(event);
    wake();
  }

  function onLeave() {
    state.inside = false;
    wake();
  }

  const observer = new IntersectionObserver((entries) => {
    state.visible = entries.some((entry) => entry.isIntersecting);
    if (state.visible) wake();
  });
  observer.observe(root);
  root.addEventListener("pointerenter", onEnter);
  root.addEventListener("pointermove", onMove);
  root.addEventListener("pointerleave", onLeave);
  paint();
  wake();

  return function destroy() {
    alive = false;
    cancelAnimationFrame(raf);
    observer.disconnect();
    root.removeEventListener("pointerenter", onEnter);
    root.removeEventListener("pointermove", onMove);
    root.removeEventListener("pointerleave", onLeave);
    delete root.dataset.gtMounted;
  };
}

export { mountGradientText };
