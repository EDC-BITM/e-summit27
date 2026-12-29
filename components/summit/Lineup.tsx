/* eslint-disable @next/next/no-img-element */
export function Lineup() {
  return (
    <>
      <section
        hidden
        inert
        className="story"
        id="about"
        aria-labelledby="lineup-h"
      >
        <div className="gallery-rail">
          <div className="story-pin">
            <div className="programme-preview">
              <header>
                <h2 id="lineup-h">
                  Eight events<span>.</span> One weekend<span>.</span>
                </h2>
                <p className="fine-tip">
                  Hover to preview a challenge. Click to see it on campus.
                </p>
                <p className="touch-tip">
                  Tap an object to preview the challenge.
                </p>
              </header>
              <div
                className="lineup"
                role="group"
                aria-label="Preview an event"
              >
                <div className="shelf" aria-hidden="true">
                  <i></i>
                </div>
                <div className="follow-light" aria-hidden="true"></div>
                <button type="button" data-key="rd">
                  <img
                    src="/summit/assets/lineup-0.webp"
                    alt=""
                    decoding="async"
                    draggable="false"
                  />
                  <span>Build-a-thon</span>
                </button>
                <button type="button" data-key="gp">
                  <img
                    src="/summit/assets/lineup-1.webp"
                    alt=""
                    decoding="async"
                    draggable="false"
                  />
                  <span>Investor’s Summit</span>
                </button>
                <button type="button" data-key="lh1">
                  <img
                    src="/summit/assets/lineup-2.webp"
                    alt=""
                    decoding="async"
                    draggable="false"
                  />
                  <span>Intelligent Investor</span>
                </button>
                <button type="button" data-key="cat">
                  <img
                    src="/summit/assets/lineup-3.webp"
                    alt=""
                    decoding="async"
                    draggable="false"
                  />
                  <span>B-Plan</span>
                </button>
                <button type="button" data-key="lh3">
                  <img
                    src="/summit/assets/lineup-4.webp"
                    alt=""
                    decoding="async"
                    draggable="false"
                  />
                  <span>Reverse Shark Tank</span>
                </button>
                <button type="button" data-key="main">
                  <img
                    src="/summit/assets/lineup-5.webp"
                    alt=""
                    decoding="async"
                    draggable="false"
                  />
                  <span>UI/UX Arena</span>
                </button>
                <button type="button" data-key="sac">
                  <img
                    src="/summit/assets/lineup-6.webp"
                    alt=""
                    decoding="async"
                    draggable="false"
                  />
                  <span>Ad Venture</span>
                </button>
                <button type="button" data-key="lawn">
                  <img
                    src="/summit/assets/lineup-7.webp"
                    alt=""
                    decoding="async"
                    draggable="false"
                  />
                  <span>IPL Auction</span>
                </button>
              </div>
              <div className="playbill">
                <div aria-live="polite" aria-atomic="true">
                  <p className="venue-tag mono"></p>
                  <p className="challenge"></p>
                </div>
                <button type="button" className="find-event outline mono">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    width="18"
                    height="18"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                  >
                    <path d="M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 1 1 16 0Z" />
                    <circle cx="12" cy="10" r="2.8" />
                  </svg>
                  View on map
                </button>
              </div>
            </div>
            <a className="jump mono" href="#events">
              Summit details
            </a>
          </div>
        </div>
      </section>
    </>
  );
}
