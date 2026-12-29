/* E-Summit 2027 — Events page content & scroll-story controller */

import { leftBehind } from "@/components/events/grain/leaving";
import { FADE } from "@/components/events/grain/transition";

type EventKind = "flagship" | "formal" | "semi" | "informal";

interface EventItem {
  id: number;
  kind: EventKind;
  title: string;
  day: string;
  time: string;
  venue: string;
  /** The event's own page on this site. Events without one get a Register button instead. */
  page?: string;
  photo: string;
  photoPosition: string;
  description: string;
}

/**
 * Every registration link of the events page, by event number; `all` is the button at the end of the page.
 * TODO: put the real links here. While a link is null its button is there but does nothing.
 */
export const REGISTER_LINKS: Record<3 | 4 | 5 | 6 | 7 | 8 | "all", string | null> = {
  3: null, // Intelligent Investor
  4: null, // B-Plan
  5: null, // Reverse Shark Tank
  6: null, // UI/UX Arena
  7: null, // Ad-Venture
  8: null, // IPL Auction
  all: null,
};

const KINDS: Record<EventKind, { label: string; colour: string }> = {
  flagship: { label: "Flagship", colour: "var(--evx-text)" },
  formal: { label: "Formal", colour: "var(--evx-rose)" },
  semi: { label: "Semi-formal", colour: "var(--evx-rose)" },
  informal: { label: "Informal", colour: "var(--evx-muted)" },
};

// Keep events of the same kind together: a heading is added wherever the kind changes.
// TODO: days, times and venues are tentative.
const EVENTS: EventItem[] = [
  {
    id: 1,
    kind: "flagship",
    title: "Build-a-thon",
    day: "Day 1–3",
    time: "5 Mar, 8:00 PM – 7 Mar, 8:00 AM",
    venue: "Venue TBA",
    page: "/buildathon",
    photo: "/assets/images/events/buildathon.webp",
    photoPosition: "50% 61%",
    description:
      "36 hours. 20 teams. One problem statement. A product-first hackathon where teams design, code and refine a working product, then demo it live to the judges.",
  },
  {
    id: 2,
    kind: "flagship",
    title: "Investor’s Summit",
    day: "Day 2",
    time: "6 Mar, 10:00 AM",
    venue: "Seminar Hall 1",
    page: "/investor-summit",
    photo: "/assets/images/events/investors-summit.webp",
    photoPosition: "50% 46%",
    description:
      "Bridging the gap between garage prototypes and venture-backed realities. Pitch for real equity, face rapid-fire VC due diligence, and secure on-spot LOIs and seed funding.",
  },
  {
    id: 3,
    kind: "formal",
    title: "Intelligent Investor",
    day: "Day 3",
    time: "7 Mar, 2:00 PM",
    venue: "LH1",
    photo: "/assets/images/events/intelligent-investor.webp",
    photoPosition: "50% 33%",
    description:
      "A realistic virtual trading simulation that tests market insight and decision-making. Analyse trends, build portfolios and sharpen your instincts.",
  },
  {
    id: 4,
    kind: "formal",
    title: "B-Plan",
    day: "Day 3",
    time: "7 Mar, 10:00 AM",
    venue: "Seminar Hall 1",
    photo: "/assets/images/events/b-plan.webp",
    photoPosition: "50% 72%",
    description:
      "Turn a bold idea into a sustainable business model through market research and strategy, with startup insights from industry mentors along the way.",
  },
  {
    id: 5,
    kind: "formal",
    title: "Reverse Shark Tank",
    day: "Day 3",
    time: "7 Mar, 10:00 AM",
    venue: "LH1",
    photo: "/assets/images/events/reverse-shark-tank.webp",
    photoPosition: "50% 87%",
    description:
      "A high-intensity bidding event where teams act as investors, using virtual capital to win stakes in real-world companies as the economic scenario keeps changing.",
  },
  {
    id: 6,
    kind: "informal",
    title: "UI/UX Arena",
    day: "Day 3",
    time: "7 Mar, 2:00 PM",
    venue: "Classroom",
    photo: "/assets/images/events/ui-ux-arena.webp",
    photoPosition: "50% 83%",
    description:
      "A design challenge in collaboration with GDG Ranchi. Ideate and prototype intuitive digital experiences that turn concepts into user-centric solutions.",
  },
  {
    id: 7,
    kind: "informal",
    title: "Ad-Venture",
    day: "Day 2",
    time: "6 Mar, 3:00 PM",
    venue: "LH2",
    photo: "/assets/images/events/ad-venture.webp",
    photoPosition: "50% 36%",
    description:
      "A high-energy marketing challenge. Create a brand identity with a logo and tagline, then bring it to life in a video advertisement.",
  },
  {
    id: 8,
    kind: "informal",
    title: "IPL Auction",
    day: "Day 2",
    time: "6 Mar, 2:00 PM",
    venue: "LH1",
    photo: "/assets/images/events/ipl-auction.webp",
    photoPosition: "50% 72%",
    description:
      "Step into the shoes of an IPL team owner. Build the most balanced squad from a point-based player catalogue on a tight budget.",
  },
];

