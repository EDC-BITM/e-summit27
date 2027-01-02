import { MULTIPLAYER_CURSORS } from "@/lib/buildathon/heroConfig";

const progress = (time: number, start: number, duration: number) =>
  Math.min(1, Math.max(0, (time - start) / duration));
const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

// Measure glyphs once, including wrapped lines. Clipping leaves the real text
// and its layout intact throughout the build.
function glyphs(element: HTMLElement) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const rects: DOMRect[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (let i = 0; i < (node.textContent?.length ?? 0); i++) {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getBoundingClientRect();
      if (rect.width) rects.push(rect);
    }
  }
  return rects;
}

export function buildHero(layer: HTMLElement) {
  const clock = layer.getAnimations()[0];
  const canvas = layer.querySelector<HTMLCanvasElement>(".bd-tools");
  const ctx = canvas?.getContext("2d");
  if (!clock || !canvas || !ctx) return;
  const width = layer.clientWidth;
  const height = layer.clientHeight;
  const scale = Math.min(devicePixelRatio, 2);
  canvas.width = width * scale;
  canvas.height = height * scale;
  ctx.scale(scale, scale);
  const cursors = Array.from(layer.querySelectorAll<HTMLElement>(".bd-cursor"));
  const logo = document.querySelector(".site-mast__brand img")?.getBoundingClientRect();
  function measure(job: { selector: string; start: number; duration: number; type: string }) {
    const el = document.querySelector<HTMLElement>(job.selector);
    if (!el || !el.offsetWidth) return [];
    const rect = el.getBoundingClientRect();
    const letters = job.type === "type" ? glyphs(el) : [];
    const trophy = el.querySelector("svg");
    if (trophy && letters.length) letters.unshift(trophy.getBoundingClientRect());
    const style = getComputedStyle(el);
    const fontSize = Math.round(parseFloat(style.fontSize));
    const padding = parseFloat(style.paddingLeft);
    return [{ ...job, el, rect, letters, fontSize, padding }];
  }
  const jobs = [
    { selector: "#bd-title", start: 8140, duration: 1900, type: "type" },
    { selector: ".bd-kicker", start: 6940, duration: 1310, type: "type" },
    { selector: ".bd-pitch", start: 9650, duration: 2180, type: "type" },
    { selector: ".bd-hero .bd-primary", start: 11500, duration: 1570, type: "box" },
    { selector: ".bd-hero .bd-actions a:last-child", start: 12800, duration: 1500, type: "copy" },
    { selector: ".bd-strip", start: 13400, duration: 1000, type: "line" },
    { selector: ".site-mast__brand span", start: 5490, duration: 930, type: "type" },
    ...[1, 2, 3].map(i => ({
      selector: `.bd-strip > :nth-child(${i})`, start: 13900 + i * 200, duration: 830, type: "type",
    })),
    { selector: ".site-mast__menu", start: 5920, duration: 650, type: "box" },
    ...Array.from(document.querySelectorAll(".site-mast__nav a"), (_, i) => ({
      selector: `.site-mast__nav a:nth-child(${i + 1})`, start: 5980 + i * 260, duration: 640, type: "type",
    })),
  ].flatMap(measure);
  const prizes = [
    { selector: ".bd-cash p", start: 10600, duration: 1700, type: "type" },
    ...Array.from(document.querySelectorAll(".bd-cash dl > div"), (_, i) => ({
      selector: `.bd-cash dl > :nth-child(${i + 1})`,
      start: 11950 + i * 360, duration: 1560, type: "type",
    })),
  ].flatMap(measure);
  for (const { el } of prizes) el.style.opacity = "0";
  const source = jobs.find(job => job.type === "box")?.rect;
  // A second set of cursors lays out the actual DOM boxes before they fill.
  const frames = [
    [".site-mast", "header", 4600, 7350],
    [".bd-intro", "div.intro", 5160, 11400],
    [".bd-kicker", "p.kicker", 5980, 8480],
    ["#bd-title", "h1", 6840, 10400],
    [".bd-pitch", "p.description", 8510, 12000],
    [".bd-hero .bd-actions", "div.actions", 10300, 14300],
    [".bd-strip", "div.details", 12200, 15100],
  ] as const;
  const boxes = frames.map(([selector, label, start, end]) => {
    const element = document.querySelector<HTMLElement>(selector)!;
    const bounds = element.getBoundingClientRect();
    const children = Array.from(element.children, child => child.getBoundingClientRect());
    // Show the content width for centered rows, preserving the actual spacing.
    const tight = selector.endsWith("actions");
    const left = tight ? Math.min(...children.map(r => r.left)) : bounds.left;
    const right = tight ? Math.max(...children.map(r => r.right)) : bounds.right;
    return { label, start, end, left, right, top: bounds.top, bottom: bounds.bottom, children };
  });
  // Reuse layout cursors once their guides have faded, even on the mobile menu layout.
  const prizeByCursor = new Map<number, (typeof prizes)[number]>();
  boxes.forEach((box, i) => {
    const prize = prizes[prizeByCursor.size];
    if (prize && box.end < prize.start - 200) prizeByCursor.set(jobs.length + i, prize);
  });
  const speed = 9;
  const transit = 450 / speed;
  const previous = cursors.map(() => ({ x: 0, y: 0, visible: false }));
  const kicker = jobs.find(job => job.selector === ".bd-kicker")?.rect;
  const columns = width < 700 ? 4 : 12;
  const margin = document.querySelector(".bd-strip")!.getBoundingClientRect().left;
  const columnWidth = (width - 2 * margin) / columns;
  let frame = 0;
  const draw = () => {
    // The original choreography starts drawing guides at cue 4240.
    // Map that cue to 3.5s, then play the remaining cues over 5s.
    const elapsed = Number(clock.currentTime);
    const t = elapsed < 3500
      ? elapsed * 4240 / 3500
      : 4240 + (elapsed - 3500) * (16000 - 4240) / 5000;
    frame = requestAnimationFrame(draw);
    if (t < 3750) return;
    ctx.clearRect(0, 0, width, height);

    const gather = ease(progress(t, 3820, 620 / speed));
    // Ruler ticks and the center snap line stay visible during layout.
    const grid = progress(t, 4240, 560) * (1 - progress(t, 14100, 1080));
    ctx.save();
    ctx.globalAlpha = grid * .48;
    ctx.fillStyle = "#ff87bd";
    for (let n = 0; n < Math.max(width, height); n += 10) {
      const size = n % 100 === 0 ? 14 : n % 50 === 0 ? 9 : 4;
      ctx.fillRect(n, 0, 1, size);
      ctx.fillRect(0, n, size, 1);
    }
    ctx.fillRect(width / 2 * ease(progress(t, 4500, transit)), 0, 1, height);
    // Build the column grid from the same margins as the event details.
    const layout = progress(t, 4600, 850);
    ctx.globalAlpha = grid * (1 - progress(t, 8000, 1700));
    ctx.font = '10px "Clash Display", sans-serif';
    for (let n = 0; n < columns; n++) {
      const x = margin + columnWidth * n;
      const depth = height * ease(progress(layout, n * .04, .55));
      ctx.fillStyle = "#ff669511";
      ctx.fillRect(x + 4, 0, columnWidth - 8, depth);
      ctx.fillStyle = "#ff97bd80";
      if (depth > 0) ctx.fillText(String(n + 1).padStart(2, "0"), x + 7, depth - 10);
    }
    ctx.restore();
    cursors.forEach((cursor, i) => {
      const { entry, color } = MULTIPLAYER_CURSORS[i];
      const left = entry.x * width;
      const top = entry.y * height;
      const angle = i * 2.4;
      const radius = 24 + i * 1.8;
      let x = mix(left, (logo?.x ?? 25) + 25 + Math.cos(angle) * radius, gather);
      let y = mix(top, (logo?.y ?? 25) + 24 + Math.sin(angle) * radius, gather);
      const prize = prizeByCursor.get(i);
      const job = prize && t >= prize.start - transit - 120 ? prize : jobs[i];
      ctx.fillStyle = ctx.strokeStyle = color;
      if (job) {
        const { rect: r, letters, el, start, duration, type } = job;
        const p = progress(t, start, duration);
        const travel = ease(progress(t, start - transit, transit));
        let targetX = r.left;
        let targetY = r.top;
        el.style.opacity = p ? "1" : "0";
        if (letters.length) {
          const char = letters[Math.floor(p * (letters.length - 1))];
          targetX = char.right;
          targetY = char.bottom;
          const end = char.right - r.left;
          const row = Math.max(0, char.top - r.top);
          const bottom = char.bottom - r.top;
          el.style.clipPath = p === 1 ? "" :
            `polygon(0 0,100% 0,100% ${row}px,${end}px ${row}px,${end}px ${bottom}px,0 ${bottom}px)`;
          if (p > 0 && p < 1 && (el.id === "bd-title" || el.matches(".bd-pitch"))) {
            // Mark each glyph as it lands and align the cursor to the current row.
            ctx.save();
            ctx.fillStyle = color + "30";
            ctx.fillRect(char.left, char.top, char.width, char.height);
            ctx.setLineDash([4, 4]);
            ctx.beginPath();
            ctx.moveTo(r.left, char.bottom);
            ctx.lineTo(r.right, char.bottom);
            ctx.stroke();
            ctx.fillStyle = color;
            ctx.font = '11px "Clash Display", sans-serif';
            const tag = `Aa  ${job.fontSize}px`;
            const labelX = Math.min(width - 85, Math.max(12, char.right - 40));
            const labelY = el.id === "bd-title" && kicker ? kicker.top - 25 : r.top - 22;
            ctx.fillRect(labelX, labelY, 76, 19);
            ctx.fillStyle = "#080608";
            ctx.fillText(tag, labelX + 6, labelY + 13);
            ctx.restore();
          }
          if (p > 0 && p < 1 && t % 380 < 285) {
            ctx.fillRect(targetX, char.top, 3, char.height);
          }
        } else if (type === "line") {
          targetX += r.width * ease(p);
          el.style.clipPath = `inset(0 ${100 * (1 - ease(p))}% 0 0)`;
          if (p > 0 && p < 1) ctx.fillRect(r.left, r.top, targetX - r.left, 2);
        } else {
          const copy = type === "copy" && source;
          const drag = ease(Math.min(1, p / .32));
          const w = copy ? mix(copy.width, r.width, drag) : r.width * drag;
          const h = copy ? r.height : r.height * drag;
          const bx = copy ? mix(copy.x, r.x, drag) : r.x;
          const by = copy ? mix(copy.y, r.y, drag) : r.y;
          targetX = bx + w;
          targetY = by + h;
          el.style.opacity = String(progress(p, .52, .14));
          el.style.clipPath = p === 1 ? "" : `inset(0 ${100 * (1 - progress(p, .52, .46))}% 0 0)`;
          if (p > 0 && p < 1) {
            ctx.beginPath();
            ctx.roundRect(bx, by, w, h, progress(p, .35, .2) * h / 2);
            ctx.stroke();
            if (p > .32 && job.padding && el.matches(".bd-btn")) {
              // Highlight the padding and drag a radius handle into the corner.
              const radius = progress(p, .35, .2) * h / 2;
              ctx.save();
              ctx.clip();
              ctx.fillStyle = color + "55";
              ctx.fillRect(bx, by, job.padding, h);
              ctx.fillRect(bx + w - job.padding, by, job.padding, h);
              ctx.restore();
              ctx.beginPath();
              ctx.arc(bx + w - radius, by, 4, 0, Math.PI * 2);
              ctx.fill();
              ctx.font = '11px "Clash Display", sans-serif';
              ctx.fillText(`R ${Math.round(radius)}`, bx + w - 40, by - 8);
            }
            if (p > .52) {
              targetX = bx + w * progress(p, .52, .46);
              targetY = by + h / 2;
            }
            ctx.fillRect(targetX - 9, targetY, 18, 1);
            ctx.fillRect(targetX, targetY - 9, 1, 18);
            ctx.font = '12px "Clash Display", sans-serif';
            ctx.fillText(`${copy ? "⌥ " : ""}${Math.round(w)} × ${Math.round(h)}`, bx, by - 8);
          }
        }
        x = mix(x, targetX, travel);
        y = mix(y, targetY, travel);
        const active = progress(t, start - transit - 120, 120);
        cursor.style.opacity = String(Math.max(active, 1 - progress(t, 4120, 240)) *
          (1 - progress(t, start + duration, 260)));
      } else {
        const helper = i - jobs.length;
        const box = boxes[helper];
        const idle = 1 - progress(t, 4120, 240);
        cursor.style.opacity = String(idle);
        if (box && t >= box.start - transit && t < box.end) {
          const { start, end, label, left, right, top, bottom } = box;
          const travel = ease(progress(t, start - transit, transit));
          const drag = ease(progress(t, start, 510));
          const w = (right - left) * drag;
          const h = (bottom - top) * drag;
          x = mix(x, left + w, travel);
          y = mix(y, top + h, travel);
          cursor.style.opacity = String(1 - progress(t, start + 800, 250));
          if (t >= start) {
            ctx.save();
            const hold = progress(t, start + 820, 350);
            ctx.globalAlpha = (1 - progress(t, end - 300, 300)) * (1 - hold * .76);
            ctx.strokeRect(left + .5, top + .5, w - 1, h - 1);
            ctx.fillStyle = color + "0c";
            ctx.fillRect(left, top, w, h);
            ctx.fillStyle = color;
            for (const cx of [left, left + w]) {
              for (const cy of [top, top + h]) ctx.fillRect(cx - 3, cy - 3, 6, 6);
            }
            if (drag === 1 && hold < 1) {
              // Extend the selected edges out to the rulers as snap guides.
              ctx.save();
              ctx.setLineDash([3, 5]);
              ctx.globalAlpha *= .58;
              ctx.beginPath();
              ctx.moveTo(0, bottom);
              ctx.lineTo(width, bottom);
              ctx.moveTo(right, 0);
              ctx.lineTo(right, height);
              ctx.stroke();
              ctx.restore();
            }
            if (hold < 1) {
              ctx.fillRect(x - 10, y, 20, 1);
              ctx.fillRect(x, y - 10, 1, 20);
              ctx.font = '12px "Clash Display", sans-serif';
              const text = `${label}   ${Math.round(w)} × ${Math.round(h)}`;
              const badgeX = Math.max(12, left);
              const badgeY = top > 32 && label !== "div.intro" ? top - 24 : top + 4;
              ctx.fillRect(badgeX, badgeY, ctx.measureText(text).width + 16, 22);
              ctx.fillStyle = "#060507";
              ctx.fillText(text, badgeX + 8, badgeY + 15);
            }
            ctx.restore();
          }
        }
        // The remaining workers trace each frame and check the gap between buttons.
        const worker = helper - boxes.length;
        if (worker >= 0 && worker < 2) {
          const active = boxes.find(b => t >= b.start + 740 && t < b.start + 1720);
          if (active) {
            const { left, right, top, bottom, start, children, label } = active;
            const step = t - start - 740;
            const trace = ease(progress(step, 0, 900 / speed));
            const fromX = worker ? right : left;
            const fromY = worker ? bottom : top;
            const toX = worker ? left : right;
            const toY = worker ? top : bottom;
            x = mix(fromX, toX, Math.min(trace * 2, 1));
            y = mix(fromY, toY, Math.max(0, trace * 2 - 1));
            ctx.save();
            ctx.globalAlpha = 1 - progress(step, 660, 320);
            cursor.style.opacity = String(ctx.globalAlpha);
            ctx.beginPath();
            ctx.moveTo(fromX, fromY);
            ctx.lineTo(x, fromY);
            ctx.lineTo(x, y);
            ctx.stroke();
            if (!worker && label === "div.actions" && trace === 1) {
              const [first, second] = children;
              const stacked = second.top > first.bottom;
              const gap = stacked ? second.top - first.bottom : second.left - first.right;
              ctx.fillStyle = "#ff397b66";
              if (stacked) ctx.fillRect(left, first.bottom, right - left, gap);
              else ctx.fillRect(first.right, top, gap, bottom - top);
              ctx.fillStyle = "#fff";
              ctx.font = '12px "Clash Display", sans-serif';
              ctx.fillText(`gap ${Math.round(gap)}px`, width / 2 - 28, top - 6);
            }
            ctx.restore();
          }
        }
      }
      // Keep fast hops legible without drawing trails between separate jobs.
      const last = previous[i];
      const visible = Number(cursor.style.opacity) > .25;
      const distance = Math.hypot(x - last.x, y - last.y);
      if (visible && last.visible && distance > 9) {
        const length = Math.min(1, 85 / distance);
        ctx.save();
        ctx.globalAlpha = .52;
        ctx.beginPath();
        ctx.moveTo(x + 2, y + 2);
        ctx.lineTo(mix(x, last.x, length), mix(y, last.y, length));
        ctx.stroke();
        ctx.restore();
      }
      last.x = x;
      last.y = y;
      last.visible = visible;
      cursor.style.transform = `translate(${x - left}px,${y - top}px)`;
    });
  };
  draw();
  return () => {
    cancelAnimationFrame(frame);
    for (const { el } of [...jobs, ...prizes]) {
      el.style.removeProperty("opacity");
      el.style.removeProperty("clip-path");
    }
  };
}
