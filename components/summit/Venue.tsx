export function Venue() {
  return (
    <>
      <section id="venue" className="section" aria-labelledby="venue-h">
        <div className="venue-info">
          <p className="kicker">Venue</p>
          <h2 id="venue-h">
            BIT Mesra<span>.</span>
          </h2>
          <p>
            Birla Institute of Technology
            <br />
            Mesra, Ranchi, Jharkhand 835215, India
          </p>
          <a
            className="outline"
            href="https://www.google.com/maps/search/?api=1&amp;query=Birla+Institute+of+Technology+Mesra+Ranchi+Jharkhand"
            target="_blank"
            rel="noopener noreferrer"
          >
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              strokeWidth="1.6"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path d="M20 10c0 5.25-8 12-8 12s-8-6.75-8-12a8 8 0 1 1 16 0Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            Open in Maps
          </a>
        </div>
      </section>
    </>
  );
}
