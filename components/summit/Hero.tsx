/* eslint-disable @next/next/no-img-element */
export function Hero() {
  return (
    <>
      <div className="departure" id="home">
        <section id="hero" className="hero" aria-labelledby="summit">
          <div className="backdrop" aria-hidden="true">
            <canvas id="field"></canvas>
          </div>
          <canvas aria-hidden="true" id="optics"></canvas>
          <img
            className="intro-seal"
            aria-hidden="true"
            src="/summit/mark.svg"
            alt=""
            width="116"
            height="116"
          />
          <div className="byline mono" aria-hidden="true">
            EDC BIT Mesra presents
          </div>
          <button className="skip-intro mono" hidden>
            Skip intro{" "}
            <svg
              aria-hidden="true"
              viewBox="0 0 20 20"
              width="17"
              height="17"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            >
              <path d="M2 10h15m-6-6 6 6-6 6" />
            </svg>
          </button>
          <div className="hero-copy">
            <div className="meta mono">
              <time dateTime="2027-03-05">05 — 07 March 2027</time>
              <span className="separator" aria-hidden="true"></span>
              <span>Ranchi, India</span>
            </div>
            <h1 id="summit" aria-label="E-Summit ’27 · The Economy of Ideas">
              <img
                className="summit-art"
                src="/summit/assets/summit.webp"
                width="2048"
                height="646"
                alt="BIT Mesra’s E-Summit ’27 — The Economy of Ideas"
                fetchPriority="high"
                draggable="false"
              />
            </h1>
            <div className="hero-cta">
              <a
                href="/summit/assets/brochure.pdf"
                download="E-Summit-2027-Brochure.pdf"
                className="brochure mono"
                aria-label="Download E-Summit ’27 brochure (PDF)"
              >
                Download brochure
                <svg
                  viewBox="0 0 20 20"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.55"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M10 2v10m-4-4 4 4 4-4M3 12v4.8h14V12" />
                </svg>
              </a>
              <a className="brochure mono" href="#register">
                Register
                <svg
                  viewBox="0 0 20 20"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.55"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 15 15 5M7 5h8v8" />
                </svg>
              </a>
            </div>
          </div>
          <div className="campus-meta mono" aria-hidden="true">
            <span>BIT Mesra</span>Ranchi, Jharkhand &nbsp; / &nbsp;{" "}
            <time id="local-time"></time> IST
          </div>
          <div className="hero-tools mono">
            <a className="location" href="#venue">
              <svg
                aria-hidden="true"
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
                <circle cx="12" cy="10" r="2.8" />
              </svg>
              BIT Mesra
            </a>
            <a className="explore" href="#story">
              <span>Scroll to explore</span>
              <i aria-hidden="true"></i>
            </a>
            <button
              className="reveal"
              aria-label="Reveal BIT Mesra campus"
              aria-pressed="false"
            >
              <span className="reveal-caption">Hold to reveal</span>
              <span className="hold-icon" aria-hidden="true">
                <i></i>
              </span>
            </button>
          </div>
        </section>
      </div>
      <div id="continuum" aria-hidden="true"></div>
    </>
  );
}
