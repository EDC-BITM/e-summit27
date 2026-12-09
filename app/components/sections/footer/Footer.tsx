import Image from "next/image";

export default function Footer() {
  return (
    <footer className="foot" data-cam="5">
      <div className="foot-grid">
        <div className="foot-brand">
          <Image
            src="/secret-pathways-assets/generated/edc-globe-logo.webp"
            alt=""
            width={54}
            height={54}
            aria-hidden="true"
          />
          <p>
            E-Summit 2026 — BIT Mesra&apos;s premier entrepreneurship festival,
            organized by the Entrepreneurship Development Cell (EDC). Imagine.
            Create. Evolve.
          </p>
        </div>
        <div>
          <h4>Sections</h4>
          <ul>
            <li>
              <a href="#gate" data-cursor>
                About
              </a>
            </li>
            <li>
              <a href="#pathways" data-cursor>
                Speakers
              </a>
            </li>
            <li>
              <a href="#lessons" data-cursor>
                Events
              </a>
            </li>
            <li>
              <a href="#eternity" data-cursor>
                Venue
              </a>
            </li>
          </ul>
        </div>
        <div>
          <h4>Highlights</h4>
          <ul>
            <li>
              <a href="#lessons" data-cursor>
                Investor’s Summit
              </a>
            </li>
            <li>
              <a href="#lessons" data-cursor>
                B-Plan
              </a>
            </li>
            <li>
              <a href="#lessons" data-cursor>
                Reverse Shark Tank
              </a>
            </li>
            <li>
              <a href="#lessons" data-cursor>
                UI/UX Arena
              </a>
            </li>
          </ul>
        </div>
        <div>
          <h4>Official</h4>
          <ul>
            <li>
              <a
                href="https://www.esummit.edcbitmesra.in/"
                target="_blank"
                rel="noopener"
                data-cursor
              >
                esummit.edcbitmesra.in
              </a>
            </li>
            <li>
              <a
                href="https://www.esummit.edcbitmesra.in/"
                target="_blank"
                rel="noopener"
                data-cursor
              >
                Sponsorship 2026
              </a>
            </li>
            <li>
              <a
                href="https://www.esummit.edcbitmesra.in/"
                target="_blank"
                rel="noopener"
                data-cursor
              >
                Contact EDC
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="foot-base">
        <span>© 2025–2026 EDC, BIT Mesra</span>
        <span>Designed by Team EDC · BIT Mesra</span>
      </div>
    </footer>
  );
}
