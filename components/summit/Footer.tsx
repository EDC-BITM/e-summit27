/* eslint-disable @next/next/no-img-element */
export function Footer() {
  return (
    <>
      <footer className="section" id="contact">
        <img
          className="contact-seal"
          src="/summit/mark.svg"
          width="144"
          height="144"
          alt=""
        />
        <p className="kicker">Contact EDC BIT Mesra</p>
        <a className="mail" href="mailto:edc-bitmesra@bitmesra.ac.in">
          edc-bitmesra@bitmesra.ac.in
        </a>
        <div
          className="summit-pages mono"
          role="navigation"
          aria-label="Summit pages"
        >
          <a href="/events">All events</a>
          <a href="/buildathon">Build-a-thon</a>
          <a href="/investor-summit">Investor’s Summit</a>
          <a href="/speakers">Speakers</a>
          <a href="/sponsors">Sponsors</a>
          <a href="/venue">Venue</a>
          <a href="/contact">Contact</a>
        </div>
        <div className="foot mono">
          <span>© 2027 EDC BIT Mesra</span>
          <div>
            <a
              href="https://www.instagram.com/edcbitmesra/"
              target="_blank"
              rel="noopener noreferrer"
            >
              Instagram
            </a>
            <a
              href="https://www.linkedin.com/company/edcbitmesra/"
              target="_blank"
              rel="noopener noreferrer"
            >
              LinkedIn
            </a>
          </div>
          <a href="#home">Back to top</a>
        </div>
      </footer>
      <svg
        width="0"
        height="0"
        className="optical-map"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <filter
            id="refract"
            x="0%"
            y="0%"
            width="100%"
            height="100%"
            colorInterpolationFilters="sRGB"
          >
            <feImage preserveAspectRatio="none" result="profile" />
            <feColorMatrix in="profile" type="matrix" result="flow" />
            <feGaussianBlur
              in="SourceGraphic"
              stdDeviation=".43"
              result="ink"
            />
            <feDisplacementMap
              in="ink"
              in2="flow"
              xChannelSelector="R"
              yChannelSelector="G"
              scale="112"
              result="warm"
            />
            <feDisplacementMap
              in="ink"
              in2="flow"
              xChannelSelector="R"
              yChannelSelector="G"
              scale="105"
              result="cool"
            />
            <feColorMatrix
              in="warm"
              values="1 0 0 0 0  0 .43 0 0 0  0 0 0 0 0  0 0 0 1 0"
              result="red"
            />
            <feColorMatrix
              in="cool"
              values="0 0 0 0 0  0 .57 0 0 0  0 0 1 0 0  0 0 0 1 0"
              result="blue"
            />
            <feComposite
              in="red"
              in2="blue"
              operator="arithmetic"
              k2="1"
              k3="1"
            />
          </filter>
        </defs>
      </svg>
      <div className="wake" aria-hidden="true"></div>
      <div className="reticle" aria-hidden="true"></div>
      <div className="point" aria-hidden="true"></div>
    </>
  );
}
