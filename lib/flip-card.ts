export interface FlipCardHandle {
  flip: (instant?: boolean) => void;
  destroy: () => void;
}

export interface FlipCardOptions {
  axis?: "x" | "y";
  flipOnClick?: boolean;
  draggable?: boolean;
  dragDistance?: number;
  tilt?: boolean;
  tiltMax?: number;
  glare?: boolean;
  glareOpacity?: number;
  hoverScale?: number;
  perspective?: number;
  stiffness?: number;
  damping?: number;
  width?: number | string;
  height?: number | string;
  radius?: number | string;
  background?: string;
  color?: string;
  shadow?: boolean;
  shadowColor?: string;
  shadowOpacity?: number | string;
  disabled?: boolean;
  defaultFlipped?: boolean;
  onFlipChange?: (flipped: boolean) => void;
}

interface SpringState {
  val: number;
  vel: number;
}

interface SpringConfig {
  stiffness: number;
  damping: number;
  mass?: number;
}

interface GripState {
  id: number;
  x: number;
  y: number;
  base: number;
  moved: boolean;
  slop: number;
  hist: Array<{ t: number; v: number }>;
}

/* FlipCard — Vanilla JS + spring physics port of the React Bits <FlipCard /> component.
   Mounts onto [data-flip-card] elements. */
const SLOP = { fine: 4, coarse: 8 };
const TILT_SPRING: SpringConfig = { stiffness: 240, damping: 24, mass: 0.6 };
const LIFT_SPRING: SpringConfig = { stiffness: 320, damping: 26, mass: 1.0 };
const FLING = 0.16;
const HISTORY_MS = 90;

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function snap(deg: number): number {
  return Math.round(deg / 180) * 180;
}

function isBack(deg: number): boolean {
  return Math.abs(Math.round(deg / 180)) % 2 === 1;
}

function parseBool(val: unknown, fallback: boolean): boolean {
  if (val === undefined || val === null || val === "") return fallback;
  if (typeof val === "boolean") return val;
  return val === "true" || val === "1";
}

function stepSpring(s: SpringState, target: number, cfg: SpringConfig, dt: number) {
  const acc = ((target - s.val) * cfg.stiffness - s.vel * cfg.damping) / (cfg.mass || 1);
  s.vel += acc * dt;
  s.val += s.vel * dt;
}

