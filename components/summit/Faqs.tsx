import { registerLink } from "./register-link";

export function Faqs() {
  return (
    <>
      <section id="faqs" className="section" aria-labelledby="faqs-h">
        <div className="faq-head">
          <p className="kicker">Before you come</p>
          <h2 id="faqs-h">
            FAQs<span>.</span>
          </h2>
          <button
            type="button"
            className="mono"
            id="open-faq"
            aria-controls="faq-rows"
            hidden
          >
            Expand all
          </button>
        </div>
        <div className="questions">
          <div id="faq-rows">
            <details name="faq">
              <summary>
                <svg
                  className="glyph-guide"
                  aria-hidden="true"
                  viewBox="0 0 32 32"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.45"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path
                    pathLength="100"
                    d="M16 15a5 5 0 1 1 .01 0M6 27v-2c0-9 20-9 20 0v2M6 9c-4 0-5 6 0 7M6 19c-2 0-4 2-4 4M26 9c4 0 5 6 0 7M26 19c2 0 4 2 4 4"
                  />
                </svg>
                Who can attend?
              </summary>
              <p>
                Students, founders, developers, designers and investors are
                welcome. Come with an idea or sit in on a pitch and hear how
                investors weigh it up.
                <span className="answer-action">
                  <a href="#events">Explore the eight events</a>
                </span>
              </p>
            </details>
            <details name="faq">
              <summary>
                <svg
                  className="glyph-guide"
                  aria-hidden="true"
                  viewBox="0 0 32 32"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.45"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path
                    pathLength="100"
                    d="M3 7h26v6c-4 0-4 6 0 6v6H3v-6c4 0 4-6 0-6ZM21 8v2m0 3v2m0 3v2m0 3v2M10 16l3 3 5-6"
                  />
                </svg>
                How do I register?
              </summary>
              <p>
                Email EDC with your name, college and the events that interest
                you. Wait for the team to confirm your place before booking
                travel.
                <span className="answer-action">
                  <a href={registerLink}>Email my request</a>
                </span>
              </p>
            </details>
            <details name="faq">
              <summary>
                <svg
                  className="glyph-guide"
                  aria-hidden="true"
                  viewBox="0 0 32 32"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.45"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path
                    pathLength="100"
                    d="M5 6h22v21H5ZM10 3v6m12-6v6M5 12h22M10 17h2m3 0h2m3 0h2M10 22h2m3 0h2"
                  />
                </svg>
                When is the summit?
              </summary>
              <p>
                Join us at BIT Mesra from 5 to 7 March 2027. The{" "}
                <a
                  href="/summit/assets/brochure.pdf"
                  target="_blank"
                  rel="noopener"
                >
                  brochure
                </a>{" "}
                covers the programme. Follow{" "}
                <a
                  href="https://www.instagram.com/edcbitmesra/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  @edcbitmesra
                </a>{" "}
                for session times and rooms.
                <span className="answer-action">
                  <a
                    href="/summit/assets/summit.ics"
                    download="E-Summit-2027.ics"
                  >
                    Add the dates to my calendar
                  </a>
                </span>
              </p>
            </details>
            <details name="faq">
              <summary>
                <svg
                  className="glyph-guide"
                  aria-hidden="true"
                  viewBox="0 0 32 32"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.45"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path
                    pathLength="100"
                    d="M16 29S6 19 6 13a10 10 0 1 1 20 0c0 6-10 16-10 16ZM16 17a4 4 0 1 1 .01 0"
                  />
                </svg>
                Where do I go on campus?
              </summary>
              <p>
                Choose an event on the campus map to see its proposed venue. For
                example, select Investor’s Summit to locate GP Birla Auditorium.
                Rooms may change before the summit.
                <span className="answer-action">
                  <button type="button" id="find-birla">
                    Show GP Birla on the map
                  </button>
                </span>
              </p>
            </details>
            <details name="faq">
              <summary>
                <svg
                  className="glyph-guide"
                  aria-hidden="true"
                  viewBox="0 0 32 32"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.45"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path
                    pathLength="100"
                    d="M3 13l9-8 14 15a3 3 0 0 1-4 4l-6-6m5 5c0 3-3 4-5 2l-5-5m5 5c-1 3-3 3-5 1L3 18v-5ZM16 9l3-3h3l7 7v4l-3 3M20 11l-6 5c-3 2-6-1-4-3l5-5"
                  />
                </svg>
                Can my company partner with E-Summit?
              </summary>
              <p>
                Tell the organising team about your company and how you’d like
                to work with student founders.
                <span className="answer-action">
                  <a href="mailto:edc-bitmesra@bitmesra.ac.in?subject=E-Summit%202027%20partnership">
                    Contact the team
                  </a>
                </span>
              </p>
            </details>
          </div>
        </div>
      </section>
    </>
  );
}
