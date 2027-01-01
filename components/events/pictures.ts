/* The eight objects of the events as finished images, shown in the pinned panel (or in the phone strip).
   One is seen at a time: the old one fades out, then the new one fades in. To swap an image, replace its
   file, and the smaller copy for phones next to it. Images are shown exactly as they are. */

import { FILE } from "./art";
import { readPanel } from "./grain/panel";

const FOLDER = "/assets/images/events/objects/";
/** In the order of the events. */
const FILES = ["1-hourglass", "2-fountain-pen", "3-bull", "4-building-crane", "5-shark", "6-computer", "7-film-camera", "8-cricket-stumps"];
/** Where the panel is a strip, and the small copies are enough. */
const PHONE = "(max-width: 860px)";
/** For the page's head: the first image, one line for each kind of screen. */
export const FIRST_PICTURE = [
  { href: `${FOLDER}${FILES[0]}.webp`, media: "(min-width: 861px)" },
  { href: `${FOLDER}small/${FILES[0]}.webp`, media: PHONE },
];

const FADE_OUT = 180;
const FADE_IN = 300;
/** How far a new one moves up as it fades in, in pixels. */
const RISE = 8;
/** An event must stay the active one this long before its object comes, so that a quick scroll brings only the last one. */
const CALM_FOR = 150;
/** But the place is never empty for longer than this: on a long scroll the event of that moment gets its object. */
const EMPTY_FOR = 250;
/** What has come is seen for at least this long before the next event may take its place, so nothing flickers. */
const SEEN_FOR = 450;
/** The panel is in place this many pixels early, and has left its place this many pixels further up. */
const [IN_PLACE, OUT_OF_PLACE] = [12, 50];
/** Milliseconds before a failed download is tried again. */
const TRY_AGAIN = 8000;

/** The most it leans towards the mouse, in degrees. */
const TILT = 3;

/** How strong the glow is in its middle. */
const GLOW = 0.42;
const WINE = [74, 6, 38];

/** One soft light with no edge. A little chance in every point keeps the dark steps from showing as rings. */
function paintGlow(canvas: HTMLCanvasElement, wide: number, high: number, x: number, y: number, rx: number, ry: number) {
  canvas.width = Math.max(1, Math.round(wide));
  canvas.height = Math.max(1, Math.round(high));
  const pen = canvas.getContext("2d");
  if (!pen) return;
  const picture = pen.createImageData(canvas.width, canvas.height);
  const { data } = picture;
  // One step of the finished colour, in steps of transparency.
  const step = 255 / (WINE[0] - 6);
  for (let j = 0, o = 0; j < canvas.height; j++) {
    const v = ((j + 0.5 - y) / ry) ** 2;
    for (let i = 0; i < canvas.width; i++, o += 4) {
      const r = v + ((i + 0.5 - x) / rx) ** 2;
      if (r >= 1) continue;
      const k = 1 - r;
      data[o] = WINE[0];
      data[o + 1] = WINE[1];
      data[o + 2] = WINE[2];
      data[o + 3] = Math.max(0, 255 * GLOW * k * k * k + (Math.random() + Math.random() - 1) * step);
    }
  }
  pen.putImageData(picture, 0, 0);
}