function mountFlipCard(root: HTMLElement | null, options?: FlipCardOptions): FlipCardHandle | null {
  if (!root || root.dataset.fcMounted === "1") return null;
  root.dataset.fcMounted = "1";

  const ds = root.dataset;
  const opts = options || {};
  const axis: "x" | "y" = (opts.axis || ds.axis) === "x" ? "x" : "y";
  const flipOnClick = parseBool(opts.flipOnClick !== undefined ? opts.flipOnClick : ds.flipOnClick, true);
  const draggable = parseBool(opts.draggable !== undefined ? opts.draggable : ds.draggable, true);
  const dragDistance = Number(opts.dragDistance !== undefined ? opts.dragDistance : ds.dragDistance || 0) || 0;
  const tilt = parseBool(opts.tilt !== undefined ? opts.tilt : ds.tilt, true);
  const tiltMax = clamp(Number(opts.tiltMax !== undefined ? opts.tiltMax : ds.tiltMax !== undefined ? ds.tiltMax : 12), 0, 45);
  const glare = parseBool(opts.glare !== undefined ? opts.glare : ds.glare, true);
  const glareOpacity = clamp(
    Number(opts.glareOpacity !== undefined ? opts.glareOpacity : ds.glareOpacity !== undefined ? ds.glareOpacity : 0.22),
    0,
    1
  );
  const hoverScale = clamp(
    Number(opts.hoverScale !== undefined ? opts.hoverScale : ds.hoverScale !== undefined ? ds.hoverScale : 1.03),
    0.8,
    1.3
  );
  const perspective = Number(opts.perspective !== undefined ? opts.perspective : ds.perspective || 1100) || 1100;
  const stiffness = Number(opts.stiffness !== undefined ? opts.stiffness : ds.stiffness || 170) || 170;
  const damping = Number(opts.damping !== undefined ? opts.damping : ds.damping || 20) || 20;
  const width = opts.width !== undefined ? opts.width : ds.width;
  const height = opts.height !== undefined ? opts.height : ds.height;
  const radius = opts.radius !== undefined ? opts.radius : ds.radius;
  const background = opts.background !== undefined ? opts.background : ds.background;
  const color = opts.color !== undefined ? opts.color : ds.color;
  const showShadow = parseBool(opts.shadow !== undefined ? opts.shadow : ds.shadow, true);
  const shadowColor = opts.shadowColor !== undefined ? opts.shadowColor : ds.shadowColor;
  const shadowOpacity = opts.shadowOpacity !== undefined ? opts.shadowOpacity : ds.shadowOpacity;
  const disabled = parseBool(opts.disabled !== undefined ? opts.disabled : ds.disabled, false);
  const defaultFlipped = parseBool(opts.defaultFlipped !== undefined ? opts.defaultFlipped : ds.defaultFlipped, false);
  const onFlipChange = typeof opts.onFlipChange === "function" ? opts.onFlipChange : null;

  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.classList.add("flip-card");
  root.setAttribute("data-axis", axis);
  if (!root.getAttribute("role")) root.setAttribute("role", "button");
  if (!root.hasAttribute("tabindex")) root.setAttribute("tabindex", disabled ? "-1" : "0");
  if (draggable && !disabled && !reduce) root.setAttribute("data-draggable", "");
  if (disabled) root.setAttribute("data-disabled", "");

  if (width) root.style.setProperty("--fc-w", Number(width) + "px");
  if (height) root.style.setProperty("--fc-h", Number(height) + "px");
  if (radius !== undefined) root.style.setProperty("--fc-radius", Number(radius) + "px");
  if (background) root.style.setProperty("--fc-bg", background);
  if (color) root.style.setProperty("--fc-ink", color);
  if (shadowColor) root.style.setProperty("--fc-shadow", shadowColor);
  if (shadowOpacity !== undefined) root.style.setProperty("--fc-shadow-o", String(shadowOpacity));
  root.style.setProperty("--fc-glare", String(glareOpacity));

  let shadowEl = root.querySelector<HTMLElement>(".flip-card__shadow");
  const rotor = root.querySelector<HTMLElement>(".flip-card__rotor");
  const frontFace = root.querySelector<HTMLElement>(".flip-card__face--front");
  const backFace = root.querySelector<HTMLElement>(".flip-card__face--back");

  if (showShadow && !shadowEl) {
    shadowEl = document.createElement("span");
    shadowEl.className = "flip-card__shadow";
    shadowEl.setAttribute("aria-hidden", "true");
    root.insertBefore(shadowEl, root.firstChild);
  }

  if (glare) {
    [frontFace, backFace].forEach((face) => {
      if (face && !face.querySelector(".flip-card__glare")) {
        const g = document.createElement("span");
        g.className = "flip-card__glare";
        g.setAttribute("aria-hidden", "true");
        face.appendChild(g);
      }
    });
  }

  let shown = defaultFlipped;
  let targetDeg = shown ? 180 : 0;
  let grip: GripState | null = null;

  const turnS: SpringState = { val: targetDeg, vel: 0 };
  const tiltXS: SpringState = { val: 0, vel: 0 };
  const tiltYS: SpringState = { val: 0, vel: 0 };
  const liftS: SpringState = { val: 1, vel: 0 };
  const sheenS: SpringState = { val: 0, vel: 0 };
  let tiltXTgt = 0;
  let tiltYTgt = 0;
  let liftTgt = 1;
  let sheenTgt = 0;
  let gx = 50;
  let gy = 50;

  let raf = 0;
  let last = 0;
  let alive = true;

  function syncAria() {
    if (!root) return;
    root.setAttribute("aria-pressed", shown ? "true" : "false");
    if (frontFace) {
      frontFace.setAttribute("aria-hidden", shown ? "true" : "false");
      if ("inert" in frontFace) frontFace.inert = shown;
    }
    if (backFace) {
      backFace.setAttribute("aria-hidden", shown ? "false" : "true");
      if ("inert" in backFace) backFace.inert = !shown;
    }
    if (reduce) {
      root.setAttribute("data-fade", shown ? "back" : "front");
    }
  }

  function applyTransforms() {
    if (!reduce && rotor) {
      if (axis === "x") {
        const sx = turnS.val + tiltXS.val;
        rotor.style.transform =
          "perspective(" +
          perspective +
          "px) scale(" +
          liftS.val.toFixed(4) +
          ") rotateY(" +
          tiltYS.val.toFixed(3) +
          "deg) rotateX(" +
          sx.toFixed(3) +
          "deg)";
      } else {
        const sy = turnS.val + tiltYS.val;
        rotor.style.transform =
          "perspective(" +
          perspective +
          "px) scale(" +
          liftS.val.toFixed(4) +
          ") rotateX(" +
          tiltXS.val.toFixed(3) +
          "deg) rotateY(" +
          sy.toFixed(3) +
          "deg)";
      }
      rotor.style.setProperty("--fc-gx", gx.toFixed(2) + "%");
      rotor.style.setProperty("--fc-gy", gy.toFixed(2) + "%");
      rotor.style.setProperty("--fc-sheen", sheenS.val.toFixed(4));
    }
    if (shadowEl) {
      const facing = Math.abs(Math.cos((turnS.val * Math.PI) / 180));
      const spread = 0.08 + 0.92 * facing;
      const shade = 0.1 + 0.9 * facing * facing;
      shadowEl.style.transform = axis === "x" ? "scaleY(" + spread.toFixed(4) + ")" : "scaleX(" + spread.toFixed(4) + ")";
      shadowEl.style.opacity = shade.toFixed(4);
    }
  }

  function tick(now: number) {
    raf = 0;
    if (!alive) return;
    const dt = Math.min(1 / 30, Math.max(1 / 240, (now - last) / 1000));
    last = now;

    const steps = Math.ceil(dt / (1 / 240));
    const h = dt / steps;
    const turnCfg: SpringConfig = { stiffness, damping, mass: 1 };

    for (let i = 0; i < steps; i++) {
      if (!grip || !grip.moved) stepSpring(turnS, targetDeg, turnCfg, h);
      stepSpring(tiltXS, tiltXTgt, TILT_SPRING, h);
      stepSpring(tiltYS, tiltYTgt, TILT_SPRING, h);
      stepSpring(liftS, liftTgt, LIFT_SPRING, h);
      stepSpring(sheenS, sheenTgt, LIFT_SPRING, h);
    }

    applyTransforms();

    const moving =
      (grip && grip.moved) ||
      Math.abs(turnS.val - targetDeg) > 0.05 ||
      Math.abs(turnS.vel) > 0.05 ||
      Math.abs(tiltXS.val - tiltXTgt) > 0.02 ||
      Math.abs(tiltXS.vel) > 0.02 ||
      Math.abs(tiltYS.val - tiltYTgt) > 0.02 ||
      Math.abs(tiltYS.vel) > 0.02 ||
      Math.abs(liftS.val - liftTgt) > 0.001 ||
      Math.abs(liftS.vel) > 0.005 ||
      Math.abs(sheenS.val - sheenTgt) > 0.005 ||
      Math.abs(sheenS.vel) > 0.005;

    if (moving) raf = requestAnimationFrame(tick);
  }

  function wake() {
    if (raf || !alive) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }

  function settle(to: number, velocity?: number, instant?: boolean) {
    targetDeg = to;
    if (instant || reduce) {
      turnS.val = to;
      turnS.vel = 0;
      applyTransforms();
    } else {
      turnS.vel = velocity || 0;
      wake();
    }
    const next = isBack(to);
    if (next === shown) return;
    shown = next;
    syncAria();
    if (onFlipChange) onFlipChange(next);
  }

  function flip(instant?: boolean) {
    const base = snap(turnS.val);
    settle(isBack(base) ? base - 180 : base + 180, 0, instant);
  }

  function rest() {
    tiltXTgt = 0;
    tiltYTgt = 0;
    sheenTgt = 0;
    liftTgt = 1;
    wake();
  }

  function onPointerDown(e: PointerEvent) {
    if (disabled || e.button !== 0 || grip) return;
    const target = e.target as Element | null;
    if (target?.closest?.("a, button")) return;
    const current = e.currentTarget as HTMLElement;
    try {
      current.setPointerCapture(e.pointerId);
    } catch {
      // ignore pointer capture failures
    }
    grip = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      base: turnS.val,
      moved: false,
      slop: e.pointerType === "touch" ? SLOP.coarse : SLOP.fine,
      hist: [],
    };
    turnS.vel = 0;
    if (!reduce) {
      liftTgt = hoverScale;
      wake();
    }
  }

  function onPointerMove(e: PointerEvent) {
    if (!root) return;
    if (grip && grip.id === e.pointerId) {
      const d = axis === "x" ? e.clientY - grip.y : e.clientX - grip.x;
      if (!grip.moved) {
        if (Math.abs(d) < grip.slop || !draggable || reduce) return;
        grip.moved = true;
        root.setAttribute("data-dragging", "");
        tiltXTgt = 0;
        tiltYTgt = 0;
        sheenTgt = 0;
      }
      const rect = root.getBoundingClientRect();
      const span = dragDistance > 0 ? dragDistance : (axis === "x" ? rect.height : rect.width) || 300;
      const deg = grip.base + (axis === "x" ? -1 : 1) * (d / span) * 180;
      turnS.val = deg;
      turnS.vel = 0;
      const now = performance.now();
      grip.hist.push({ t: now, v: deg });
      while (grip.hist.length > 2 && now - grip.hist[0].t > HISTORY_MS) grip.hist.shift();
      wake();
      return;
    }

    if (!tilt || reduce || disabled || e.pointerType === "touch") return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    if (!r.width || !r.height) return;
    const px = clamp((e.clientX - r.left) / r.width, 0, 1);
    const py = clamp((e.clientY - r.top) / r.height, 0, 1);
    tiltXTgt = (0.5 - py) * 2 * tiltMax;
    tiltYTgt = (px - 0.5) * 2 * tiltMax;
    gx = px * 100;
    gy = py * 100;
    sheenTgt = 1;
    wake();
  }

  function release(e: PointerEvent, cancelled: boolean) {
    if (!root || !grip || grip.id !== e.pointerId) return;
    const g = grip;
    grip = null;
    const current = e.currentTarget as HTMLElement;
    try {
      if (current.hasPointerCapture(e.pointerId)) current.releasePointerCapture(e.pointerId);
    } catch {
      // ignore pointer capture release failures
    }
    root.removeAttribute("data-dragging");
    if (e.pointerType === "touch" || !root.matches(":hover")) rest();
    if (!g.moved) {
      if (!cancelled && flipOnClick) flip(false);
      else settle(targetDeg, 0, false);
      return;
    }
    const here = turnS.val;
    let velocity = 0;
    const a = g.hist[0];
    const b = g.hist[g.hist.length - 1];
    if (!cancelled && a && b && b.t > a.t && performance.now() - b.t < 60) {
      velocity = ((b.v - a.v) / (b.t - a.t)) * 1000;
    }
    const to = cancelled ? snap(g.base) : clamp(snap(here + velocity * FLING), snap(here) - 180, snap(here) + 180);
    settle(to, velocity, false);
  }

  function onPointerEnter(e: PointerEvent) {
    if (!reduce && !disabled && e.pointerType !== "touch") {
      liftTgt = hoverScale;
      wake();
    }
  }

  function onPointerLeave() {
    if (!grip) rest();
  }

  function onKeyDown(e: KeyboardEvent) {
    if (disabled || (e.key !== "Enter" && e.key !== " ")) return;
    const target = e.target as Element | null;
    if (target && target !== root && target.closest?.("a, button")) return;
    e.preventDefault();
    if (!e.repeat) flip(false);
  }

  function onClick(e: MouseEvent) {
    if (disabled || e.detail !== 0) return;
    const target = e.target as Element | null;
    if (target && target !== root && target.closest?.("a, button")) return;
    flip(false);
  }

  function onDragStart(e: DragEvent) {
    e.preventDefault();
  }

  const onPointerUp = (e: PointerEvent) => release(e, false);
  const onPointerCancel = (e: PointerEvent) => release(e, true);
  const onLostPointerCapture = (e: PointerEvent) => release(e, true);

  root.addEventListener("pointerdown", onPointerDown);
  root.addEventListener("pointermove", onPointerMove);
  root.addEventListener("pointerup", onPointerUp);
  root.addEventListener("pointercancel", onPointerCancel);
  root.addEventListener("lostpointercapture", onLostPointerCapture);
  root.addEventListener("pointerenter", onPointerEnter);
  root.addEventListener("pointerleave", onPointerLeave);
  root.addEventListener("keydown", onKeyDown);
  root.addEventListener("click", onClick);
  root.addEventListener("dragstart", onDragStart);

  syncAria();
  applyTransforms();

  return {
    flip,
    destroy: () => {
      alive = false;
      cancelAnimationFrame(raf);
      root.removeEventListener("pointerdown", onPointerDown);
      root.removeEventListener("pointermove", onPointerMove);
      root.removeEventListener("pointerup", onPointerUp);
      root.removeEventListener("pointercancel", onPointerCancel);
      root.removeEventListener("lostpointercapture", onLostPointerCapture);
      root.removeEventListener("pointerenter", onPointerEnter);
      root.removeEventListener("pointerleave", onPointerLeave);
      root.removeEventListener("keydown", onKeyDown);
      root.removeEventListener("click", onClick);
      root.removeEventListener("dragstart", onDragStart);
      delete root.dataset.fcMounted;
    },
  };
}

export { mountFlipCard };
