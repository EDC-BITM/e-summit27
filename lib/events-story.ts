/* E-Summit 2027 — Events page content & scroll-story controller */

interface EventItem {
  id: number;
  kind: "formal" | "semi" | "informal";
  category: string;
  title: string;
  date: string;
  venue: string;
  url: string;
  photo: string;
  photoPosition: string;
  photoFilter: string;
  description: string;
}

const CATEGORY_COLOURS: Record<EventItem["kind"], string> = {
  formal: "#FF165D",
  semi: "#F27999",
  informal: "#F7A8BA",
};

// TODO: replace every `url: "#register"` with the real registration link.
const EVENTS: EventItem[] = [
  {
    id: 1,
    kind: "formal",
    category: "Formal",
    title: "Innovation Webinar",
    date: "15 May 2025",
    venue: "Google Meet",
    url: "#register",
    photo: "/assets/images/events/event-3.jpg",
    photoPosition: "30% 40%",
    photoFilter: "grayscale(1) contrast(1.1)",
    description:
      "A workshop by ThinkStartup, Samsung India & FITT-IIT Delhi under Samsung Solve for Tomorrow 2025, empowering innovators to solve real-world problems with prizes up to ₹1 Crore.",
  },
  {
    id: 2,
    kind: "formal",
    category: "Formal",
    title: "Business Plan",
    date: "10 Feb 2026",
    venue: "Seminar Hall 1",
    url: "#register",
    photo: "/assets/images/events/event-1.jpg",
    photoPosition: "40% 50%",
    photoFilter: "saturate(1.1)",
    description:
      "Where raw ideas turn into real businesses. Teams build from scratch, craft high-impact pitch decks, and pitch live to a jury to prove their startup's potential.",
  },
  {
    id: 3,
    kind: "formal",
    category: "Formal",
    title: "Break The Pattern",
    date: "14 Mar 2026",
    venue: "Cat Hall, BIT Mesra",
    url: "#register",
    photo: "/assets/images/events/event-5.jpg",
    photoPosition: "60% 40%",
    photoFilter: "grayscale(1)",
    description:
      "Built for voices that challenge norms. Organised with GDG Ranchi, Women Techmakers & Technovation to turn ambition into action and leadership into momentum.",
  },
  {
    id: 4,
    kind: "formal",
    category: "Formal",
    title: "National Startup Day",
    date: "16 Jan 2026",
    venue: "Seminar Hall 1",
    url: "#register",
    photo: "/assets/images/events/event-2.jpg",
    photoPosition: "50% 30%",
    photoFilter: "none",
    description:
      "Driving Eastern India's startup revolution, from policy to pitch decks and capital to campuses, uniting founders, mentors, and ecosystem builders.",
  },
  {
    id: 5,
    kind: "formal",
    category: "Formal",
    title: "Investors Summit",
    date: "10 Feb 2026",
    venue: "Shorbagh 1",
    url: "#register",
    photo: "/assets/images/events/event-2.jpg",
    photoPosition: "20% 75%",
    photoFilter: "grayscale(1) contrast(1.2)",
    description:
      "Bridging the gap between garage prototypes and venture-backed realities. Pitch for real equity, face rapid-fire VC due diligence, and secure on-spot LOIs and seed funding.",
  },
  {
    id: 6,
    kind: "semi",
    category: "Semi-formal",
    title: "Ad-Venture",
    date: "10 Feb 2026",
    venue: "LH2",
    url: "#register",
    photo: "/assets/images/events/event-3.jpg",
    photoPosition: "85% 30%",
    photoFilter: "saturate(1.3)",
    description:
      "The lab of brand alchemy. Smash two powerhouse brands together, design their collaborative visual story, and produce a viral reel to win from ₹15,000.",
  },
  {
    id: 7,
    kind: "informal",
    category: "Informal",
    title: "Maze Of Markets",
    date: "10 Feb 2026",
    venue: "LH-1",
    url: "#register",
    photo: "/assets/images/events/event-4.jpg",
    photoPosition: "30% 40%",
    photoFilter: "grayscale(1)",
    description:
      "A business strategy battlefield where teams run a company under market shocks, managing real capital and tough trade-offs where numbers beat narratives.",
  },
  {
    id: 8,
    kind: "informal",
    category: "Informal",
    title: "IPL Auction",
    date: "21 Mar 2026",
    venue: "LH-1",
    url: "#register",
    photo: "/assets/images/events/event-4.jpg",
    photoPosition: "75% 65%",
    photoFilter: "none",
    description:
      "A strategic bidding contest where participants manage team budgets, assess player statistics, and construct champion cricket squads.",
  },
  {
    id: 9,
    kind: "informal",
    category: "Informal",
    title: "Fault Lines",
    date: "10 Feb 2026",
    venue: "LH2",
    url: "#register",
    photo: "/assets/images/events/event-1.jpg",
    photoPosition: "75% 30%",
    photoFilter: "grayscale(1) contrast(1.4)",
    description:
      "Tests decisions under pressure. Teams navigate high-stakes corporate dilemmas and trade-offs, defending strategic moves live before a critical jury.",
  },
  {
    id: 10,
    kind: "informal",
    category: "Informal",
    title: "Intelligent Investor",
    date: "10 Feb 2026",
    venue: "Room 231",
    url: "#register",
    photo: "/assets/images/events/event-2.jpg",
    photoPosition: "85% 50%",
    photoFilter: "sepia(.35)",
    description:
      "A test of logic, discipline, and conviction. Analyze markets with macro indicators, trade virtual equities and derivatives, and defend your investment calls.",
  },
  {
    id: 11,
    kind: "informal",
    category: "Informal",
    title: "UI/UX Arena",
    date: "10 Feb 2026",
    venue: "Room 233A",
    url: "#register",
    photo: "/assets/images/events/event-3.jpg",
    photoPosition: "45% 85%",
    photoFilter: "saturate(1.15)",
    description:
      "Not about pretty screens, but ruthless simplicity. Understand user pain points, design intuitive wireframe flows, and justify every pixel with logic.",
  },
];

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function colourOf(ev: EventItem) {
  return CATEGORY_COLOURS[ev.kind] || CATEGORY_COLOURS.formal;
}

