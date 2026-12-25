// Turns the OpenStreetMap extract (area.json) into a stylised SVG base map of the BIT Mesra campus.
// Usage: node gen.mjs <area.json> <out.svg>
import fs from 'node:fs';

const [, , IN, OUT] = process.argv;
const data = JSON.parse(fs.readFileSync(IN, 'utf8'));
const els = data.elements;

// Frame: the campus boundary (way 425598192) plus a margin
const LAT0 = 23.4295, LAT1 = 23.4060, LON0 = 85.4295, LON1 = 85.4545;
const COS = Math.cos((23.417 * Math.PI) / 180);
const K = 1000 / ((LON1 - LON0) * COS); // svg units per degree of (lon * cos)
const W = 1000, H = Math.round((LAT0 - LAT1) * K);
const px = (lat, lon) => [((lon - LON0) * COS * K), ((LAT0 - lat) * K)];
const f = (n) => Math.round(n * 10) / 10;

const path = (geom, close) => {
  if (!geom || geom.length < 2) return '';
  return geom.map((g, i) => { const [x, y] = px(g.lat, g.lon); return `${i ? 'L' : 'M'}${f(x)} ${f(y)}`; }).join('') + (close ? 'Z' : '');
};

const centroid = (geom) => {
  let x = 0, y = 0;
  for (const g of geom) { const p = px(g.lat, g.lon); x += p[0]; y += p[1]; }
  return [f(x / geom.length), f(y / geom.length)];
};

// Venue and landmark ids keyed by OSM way id
const IDS = {
  317325970: 'gp-birla', 360852035: 'lh12', 326476719: 'upper-lawn', 326476751: 'lower-lawn',
  326477395: 'inner-canteen', 326477140: 'apni-rasoi', 360852043: 'transport', 360852039: 'lh34',
};

const layers = { campus: [], green: [], water: [], roads: { trunk: [], main: [], service: [], track: [] }, bldg: [] };
const centers = {};

for (const e of els) {
  const t = e.tags || {};
  if (e.type === 'way' && e.id === 425598192) { layers.campus.push(path(e.geometry, true)); continue; }
  if (e.type === 'relation' && t.natural === 'water') {
    const d = (e.members || []).filter((m) => m.geometry && m.role !== 'inner').map((m) => path(m.geometry, false)).join('');
    layers.water.push(`<path d="${d}"/>`); continue;
  }
  if (e.type !== 'way' || !e.geometry) continue;
  const id = IDS[e.id];
  if (id) centers[id] = { c: centroid(e.geometry), osm: e.id, name: t.name };
  if (t.natural === 'water') { layers.water.push(`<path d="${path(e.geometry, true)}"/>`); continue; }
  if (t.leisure === 'park' || t.landuse === 'recreation_ground' || t.leisure === 'pitch' || t.landuse === 'retail') {
    if (t.building) { /* handled as a building below */ } else {
      const cls = t.landuse === 'retail' ? 'm-plaza' : 'm-green';
      layers.green.push(`<path class="${cls}"${id ? ` id="m-${id}" data-place="${id}"` : ''} d="${path(e.geometry, true)}"/>`);
      continue;
    }
  }
  if (t.building) { layers.bldg.push(`<path${id ? ` id="m-${id}" data-place="${id}" class="is-venue"` : ''} d="${path(e.geometry, true)}"/>`); continue; }
  if (t.highway) {
    const h = t.highway;
    const k = h === 'trunk' ? 'trunk' : (h === 'residential' || h === 'unclassified' || h === 'living_street') ? 'main' : h === 'service' ? 'service' : 'track';
    layers.roads[k].push(path(e.geometry, false));
  }
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" data-w="${W}" data-h="${H}">
<!-- Base map data © OpenStreetMap contributors, ODbL. Stylised for E-Summit '27. -->
<g class="m-campus"><path d="${layers.campus.join('')}"/></g>
<g class="m-waters">${layers.water.join('')}</g>
<g class="m-greens">${layers.green.join('')}</g>
<g class="m-roads">
<path class="m-road m-road--track" d="${layers.roads.track.join('')}"/>
<path class="m-road m-road--service" d="${layers.roads.service.join('')}"/>
<path class="m-road m-road--main-case" d="${layers.roads.main.join('')}"/>
<path class="m-road m-road--main" d="${layers.roads.main.join('')}"/>
<path class="m-road m-road--trunk" d="${layers.roads.trunk.join('')}"/>
</g>
<g class="m-bldgs">${layers.bldg.join('')}</g>
</svg>`;

fs.writeFileSync(OUT, svg);
console.log(`wrote ${OUT}: ${W}x${H}, ${(svg.length / 1024).toFixed(1)} KB, ${layers.bldg.length} buildings`);
console.log(JSON.stringify(centers, null, 0));
