/**
 * All copy and data for the site lives here, so sections stay presentational.
 *
 * Values marked `TODO(confirm)` are placeholders for E-Summit '27 details that
 * have not been announced yet (exact dates, links). Replace them
 * before going live.
 */

export const site = {
  name: "E-SUMMIT",
  edition: "'27",
  editionNumber: "27",
  org: "EDC BIT Mesra",
  orgLong: "Entrepreneurship Development Cell, Birla Institute of Technology, Mesra",
  venue: "BIT Mesra, Ranchi",
  // TODO(confirm): opening date and time of E-Summit '27 (IST).
  startsAt: "2027-02-12T17:30:00+05:30",
  dateLabel: "Feb 12 – 14, 2027",
  registerUrl: "https://www.esummit.edcbitmesra.in/",
  // TODO(confirm): aftermovie link.
  aftermovieUrl: "https://www.esummit.edcbitmesra.in/",
  // TODO(confirm): contact page or mailto link for the EDC team.
  contactUrl: "https://www.esummit.edcbitmesra.in/",
  domain: "esummit.edcbitmesra.in",
};

export const nav = [
  { label: "About", href: "#about" },
  { label: "Campus map", href: "#map" },
  { label: "Events", href: "#events" },
  { label: "Speakers", href: "#speakers" },
  { label: "How to join", href: "#join" },
  { label: "Roles", href: "#roles" },
  { label: "FAQ", href: "#faq" },
];

/** Right-hand section index. Order matches the page. */
export const sectionRail = [
  { id: "about", label: "About" },
  { id: "map", label: "Campus map" },
  { id: "events", label: "Events" },
  { id: "speakers", label: "Speakers" },
  { id: "join", label: "How to join" },
  { id: "countdown", label: "Launch" },
  { id: "roles", label: "Roles" },
  { id: "faq", label: "FAQ" },
  { id: "register", label: "Register" },
];

export const announcement = "Registrations open for E-Summit '27";

export const tapeRoles = [
  "Now registering",
  "Founders",
  "Investors",
  "Developers",
  "Designers",
  "Mentors",
  "Creators",
  "Students",
];

export const hero = {
  eyebrow: "// EDC BIT Mesra — the flagship startup summit",
  keyHint: "R",
  keyCopy: "Press R to pick your role. Registrations are open.",
  camera: `Live — G.P. Birla Auditorium — 17:30`,
  trailerTitle: "Watch the aftermovie",
  trailerMeta: "02:14 — E-Summit '26 recap",
  blurb:
    "Three days where founders pitch, investors listen and ideas leave the classroom. Built by students, for builders.",
  status: {
    kicker: `Edition ${site.editionNumber} / Status`,
    title: ["Registrations", "are open"],
    note: "Pick a role, then your events",
  },
  live: {
    kicker: "Now live",
    value: "14",
    unit: "Events",
    progress: 0.72,
    footKicker: "Venue › BIT Mesra",
    foot: site.domain,
  },
};

export const about = {
  index: "01 / About",
  titleTop: "Imagine by day.",
  titleBottom: "Build by night.",
  blurb:
    "E-Summit is BIT Mesra's flagship entrepreneurship festival, run by EDC. Three days, one campus — and the conversations carry on long after.",
  features: [
    {
      n: "01",
      title: "Network that matters",
      body: "Founders, investors, mentors and operators from across India, in one place for three days.",
      stat: "6+",
      statLabel: "Past headline speakers",
    },
    {
      n: "02",
      title: "Competitions with stakes",
      body: "B-Plan, Reverse Shark Tank, UI/UX Arena and more — judged by people who actually fund and build.",
      stat: "14",
      statLabel: "Scheduled sessions",
    },
    {
      n: "03",
      title: "Keynotes every night",
      body: "Evening keynotes and a closing podcast session in CAT Hall, with mixers in between.",
      stat: "3",
      statLabel: "Days of summit",
    },
  ],
};

export const campusMap = {
  index: "02 / Campus map",
  titleTop: "Find your way",
  titleBottom: "around BIT Mesra.",
  blurb:
    "The real campus in 3D. Fly between venues, filter by event type, and discover every stop before you arrive.",
};

export type EventCard = {
  n: string;
  kind: "Flagship" | "Competition" | "Workshop";
  name: string;
  body: string;
  meta: { k: string; v: string }[];
  footK: string;
  footV: string;
  art: "chart" | "deck" | "shark" | "maze" | "megaphone" | "pen";
  hue: [string, string];
};

