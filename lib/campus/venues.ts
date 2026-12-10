import type { CategoryId, Gate, Venue } from "./types";

/**
 * E-Summit venues on the real BIT Mesra campus.
 *
 * Footprints come from OpenStreetMap (see scripts/build-campus-map.mjs). The
 * event-to-venue assignments and the `slots` times (which drive the live
 * "happening now" marker) are proposals — TODO(confirm) against the final
 * E-Summit '27 schedule.
 */

export const categories: { id: CategoryId; label: string; color: string }[] = [
  { id: "keynote", label: "Keynotes & talks", color: "#ff4fa3" },
  { id: "competition", label: "Competitions", color: "#ffe14d" },
  { id: "workshop", label: "Workshops", color: "#40d6e0" },
  { id: "networking", label: "Networking", color: "#a88cff" },
  { id: "expo", label: "Expo & outdoor", color: "#7cff8a" },
  { id: "info", label: "Registration & help", color: "#ff8a4c" },
];

export const categoryById = Object.fromEntries(categories.map((c) => [c.id, c])) as Record<
  CategoryId,
  (typeof categories)[number]
>;

/** Real road entrances into campus, taken from where OSM roads cross the campus boundary. Shown as map labels. */
export const gates: Gate[] = [
  { id: "gate-west", name: "West gate", latLon: [23.42012, 85.4319] },
  { id: "gate-northwest", name: "North-west gate", latLon: [23.42571, 85.43209] },
  { id: "gate-north", name: "North gate", latLon: [23.42763, 85.43507] },
  { id: "gate-northeast", name: "North-east gate", latLon: [23.42781, 85.44003] },
];

// TODO(confirm): which entrance visitors should treat as the main gate.
export const MAIN_GATE_ID = "gate-west";

export const venues: Venue[] = [
  {
    id: "main-building",
    name: "Main Building",
    short: "Main Bldg",
    osm: "r5373892",
    categories: ["info"],
    blurb: "Start here. Collect your badge, kit and schedule at the registration desk.",
    events: [
      { name: "Registration & badge pickup", when: "All days · from 9:00", category: "info" },
      { name: "Help & information desk", when: "All days", category: "info" },
    ],
  },
  {
    id: "gp-birla",
    name: "G.P. Birla Auditorium",
    short: "GP Birla",
    osm: "w317325970",
    categories: ["keynote"],
    blurb: "The main stage — inauguration, headline keynotes and the closing ceremony.",
    events: [
      { name: "Inauguration & opening keynote", when: "Day 1 · evening", category: "keynote", slots: [[1, "17:30", "20:00"]] },
      { name: "Guest speaker keynotes", when: "Day 2 · evening", category: "keynote", slots: [[2, "17:30", "20:00"]] },
      { name: "Podcast session & prize distribution", when: "Day 3 · evening", category: "keynote", slots: [[3, "17:30", "20:00"]] },
    ],
  },
  {
    id: "lh-12",
    name: "Lecture Hall 1 & 2",
    short: "LH 1 & 2",
    osm: "w360852035",
    categories: ["workshop", "competition"],
    blurb: "Hands-on workshops and the market-sim competitions.",
    events: [
      { name: "Founder workshop", when: "Day 2 · afternoon", category: "workshop", slots: [[2, "14:00", "17:00"]] },
      { name: "Maze of Markets", when: "Day 2 · morning", category: "competition", slots: [[2, "09:30", "12:30"]] },
      { name: "Reverse Shark Tank", when: "Day 3 · morning", category: "competition", slots: [[3, "09:30", "12:30"]] },
      { name: "UI/UX Arena", when: "Day 3 · afternoon", category: "competition", slots: [[3, "14:00", "17:00"]] },
    ],
  },
  {
    id: "lh-34",
    name: "Lecture Hall 3 & 4",
    short: "LH 3 & 4",
    osm: "w360852039",
    categories: ["competition", "keynote"],
    blurb: "Pitch competitions, the ad challenge and speaker sessions.",
    events: [
      { name: "Investor's Summit", when: "Day 2 · morning", category: "competition", slots: [[2, "09:30", "12:30"]] },
      { name: "B-Plan finals", when: "Day 3 · morning", category: "competition", slots: [[3, "09:30", "12:30"]] },
      { name: "Ad-venture", when: "Day 2 · afternoon", category: "workshop", slots: [[2, "14:00", "17:00"]] },
      { name: "Speaker sessions", when: "Day 2 · afternoon", category: "keynote", slots: [[2, "14:00", "17:00"]] },
    ],
  },
  {
    id: "ncc-ground",
    name: "NCC Ground",
    short: "NCC Ground",
    osm: "w518545332",
    categories: ["expo"],
    blurb: "Open-air Startup Expo by day, music and mixers by night.",
    events: [
      { name: "Startup Expo", when: "Days 1–3 · daytime", category: "expo", slots: [[1, "10:00", "17:00"], [2, "10:00", "17:00"], [3, "10:00", "17:00"]] },
      { name: "Summit night", when: "Day 2 · night", category: "expo", slots: [[2, "20:00", "23:00"]] },
    ],
  },
  {
    id: "upper-lawn",
    name: "Upper Lawn",
    short: "Upper Lawn",
    osm: "w326476719",
    categories: ["networking"],
    blurb: "Lunch, coffee and the networking breaks between sessions.",
    events: [
      { name: "Networking lunch", when: "All days · 13:00", category: "networking", slots: [[1, "13:00", "14:00"], [2, "13:00", "14:00"], [3, "13:00", "14:00"]] },
      { name: "Founder & investor mixer", when: "Day 2 · evening", category: "networking", slots: [[2, "17:30", "20:00"]] },
    ],
  },
  {
    id: "sports-complex",
    name: "Sports Complex",
    short: "Sports",
    osm: "w317325969",
    categories: ["expo"],
    blurb: "BIT's playground and courts — space for the large-format activities.",
    events: [{ name: "Large-format activities", when: "Day 3 · afternoon", category: "expo", slots: [[3, "14:00", "17:00"]] }],
  },
  {
    id: "central-library",
    name: "Central Library",
    short: "Library",
    // TODO(confirm): the library isn't mapped in OpenStreetMap. Add [lat, lon] to show its pin.
    latLon: null,
    categories: ["networking", "workshop"],
    blurb: "Quiet knowledge sessions and small-group meetups.",
    events: [{ name: "Knowledge sessions", when: "Day 2 · morning", category: "workshop", slots: [[2, "09:30", "12:30"]] }],
  },
  {
    id: "cat-hall",
    name: "CAT Hall",
    short: "CAT Hall",
    // TODO(confirm): CAT Hall isn't mapped in OpenStreetMap. Add [lat, lon] to show its pin.
    latLon: null,
    categories: ["workshop", "keynote"],
    blurb: "300-seat hall for workshops and speaker sessions.",
    events: [{ name: "Workshop & speaker sessions", when: "Day 2 · afternoon", category: "workshop", slots: [[2, "14:00", "17:00"]] }],
  },
];