function firstOf(kind: EventItem["kind"]) {
  for (let i = 0; i < EVENTS.length; i++) {
    if (EVENTS[i].kind === kind) return EVENTS[i].id;
  }
  return 1;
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
    const article = createEl("article", "evx-ch" + (idx === 0 ? " is-on" : ""));
    article.id = "evx-ch-" + ev.id;

    const meta = createEl("div", "evx-ch-meta");
    meta.style.color = colourOf(ev);
    meta.appendChild(createEl("span", "", pad(ev.id) + " · " + ev.category));
    meta.appendChild(createEl("span", "", ev.date + " · " + ev.venue));

    const title = createEl("h3", "evx-ch-title");
    title.appendChild(createEl("span", "", ev.title));

    const photoWrap = createEl("div", "evx-ch-photo-wrap");
    const photo = createEl("div", "evx-ch-photo");
    photo.setAttribute("role", "img");
    photo.setAttribute("aria-label", ev.title + " photo");
    photo.style.backgroundImage = 'url("' + ev.photo + '")';
    photo.style.backgroundPosition = ev.photoPosition;
    photo.style.filter = ev.photoFilter;
    photoWrap.appendChild(photo);

    const desc = createEl("p", "evx-ch-desc", ev.description);

    const cta = createEl("a", "evx-cta");
    cta.href = ev.url;
    if (ev.url && ev.url.charAt(0) !== "#") {
      cta.target = "_blank";
      cta.rel = "noopener noreferrer";
    }
    cta.appendChild(document.createTextNode("Register for " + ev.title + " "));
    const arrow = createEl("span", "", "↗");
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

  const totalLabel = pad(EVENTS.length);
  const countEl = document.getElementById("evx-hero-count");
  const headingEl = document.getElementById("evx-lineup-heading");
  const pinOfEl = document.getElementById("evx-pin-of");
  if (countEl) countEl.textContent = String(EVENTS.length);
  if (headingEl) headingEl.textContent = EVENTS.length + " events, one story.";
  if (pinOfEl) pinOfEl.textContent = "/ " + totalLabel;

  const jumpFormal = document.getElementById("evx-jump-formal") as HTMLAnchorElement | null;
  const jumpSemi = document.getElementById("evx-jump-semi") as HTMLAnchorElement | null;
  const jumpInformal = document.getElementById("evx-jump-informal") as HTMLAnchorElement | null;
  if (jumpFormal) jumpFormal.href = "#evx-ch-" + firstOf("formal");
  if (jumpSemi) jumpSemi.href = "#evx-ch-" + firstOf("semi");
  if (jumpInformal) jumpInformal.href = "#evx-ch-" + firstOf("informal");

  const chapterEls = buildChapters(chaptersHost);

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

    const cur = EVENTS[active - 1];
    const next = EVENTS[active];
    const colour = colourOf(cur);

    if (pinCat) pinCat.style.color = colour;
    if (pinDot) {
      pinDot.style.background = colour;
      pinDot.style.boxShadow = "0 0 10px " + colour;
    }
    if (pinCatText) pinCatText.textContent = cur.category + " events";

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
    const mid = vh / 2;

    const centres: number[] = [];
    let best = active || 1;
    let bestVis = -1;

    chapterEls.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      centres.push(r.top + r.height / 2);
      const vis =
        Math.max(0, Math.min(r.bottom, vh * 0.9) - Math.max(r.top, vh * 0.1)) +
        (i + 1 === active ? 40 : 0);
      if (vis > bestVis) {
        bestVis = vis;
        best = i + 1;
      }
    });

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
    document.documentElement.classList.remove("evx-snap");
  };
}

export function initEventsStory(): () => void {
  init();
  return destroy;
}
