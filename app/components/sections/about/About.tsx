export default function About() {
  return (
    <section className="sec" id="gate" data-cam="1">
      <div className="sec-head" data-rv="fade">
        <span className="k">
          <b>01</b> — About E-Summit
        </span>
        <span className="rule" />
      </div>
      <div className="gate-grid">
        <h2 className="display h-sec" data-rv="up">
          Why you should attend E-Summit&apos;26.
        </h2>
        <div className="gate-copy">
          <p className="lead" data-rv="up">
            E-Summit is BIT Mesra’s flagship entrepreneurship festival,
            organised by EDC. It brings together bold dreamers, aspiring
            entrepreneurs, industry experts, investors, mentors and innovators
            from across India.
          </p>
          <p className="body" data-rv="up">
            Whether you’re an aspiring founder, tech-enthusiast, designer,
            investor or simply curious, E-Summit&apos;26 offers something for
            everyone. Explore emerging opportunities, expand your network, and
            discover innovative solutions that turn insight into real-world
            impact.
          </p>
          <a className="arrowlink" href="#lessons" data-rv="fade" data-cursor>
            <span>Explore the schedule</span>
            <span className="ar">
              <svg viewBox="0 0 14 14" fill="none">
                <path
                  d="M3 11 11 3M5 3h6v6"
                  stroke="#dfe7e0"
                  strokeWidth="1.3"
                />
              </svg>
            </span>
          </a>
        </div>
      </div>
      <div className="gate-stats" data-rv="up">
        <div>
          <b>03</b>
          <span>Days · Feb 13–15</span>
        </div>
        <div>
          <b>6+</b>
          <span>Past Speakers</span>
        </div>
        <div>
          <b>14</b>
          <span>Scheduled Sessions</span>
        </div>
        <div>
          <b>1–4</b>
          <span>Team Members</span>
        </div>
      </div>
    </section>
  );
}