export const events = {
  index: "03 / Events",
  titleTop: "Pitch, build",
  titleBottom: "or disrupt.",
  blurb:
    "Competitions, investor rooms and hands-on workshops. Start with one event, stay for all three days.",
  cards: [
    {
      n: "01",
      kind: "Flagship",
      name: "Investor's Summit",
      body: "Pitch to a room of investors and get feedback that would otherwise take months of cold emails.",
      meta: [
        { k: "Format", v: "Live pitch + Q&A" },
        { k: "You need", v: "A startup or idea" },
        { k: "Venue", v: "Lecture Hall 3 & 4" },
      ],
      footK: "Team",
      footV: "1–4 members",
      art: "chart",
      hue: ["#3b1d6e", "#ff4fa3"],
    },
    {
      n: "02",
      kind: "Competition",
      name: "B-Plan",
      body: "Bring the business plan you've been sitting on and defend it in front of the judges.",
      meta: [
        { k: "Format", v: "Deck + defence" },
        { k: "You need", v: "A business plan" },
        { k: "Venue", v: "Lecture Hall 3 & 4" },
      ],
      footK: "Team",
      footV: "1–4 members",
      art: "deck",
      hue: ["#0d2b4f", "#40d6e0"],
    },
    {
      n: "03",
      kind: "Competition",
      name: "Reverse Shark Tank",
      body: "The tables turn. Read the room, weigh the offers and decide who gets your deal.",
      meta: [
        { k: "Format", v: "Role-play deals" },
        { k: "You need", v: "Nerve" },
        { k: "Venue", v: "Lecture Hall 1 & 2" },
      ],
      footK: "Team",
      footV: "1–4 members",
      art: "shark",
      hue: ["#082a2e", "#7cff8a"],
    },
    {
      n: "04",
      kind: "Competition",
      name: "Maze of Markets",
      body: "Trade through a simulated market where every round changes the rules.",
      meta: [
        { k: "Format", v: "Market simulation" },
        { k: "You need", v: "Quick maths" },
        { k: "Venue", v: "Lecture Hall 1 & 2" },
      ],
      footK: "Team",
      footV: "1–4 members",
      art: "maze",
      hue: ["#2a0f1f", "#ffe14d"],
    },
    {
      n: "05",
      kind: "Workshop",
      name: "Ad-venture",
      body: "Build an ad campaign from a brief in one afternoon, then pitch it like an agency.",
      meta: [
        { k: "Format", v: "Brief → pitch" },
        { k: "You need", v: "Big ideas" },
        { k: "Venue", v: "Lecture Hall 3 & 4" },
      ],
      footK: "Team",
      footV: "1–4 members",
      art: "megaphone",
      hue: ["#3a0b0b", "#ff8a4c"],
    },
    {
      n: "06",
      kind: "Competition",
      name: "UI/UX Arena",
      body: "Design under a clock. Solve a real product problem and present the flow to judges.",
      meta: [
        { k: "Format", v: "Timed design sprint" },
        { k: "You need", v: "A laptop + Figma" },
        { k: "Venue", v: "Lecture Hall 1 & 2" },
      ],
      footK: "Team",
      footV: "Open to all",
      art: "pen",
      hue: ["#1d1240", "#a88cff"],
    },
  ] satisfies EventCard[],
};

export type Speaker = {
  name: string;
  aka: string;
  org: string;
  hype: number;
  track: string;
  status: { label: string; tone: "pink" | "yellow" | "green" };
};

export const speakers = {
  index: "04 / Speakers",
  titleTop: "Voices on",
  titleBottom: "our stage.",
  blurb:
    "Past E-Summit speakers who've built banks, brands and audiences. The '27 line-up drops one name at a time.",
  footnote: "New speakers announced every week · Follow EDC BIT Mesra for drops",
  rows: [
    {
      name: "V. Vaidyanathan",
      aka: "MD & CEO",
      org: "IDFC First Bank",
      hype: 5,
      track: "Banking",
      status: { label: "Keynote", tone: "pink" },
    },
    {
      name: "Paritosh Anand",
      aka: "Creator & entrepreneur",
      org: "Independent",
      hype: 4,
      track: "Creator",
      status: { label: "Fireside", tone: "yellow" },
    },
    {
      name: "Ishan Sharma",
      aka: "Creator & entrepreneur",
      org: "Independent",
      hype: 4,
      track: "Creator",
      status: { label: "Fireside", tone: "yellow" },
    },
    {
      name: "Amit Kumar",
      aka: "Fintech",
      org: "Easebuzz",
      hype: 4,
      track: "Fintech",
      status: { label: "Panel", tone: "green" },
    },
    {
      name: "Madhur Garg",
      aka: "Startup media",
      org: "Inc42",
      hype: 3,
      track: "Media",
      status: { label: "Panel", tone: "green" },
    },
  ] satisfies Speaker[],
};