/** One panel per event for the opening sequence. */
export const INTRO_PANELS = EVENTS.map(({ id, title, photo, photoPosition }) => ({
  id,
  title,
  photo,
  photoPosition,
}));

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function colourOf(ev: EventItem) {
  return KINDS[ev.kind].colour;
}

function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}

function buildChapters(container: HTMLElement): HTMLElement[] {
  const fragment = document.createDocumentFragment();
  const nodes: HTMLElement[] = [];

  EVENTS.forEach((ev, idx) => {
    const kind = KINDS[ev.kind];

    if (idx === 0 || EVENTS[idx - 1].kind !== ev.kind) {
      const count = EVENTS.filter((e) => e.kind === ev.kind).length;
      const group = createEl("div", "evx-group evx-group--" + ev.kind);
      group.id = "evx-group-" + ev.kind;
      group.appendChild(createEl("h3", "evx-group-title", kind.label));
      group.appendChild(
        createEl("span", "evx-group-count", count + (count === 1 ? " event" : " events"))
      );
      fragment.appendChild(group);
    }

    const article = createEl("article", "evx-ch evx-ch--" + ev.kind + (idx === 0 ? " is-on" : ""));
    article.id = "evx-ch-" + ev.id;
    const { page } = ev;

    const meta = createEl("div", "evx-ch-meta");
    meta.appendChild(createEl("span", "evx-ch-num", pad(ev.id)));
    meta.appendChild(createEl("span", "evx-ch-day", ev.day));
    meta.appendChild(createEl("span", "evx-ch-when", ev.time + " · " + ev.venue));

    const title = createEl("h4", "evx-ch-title");
    const titleText = createEl("span", "", ev.title);
    if (page) {
      const titleLink = createEl("a");
      titleLink.href = page;
      titleLink.appendChild(titleText);
      title.appendChild(titleLink);
    } else {
      title.appendChild(titleText);
    }

    const photoWrap = createEl("div", "evx-ch-photo-wrap");
    const photo = page ? createEl("a", "evx-ch-photo") : createEl("div", "evx-ch-photo");
    if (page && photo instanceof HTMLAnchorElement) {
      photo.href = page;
      photo.tabIndex = -1;
      photo.setAttribute("aria-hidden", "true");
    }
    const img = createEl("div", "evx-ch-img");
    img.style.backgroundImage = 'url("' + ev.photo + '")';
    img.style.backgroundPosition = ev.photoPosition;
    photo.appendChild(img);
    const badge = createEl("span", "evx-badge", (ev.kind === "flagship" ? "★ " : "") + kind.label);
    badge.setAttribute("aria-hidden", "true");
    photo.appendChild(badge);
    photoWrap.appendChild(photo);

    const desc = createEl("p", "evx-ch-desc", ev.description);

    const register = REGISTER_LINKS[ev.id as keyof typeof REGISTER_LINKS] ?? null;
    const target = page ?? register;
    const cta = createEl(target ? "a" : "button", "evx-cta");
    if (cta instanceof HTMLAnchorElement && target) {
      cta.href = target;
      if (/^https?:/.test(target)) {
        cta.target = "_blank";
        cta.rel = "noopener noreferrer";
      }
    } else if (cta instanceof HTMLButtonElement) {
      cta.type = "button";
    }
    cta.appendChild(document.createTextNode((page ? "View " : "Register for ") + ev.title + " "));
    const arrow = createEl("span", "", page ? "→" : "↗");
    arrow.setAttribute("aria-hidden", "true");
    cta.appendChild(arrow);

    article.appendChild(meta);
    article.appendChild(title);
    article.appendChild(photoWrap);
    article.appendChild(desc);
    article.appendChild(cta);

    fragment.appendChild(article);
    nodes.push(article);
  });

  container.appendChild(fragment);
  return nodes;
}

