/* eslint-disable @next/next/no-img-element */
export function Concert() {
  return (
    <>
      <canvas aria-hidden="true" className="stage" data-stage=""></canvas>
      <div className="cinema">
        {" "}
        <section
          className="night"
          id="story"
          data-night=""
          aria-labelledby="about-title"
        >
          <div className="night__pin">
            <canvas
              className="night__gl"
              data-night-gl=""
              aria-hidden="true"
            ></canvas>
            <div className="story-intro wrap">
              <div className="about__col">
                <h2 id="about-title" className="sr-only">
                  About E-Summit
                </h2>
                <p className="lead" data-rise="">
                  E-Summit is BIT&nbsp;Mesra’s entrepreneurship festival: three
                  days in March for founders, investors, students and people
                  who work at start-ups.
                </p>
                <p className="stat" data-rise="">
                  <span className="stat__num">18,000+</span>
                  <span className="stat__cap">people at past editions</span>
                </p>
                <div className="night__who" data-beat="5.75 6.75">
                  <p className="body">
                    The Entrepreneurship Development Cell runs it on the BIT
                    Mesra campus in Ranchi.
                  </p>
                  <p className="acts">
                    <a className="link" href="#events">
                      Explore the events
                    </a>
                    <a className="link" href="#contact">
                      Partner with us
                    </a>
                  </p>
                </div>
              </div>
            </div>
            <figure className="night__photos">
              <div className="lull__still" aria-hidden="true">
                <img
                  src="/summit/assets/photos/ph-d0151-640.webp"
                  width="640"
                  height="427"
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
                <img
                  src="/summit/assets/photos/ph-d2346-640.webp"
                  width="640"
                  height="427"
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
                <img
                  src="/summit/assets/photos/ph-d1229-640.webp"
                  width="640"
                  height="427"
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <figcaption className="night__credit wrap" data-beat="0.3 5.5">
                <span>
                  E-Summit ’26 and Innovate-a-thon 3.0, photographed by the
                  Photographic Society, BIT&nbsp;Mesra
                </span>
                <span className="sr-only">
                  . Photographs on a big screen in front of a crowd: speakers on
                  stage, full auditoriums and the audience.
                </span>
              </figcaption>
            </figure>
            <div className="say">
              <p className="night__one" data-beat="7.5 8.4">
                It starts with one idea
              </p>
              <h2 className="say__title">The Economy of&nbsp;Ideas</h2>
              <p className="say__sub">
                <span data-beat="9.75 13">
                  At Investor’s Summit,{" "}
                  <a className="link" href="#events" data-programme="gp">
                    founders pitch to investors
                  </a>
                  .{" "}
                </span>
                <span data-beat="10.25 13">
                  In Reverse Shark Tank,{" "}
                  <a className="link" href="#events" data-programme="lh3">
                    you take the investor’s seat
                  </a>
                  .
                </span>
              </p>
            </div>
          </div>
        </section>
        <canvas aria-hidden="true" className="five" data-five=""></canvas>
        <section
          className="days"
          id="dates"
          data-days=""
          aria-labelledby="days-title"
        >
          <div className="days__pin wrap">
            <h2 id="days-title" className="sr-only">
              Three days
            </h2>
            <ol className="days__list">
              <li data-day="">
                <h3 className="days__name">Friday</h3>
                <p className="days__date">5 March</p>
                <p className="days__text">
                  The inauguration ceremony is at 5:30 PM in CAT Hall. The first
                  keynote follows at <span className="nw">6 PM.</span>
                </p>
              </li>
              <li data-day="">
                <h3 className="days__name">Saturday</h3>
                <p className="days__date">6 March</p>
                <p className="days__text">
                  The afternoon programme includes Ad Venture. The evening
                  keynote begins at 5:30 PM.
                </p>
              </li>
              <li data-day="">
                <h3 className="days__name">Sunday</h3>
                <p className="days__date">7 March</p>
                <p className="days__text">
                  B-Plan and Reverse Shark Tank open the last day. It closes
                  with the prizes from 5:30 PM.
                </p>
              </li>
            </ol>
            <p className="days__skip">
              <a className="link" href="#events">
                Skip to events
              </a>
            </p>
          </div>
        </section>
      </div>
    </>
  );
}
