/* eslint-disable @next/next/no-img-element */
// One-colour versions of the logos in public/assets/sponsors.
const sponsors = [
  ["bmw-motorrad", "BMW Motorrad"],
  ["coinbase", "Coinbase"],
  ["starbucks", "Starbucks"],
  ["puma", "Puma"],
  ["nikon", "Nikon"],
  ["pizza-hut", "Pizza Hut"],
  ["mahindra", "Mahindra"],
  ["times-of-india", "The Times of India"],
  ["nissan", "Nissan"],
  ["subway", "Subway"],
  ["ongc", "ONGC"],
  ["rapido", "Rapido"],
  ["angelone", "AngelOne"],
  ["geeksforgeeks", "GeeksforGeeks"],
  ["inc42", "Inc42"],
  ["bigfm", "92.7 BIG FM"],
  ["beardo", "Beardo"],
  ["unstop", "Unstop"],
  ["uco-bank", "UCO Bank"],
  ["blogadda", "BlogAdda"],
  ["plum", "Plum BodyLovin’"],
  ["groove-nexus", "Groove Nexus"],
  ["winkies", "Winkies"],
  ["ocean", "O’cean Beverages"],
];

export function Sponsors() {
  return (
    <section id="sponsors" className="section" aria-labelledby="sponsors-h">
      <div className="title-row">
        <div>
          <p className="kicker">From previous editions</p>
          <h2 id="sponsors-h">
            Past sponsors<span>.</span>
          </h2>
        </div>
        <a
          className="outline more"
          href="mailto:edc-bitmesra@bitmesra.ac.in?subject=E-Summit%202027%20partnership"
        >
          Become a sponsor
        </a>
      </div>
      <ul className="sponsor-wall">
        {sponsors.map(([file, name]) => (
          <li key={file}>
            <img
              src={`/summit/assets/sponsors/${file}.webp`}
              width="400"
              height="200"
              alt={name}
              loading="lazy"
              decoding="async"
              draggable="false"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
