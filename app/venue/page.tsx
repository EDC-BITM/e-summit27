import type { Metadata } from "next";
import "@/app_styles/subpages.css";
import { SubpageBackground } from "@/components/SubpageBackground";
import { SiteFooter } from "@/components/SiteFooter";
import { TypewriterMount } from "@/components/TypewriterMount";

export const metadata: Metadata = {
  title: "Venue — E-Summit '27",
};

export default function VenuePage() {
  return (
    <div className="subpage-root">
      <SubpageBackground />
      <main className="page-shell">
        <TypewriterMount>
          <header className="page-header page-header--hero">
            <div className="page-header__copy">
              <div className="hero-eyebrow">E-Summit 2027</div>
              <h1 className="hero-display-title" data-typewriter="">
                Venue<span className="hero-display-title__dot">.</span>
              </h1>
              <p className="hero-display-lead">
                Location, stage zones, and attendee arrival details for the summit.
              </p>
            </div>
            <span className="status-tag">
              <span className="status-tag__dot" aria-hidden="true" />
              Venue Details TBD
            </span>
          </header>
        </TypewriterMount>

        <section className="section-block" aria-labelledby="location-heading">
          <h2 id="location-heading" className="section-heading">
            Primary Location
          </h2>
          <div className="venue-hero-grid">
            <div className="map-skeleton" role="img" aria-label="Venue map placeholder">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <span className="tbd-pill">Interactive Map Slot</span>
                <span className="meta-label" style={{ margin: 0 }}>
                  Coordinates TBD
                </span>
              </div>
              <div className="map-pin-wrap">
                <svg
                  width="34"
                  height="34"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#ffd678"
                  strokeWidth="1.75"
                  aria-hidden="true"
                >
                  <path d="M12 21s7-6.2 7-11.5A7 7 0 1 0 5 9.5C5 14.8 12 21 12 21Z" />
                  <circle cx="12" cy="9.5" r="2.5" />
                </svg>
                <strong>Campus / Convention Center Pin</strong>
                <span style={{ fontSize: "13px" }}>
                  Embed map &amp; walking routes once venue is locked
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "12px",
                  color: "var(--ink-muted)",
                }}
              >
                <span>Entry Gate: TBD</span>
                <span>Parking &amp; Transit: TBD</span>
              </div>
            </div>

            <dl className="venue-specs" style={{ margin: 0 }}>
              <div className="spec-row">
                <dt>Host Venue</dt>
                <dd>Campus / Venue Name &mdash; TBD</dd>
              </div>
              <div className="spec-row">
                <dt>City &amp; Address</dt>
                <dd>Full street address &amp; pin code &mdash; TBD</dd>
              </div>
              <div className="spec-row">
                <dt>Summit Dates</dt>
                <dd>2-Day Schedule Window &mdash; TBD</dd>
              </div>
              <div className="spec-row">
                <dt>Gate &amp; Badge Check-In</dt>
                <dd>Opening hours &amp; QR pass desk &mdash; TBD</dd>
              </div>
            </dl>
          </div>
        </section>

        <section className="section-block" aria-labelledby="zones-heading">
          <h2 id="zones-heading" className="section-heading">
            Stage &amp; Campus Zones
          </h2>
          <div className="zones-table">
            <div className="zone-row">
              <h3>Main Auditorium</h3>
              <p>
                Flagship keynotes, panel discussions, pitch finals, and closing
                ceremonies.
              </p>
              <span className="tbd-pill">Capacity TBD</span>
            </div>
            <div className="zone-row">
              <h3>Innovation Arena</h3>
              <p>
                Startup expo booths, qualifier pitches, and live product demonstrations.
              </p>
              <span className="tbd-pill">Hall / Floor TBD</span>
            </div>
            <div className="zone-row">
              <h3>Founder Lounge &amp; Studios</h3>
              <p>
                Workshops, investor office hours, and curated networking tables.
              </p>
              <span className="tbd-pill">Pass Tier TBD</span>
            </div>
          </div>
        </section>

        <section className="section-block" aria-labelledby="arrival-heading">
          <h2 id="arrival-heading" className="section-heading">
            Arrival &amp; Access
          </h2>
          <div className="logistics-cols">
            <div>
              <h3 style={{ margin: 0, fontSize: "18px" }}>Getting There</h3>
              <ul>
                <li>Nearest metro / rail hub and shuttle details will be listed here.</li>
                <li>Visitor parking zones and drop-off points: TBD.</li>
                <li>Outstation accommodation partner options: TBD.</li>
              </ul>
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: "18px" }}>On-Site Check-In</h3>
              <ul>
                <li>Valid student or government photo ID required at registration desks.</li>
                <li>Digital pass verification and physical badge pickup at the main gate.</li>
                <li>Accessibility ramps, elevator access, and help-desk locations: TBD.</li>
              </ul>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
