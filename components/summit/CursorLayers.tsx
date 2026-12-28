// The elements public/summit/lens.js moves: refraction window, ring and point.
// Shared by the homepage footer and SiteCursor on the other routes.
export function CursorLayers() {
  return (
    <>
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
