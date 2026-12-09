import type { CSSProperties } from "react";

type SpeakerGlow = CSSProperties & {
  "--gx": string;
  "--gy": string;
  "--gr": string;
  "--gt": string;
  "--gt2": string;
  "--gc1": string;
  "--gc2": string;
};

const speakers: {
  names: string;
  affiliation: string;
  view: number;
  glow: SpeakerGlow;
}[] = [
  {
    names: "Paritosh Anand · Ishan Sharma",
    affiliation: "Content Creators & Entrepreneurs",
    view: 0,
    glow: {
      "--gx": "80.2%",
      "--gy": "23.9%",
      "--gr": "22%",
      "--gt": "6.1s",
      "--gt2": "9.7s",
      "--gc1": "rgba(255,142,108,.50)",
      "--gc2": "rgba(212,56,38,.24)",
    },
  },
  {
    names: "V. Vaidyanathan · Amit Kumar",
    affiliation: "IDFC First Bank & Easebuzz",
    view: 1,
    glow: {
      "--gx": "70.5%",
      "--gy": "47.2%",
      "--gr": "14%",
      "--gt": "3.7s",
      "--gt2": "5.3s",
      "--gc1": "rgba(255,198,124,.62)",
      "--gc2": "rgba(226,118,40,.30)",
    },
  },
  {
    names: "Madhur Garg",
    affiliation: "Inc42 · 6+ Past Speakers",
    view: 2,
    glow: {
      "--gx": "48.0%",
      "--gy": "16.8%",
      "--gr": "20%",
      "--gt": "7.3s",
      "--gt2": "11.2s",
      "--gc1": "rgba(255,138,104,.52)",
      "--gc2": "rgba(208,54,36,.24)",
    },
  },
];

export default function Speakers() {
  return (
    <section className="sec" id="pathways" data-cam="2">
      <div className="sec-head" data-rv="fade">
        <span className="k">
          <b>02</b> — Past Speakers
        </span>
        <span className="rule" />
      </div>
      <div className="cards" id="cards">
        {speakers.map((speaker, index) => (
          <article
            className="card"
            data-rv="up"
            data-view={speaker.view}
            data-cursor
            key={speaker.names}
          >
            <div className="card-fr" data-frame>
              <span className="card-ar">
                <svg viewBox="0 0 14 14" fill="none">
                  <path
                    d="M3 11 11 3M5 3h6v6"
                    stroke="#dfe7e0"
                    strokeWidth="1.3"
                  />
                </svg>
              </span>
              <i
                className={`glow${index === 1 ? " glow--flame" : ""}`}
                style={speaker.glow}
              />
              <div className="card-lab">
                <b>{speaker.names}</b>
              </div>
            </div>
            <div className="card-meta">
              <span>{speaker.affiliation}</span>
              <span>0{index + 1} / 03</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
