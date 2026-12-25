export interface MultiplayerCursorSpec {
  id: string;
  label: string;
  color: string;
  textColor: string;
  entry: { x: number; y: number };
}

export const MULTIPLAYER_CURSORS: MultiplayerCursorSpec[] = [
  { id: "designer", label: "DESIGNER", color: "#ff2e88", textColor: "#fff8f6", entry: { x: 0.08, y: 0.14 } },
  { id: "architect", label: "ARCHITECT", color: "#ff4fa3", textColor: "#210210", entry: { x: 0.88, y: 0.14 } },
  { id: "director", label: "DIRECTOR", color: "#ef3373", textColor: "#fff8f6", entry: { x: 0.5, y: 0.16 } },
  { id: "typographer", label: "TYPOGRAPHER", color: "#ffd678", textColor: "#241800", entry: { x: 0.34, y: 0.24 } },
  { id: "builder", label: "BUILDER", color: "#ff6aa3", textColor: "#240310", entry: { x: 0.24, y: 0.44 } },
  { id: "frontend", label: "FRONTEND", color: "#6be2ff", textColor: "#021d24", entry: { x: 0.72, y: 0.44 } },
  { id: "curator", label: "CURATOR", color: "#c58cff", textColor: "#140429", entry: { x: 0.44, y: 0.54 } },
  { id: "strategist", label: "STRATEGIST", color: "#ff8a65", textColor: "#240a02", entry: { x: 0.38, y: 0.62 } },
  { id: "systems", label: "SYSTEMS", color: "#ff7597", textColor: "#24030b", entry: { x: 0.62, y: 0.62 } },
  { id: "prototyper", label: "PROTOTYPER", color: "#ffd166", textColor: "#261900", entry: { x: 0.18, y: 0.78 } },
  { id: "uiux", label: "UI/UX", color: "#ff9ed2", textColor: "#240312", entry: { x: 0.3, y: 0.84 } },
  { id: "visionary", label: "VISIONARY", color: "#7cffc4", textColor: "#022114", entry: { x: 0.68, y: 0.8 } },
  { id: "engineer", label: "ENGINEER", color: "#fb7185", textColor: "#240208", entry: { x: 0.14, y: 0.26 } },
  { id: "researcher", label: "RESEARCHER", color: "#fcd34d", textColor: "#241900", entry: { x: 0.84, y: 0.26 } },
  { id: "developer", label: "DEVELOPER", color: "#f472b6", textColor: "#240312", entry: { x: 0.9, y: 0.42 } },
  { id: "backend", label: "BACKEND", color: "#a88cff", textColor: "#120626", entry: { x: 0.1, y: 0.48 } },
  { id: "founder", label: "FOUNDER", color: "#fff0b3", textColor: "#241b00", entry: { x: 0.82, y: 0.56 } },
  { id: "aiml", label: "AI/ML", color: "#f9a8d4", textColor: "#290517", entry: { x: 0.54, y: 0.74 } },
  { id: "maker", label: "MAKER", color: "#e879f9", textColor: "#210326", entry: { x: 0.92, y: 0.74 } },
  { id: "hacker", label: "HACKER", color: "#34d399", textColor: "#022116", entry: { x: 0.08, y: 0.68 } },
  { id: "shipper", label: "SHIPPER", color: "#fda4af", textColor: "#26030a", entry: { x: 0.48, y: 0.88 } },
  { id: "creator", label: "CREATOR", color: "#fb923c", textColor: "#260c02", entry: { x: 0.78, y: 0.88 } },
  { id: "motion", label: "MOTION", color: "#38bdf8", textColor: "#031c29", entry: { x: 0.22, y: 0.12 } },
  { id: "layout", label: "LAYOUT", color: "#f97316", textColor: "#260c02", entry: { x: 0.66, y: 0.12 } },
];

export const INVITATION_LINE_1 = "LOADING...";
export const INVITATION_LINE_2 = "E-SUMMIT'S FLAGSHIP";
export const INVITATION_LINE_3 = "EVENT";
export const HEADLINE_TEXT = "BUILD WHAT MATTERS.";
export const HERO_DESCRIPTION =
  "36 hours of product design, live engineering, and founder-led review at BIT Mesra. Turn one real problem statement into a working release.";