let activeCleanup: (() => void) | null = null;

function destroy() {
  if (typeof activeCleanup === "function") {
    activeCleanup();
    activeCleanup = null;
  }
}

function init() {
  destroy();

  const root = document.getElementById("evx-root");
  const chaptersHost = document.getElementById("evx-chapters");
  if (!root || !chaptersHost) return;

  chaptersHost.textContent = "";
  document.documentElement.classList.add("evx-snap");
  root.toggleAttribute("data-fade", FADE);

  const totalLabel = pad(EVENTS.length);
  const countEl = document.getElementById("evx-hero-count");
  const headingEl = document.getElementById("evx-lineup-heading");
  const pinOfEl = document.getElementById("evx-pin-of");
  if (countEl) countEl.textContent = String(EVENTS.length);
  if (headingEl) headingEl.textContent = EVENTS.length + " events, one story.";
  if (pinOfEl) pinOfEl.textContent = "/ " + totalLabel;

  const chapterEls = buildChapters(chaptersHost);

  const pinEl = root.querySelector<HTMLElement>(".evx-pin");
  const pinCat = document.getElementById("evx-pin-cat");
  const pinDot = document.getElementById("evx-pin-dot");
  const pinCatText = document.getElementById("evx-pin-cat-text");
  const odoEl = document.getElementById("evx-odo");
  const odoTens = document.getElementById("evx-odo-tens");
  const odoOnes = document.getElementById("evx-odo-ones");
  const progFill = document.getElementById("evx-prog-fill");
  const nextTitle = document.getElementById("evx-next-title");
  const glow = document.getElementById("evx-glow");

  let active = 0;

  function setActive(nextActive: number) {
    if (nextActive === active) return;
    active = nextActive;
    root?.dispatchEvent(new CustomEvent("evx:active", { detail: active }));

    const cur = EVENTS[active - 1];
    const next = EVENTS[active];
    const colour = colourOf(cur);

    if (pinCat) pinCat.style.color = colour;
    if (pinDot) {
      pinDot.style.background = colour;
      pinDot.style.boxShadow = "0 0 10px " + colour;
    }
    if (pinCatText) pinCatText.textContent = KINDS[cur.kind].label + " events";

    if (odoEl) odoEl.setAttribute("aria-label", "Event " + pad(active) + " of " + EVENTS.length);
    if (odoTens) odoTens.style.transform = "translateY(" + -Math.floor(active / 10) * 10 + "%)";
    if (odoOnes) odoOnes.style.transform = "translateY(" + -(active % 10) * 10 + "%)";

    if (nextTitle) {
      nextTitle.textContent = next ? pad(next.id) + " " + next.title : "That is the line-up";
    }

    chapterEls.forEach((el, i) => {
      el.classList.toggle("is-on", i + 1 === active);
    });
  }

  setActive(1);

  if (window.location.hash) {
    const hashTarget = document.getElementById(window.location.hash.slice(1));
    if (hashTarget && root.contains(hashTarget)) {
      window.requestAnimationFrame(() => {
        hashTarget.scrollIntoView({ behavior: "auto" });
      });
    }
  }

  let rafId = 0;
  function updateScroll() {
    rafId = 0;
    const vh = window.innerHeight;
    // On phones the panel is a strip above the events: only what is below it counts as seen.
    const strip = pinEl && pinEl.offsetWidth > root!.clientWidth * 0.9 ? pinEl.getBoundingClientRect().bottom : 0;
    const from = Math.max(vh * 0.1, Math.min(strip, vh * 0.5));
    const mid = strip ? (from + vh) / 2 : vh / 2;

    const centres: number[] = [];
    let best = active || 1;
    let bestVis = -1;

    chapterEls.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      centres.push(r.top + r.height / 2);
      const vis =
        Math.max(0, Math.min(r.bottom, vh * 0.9) - Math.max(r.top, from)) +
        (i + 1 === active ? 40 : 0);
      if (vis > bestVis) {
        bestVis = vis;
        best = i + 1;
      }
    });

    // A jump past the events lands on the nearest one.
    if (chapterEls[0].getBoundingClientRect().top > vh * 0.9) best = 1;
    else if (chapterEls[chapterEls.length - 1].getBoundingClientRect().bottom < from) best = chapterEls.length;
    if (bestVis > 0) setActive(best);

    let progress = 0;
    if (centres.length && centres[0] < mid) {
      let j = 0;
      centres.forEach((c, n) => {
        if (c <= mid) j = n;
      });
      if (j >= centres.length - 1) {
        progress = 1;
      } else {
        const f = Math.max(0, Math.min(1, (mid - centres[j]) / Math.max(1, centres[j + 1] - centres[j])));
        progress = (j + f) / Math.max(1, centres.length - 1);
      }
    }
    if (progFill) progFill.style.width = progress * 100 + "%";

    // The panel goes with the last object.
    const left = leftBehind(chapterEls[chapterEls.length - 1]);
    // With fades it goes at once, as soon as the visitor scrolls on. The gap keeps it from flickering.
    const gone = FADE ? left > (root!.hasAttribute("data-left") ? 0.02 : 0.07) : left === 1;
    root!.style.setProperty("--evx-left", FADE ? (gone ? "1" : "0") : left.toFixed(3));
    root!.toggleAttribute("data-left", gone);

    // What has been read goes out of sight before it gets behind the site's menu.
    const header = document.querySelector<HTMLElement>(".site-mast")?.offsetHeight ?? 0;
    root!.toggleAttribute("data-under", chaptersHost!.getBoundingClientRect().top < header);
  }

  function scheduleUpdate() {
    if (!rafId) rafId = requestAnimationFrame(updateScroll);
  }

  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate, { passive: true });
  scheduleUpdate();

  function onMouseMove(e: MouseEvent) {
    if (!glow) return;
    glow.style.opacity = "1";
    glow.style.transform = "translate(" + e.clientX + "px," + e.clientY + "px)";
  }

  function onMouseLeave() {
    if (!glow) return;
    glow.style.opacity = "0";
  }

  if (glow) {
    root.addEventListener("mousemove", onMouseMove);
    root.addEventListener("mouseleave", onMouseLeave);
  }

  activeCleanup = () => {
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener("scroll", scheduleUpdate);
    window.removeEventListener("resize", scheduleUpdate);
    if (glow) {
      root.removeEventListener("mousemove", onMouseMove);
      root.removeEventListener("mouseleave", onMouseLeave);
    }
    root.style.removeProperty("--evx-left");
    root.removeAttribute("data-left");
    root.removeAttribute("data-under");
    root.removeAttribute("data-fade");
    document.documentElement.classList.remove("evx-snap");
  };
}

export function initEventsStory(): () => void {
  init();
  return destroy;
}
