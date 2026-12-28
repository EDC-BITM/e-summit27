/* eslint-disable @next/next/no-img-element */
export function Masthead() {
  return (
    <>
      <a className="skip" href="#events">
        Skip to summit details
      </a>
      <header className="mast">
        <a href="#home" className="brand" aria-label="EDC BIT Mesra, home">
          <img
            src="/summit/mark.svg"
            width="48"
            height="48"
            alt=""
            fetchPriority="high"
            draggable="false"
          />
          <span>
            <strong>EDC</strong>
            <small>BIT MESRA</small>
          </span>
        </a>
        <nav id="nav" aria-label="Primary navigation">
          <a href="#story">About</a>
          <a href="#dates">Schedule</a>
          <a href="/events" data-section="events">Events</a>
          <a href="/speakers" data-section="speakers">Speakers</a>
          <a href="/venue" data-section="venue">Venue</a>
          <a href="/contact" data-section="contact">Contact</a>
        </nav>
        <div className="header-ops">
          <button
            className="sound"
            aria-pressed="false"
            aria-label="Ambient sound"
          >
            <span className="eq" aria-hidden="true">
              <i></i>
              <i></i>
              <i></i>
              <i></i>
              <i></i>
              <i></i>
              <i></i>
            </span>
            <span>
              Sound <span id="sound-label">off</span>
            </span>
          </button>

          <a className="register-link" href="#register">
            Register <span aria-hidden="true">↗</span>
          </a>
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
