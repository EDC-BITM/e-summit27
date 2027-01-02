import { TransitionLink } from "@/components/TransitionProvider";
import { EdcBrand } from "@/components/layout/EdcBrand";
import { FlagshipMenu } from "./FlagshipMenu";

export function Masthead() {
  return (
    <>
      <a className="skip" href="#events">
        Skip to summit details
      </a>
      <header className="mast">
        <a href="#home" className="brand" aria-label="EDC BIT Mesra, Entrepreneurship Development Cell, home">
          <EdcBrand />
        </a>
        <nav id="nav" aria-label="Primary navigation">
          <a href="#home">Home</a>
          <TransitionLink href="/events" data-section="events">Events</TransitionLink>
          <TransitionLink href="/speakers" data-section="speakers">Speakers</TransitionLink>
          <TransitionLink href="/venue" data-section="venue">Venue</TransitionLink>
          <TransitionLink href="/sponsors" data-section="sponsors">Sponsors</TransitionLink>
          <TransitionLink href="/contact" data-section="contact">Contact</TransitionLink>
        </nav>
        <div className="header-ops">
          <FlagshipMenu />
          <button
            className="menu"
            aria-controls="nav"
            aria-expanded="false"
            aria-label="Open menu"
          >
            <span></span>
            <span></span>
          </button>
        </div>
      </header>
    </>
  );
}
