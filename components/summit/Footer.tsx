/* eslint-disable @next/next/no-img-element */
import { CursorLayers } from "@/components/summit/CursorLayers";
export function Footer() {
  return (
    <>
      <footer className="section" id="contact">
        <img
          className="contact-seal"
          src="/summit/mark.svg"
          width="144"
          height="144"
          alt=""
        />
        <p className="kicker">Contact EDC BIT Mesra</p>
        <a className="mail" href="mailto:edc-bitmesra@bitmesra.ac.in">
          edc-bitmesra@bitmesra.ac.in
        </a>
        <div
          className="summit-pages mono"
          role="navigation"
          aria-label="Summit pages"
        >
          <a href="/events">All events</a>
          <a href="/buildathon">Build-a-thon</a>
          <a href="/investor-summit">Investor’s Summit</a>
          <a href="/speakers">Speakers</a>
          <a href="/sponsors">Sponsors</a>
          <a href="/venue">Venue</a>
          <a href="/contact">Contact</a>
        </div>
        <div className="foot mono">
          <span>© 2027 EDC BIT Mesra</span>
          <div>
            <a
              href="https://www.instagram.com/edcbitmesra/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Instagram
            </a>
            <a
              href="https://www.linkedin.com/company/edcbitmesra/"
              target="_blank"
              rel="noopener noreferrer"
            >
              LinkedIn
            </a>
          </div>
          <a href="#home">Back to top</a>
        </div>
      </footer>
      <CursorLayers />
    </>
  );
}
