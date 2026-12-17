export interface TypewriterOptions {
  root?: Document | HTMLElement;
}

/* E-Summit '27 — Zero-layout-shift typewriter reveal for [data-typewriter] page headings */
const activeTimers: number[] = [];

function clearTimers(list: number[] = activeTimers) {
  for (let i = 0; i < list.length; i++) {
    window.clearTimeout(list[i]);
  }
  list.length = 0;
}

function animateHeading(titleEl: HTMLElement | null, timers: number[]) {
  if (!titleEl || titleEl.dataset.typed === "true") return;

  const reduced =
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fullText = (titleEl.textContent || "").replace(/\s+/g, " ").trim();
  if (!fullText || reduced) return;

  if (!titleEl.dataset.twOriginal) {
    titleEl.dataset.twOriginal = titleEl.innerHTML;
  }

  titleEl.dataset.typed = "true";
  titleEl.setAttribute("aria-label", fullText);

  const segments: Array<{ text: string; className: string }> = [];
  titleEl.childNodes.forEach((node) => {
    const text = (node.textContent || "").replace(/\s+/g, " ");
    if (!text) return;
    segments.push({
      text,
      className: node.nodeType === 1 ? (node as HTMLElement).className : "",
    });
  });

  if (!segments.length) return;
  segments[0].text = segments[0].text.replace(/^\s+/, "");
  segments[segments.length - 1].text = segments[segments.length - 1].text.replace(/\s+$/, "");

  const chars: HTMLSpanElement[] = [];
  const frag = document.createDocumentFragment();

  segments.forEach((seg) => {
    let host: DocumentFragment | HTMLSpanElement = frag;
    if (seg.className) {
      const spanHost = document.createElement("span");
      spanHost.className = seg.className;
      frag.appendChild(spanHost);
      host = spanHost;
    }

    const tokens = seg.text.split(/(\s+)/);
    tokens.forEach((tok) => {
      if (!tok) return;
      if (/^\s+$/.test(tok)) {
        const space = document.createElement("span");
        space.className = "tw-ch";
        space.textContent = " ";
        host.appendChild(space);
        chars.push(space);
        return;
      }
      const word = document.createElement("span");
      word.className = "tw-word";
      for (let i = 0; i < tok.length; i++) {
        const ch = document.createElement("span");
        ch.className = "tw-ch";
        ch.textContent = tok.charAt(i);
        word.appendChild(ch);
        chars.push(ch);
      }
      host.appendChild(word);
    });
  });

  if (!chars.length) return;

  titleEl.textContent = "";
  titleEl.appendChild(frag);
  Array.from(titleEl.children).forEach((child) => {
    child.setAttribute("aria-hidden", "true");
  });

  const caret = document.createElement("span");
  caret.className = "tw-caret";
  caret.setAttribute("aria-hidden", "true");
  if (chars[0].parentNode) {
    chars[0].parentNode.insertBefore(caret, chars[0]);
  }

  let idx = 0;
  const entering =
    document.documentElement.classList.contains("pt-enter") ||
    Boolean(document.querySelector(".pt-curtain--enter"));
  // Wait for the sweeping enter curtain to uncover the left-aligned hero heading
  const initialDelay = entering ? 420 : 120;
  const baseDelay = chars.length <= 16 ? 72 : 34;

  function step() {
    if (!titleEl || !document.body.contains(titleEl)) return;
    if (idx < chars.length) {
      const el = chars[idx];
      el.classList.add("is-on");
      if (el.parentNode) {
        if (el.nextSibling) el.parentNode.insertBefore(caret, el.nextSibling);
        else el.parentNode.appendChild(caret);
      }
      const ch = el.textContent || "";
      idx++;
      const pause = ch === " " ? 28 : /[.,!?]/.test(ch) ? 130 : baseDelay;
      timers.push(window.setTimeout(step, pause));
    } else {
      timers.push(
        window.setTimeout(() => {
          caret.classList.add("is-done");
          timers.push(
            window.setTimeout(() => {
              if (caret.parentNode) caret.remove();
            }, 380)
          );
        }, 1200)
      );
    }
  }

  timers.push(window.setTimeout(step, initialDelay));
}

function init(root: Document | HTMLElement = document) {
  clearTimers(activeTimers);
  const headings = root.querySelectorAll<HTMLElement>("[data-typewriter]");
  for (let i = 0; i < headings.length; i++) {
    animateHeading(headings[i], activeTimers);
  }
}

function destroy(root?: Document | HTMLElement) {
  clearTimers(activeTimers);
  const scope = root ?? (typeof document !== "undefined" ? document : null);
  if (!scope) return;
  scope.querySelectorAll<HTMLElement>("[data-typewriter]").forEach((el) => {
    if (el.dataset.twOriginal) {
      el.innerHTML = el.dataset.twOriginal;
    } else {
      el.querySelectorAll(".tw-ch").forEach((c) => c.classList.add("is-on"));
      el.querySelectorAll(".tw-caret").forEach((c) => c.remove());
    }
    delete el.dataset.typed;
  });
}

export function initTypewriter(root?: Document | HTMLElement): void {
  init(root);
}

export function destroyTypewriter(root?: Document | HTMLElement): void {
  destroy(root);
}
