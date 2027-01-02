import { TransitionLink } from "@/components/TransitionProvider";
/* eslint-disable @next/next/no-img-element */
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
          <TransitionLink href="/events">All events</TransitionLink>
          <TransitionLink href="/buildathon">Build-a-thon</TransitionLink>
          <TransitionLink href="/investor-summit">Investor’s Summit</TransitionLink>
          <TransitionLink href="/speakers">Speakers</TransitionLink>
          <TransitionLink href="/sponsors">Sponsors</TransitionLink>
          <TransitionLink href="/venue">Venue</TransitionLink>
          <TransitionLink href="/contact">Contact</TransitionLink>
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
    </>
  );
}