export const FEATURED_CARD = {
  title: "Build-a-thon Sprint · BIT Mesra",
  schedule: "Day 1–3 · 5 Mar, 8:00 PM – 7 Mar, 8:00 AM",
  summary: "20 finalist teams · One problem statement · Live jury demo",
  image: "/assets/images/events/buildathon.webp",
  objectPosition: "50% 61%",
};

export const EVENT_PILLARS = [
  {
    label: "36 HOURS",
    detail: "Continuous build sprint from Day 1 evening to Day 3 morning with overnight mentor desks.",
  },
  {
    label: "INDUSTRY PARTNERS",
    detail: "Real problem statements, live engineering reviews, and hiring fast-tracks from partner teams.",
  },
  {
    label: "CASH PRIZES",
    detail: "Direct cash awards, cloud credits, and incubation pathways via EDC BIT Mesra.",
  },
];

export const OVERVIEW_SNAPSHOT = [
  { kicker: "Category", value: "Flagship Hackathon" },
  { kicker: "Team Size", value: "2–4 Builders" },
  { kicker: "Cohort", value: "20 Finalist Teams" },
  { kicker: "Rewards", value: "Cash Prizes & Incubation" },
];

export const CORE_OBJECTIVES = [
  {
    title: "Validation",
    line: "Pressure-test technical feasibility and user problem fit before pitching to the jury.",
  },
  {
    title: "Working Prototype",
    line: "Ship an end-to-end deployed build in 36 hours rather than static mockups or slideware.",
  },
  {
    title: "Strategic Mentorship",
    line: "Receive live architecture and business-case feedback from visiting founders and CTOs.",
  },
  {
    title: "Ecosystem Building",
    line: "Connect campus engineers and designers directly with industry partners and venture mentors.",
  },
];

export interface ChallengeTrack {
  id: string;
  code: string;
  title: string;
  summary: string;
  promptFocus: string;
  deliverables: string[];
  partnerLens: string;
}

export const CHALLENGE_TRACKS: ChallengeTrack[] = [
  {
    id: "ai-systems",
    code: "TRK-01",
    title: "Applied AI & Autonomous Workflows",
    summary:
      "Build production-grade agentic tools, verifiable RAG pipelines, or multimodal interfaces that solve verifiable workflow bottlenecks rather than thin prompt wrappers.",
    promptFocus:
      "Emphasis on latency, deterministic guardrails, clear evaluation metrics, and real-time human-in-the-loop controls.",
    deliverables: [
      "Working end-to-end prototype deployed to a live endpoint",
      "Latency & failure-mode benchmark across real test inputs",
      "3-minute live product demo + business viability brief",
    ],
    partnerLens: "Evaluated by engineering leads & AI founders",
  },
  {
    id: "fintech-infra",
    code: "TRK-02",
    title: "FinTech, Payments & Credit Rails",
    summary:
      "Design transparent financial tooling, SMB treasury automation, or fraud-resilient onboarding systems built for India’s next hundred million digital-first businesses.",
    promptFocus:
      "Focus on unit economics, reconciliation accuracy, compliance-aware UX, and crisp risk visibility.",
    deliverables: [
      "Interactive ledger or settlement simulation with real state",
      "Clear monetization & distribution wedge",
      "Live demo showing edge-case handling under stress",
    ],
    partnerLens: "Evaluated by fintech operators & early-stage VCs",
  },
  {
    id: "dev-infra",
    code: "TRK-03",
    title: "Developer Tooling & Systems",
    summary:
      "Ship compilers, observability dashboards, local-first sync engines, or CI/CD security analyzers that make engineering teams measurably faster.",
    promptFocus:
      "Zero fluff: installable CLI, SDK, or web workspace that judges can inspect and run live.",
    deliverables: [
      "Open repository with reproducible local setup",
      "Real telemetry or AST/runtime inspection on sample projects",
      "Technical architecture walkthrough",
    ],
    partnerLens: "Evaluated by systems architects & CTOs",
  },
  {
    id: "campus-civic",
    code: "TRK-04",
    title: "Civic, Climate & Campus Scale",
    summary:
      "Engineer high-leverage software or hardware-assisted systems tackling urban logistics, energy optimization, healthcare triage, or campus infrastructure.",
    promptFocus:
      "Grounded field constraints, offline-tolerant UX, and measurable adoption path.",
    deliverables: [
      "Field-tested prototype with realistic dataset",
      "Deployment cost & unit-impact breakdown",
      "Live scenario walkthrough before the jury",
    ],
    partnerLens: "Evaluated by industry partners & EDC mentors",
  },
];

