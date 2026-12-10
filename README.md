# E-Summit '27 — EDC BIT Mesra

The website for E-Summit '27, BIT Mesra's entrepreneurship festival.

## Stack

- **Next.js 16** (App Router, Turbopack, Cache Components)
- **React 19** + **TypeScript**
- **Tailwind CSS 4**: design tokens live in `@theme` in `app/globals.css`
- **Motion** (`motion/react`) for reveals, the countdown flip, accordions and menus
- **Lenis** for smooth scrolling
- **three.js** for the 3D campus map (loaded only when the map scrolls into view)
- **next/font**: Anton (display), Bricolage Grotesque (body), JetBrains Mono (labels)

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
npm run lint
npm run build:map   # re-download BIT Mesra from OpenStreetMap into public/data/campus-geo.json
```

## Structure

```text
app/
  layout.tsx        fonts, metadata
  page.tsx          assembles the sections in order
  globals.css       tokens, buttons, tape, sun/floor effects
components/
  layout/           Header, Logo, SectionRail, Preloader, SmoothScroll, Footer
  sections/         Hero, About, CampusMapSection, Events, Speakers, HowToJoin,
                    Countdown, Passes, Faq, Finale
  ui/               Button, Chip, Marquee, Tape, Reveal, Stars, StarField,
                    NightScene, EventArt, SectionHeading, Icons
  campus/           3D campus map: MapStage (HUD, labels, radar, building card),
                    VenuePanel, useCampus (data loading), scene/ (three.js engine:
                    procedural buildings, ground, trees and props, materials, radar)
lib/
  content.ts        every piece of copy and data on the page
  campus/           venues & gates (venues.ts), discovered-venue progress (useDiscovered.ts)
  useCountdown.ts   live countdown hook
  cn.ts             className helper
scripts/
  build-campus-map.mjs   OpenStreetMap → public/data/campus-geo.json
public/
  images/           BIT building, EDC and E-Summit logos
  data/             campus-geo.json (generated campus map data)
```

All text, dates, events, speakers, roles and FAQs are in `lib/content.ts`.
To change the page, edit that file. You don't need to touch the components.

## Campus map

The map is a daylight 3D model built from real OpenStreetMap data for BIT Mesra:
building footprints, roads, paths, lawns and water. OSM has almost no height data for
the campus, so building heights are estimated in `scripts/build-campus-map.mjs`
(`heightOf`, with overrides for landmarks). Trees are scattered over open ground by
the same script.

- Buildings are generated in `components/campus/scene/architecture.ts`: each footprint
  is split into 3.6 m floors and window bays, with frames, sills, sunshades, floor
  bands, parapets, stair rooms and water tanks. The style (hostel, academic, shed…)
  comes from the building's name and size.
- Rendering uses three.js add-ons: a physical sky, sun shadows fitted to the view,
  GTAO ambient occlusion and an outline for the selected building. Phones and
  low-core devices skip the ambient occlusion and use a smaller shadow map.
- Click any building to fly to it and see its estimated floors and height. Venues
  get a pin and a numbered label; clicking one opens its events, and opened venues
  count towards "Discovered". The ☾ button switches to night (lit windows, street lamps).
- Controls: drag to move, Shift + drag (or right-drag) to turn and tilt, Ctrl/⌘ + scroll
  or pinch to zoom. With the map focused: WASD/arrows, Q/E to turn, Enter to open the
  nearest venue, Esc to close the building card. A plain scroll still scrolls the page.

- During the fest the map goes live: venues with an event running right now (from each
  event's `slots` in `lib/campus/venues.ts`, times in IST) get a light beacon, a LIVE tag
  and an entry in the "Live now" panel. After 18:00 in Ranchi the map opens in night mode.
  To preview this before the fest, add `?now=2027-02-13T10:00` to the URL.
- Venues, the events at each one, and the category filter live in `lib/campus/venues.ts`.
  A venue points at an OSM feature (`osm: "w317325970"`), or at `latLon: [lat, lon]` if
  it isn't in OSM.
- Gates are the real points where campus roads cross the boundary. `MAIN_GATE_ID`
  picks the main one.
- Map data © OpenStreetMap contributors, ODbL. Keep the attribution link on the map.

## Game layer

- **Wanted level** (`components/layout/WantedLevel.tsx`, `lib/wanted.ts`): stars under the
  header, one per thing a visitor has done (scrolling a third of the page, finding venues
  on the map, opening event intel, reaching the roles section, switching the map to
  night). Five stars shows a "Register now" link. Stored in the visitor's browser only.
- **Cheat codes** (`components/layout/Cheats.tsx`, `cheats` in `lib/content.ts`): type
  `ESUMMIT27` (five stars), `LAYLOW` (clear stars), `FUNDED` (money rain) or `NIGHTSHIFT`
  (map night mode) anywhere outside a form field. Keep the letter R out of new codes;
  R jumps to the roles section.
- **Loading tips**: `loaderTips` in `lib/content.ts`.
- **404 page**: `app/not-found.tsx`.

## Before launch

Search for `TODO(confirm)`. These values are placeholders:

- `site.startsAt` / `site.dateLabel`: the E-Summit '27 dates (the countdowns use these)
- `site.aftermovieUrl`, `site.contactUrl`: links
- `roles.tiers`: the startup application link (there is no paid pass system;
  every role links to the portal, the events list or a form)
- Social links in the footer and header
- `lib/campus/venues.ts`: `MAIN_GATE_ID`, the event-to-venue assignments and their
  `slots` times, and the
  `latLon` positions for Central Library and CAT Hall (not in OpenStreetMap yet)