export const join = {
  index: "05 / How to join",
  titleTop: "Three steps",
  titleBottom: "to the summit.",
  blurb:
    "Registration takes a few minutes. Pick your events, find your team and we'll see you on campus.",
  steps: [
    {
      n: "01",
      chip: "~5 min",
      title: "Register online",
      body: "Sign up through Bharatversity on the official E-Summit portal.",
      tip: "Use the email you check daily — event updates and your entry details go there.",
    },
    {
      n: "02",
      chip: "Teams of 1–4",
      title: "Pick your events",
      body: "Choose the competitions and workshops you want. Team size depends on the event.",
      tip: "Mix skills in your team: one builder, one talker, one numbers person wins more often.",
    },
    {
      n: "03",
      chip: site.dateLabel,
      title: "Show up at BIT Mesra",
      body: "Collect your badge at the registration desk and head to the opening keynote in CAT Hall.",
      tip: "Dress code is business casual. Bring a charger and plenty of business cards.",
    },
  ],
  primary: "Start registration",
  secondary: "View all events",
  footnote: "Avg. time to register — 5 min",
  sticker: "Early-bird open",
};

export const countdown = {
  index: "06 / Summit launch",
  title: "The summit opens in",
  note: `Opening night · ${site.dateLabel} · ${site.venue}.`,
  primary: "Get the launch ping",
  secondary: "Register before launch",
  stickerLeft: "Live event",
  stickerRight: "3 days. 14 events.",
};

export type Role = {
  n: string;
  name: string;
  tagline: string;
  /** 1–5 bars each, shown like a character-select screen */
  stats: { label: string; value: number }[];
  perks: string[];
  cta: string;
  href: string;
  external?: boolean;
  foot: string;
  featured?: boolean;
};

/**
 * There is no paid pass system: everyone registers once on the portal and then
 * signs up for events. This section only routes people to the right place.
 */
export const roles = {
  index: "07 / Pick your role",
  titleTop: "Choose your",
  titleBottom: "character.",
  blurb:
    "No passes, no tiers. Register once, then play the summit your way: watch, compete or bring your startup.",
  sticker: "One registration. Every role.",
  stats: ["Access", "Network", "Stakes"],
  tiers: [
    {
      n: "01",
      name: "Spectator",
      tagline: "Walk in, look around, get hooked.",
      stats: [
        { label: "Access", value: 3 },
        { label: "Network", value: 3 },
        { label: "Stakes", value: 1 },
      ],
      perks: ["Keynotes and panels", "Networking mixers", "Startup Expo floor", "Certificate of participation"],
      cta: "Register",
      href: site.registerUrl,
      external: true,
      foot: "Best for first-timers",
    },
    {
      n: "02",
      name: "Competitor",
      tagline: "Pitch it, build it, win it.",
      stats: [
        { label: "Access", value: 4 },
        { label: "Network", value: 4 },
        { label: "Stakes", value: 5 },
      ],
      perks: [
        "B-Plan, Reverse Shark Tank and more",
        "Hands-on workshops",
        "Judged by founders and investors",
        "Teams of 1–4",
        "Everything a spectator gets",
      ],
      cta: "Pick your events",
      href: "#events",
      foot: "Register, then sign up per event",
      featured: true,
    },
    {
      n: "03",
      name: "Startup",
      tagline: "Show what you've built.",
      stats: [
        { label: "Access", value: 5 },
        { label: "Network", value: 5 },
        { label: "Stakes", value: 4 },
      ],
      perks: ["A stall at the Startup Expo", "Investor's Summit pitch slot", "Time with mentors", "Everything a spectator gets"],
      cta: "Apply as a startup",
      // TODO(confirm): startup / expo application link.
      href: site.registerUrl,
      external: true,
      foot: "Applications are screened",
    },
  ] satisfies Role[],
  footnote: "Investor, mentor or sponsor?",
  footnoteCta: "Talk to the EDC team",
};

