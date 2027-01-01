export type CurtainPhase = "idle" | "exit" | "enter";

export const WIPE_MS = 700;
export const PENDING_ENTER_STORAGE_KEY = "esummit-pt-enter";
const PENDING_ENTER_TTL_MS = 5000;

export const CURVED_WIPE_VIEWBOX = "0 0 1000 1000";
export const CLOSED_MAIN_PATH =
  "M -4 1004 L -4 -4 C 260 -4 740 -4 1004 -4 L 1004 1004 Z";
export const IDLE_MAIN_PATH =
  "M -4 1004 L -4 1004 C 260 1004 740 1004 1004 1004 L 1004 1004 Z";
export const IDLE_RIM_PATH = "M -4 1004 C 260 1004 740 1004 1004 1004";
export const TOP_RIM_PATH = "M -4 -4 C 260 -4 740 -4 1004 -4";

const STATIC_ASSET_RE =
  /\.(?:pdf|ics|png|jpe?g|webp|avif|gif|svg|ico|woff2?|ttf|glb|gltf|mp4|webm|json|xml|txt)(?:[?#].*)?$/i;

export const CURVED_WIPE_PREPAINT_SCRIPT = `try {
  var arrival = JSON.parse(sessionStorage.getItem("${PENDING_ENTER_STORAGE_KEY}"));
  if (arrival && arrival.targetPath === location.pathname &&
      Date.now() - arrival.ts < ${PENDING_ENTER_TTL_MS} &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.documentElement.classList.add("pt-pre-enter");
    setTimeout(function(){document.documentElement.classList.remove("pt-pre-enter")}, 4000);
  }
} catch {}`;

// Check on the next frame so child effects cannot race the router's commit.
export function afterPageReveal(start: () => void) {
  let frame = requestAnimationFrame(check);
  function check() {
    if (document.documentElement.matches(".pt-pre-enter, .pt-leave, .pt-enter")) {
      frame = requestAnimationFrame(check);
    } else {
      start();
    }
  }
  return () => cancelAnimationFrame(frame);
}

export function normalizeAppHref(href: string): string {
  if (!href) return "/";
  const clean = href.trim();
  if (clean === "index.html" || clean === "/index.html" || clean === "../index.html") {
    return "/";
  }
  const map: Record<string, string> = {
    "pages/speakers.html": "/speakers",
    "/pages/speakers.html": "/speakers",
    "speakers.html": "/speakers",
    "pages/events.html": "/events",
    "/pages/events.html": "/events",
    "events.html": "/events",
    "pages/sponsors.html": "/sponsors",
    "/pages/sponsors.html": "/sponsors",
    "sponsors.html": "/sponsors",
    "pages/venue.html": "/venue",
    "/pages/venue.html": "/venue",
    "venue.html": "/venue",
    "pages/contact.html": "/contact",
    "/pages/contact.html": "/contact",
    "contact.html": "/contact",
  };
  const [base, hash] = clean.split("#");
  let normalizedBase = map[base] || (base.startsWith("/") ? base : `/${base}`);
  if (normalizedBase.length > 1 && normalizedBase.endsWith("/")) {
    normalizedBase = normalizedBase.slice(0, -1);
  }
  return hash ? `${normalizedBase}#${hash}` : normalizedBase;
}

export function shouldInterceptAnchor(anchor: HTMLAnchorElement, rawHref: string): boolean {
  if (!rawHref) return false;
  if (anchor.hasAttribute("data-no-transition")) return false;
  if (anchor.target && anchor.target !== "_self") return false;
  if (anchor.hasAttribute("download")) return false;
  if (
    rawHref.startsWith("#") ||
    rawHref.startsWith("mailto:") ||
    rawHref.startsWith("tel:") ||
    rawHref.startsWith("javascript:") ||
    rawHref.startsWith("http://") ||
    rawHref.startsWith("https://")
  ) {
    return false;
  }
  if (STATIC_ASSET_RE.test(rawHref)) return false;
  return true;
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function markPendingCurvedEnter(targetPath: string): void {
  try {
    sessionStorage.setItem(
      PENDING_ENTER_STORAGE_KEY,
      JSON.stringify({ targetPath, ts: Date.now() })
    );
  } catch {
    // Ignore storage restrictions in private browsing modes.
  }
}

export function consumePendingCurvedEnter(): boolean {
  try {
    const raw = sessionStorage.getItem(PENDING_ENTER_STORAGE_KEY);
    if (!raw) return false;
    sessionStorage.removeItem(PENDING_ENTER_STORAGE_KEY);
    const parsed = JSON.parse(raw) as { ts?: number; targetPath?: string } | null;
    if (!parsed || typeof parsed.ts !== "number") return false;
    return parsed.targetPath === location.pathname && Date.now() - parsed.ts < PENDING_ENTER_TTL_MS;
  } catch {
    return false;
  }
}

function solveCubicBezier(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  t: number
): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;

  const sampleX = (u: number) =>
    3 * (1 - u) * (1 - u) * u * x1 + 3 * (1 - u) * u * u * x2 + u * u * u;
  const sampleY = (u: number) =>
    3 * (1 - u) * (1 - u) * u * y1 + 3 * (1 - u) * u * u * y2 + u * u * u;

  let lo = 0;
  let hi = 1;
  let u = t;
  for (let i = 0; i < 12; i++) {
    u = 0.5 * (lo + hi);
    const x = sampleX(u);
    if (Math.abs(x - t) < 1e-5) break;
    if (x < t) lo = u;
    else hi = u;
  }
  return sampleY(u);
}

export interface CurvedWipePaths {
  main: string;
  rim: string;
  p: number;
  revealProgress: number;
}

export function buildCurvedWipePaths(
  direction: "exit" | "enter",
  rawProgress: number
): CurvedWipePaths {
  const t = Math.max(0, Math.min(1, rawProgress));
  // Smooth symmetrical S-curve so the jelly wave glides evenly across the entire viewport.
  const p = solveCubicBezier(0.72, 0, 0.28, 1, t);
  const bow = Math.sin(Math.PI * p);
  const baseY = 1004 - 1008 * p;
  const edgeY = baseY + 135 * bow;
  const ctrlY = baseY - 245 * bow;

  const edge = edgeY.toFixed(2);
  const ctrl = ctrlY.toFixed(2);
  const rim = `M -4 ${edge} C 260 ${ctrl} 740 ${ctrl} 1004 ${edge}`;

  if (direction === "exit") {
    return {
      main: `M -4 1004 L -4 ${edge} C 260 ${ctrl} 740 ${ctrl} 1004 ${edge} L 1004 1004 Z`,
      rim,
      p,
      revealProgress: 0,
    };
  }

  return {
    main: `M -4 -4 L -4 ${edge} C 260 ${ctrl} 740 ${ctrl} 1004 ${edge} L 1004 -4 Z`,
    rim,
    p,
    revealProgress: Math.max(0, Math.min(1, (1004 - edgeY) / 1000)),
  };
}

export interface CurvedWipeTargets {
  curtain: HTMLDivElement | null;
  mainPath: SVGPathElement | null;
  rimPath: SVGPathElement | null;
  brand: HTMLDivElement | null;
  rule: HTMLSpanElement | null;
}

function applyBrandState(
  targets: CurvedWipeTargets,
  opacity: number,
  translateY: number,
  scale: number,
  ruleScaleX: number
): void {
  const { brand, rule } = targets;
  if (brand) {
    brand.style.opacity = opacity.toFixed(3);
    brand.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
  }
  if (rule) {
    rule.style.opacity = opacity.toFixed(3);
    rule.style.transform = `scaleX(${ruleScaleX.toFixed(4)})`;
  }
}

export function setCurvedWipeStatic(
  targets: CurvedWipeTargets,
  state: "idle" | "closed"
): void {
  const { curtain, mainPath, rimPath } = targets;
  if (state === "closed") {
    mainPath?.setAttribute("d", CLOSED_MAIN_PATH);
    rimPath?.setAttribute("d", TOP_RIM_PATH);
    if (curtain) curtain.dataset.reveal = "0";
    applyBrandState(targets, 1, 0, 1, 1);
  } else {
    mainPath?.setAttribute("d", IDLE_MAIN_PATH);
    rimPath?.setAttribute("d", IDLE_RIM_PATH);
    if (curtain) delete curtain.dataset.reveal;
    applyBrandState(targets, 0, 32, 0.95, 0.35);
  }
}

export function animateCurvedWipe(
  targets: CurvedWipeTargets,
  direction: "exit" | "enter",
  durationMs: number,
  onComplete?: () => void
): () => void {
  let rafId = 0;
  let cancelled = false;
  const startTime = performance.now();

  const applyFrame = (raw: number) => {
    const paths = buildCurvedWipePaths(direction, raw);
    targets.mainPath?.setAttribute("d", paths.main);
    targets.rimPath?.setAttribute("d", paths.rim);
    if (targets.curtain) {
      targets.curtain.dataset.reveal =
        direction === "enter" ? paths.revealProgress.toFixed(3) : "0";
    }

    if (direction === "exit") {
      // Fade logo in only once the rising dome covers center (p: 0.42 -> 0.92)
      const bp = Math.max(0, Math.min(1, (paths.p - 0.42) / 0.5));
      const eased = bp * bp * (3 - 2 * bp);
      applyBrandState(
        targets,
        eased,
        (1 - eased) * 28,
        0.95 + 0.05 * eased,
        0.35 + 0.65 * eased
      );
    } else {
      // Float logo out inside the dark curtain before the rising arch reaches center (p: 0.02 -> 0.30)
      const fp = Math.max(0, Math.min(1, (paths.p - 0.02) / 0.28));
      const eased = fp * fp * (3 - 2 * fp);
      applyBrandState(
        targets,
        1 - eased,
        -eased * 34,
        1 - 0.04 * eased,
        1 - 0.6 * eased
      );
    }
  };

  applyFrame(0);

  const tick = (now: number) => {
    if (cancelled) return;
    const raw = Math.min(1, (now - startTime) / durationMs);
    applyFrame(raw);

    if (raw < 1) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      onComplete?.();
    }
  };

  rafId = window.requestAnimationFrame(tick);

  return () => {
    cancelled = true;
    window.cancelAnimationFrame(rafId);
  };
}
