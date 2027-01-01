import { EdcBrand } from "@/components/layout/EdcBrand";
export function Masthead() {
  return (
    <>
      <a className="skip" href="#events">
        Skip to summit details
      </a>
      <header className="mast">
        <a href="#home" className="brand" aria-label="Entrepreneurship Development Cell, BIT Mesra, home">
          <EdcBrand />
        </a>
        <nav id="nav" aria-label="Primary navigation">
          <a href="#home">Home</a>
          <a href="/events" data-section="events">Events</a>
          <a href="/speakers" data-section="speakers">Speakers</a>
          <a href="/venue" data-section="venue">Venue</a>
          <a href="/contact" data-section="contact">Contact</a>
        </nav>
        <div className="header-ops">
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