export const faq = {
  index: "08 / FAQ",
  titleTop: "Still got",
  titleBottom: "questions?",
  blurb: "Can't find what you need? Write to the EDC team and someone will get back to you.",
  cta: "Contact us",
  card: { k: "Venue", v: "BIT Mesra", note: `${site.dateLabel} · Ranchi, Jharkhand` },
  items: [
    {
      q: "Who can attend E-Summit?",
      a: "Anyone curious about building something — students, aspiring founders, developers, designers, investors and working professionals. You don't need a startup to join.",
    },
    {
      q: "How do I register?",
      a: "Register through Bharatversity on the official E-Summit portal, then choose the events you want to take part in. There are no paid passes.",
    },
    {
      q: "How big can my team be?",
      a: "Teams have 1–4 members depending on the event. Each event card lists its own team size.",
    },
    {
      q: "Is there a dress code?",
      a: "Business casual. You'll be meeting investors and speakers, so dress like you mean it — but comfortable shoes help on a big campus.",
    },
    {
      q: "Are food and networking breaks included?",
      a: "Yes. Every day has dedicated networking breaks, lunch sessions and evening mixers between keynotes.",
    },
    {
      q: "Where exactly is the summit held?",
      a: "Across the BIT Mesra campus in Ranchi — registration at the Main Building, keynotes at G.P. Birla Auditorium, competitions and workshops in the lecture halls, and the Startup Expo on the NCC Ground. Explore the 3D campus map above to see where everything is.",
    },
  ],
};

export const finale = {
  chip: "Registrations open now",
  titleTop: "Your startup",
  titleBottom: "starts here.",
  blurb: "Registration takes five minutes. The summit takes care of the rest of your semester.",
  primary: "Register now",
  secondary: "Explore events",
  badgeTop: "1–4",
  badgeBottom: "per team",
  camera: "Cam 07 — Main building — 23:59",
  stamp: "One registration. Every event.",
  tape: ["Register", `${site.domain}`, "See you at BIT Mesra"],
};

export const footer = {
  blurb:
    "BIT Mesra's flagship entrepreneurship festival, organised by the Entrepreneurship Development Cell. Imagine. Create. Evolve.",
  columns: [
    {
      title: "Summit",
      links: [
        { label: "About", href: "#about" },
        { label: "Events", href: "#events" },
        { label: "Speakers", href: "#speakers" },
        { label: "Roles", href: "#roles" },
      ],
    },
    {
      title: "Community",
      // TODO(confirm): official social handles.
      links: [
        { label: "Instagram", href: "#" },
        { label: "LinkedIn", href: "#" },
        { label: "X / Twitter", href: "#" },
        { label: "YouTube", href: "#" },
      ],
    },
    {
      title: "Help",
      links: [
        { label: "FAQ", href: "#faq" },
        { label: "How to join", href: "#join" },
        { label: "Register", href: site.registerUrl },
        { label: "Back to top", href: "#top" },
      ],
    },
  ],
  legal: `© 2027 ${site.org}. All rights reserved.`,
  note: site.orgLong,
};

export const loaderTips = [
  "Investors make up their minds in the first three slides. Make them count.",
  "The B-Plan finals are in Lecture Hall 3 & 4. Get there early.",
  "Lunch is on the Upper Lawn at 13:00. So is half the network.",
  "Bring business cards. Seriously.",
  "Keynotes start on time. Be early.",
  "Mix your team: one builder, one talker, one numbers person.",
  "Press R anywhere to pick your role.",
  "Click any building on the campus map to zoom in.",
  "Open venues on the campus map to raise your wanted level.",
  "Some words do things when you type them. Try ESUMMIT27.",
];

/** Header wanted level. Each crime earns one star, once; five is the max. */
export const wanted = {
  crimes: {
    scrolled: "Cased the summit",
    venue: "Found a venue on the map",
    venues: "Scouted 3 venues",
    intel: "Read the event intel",
    roles: "Sized up the roles",
    night: "Went out after dark",
  },
  levelUp: "Wanted level up",
  max: "Most wanted",
  maxCta: "Register now",
};

/**
 * Typed anywhere on the page (outside form fields). Avoid the letter R:
 * pressing R jumps to the roles section.
 */
export const cheats = {
  ESUMMIT27: { title: "Most wanted", note: "Five stars. Now go register." },
  LAYLOW: { title: "Wanted level cleared", note: "Nobody saw anything." },
  FUNDED: { title: "Series A closed", note: "Money rain, on the house." },
  NIGHTSHIFT: { title: "Lights out", note: "The campus map is on night mode." },
} as const;

export type CheatCode = keyof typeof cheats;

export const notFound = {
  chip: "Error 404 · Mission failed",
  title: "Off the map",
  blurb: "This page doesn't exist. You wandered past the campus boundary.",
  primary: "Respawn at home",
  secondary: "Open the campus map",
};
