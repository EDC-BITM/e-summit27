/* eslint-disable @next/next/no-img-element */
import { registerFor } from "./register-link";

export function EventMap() {
  return (
    <>
      <section id="events" className="section" aria-labelledby="events-h">
        <div className="events-frame">
          <div className="title-row">
            <div>
              <p className="kicker">Programme</p>
              <h2 id="events-h">
                Events<span>.</span>
              </h2>
            </div>
            <div
              className="filters mono"
              role="group"
              aria-label="Filter events"
              hidden
            >
              <button data-show="all" aria-pressed="true">
                All
              </button>
              <button data-show="flagship" aria-pressed="false">
                Flagship
              </button>
              <button data-show="formal" aria-pressed="false">
                Formal
              </button>
              <button data-show="informal" aria-pressed="false">
                Informal
              </button>
            </div>
          </div>
          <div className="event-stage">
            <div
              className="campus-map"
              role="region"
              aria-label="BIT Mesra event map"
              hidden
            >
              <div className="map-bar">
                <div className="map-caption mono">
                  <span className="compass" aria-hidden="true">
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 20 20"
                      fill="#ff4c89"
                    >
                      <path d="M10 0L17 19 10 15 3 19Z" />
                      <path d="M10 0V15L3 19Z" fill="#ffc7db" />
                    </svg>
                  </span>{" "}
                  BIT Mesra
                </div>
                <span className="draft mono">Proposed venues</span>
              </div>
              <div className="map-view">
                <canvas
                  id="campus-map"
                  tabIndex={0}
                  role="img"
                  aria-label="Illustrated campus map. Select an event to highlight its venue. Use arrow keys to pan, plus and minus to zoom and Home to reset."
                ></canvas>
                <div
                  className="map-readout mono"
                  role="status"
                  aria-live="polite"
                ></div>
              </div>
              <div className="map-tools mono">
                <button className="material" aria-pressed="false">
                  <span className="material-ball"></span>Particles
                </button>
                <button
                  className="fit-map"
                  title="Show the entire campus"
                  aria-label="Show full campus"
                >
                  <svg
                    width="17"
                    height="17"
                    viewBox="0 0 20 20"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    aria-hidden="true"
                  >
                    <path d="M2 8V2H8M12 2H18V8M18 12V18H12M8 18H2V12" />
                    <circle cx="10" cy="10" r="2.5" />
                  </svg>
                  <span>Overview</span>
                </button>
                <div className="zoom-tools">
                  <button
                    type="button"
                    aria-label="Zoom out"
                    className="zoom-out"
                  >
                    −
                  </button>
                  <button type="button" aria-label="Zoom in" className="zoom-in">
                    +
                  </button>
                </div>
              </div>
              <div className="map-source">
                <a
                  href="https://www.bitmesra.ac.in/UploadedDocuments/admintender/files/Final%20Project%20brief%20and%20site%20for%20Faculty%20Tower.pdf#page=3"
                  target="_blank"
                  rel="noopener"
                >
                  BIT Mesra campus plan
                </a>{" "}
                ·{" "}
                <a
                  href="https://www.openstreetmap.org/copyright"
                  target="_blank"
                  rel="noopener"
                >
                  © OpenStreetMap contributors
                </a>
              </div>
            </div>
            <div className="event-list">
              <details data-kind="flagship" name="event" data-site="rd">
                <summary>
                  <span>Build-a-thon</span>
                  <small>Flagship</small>
                </summary>
                <div className="event-card">
                  <p>
                    Twenty teams get the same problem and 36 hours to build a
                    working product. Demo it live, show who would use it and defend
                    your market case. The top three teams win cash prizes.
                  </p>
                  <img
                    src="/summit/assets/lineup-0.webp"
                    width="820"
                    height="820"
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="event-foot">
                    <a
                      className="event-join mono"
                      href={registerFor("Build-a-thon")}
                      aria-label="Register for Build-a-thon"
                    >
                      Register <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </div>
              </details>
              <details data-kind="flagship" name="event" data-site="gp">
                <summary>
                  <span>Investor’s Summit</span>
                  <small>Flagship</small>
                </summary>
                <div className="event-card">
                  <p>
                    Pitch your startup to angel investors and venture capitalists.
                    Get direct feedback on your product, market and next steps.
                    Funding decisions rest with individual investors.
                  </p>
                  <img
                    src="/summit/assets/lineup-1.webp"
                    width="820"
                    height="820"
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="event-foot">
                    <a
                      className="event-join mono"
                      href={registerFor("Investor’s Summit")}
                      aria-label="Register for Investor’s Summit"
                    >
                      Register <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </div>
              </details>
              <details data-kind="formal" name="event" data-site="lh1">
                <summary>
                  <span>Intelligent Investor</span>
                  <small>Formal</small>
                </summary>
                <div className="event-card">
                  <p>
                    Run a virtual portfolio through changing market conditions. Read
                    the trends, choose your positions and decide when to change
                    course.
                  </p>
                  <img
                    src="/summit/assets/lineup-2.webp"
                    width="820"
                    height="820"
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="event-foot">
                    <a
                      className="event-join mono"
                      href={registerFor("Intelligent Investor")}
                      aria-label="Register for Intelligent Investor"
                    >
                      Register <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </div>
              </details>
              <details data-kind="formal" name="event" data-site="cat">
                <summary>
                  <span>B-Plan</span>
                  <small>Formal</small>
                </summary>
                <div className="event-card">
                  <p>
                    Turn a startup idea into a business plan with guidance from
                    industry mentors. Research your customers and show how your
                    venture can earn enough to grow.
                  </p>
                  <img
                    src="/summit/assets/lineup-3.webp"
                    width="820"
                    height="820"
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="event-foot">
                    <a
                      className="event-join mono"
                      href={registerFor("B-Plan")}
                      aria-label="Register for B-Plan"
                    >
                      Register <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </div>
              </details>
              <details data-kind="formal" name="event" data-site="lh3">
                <summary>
                  <span>Reverse Shark Tank</span>
                  <small>Formal</small>
                </summary>
                <div className="event-card">
                  <p>
                    Take the investor’s seat. Bid for stakes in real companies
                    using virtual capital as new economic scenarios unfold. The
                    final value of your portfolio decides the result.
                  </p>
                  <img
                    src="/summit/assets/lineup-4.webp"
                    width="820"
                    height="820"
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="event-foot">
                    <a
                      className="event-join mono"
                      href={registerFor("Reverse Shark Tank")}
                      aria-label="Register for Reverse Shark Tank"
                    >
                      Register <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </div>
              </details>
              <details data-kind="informal" name="event" data-site="main">
                <summary>
                  <span>UI/UX Arena</span>
                  <small>Informal</small>
                </summary>
                <div className="event-card">
                  <p>
                    Work through a design problem with GDG Ranchi. Map what a user
                    needs, prototype an interface and show how your design makes the
                    task easier.
                  </p>
                  <img
                    src="/summit/assets/lineup-5.webp"
                    width="820"
                    height="820"
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="event-foot">
                    <a
                      className="event-join mono"
                      href={registerFor("UI/UX Arena")}
                      aria-label="Register for UI/UX Arena"
                    >
                      Register <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </div>
              </details>
              <details data-kind="informal" name="event" data-site="sac">
                <summary>
                  <span>Ad Venture</span>
                  <small>Informal</small>
                </summary>
                <div className="event-card">
                  <p>
                    Give a brand its identity. Create a logo and tagline, then make
                    a video ad that brings the campaign to life.
                  </p>
                  <img
                    src="/summit/assets/lineup-6.webp"
                    width="820"
                    height="820"
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="event-foot">
                    <a
                      className="event-join mono"
                      href={registerFor("Ad Venture")}
                      aria-label="Register for Ad Venture"
                    >
                      Register <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </div>
              </details>
              <details data-kind="informal" name="event" data-site="lawn">
                <summary>
                  <span>IPL Auction</span>
                  <small>Informal</small>
                </summary>
                <div className="event-card">
                  <p>
                    Build a cricket squad from a player catalogue with a fixed
                    budget. Weigh a marquee signing against the points you could
                    earn by building a more balanced side.
                  </p>
                  <img
                    src="/summit/assets/lineup-7.webp"
                    width="820"
                    height="820"
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="event-foot">
                    <a
                      className="event-join mono"
                      href={registerFor("IPL Auction")}
                      aria-label="Register for IPL Auction"
                    >
                      Register <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                </div>
              </details>
            </div>
          </div>
        </div>
        <div className="events-exit" aria-hidden="true" />
      </section>
    </>
  );
}
