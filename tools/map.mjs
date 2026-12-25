// Two finished drawings of the campus from assets-src/campus.svg (OpenStreetMap, ODbL): one in
// shade, one lit. Roads outside the campus are drawn apart, so they can stay quiet, and the places
// we name go to src/js/campus-shapes.js, which campus.js lights one by one. Run: node tools/map.mjs
import fs from 'node:fs/promises';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');
let src = await fs.readFile(path.join(ROOT, 'assets-src', 'campus.svg'), 'utf8');

const read = (d) => d.split(/(?=M)/).filter(Boolean).map((q) => [...q.matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [+m[1], +m[2]]));
const write = (lines) => lines.map((q) => 'M' + q.map((p) => p.join(' ')).join('L')).join('');
const ground = read(src.match(/m-campus"><path d="([^"]*)"/)[1])[0];
const inside = ([x, y]) => ground.reduce((on, [bx, by], i) => { const [ax, ay] = ground.at(i - 1); return (ay > y) !== (by > y) && x < ((ax - bx) * (y - by)) / (ay - by) + bx ? !on : on; }, false);

// the turning circle between the lawns is a ring with no name: its roads meet in one point instead, and the lawns end straight
const HUB = [381.5, 637.9], atHub = (p, r = 8.4) => Math.hypot(p[0] - HUB[0], p[1] - HUB[1]) < r;
src = src.replace(/(id="m-(?:upper|lower)-lawn"[^>]* d=")([^"]*)"/g, (all, open, d) => `${open}${write(read(d).map((q) => q.filter((p) => !atHub(p, 11.4))))}Z"`);
src = src.replace(/<path class="(m-road m-road--(\w+)(?:-case)?)" d="([^"]*)"\/>/g, (all, cls, kind, d) => {
  if (cls.endsWith('-case')) return '';
  const on = [], out = [];
  for (const line of read(d)) {
    if (line.every(atHub)) continue;
    let run = null, was = null;
    for (let i = 1; i < line.length; i++) {
      const a = atHub(line[i - 1]) ? HUB : line[i - 1], b = atHub(line[i]) ? HUB : line[i], here = inside([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
      if (here !== was) (here ? on : out).push(run = [a]);
      run.push(b); was = here;
    }
  }
  return `<path class="${cls}" d="${write(on)}"/><path class="${cls} m-road--out" d="${write(out)}"/>`;
});
// the river's banks: every edge of the water except where one piece of it meets the next
const edges = new Map();
for (const [, d] of src.match(/<g class="m-waters">([\s\S]*?)<\/g>/)[1].matchAll(/d="([^"]*)"/g)) for (const q of read(d)) q.forEach((b, i) => { const a = q.at(i - 1), key = [a, b].map(String).sort().join(); edges.set(key, edges.has(key) ? null : [a, b]); });
src = src.replace('<g class="m-greens">', `<path class="m-bank" d="${write([...edges.values()].filter((e) => e && e.some(([x, y]) => x > -520 && x < 1120 && y > 100 && y < 1010)))}"/><g class="m-greens">`);

const SHOWN = ['gp-birla', 'lower-lawn', 'upper-lawn', 'lh12'];
const shapes = Object.fromEntries(SHOWN.map((id) => [id, src.match(new RegExp(`id="m-${id}"[^>]* d="([^"]*)"`))[1]]));
await fs.writeFile(path.join(ROOT, 'src', 'js', 'campus-shapes.js'), `// Written by tools/map.mjs: the outlines of the places the map names (OpenStreetMap, ODbL).\nexport default ${JSON.stringify(shapes, null, 2)};\n`);

const common = `path{vector-effect:non-scaling-stroke}.m-bank{fill:none}.m-road{fill:none;stroke-linecap:round;stroke-linejoin:round}`;
const style = {
  dim: `${common}.m-campus path{fill:#0f060a}.m-waters path{fill:#130a0f}.m-green,.m-plaza{fill:#120a0d}.m-road{stroke:#2a1c22;stroke-width:1}.m-road--track{stroke-width:.6}.m-road--main{stroke-width:1.5}.m-road--trunk{stroke-width:2.2}.m-road--out{stroke-opacity:.5}.m-bldgs path{fill:#22151b}`,
  lit: `${common}.m-campus path{fill:#5a1531}.m-waters path{fill:#2b0920}.m-bank{stroke:#8d3a63;stroke-width:1}.m-green,.m-plaza{fill:#6d1c3e}.m-road{stroke:#a8667f;stroke-width:1}.m-road--track{stroke:#8d4a65;stroke-width:.8}.m-road--main{stroke:#e9bccd;stroke-width:1.6}.m-road--trunk{stroke:#ffd6e5;stroke-width:2.4}.m-road--out{stroke-opacity:.3}.m-road--trunk.m-road--out{stroke-opacity:.45}.m-bldgs path,#m-upper-lawn,#m-lower-lawn{fill:#a33e6a}`,
};
for (const k of ['dim', 'lit']) {
  const out = src.replace(/<svg[^>]*>/, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-500 120 1600 870" width="1600" height="870"><style>${style[k]}</style>`);
  await fs.writeFile(path.join(ROOT, 'src', 'assets', 'map', `${k}.svg`), out);
}