export function createPictures(root: HTMLElement, reduced: boolean) {
  const pin = root.querySelector<HTMLElement>(".evx-pin");
  const story = pin?.parentElement;
  if (!pin || !story) return null;

  const make = (name: string, inside: HTMLElement) => {
    const el = document.createElement("div");
    el.className = name;
    inside.appendChild(el);
    return el;
  };
  const art = make("evx-art", pin);
  art.setAttribute("aria-hidden", "true");
  art.hidden = true;
  const glow = document.createElement("canvas");
  glow.className = "evx-art-glow";
  art.appendChild(glow);
  const box = make("evx-art-box", art);
  const floating = make("evx-art-float", box);
  const tilting = make("evx-art-tilt", floating);

  const phone = window.matchMedia(PHONE);
  const images = FILES.map(() => {
    const image = document.createElement("img");
    image.alt = "";
    image.width = image.height = FILE;
    image.decoding = "async";
    image.draggable = false;
    tilting.appendChild(image);
    return image;
  });
  const failed = new Map<number, number>();
  /** Downloads and decodes an image. False if that did not work; it is tried again later. */
  const ready = async (which: number) => {
    const image = images[which - 1];
    const file = `${FOLDER}${phone.matches ? "small/" : ""}${FILES[which - 1]}.webp`;
    if (performance.now() - (failed.get(which) ?? -Infinity) < TRY_AGAIN) return false;
    if (image.getAttribute("src") !== file || failed.has(which)) image.src = file;
    failed.delete(which);
    try {
      await image.decode();
      return true;
    } catch {
      // A new file for another size of screen stops the old one: that is not a failure.
      if (image.getAttribute("src") === file) failed.set(which, performance.now());
      return false;
    }
  };

  let stopped = false;
  let active = 1;
  /** When the wanted one last changed, when the place became empty, and when the one that is there came. */
  let since = -Infinity;
  let emptied = -Infinity;
  let came = -Infinity;
  let inPlace = false;
  let fits = false;
  /** The one that is there now, and the one that should be. 0 is none. */
  let shown = 0;
  let wanted = 0;
  let coming = false;
  let running: Animation | null = null;
  /** Counts the changes: whatever waits for an older one gives up. */
  let turn = 0;
  let timer = 0;

  const put = (which: number) => {
    images.forEach((image, i) => image.classList.toggle("is-shown", i + 1 === which));
    shown = which;
  };
  const seen = () => parseFloat(getComputedStyle(box).opacity) || 0;
  const play = (frames: Keyframe[], ms: number) => {
    running?.cancel();
    const last = frames[frames.length - 1];
    box.style.opacity = String(last.opacity);
    running = ms > 0 ? box.animate(frames, { duration: ms, easing: "linear" }) : null;
    return running;
  };
  const come = (rise: number) => {
    coming = true;
    came = performance.now();
    const from = seen();
    art.classList.add("is-in");
    if (reduced) {
      play([{ opacity: 1 }], 0);
      return;
    }
    // Opacity goes evenly; the last few pixels up slow down.
    const steps = [0, 0.25, 0.5, 0.75, 1].map((x) => ({ opacity: from + (1 - from) * x, transform: `translateY(${rise * (1 - x) ** 2}px)` }));
    play(steps, FADE_IN * (1 - from));
  };
  /** Nothing is seen now: brings the wanted one, once it is decoded and the scroll has calmed down or gone on for too long. */
  const change = async () => {
    const mine = ++turn;
    window.clearTimeout(timer);
    const next = wanted;
    if (!next) return put(0);
    const there = await ready(next);
    if (stopped || mine !== turn) return;
    if (!there) {
      put(0);
      timer = window.setTimeout(change, TRY_AGAIN + 100);
      return;
    }
    const wait = reduced ? 0 : Math.min(since + CALM_FOR, emptied + EMPTY_FOR) - performance.now();
    if (wait > 0) await new Promise((next) => (timer = window.setTimeout(next, wait)));
    if (stopped || mine !== turn) return;
    put(next);
    come(RISE);
  };
  const update = () => {
    const next = inPlace && fits && !root.hasAttribute("data-left") ? active : 0;
    art.classList.toggle("is-lit", next > 0);
    if (next === wanted) return;
    since = performance.now();
    if (!wanted && !shown) emptied = since;
    wanted = next;
    // Decode it while the old one goes.
    if (next) void ready(next);
    step();
  };
  /** The next thing to do, from what is there and what should be. */
  const step = () => {
    if (stopped) return;
    if (!coming) {
      if (wanted && wanted === shown) {
        // Back again before it was gone.
        turn++;
        window.clearTimeout(timer);
        come(0);
      } else if (!shown || running?.playState !== "running") void change();
      // Still on its way out: what comes after it follows by itself.
      return;
    }
    window.clearTimeout(timer);
    if (wanted === shown) return;
    const stay = wanted && !reduced ? came + SEEN_FOR - performance.now() : 0;
    if (stay > 0) {
      timer = window.setTimeout(step, stay);
      return;
    }
    coming = false;
    turn++;
    emptied = performance.now();
    art.classList.remove("is-in");
    const from = seen();
    const leaving = play([{ opacity: from }, { opacity: 0 }], reduced ? 0 : FADE_OUT * from);
    if (!leaving) return void change();
    leaving.onfinish = () => {
      if (!stopped && !coming) void change();
    };
  };

  /** Whether the panel is where it stays while the events go by. */
  const look = () => {
    const stuck = parseFloat(getComputedStyle(pin).top) || 0;
    const missing = story.getBoundingClientRect().top - stuck;
    inPlace = missing <= (inPlace ? OUT_OF_PLACE : IN_PLACE);
    update();
  };

  let drawn = "";
  const layout = () => {
    const panel = readPanel(root);
    fits = !!panel;
    art.hidden = !panel;
    if (panel) {
      const { left, width, height } = pin.getBoundingClientRect();
      const stuck = parseFloat(getComputedStyle(pin).top) || 0;
      const strip = panel.strip !== undefined;
      const { size, glow: { rx, ry } } = panel.art;
      // From the panel's own corner.
      const [x, y] = [Math.round(panel.art.x - left), panel.art.y - (strip ? 0 : stuck)];
      Object.assign(box.style, { left: `${x - Math.floor(size / 2)}px`, top: `${y - Math.floor(size / 2)}px`, width: `${size}px`, height: `${size}px` });

      const from = { x: Math.max(x - rx, strip ? 0 : -9999), y: y - ry };
      const to = { x: Math.min(x + rx, strip ? width : 9999), y: Math.min(y + ry, strip ? height : window.innerHeight - stuck) };
      const next = [from.x, from.y, to.x, to.y, x, y].map(Math.round).join();
      if (next !== drawn) {
        drawn = next;
        Object.assign(glow.style, { left: `${from.x}px`, top: `${from.y}px`, width: `${Math.round(to.x - from.x)}px`, height: `${Math.round(to.y - from.y)}px` });
        paintGlow(glow, to.x - from.x, to.y - from.y, x - from.x, y - from.y, rx, ry);
      }
    }
    look();
  };

  let frame = 0;
  const measure = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(layout);
  };
  const onActive = (event: Event) => {
    active = (event as CustomEvent<number>).detail;
    update();
  };
  const onMouse = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || phone.matches || !shown) return;
    const x = (event.clientX / window.innerWidth) * 2 - 1;
    const y = (event.clientY / window.innerHeight) * 2 - 1;
    // Never more than the limit, also in the corners.
    const by = TILT / Math.max(1, Math.hypot(x, y));
    tilting.style.transform = `rotateX(${(-y * by).toFixed(2)}deg) rotateY(${(x * by).toFixed(2)}deg)`;
  };
  const onPhone = () => {
    tilting.style.transform = "";
    // The other kind of file, for the one that is there.
    if (shown) void ready(shown);
  };

  const sizes = new ResizeObserver(measure);
  sizes.observe(pin);
  const left = new MutationObserver(update);
  left.observe(root, { attributes: true, attributeFilter: ["data-left"] });
  root.addEventListener("evx:active", onActive);
  window.addEventListener("scroll", look, { passive: true });
  window.addEventListener("resize", measure);
  phone.addEventListener("change", onPhone);
  if (!reduced) window.addEventListener("pointermove", onMouse, { passive: true });
  layout();

  // The first one now; the others one by one once the page has loaded, without hurry.
  const others = async () => {
    for (let i = 2; i <= FILES.length && !stopped; i++) await ready(i);
  };
  let later = 0;
  const loaded = () => {
    later = window.setTimeout(others, 900);
  };
  void ready(1);
  if (document.readyState === "complete") loaded();
  else window.addEventListener("load", loaded, { once: true });

  return {
    dispose() {
      stopped = true;
      turn++;
      running?.cancel();
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.clearTimeout(later);
      sizes.disconnect();
      left.disconnect();
      root.removeEventListener("evx:active", onActive);
      window.removeEventListener("scroll", look);
      window.removeEventListener("resize", measure);
      window.removeEventListener("load", loaded);
      window.removeEventListener("pointermove", onMouse);
      phone.removeEventListener("change", onPhone);
      art.remove();
    },
  };
}