export const SPRINT_MILESTONES = [
  {
    time: "Day 1 · 8:00 PM",
    phase: "Kickoff & Problem Release",
    detail:
      "20 shortlisted teams check in, receive live industry problem statements, and lock product architecture in the first 90 minutes.",
  },
  {
    time: "Day 2 · 11:00 AM",
    phase: "Mentor & Architecture Checkpoints",
    detail:
      "1-on-1 mentorship checkpoints with visiting engineers and founders to pressure-test scope, UX clarity, and business model.",
  },
  {
    time: "Day 2 · 11:30 PM",
    phase: "Overnight Sprint & Integration Freeze",
    detail:
      "Mid-sprint technical audit. Teams transition from isolated prototypes to integrated, deployable builds.",
  },
  {
    time: "Day 3 · 8:00 AM",
    phase: "Code Freeze & Live Jury Demos",
    detail:
      "36-hour clock stops. Top teams pitch and demo working products live on stage for cash prizes and incubation support.",
  },
];

export const ELIGIBILITY_POINTS = [
  "Open to college builders across engineering, product, and design (2–4 members per team)",
  "Top 20 shortlisted teams advance to the 36-hour on-campus sprint at BIT Mesra",
  "All code, designs, and integrations must be built during the official sprint window",
  "Physical presence on campus is mandatory from Day 1 kickoff through Day 3 jury demos",
];

export const DELIVERABLE_CHECKLIST = [
  { label: "Working Prototype", desc: "Deployed live web app, CLI, or hardware demo" },
  { label: "Source Repository", desc: "Clean commit history pushed before the 8:00 AM freeze" },
  { label: "Problem Fit", desc: "Clear breakdown of the user bottleneck being solved" },
  { label: "System Architecture", desc: "Technical stack, APIs, and reliability decisions" },
  { label: "Business Viability", desc: "Distribution wedge and sustainable unit economics" },
  { label: "Live Jury Demo", desc: "3-minute working product walkthrough plus sharp Q&A" },
];

export const JUDGING_CRITERIA = [
  {
    weight: "30%",
    title: "Execution & Prototype",
    desc: "Working, reliable end-to-end build shipped within 36 hours.",
  },
  {
    weight: "25%",
    title: "Problem & Business Case",
    desc: "Depth of insight, market relevance, and real-world impact.",
  },
  {
    weight: "25%",
    title: "Technical Depth",
    desc: "System architecture, engineering rigor, and edge-case handling.",
  },
  {
    weight: "20%",
    title: "UX & Live Demo",
    desc: "Interface clarity and ability to demonstrate value live on stage.",
  },
];

export const PRIZES_RECOGNITION = [
  { label: "Cash Prizes", desc: "Direct cash prize pool awarded to top finalist teams." },
  { label: "Industry Partners", desc: "Technical reviews and fast-track hiring interviews with partner teams." },
  { label: "Incubation Pathways", desc: "Mentorship and follow-on founder support via EDC BIT Mesra." },
];

export const CODE_OF_CONDUCT = [
  { label: "Original Work Only", desc: "Pre-built projects or plagiarized codebases result in immediate disqualification." },
  { label: "Open Libraries Permitted", desc: "Public SDKs, APIs, and open-source packages must be declared cleanly." },
  { label: "Checkpoint Attendance", desc: "Teams must attend scheduled mentor reviews prior to final code freeze." },
];
