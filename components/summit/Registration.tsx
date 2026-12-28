export function Registration() {
  return (
    <>
      <section id="register" aria-labelledby="register-h">
        <div className="join-copy">
          <p className="kicker">EDC BIT Mesra &nbsp; / &nbsp; March 2027</p>
          <h2 id="register-h">
            Register<span>.</span>
          </h2>
          <p>
            Choose your events and preview your pass. Wait for confirmation
            from EDC before booking travel.
          </p>
          <div className="proof" aria-hidden="true">
            <div className="admit">
              <div className="admit-main">
                <div className="ticket-top mono">
                  <b>E-Summit ’27</b> Request preview
                </div>
                <strong id="print-name">Your name</strong>
                <span id="print-org">College or organisation</span>
                <svg
                  viewBox="0 0 480 127"
                  width="480"
                  height="127"
                  fill="none"
                  className="engraving"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <defs>
                    <pattern
                      id="metal"
                      width="3"
                      height="4"
                      patternUnits="userSpaceOnUse"
                    >
                      <path d="M0 0v4" strokeWidth="1" />
                    </pattern>
                    <pattern
                      id="cut"
                      width="4"
                      height="6"
                      patternUnits="userSpaceOnUse"
                    >
                      <path d="m-1 1 6-2m-6 5 6-2m-6 5 6-2" strokeWidth=".8" />
                    </pattern>
                  </defs>
                  <path
                    d="M0 127V74l102-29 55 5V22Q261-3 353 19l127 39v69Z"
                    fill="url(#metal)"
                  />
                  <path
                    d="M0 123V95l70-26 83 1V64l73-9 69 1 73 5 65 15 47 16v35Z"
                    fill="currentColor"
                  />
                  <path
                    d="M0 91 74 62l83 2 70-9 68 1 74 4 67 14 44 17M157 18l71-9 67 1 64 10 121 36"
                    strokeWidth="4"
                  />
                  <g stroke="#ffb1c1" strokeWidth="5">
                    <path d="M4 93 67 96 6 119M7 119l61-55m0 0v63m3-61 79 39H72l79-39v60m8-60 61 34h-61l63-43v68m8-67 61 42h-61l61-42v69m8-69 66 46h-67l67-42v65m9-60 56 43-56-2 56-31v50m7-47 41 35-41 1 41-20" />
                  </g>
                  <path
                    d="M155 20v108m71-118v104m69-103v115m67-103v104m70-78v78"
                    strokeWidth="4"
                  />
                  <path
                    d="M80 127V81h101v46m35 0v-25h82v25M145 68v-7l86-11 67 1 77 8 105 24v10L370 67 296 61H230l-72 8Z"
                    fill="url(#cut)"
                    strokeWidth="2"
                  />
                  <path
                    d="M205 113v-7h99v7M255 112v15"
                    stroke="#ffb1c1"
                    strokeWidth="2.5"
                  />
                  <text
                    x="122"
                    y="103"
                    fontSize="12"
                    textAnchor="middle"
                    fill="#ffc4c8"
                    stroke="none"
                    fontFamily="DM,monospace"
                  >
                    GP BIRLA
                  </text>
                </svg>
                <div className="admit-base mono">
                  <span>BIT Mesra · Ranchi</span>
                  <span id="print-events">05 — 07 Mar</span>
                </div>
              </div>
              <div className="admit-stub">
                <span className="mono">MAR</span>
                <b>
                  05
                  <br />
                  06
                  <br />
                  07
                </b>
                <i></i>
              </div>
            </div>
          </div>
          <a className="organiser" href="mailto:edc-bitmesra@bitmesra.ac.in">
            edc-bitmesra@bitmesra.ac.in
          </a>
        </div>
        <form id="request" hidden>
          <div id="entry-form">
            <div className="paper-head">
              <h3>Your details</h3>
              <span className="punches mono">
                <span id="filled">0 of 3 complete</span>
                <i></i>
                <i></i>
                <i></i>
              </span>
            </div>
            <label>
              Full name
              <input
                type="text"
                name="fullName"
                autoComplete="name"
                maxLength={80}
                required
                pattern=".*\S.*"
              />
            </label>
            <label>
              Email
              <input
                type="email"
                name="email"
                autoComplete="email"
                maxLength={120}
                required
              />
            </label>
            <label>
              College or organisation
              <input
                type="text"
                name="organisation"
                autoComplete="organization"
                maxLength={120}
                required
                pattern=".*\S.*"
              />
            </label>
            <label>
              Phone <small>(optional)</small>
              <input
                type="tel"
                name="phone"
                autoComplete="tel"
                maxLength={25}
              />
            </label>
            <fieldset className="wide">
              <legend>
                My events <small>(optional)</small>
              </legend>
              <div id="choices"></div>
            </fieldset>
            <label className="wide">
              Message <small>(optional)</small>
              <textarea
                name="message"
                rows={2}
                maxLength={400}
                placeholder="Anything you’d like to ask the team?"
              ></textarea>
            </label>
            <div className="wide submit-row">
              <button type="submit" className="prepare" value="review">
                Review request
              </button>
              <span className="reply">You’ll send it from your email app.</span>
            </div>
          </div>
          <div id="proofread" hidden>
            <div className="paper-head">
              <h3 tabIndex={-1}>Review request</h3>
              <button type="button" id="revise">
                Edit details
              </button>
            </div>
            <div className="recipient">
              To &nbsp; edc-bitmesra@bitmesra.ac.in
            </div>
            <pre id="draft"></pre>
            <div className="submit-row">
              <button type="submit" className="prepare" value="email">
                Open email app
              </button>
              <button type="submit" className="copy-draft" value="copy">
                Copy request
              </button>
            </div>
          </div>
          <div className="wide reply">
            <p id="request-status" role="status">
              This page only prepares a draft. It doesn’t send or store your
              details.
            </p>
            <textarea
              aria-label="Copy your registration request"
              readOnly
              rows={5}
              hidden
            ></textarea>
          </div>
        </form>
      </section>
    </>
  );
}
