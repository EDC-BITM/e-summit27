# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary visitors:** Students, founders, and sponsors visiting E-Summit '27 to explore speakers, summit events/programming, and registration opportunities.

## Product Purpose

- Official E-Summit '27 website enabling visitors to discover featured/past speakers, summit events, venue logistics, and contact/partner engagement channels.
- **Open decision:** Exact event scope (e.g., competitions, tracks, pass tiers, sponsor packages), confirmed event lineup, and primary registration/conversion flow remain open/TBD.

## Positioning

- **Open decision:** Official host organization/institution, edition theme/tagline, summit dates, venue, and distinguishing E-Summit '27 value proposition remain open/TBD (draft assets in the repo reference `"BIT Mesra's E-Summit '27"` / `"The Economy of Ideas"` but are not yet confirmed as binding).

## Operating Context

- Multi-page static web showcase deployed on Vercel (`esummit27.vercel.app`):
  - [index.html](index.html): scroll-driven 40-card 3D deck animation, Three.js WebGL 3D coin overlay (`assets/models/coin.glb`), speaker card reveal, and downstream content section (`section.next`) across desktop and mobile viewports.
  - [pages/speakers.html](pages/speakers.html), [pages/events.html](pages/events.html), [pages/venue.html](pages/venue.html), and [pages/contact.html](pages/contact.html): secondary summit pages linked via a shared `GooeyNav` navigation bar (`styles/GooeyNav.css`, `scripts/GooeyNav.js`) and left-to-right cross-page transitions (`styles/transitions.css`, `scripts/transitions.js`).

## Capabilities and Constraints

- **Stack & runtime constraint (confirmed):** Zero-build plain static HTML/CSS + vanilla JavaScript + Three.js (`0.170.0` loaded via unpkg importmap with `GLTFLoader` and `RoomEnvironment`), deployed as static files on Vercel.
- **Confirmed runtime controls:** Keep the `#top-ui` test upload pills (`Load Logo` and `Load coin.glb`) in [index.html](index.html) for now while testing assets.
- **Interactive subpage capabilities:** Filterable past-speaker roster in [pages/speakers.html](pages/speakers.html), scroll-driven 11-event story ledger in [pages/events.html](pages/events.html) + [scripts/events.js](scripts/events.js), local client-side inquiry validation in [pages/contact.html](pages/contact.html), and cross-page transitions (with SPA fetch-swap between subpages over HTTP/HTTPS and full-load curtain fallback elsewhere).
- **Open decisions / unconfirmed prototype elements:**
  - Whether `"AGĒN"` / `"Flagship Edition"` / `"AGĒN TOKEN"` and the 4 sample speakers (`Aarav Mehta`, `Priya Sharma`, `Rohan Das`, `Sara Khan`) in [index.html](index.html) are temporary placeholders to replace with confirmed E-Summit '27 content.
  - Whether the 11 draft events (`Innovation Webinar`, `Business Plan`, `Break The Pattern`, `National Startup Day`, `Investors Summit`, `Ad-Venture`, `Maze Of Markets`, `IPL Auction`, `Fault Lines`, `Intelligent Investor`, `UI/UX Arena`) and placeholder dates/venues/`#register` URLs in [scripts/events.js](scripts/events.js) represent the confirmed E-Summit '27 lineup.
  - Exact product meaning of the 3D coin (`assets/models/coin.glb`), currently labeled `"Edition Pass"` / `"AGĒN TOKEN"` in [index.html](index.html).
  - Primary registration destination and backend/mail endpoint for [pages/contact.html](pages/contact.html).

## Brand Commitments

- **Event name:** E-Summit '27 (`Esummit27`).
- **Open decision:** Official host commitment, confirmed logo asset (`LOGO_IMAGE_URL` in [index.html](index.html) is empty while draft logos sit in `assets/images/`), confirmed tagline, and brand voice remain open/TBD.

## Evidence on Hand

- [index.html](index.html): Working scroll-driven 3D prototype containing placeholder branding (`AGĒN`), sample speaker entries, and `#top-ui` asset test pills.
- [pages/speakers.html](pages/speakers.html), [pages/venue.html](pages/venue.html), [pages/contact.html](pages/contact.html): Skeleton secondary pages with TBD slots and local contact form validation.
- [pages/events.html](pages/events.html), [styles/events.css](styles/events.css), [scripts/events.js](scripts/events.js): Scroll-story Events showcase with 11 draft event entries (`#register` links) and category jump navigation.
- [styles/GooeyNav.css](styles/GooeyNav.css), [scripts/GooeyNav.js](scripts/GooeyNav.js), [styles/transitions.css](styles/transitions.css), [scripts/transitions.js](scripts/transitions.js): Shared navigation bar and left-to-right page transition system.
- 3D & image assets: [assets/models/coin.glb](assets/models/coin.glb), [assets/models/esummitcreditcard.glb](assets/models/esummitcreditcard.glb), [assets/images/esummit-logo.PNG](assets/images/esummit-logo.PNG), [assets/images/logo.PNG](assets/images/logo.PNG), [assets/images/esummit-logo-transition.png](assets/images/esummit-logo-transition.png), and `assets/images/events/event-1.jpg`–`event-5.jpg`.
- **Absences (must not be fabricated):** Confirmed E-Summit '27 dates, confirmed venue address/coordinates, confirmed host/branding commitments, real 2027 speaker lineup/bios/photos, confirmed event schedule/registration links, sponsor list, testimonials, and live contact submission endpoint are absent from the repository.

## Product Principles

- **Event clarity alongside craft:** Interactive scroll and 3D sequences must lead smoothly to real E-Summit '27 information and registration rather than trapping visitors in an abstract demo.
- **Zero-build static architecture:** Keep everything runnable as plain static HTML/CSS/JS + Three.js with no build tooling unless explicitly changed later.
- **Truthful event data:** Never treat prototype placeholders (`AGĒN`, sample speakers, draft event entries, placeholder copy) as confirmed summit facts.
