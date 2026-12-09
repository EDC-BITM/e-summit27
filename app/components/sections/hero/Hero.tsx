import Image from "next/image";

export default function Hero() {
  return (
    <>
      <canvas id="gl" aria-hidden="true" />
      <div id="vignette" />
      <div id="grain" />
      <div className="cur-dot" id="cursor" />

      <div id="pre">
        <div className="pre-in">
          <div className="pre-mark">
            <Image
              src="/secret-pathways-assets/generated/edc-globe-logo.webp"
              alt=""
              width={44}
              height={44}
              aria-hidden="true"
            />
          </div>
          <div className="pre-bar">
            <i id="pre-fill" />
          </div>
          <div className="pre-meta">
            <span>Preparing E-Summit &apos;26</span>
            <b>
              <span id="pre-pct">0</span>%
            </b>
          </div>
        </div>
      </div>

      <header className="nav" id="nav">
        <a className="brand" href="#top" data-cursor>
          <Image
            src="/secret-pathways-assets/generated/edc-globe-logo.webp"
            alt=""
            width={34}
            height={34}
            aria-hidden="true"
          />
          <span className="brand-tx">
            <b>E-SUMMIT&apos;26</b>
            <i>EDC BIT MESRA</i>
          </span>
        </a>
        <nav className="nav-links" id="navlinks">
          <a className="nav-link" href="#gate" data-cursor>
            <span>About</span>
          </a>
          <a className="nav-link" href="#pathways" data-cursor>
            <span>Speakers</span>
          </a>
          <a className="nav-link" href="#lessons" data-cursor>
            <span>Events</span>
          </a>
          <a className="nav-link" href="#eternity" data-cursor>
            <span>Venue</span>
          </a>
        </nav>
        <button className="nav-burger" aria-label="Menu" data-cursor>
          <i />
          <i />
        </button>
      </header>

      <section className="hero" id="hero" data-cam="0">
        <div className="hero-top">
          <div className="eyebrow" data-rv="fade">
            <span className="dot" />
            13 – 15 February 2026 · EDC BIT Mesra
          </div>
          <h1 className="display h-hero">
            <span className="mask-line">
              <span>Fuel your</span>
            </span>
            <span className="mask-line">
              <span>startup</span>
            </span>
            <span className="mask-line">
              <span>journey.</span>
            </span>
          </h1>
          <p className="hero-sub body" data-rv="up">
            E-Summit 2026 — BIT Mesra&apos;s premier entrepreneurship festival by
            EDC.
          </p>
        </div>

        <div className="hero-spacer" />

        <div className="hero-foot">
          <div className="hero-cue" data-rv="fade">
            <span>Scroll to explore</span>
            <span className="track">
              <i />
            </span>
          </div>
          <div className="chapters" id="chips">
            <div className="chip" data-chip="0" data-rv="up" data-cursor>
              <span className="num">01</span>
              <span className="tx">
                <b>About</b>
                <p>BIT Mesra’s flagship entrepreneurship festival, organised by EDC.</p>
              </span>
            </div>
            <div className="chip" data-chip="1" data-rv="up" data-cursor>
              <span className="num">02</span>
              <span className="tx">
                <b>Speakers</b>
                <p>
                  Industry experts, founders, creators, and investors from
                  across India.
                </p>
              </span>
            </div>
            <div className="chip" data-chip="2" data-rv="up" data-cursor>
              <span className="num">03</span>
              <span className="tx">
                <b>Events</b>
                <p>
                  Three days of keynotes, pitches, workshops, and competitions.
                </p>
              </span>
            </div>
            <div className="chip" data-chip="3" data-rv="up" data-cursor>
              <span className="num">04</span>
              <span className="tx">
                <b>Venue</b>
                <p>
                  BIT Mesra campus — CAT Hall, Seminar Hall 1, and GP Birla
                  Auditorium.
                </p>
              </span>
            </div>
          </div>
        </div>

        <div className="word-fb" aria-hidden="true">
          <Image
            src="/secret-pathways-assets/generated/esummit-logo.webp"
            alt="BIT Mesra's ESUMMIT'26 — Imagine. Create. Evolve."
            width={1320}
            height={400}
          />
        </div>
      </section>
    </>
  );
}
