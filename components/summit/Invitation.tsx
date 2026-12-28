/* eslint-disable @next/next/no-img-element */
export function Invitation() {
  return (
    <>
      <div className="cinema finale">
        {" "}
        <figure className="lull lull--3" data-lull="3">
          <div className="lull__pin">
            <div className="lull__still" aria-hidden="true">
              <img
                src="/summit/assets/photos/ph-d2383-640.webp"
                width="640"
                height="427"
                alt=""
                loading="lazy"
                decoding="async"
              />
              <img
                src="/summit/assets/photos/ph-d2385-640.webp"
                width="640"
                height="427"
                alt=""
                loading="lazy"
                decoding="async"
              />
              <img
                src="/summit/assets/photos/ph-d2300-640.webp"
                width="640"
                height="427"
                alt=""
                loading="lazy"
                decoding="async"
              />
            </div>
            <figcaption className="lull__say wrap" data-say="">
              <span>One seat is empty.</span> <span>It’s yours.</span>
            </figcaption>
          </div>
        </figure>
      </div>
      <section className="story" id="seats" aria-labelledby="invitation">
        <div className="story-pin">
          <canvas className="halo" aria-hidden="true"></canvas>
          <div className="invitation">
            <p className="kicker">
              BIT Mesra &nbsp; / &nbsp; 05 — 07 March 2027
            </p>
            <h2 id="invitation">
              Your turn<span>.</span>
            </h2>
            <label htmlFor="inscribe">Preview your name on the pass</label>
            <div className="name-slot">
              <input
                id="inscribe"
                type="text"
                placeholder="Enter your name"
                autoComplete="off"
                maxLength={80}
                spellCheck="false"
              />
              <i aria-hidden="true">✦</i>
            </div>
            <a className="register-link" href="#register">
              Go to registration <span aria-hidden="true">↘</span>
            </a>
          </div>
          <div className="badge-stage">
            <div className="suspension">
              <button
                type="button"
                className="credential"
                aria-pressed="false"
                aria-label="Flip the E-Summit pass preview"
              >
                <span className="credential-body">
                  <span className="foil recto">
                    <img
                      className="titanium"
                      loading="lazy"
                      decoding="async"
                      src="/summit/assets/token.webp"
                      alt=""
                    />
                    <img
                      className="pass-lockup"
                      src="/summit/assets/summit.webp"
                      alt="E-Summit ’27"
                    />
                    <span className="pass-info">
                      <small>Pass preview</small>
                      <b className="pass-name">Your name</b>
                    </span>
                    <i className="shine"></i>
                  </span>
                  <span className="foil verso">
                    <span className="pass-reverse">
                      <img
                        src="mark.svg#original"
                        width="88"
                        height="88"
                        alt=""
                        draggable="false"
                      />
                      <small>EDC BIT Mesra</small>
                      <strong>
                        05 — 07
                        <br />
                        March ’27
                      </strong>
                      <span>
                        BIT Mesra
                        <br />
                        Ranchi, Jharkhand
                      </span>
                      <small>Preview only · Not valid for entry</small>
                    </span>
                    <i className="shine"></i>
                  </span>
                </span>
              </button>
            </div>
            <span className="mono flip-tip">
              <span aria-hidden="true">↻</span> Tap to flip
            </span>
          </div>
        </div>
      </section>
    </>
  );
}
