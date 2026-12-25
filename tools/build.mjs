// Static build: HTML partials + one stylesheet + bundled ES modules -> dist/
// Run: node tools/build.mjs   (add --watch to rebuild on change)
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import * as esbuild from 'esbuild';
import { header, footer, head, headLost, stonesRow, flagshipList, otherList, timetable, partners, DATA } from './partials.mjs';
import { jsonLd, robots, sitemap, llms, llmsFull, eventPage } from './seo.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'src');
const outArg = process.argv.indexOf('--out');
const DIST = outArg > -1 ? path.resolve(ROOT, process.argv[outArg + 1]) : path.join(ROOT, 'dist');
const watch = process.argv.includes('--watch'), plain = process.argv.includes('--plain');      // --plain: readable scripts, for a profiler

/* ---------- assets: a folder's address carries a mark of what is in it, so a browser may keep it for a year and still never show an old one ---------- */
// img/ and share/ stay where they are: other sites and search engines link to them
const PLAIN = ['img', 'share'], named = {};
async function filesIn(dir) { const out = []; for (const e of (await fs.readdir(dir, { withFileTypes: true })).sort((a, b) => (a.name < b.name ? -1 : 1))) { const p = path.join(dir, e.name); if (e.isDirectory()) out.push(...await filesIn(p)); else out.push(p); } return out; }
async function assets() {
  const from = path.join(SRC, 'assets');
  await Promise.all((await fs.readdir(from)).map(async (n) => {
    const dir = path.join(from, n), files = await filesIn(dir), h = crypto.createHash('sha256'), bytes = await Promise.all(files.map((f) => fs.readFile(f)));
    files.forEach((f, i) => h.update(path.relative(dir, f).replaceAll('\\', '/')).update(bytes[i]));
    named[n] = PLAIN.includes(n) ? n : `${n}-${h.digest('hex').slice(0, 8)}`;
    await Promise.all(files.map(async (f, i) => { const to = path.join(DIST, 'assets', named[n], path.relative(dir, f)); await fs.mkdir(path.dirname(to), { recursive: true }); await fs.writeFile(to, bytes[i]); }));
  }));
}
// /assets/film/ in the source is /assets/film-1a2b3c4d/ on the page
const addressed = (s) => s.replace(/\/assets\/([\w-]+)\//g, (all, n) => (named[n] ? `/assets/${named[n]}/` : all));

// every button carries a second copy of its words on the piece behind the slice (css/site.css, controls). Read aloud, copied or searched, it is not there
const sliced = (h) => h.replace(/(<(a|button) class="btn(?![^"]*\bmotion\b)[^>]*>)([\s\S]*?)(<\/\2>)/g, (_, a, tag, body, z) => `${a}${body}<i aria-hidden="true" data-t="${body.replace(/<span class="sr-only">[^<]*<\/span>/g, '').replace(/<[^>]+>/g, '').trim()}"></i>${z}`);

async function html(style, code) {
  let src = await fs.readFile(path.join(SRC, 'index.html'), 'utf8');
  const meta = JSON.parse(src.match(/<!--\s*@page\s+(\{.*?\})\s*-->/s)[1]);
  const parts = { header, footer, stones: stonesRow, flagships: flagshipList, others: otherList, timetable, partners };
  // the day the page's words last changed, not the day of the build
  const files = await Promise.all(['index.html', 'js/data.js'].map((f) => fs.stat(path.join(SRC, f))));
  const modified = new Date(Math.max(...files.map((f) => f.mtimeMs))).toISOString().slice(0, 10);
  const facts = { ...meta, html: src, modified }; parts.ld = () => jsonLd(facts); const put = (n, s) => fs.writeFile(path.join(DIST, n), addressed(s));
  src = src.replace(/<!--\s*@page\s+\{.*?\}\s*-->/s, () => head({ ...meta, style, code })).replace(/<!-- @(\w+) -->/g, (_, k) => parts[k]()).replace('/js/home.js', code.home);
  await Promise.all([
    put('index.html', sliced(src)),
    put('robots.txt', robots()),
    put('sitemap.xml', sitemap(modified)),
    put('llms.txt', llms(facts)),
    put('llms-full.txt', llmsFull({ ...facts, page: src })),
    fs.readFile(path.join(SRC, '404.html'), 'utf8').then((h) => put('404.html', sliced(h.replace('<!-- @head -->', headLost)))),
    ...DATA.EVENTS.map((e) => put(`${e.id}.html`, eventPage(e))),
    fs.copyFile(path.join(SRC, 'favicon.ico'), path.join(DIST, 'favicon.ico')),
  ]);
}

// the page carries its styles with it; the file is there for the page that says a page is missing
async function css() {
  const out = (await Promise.all(['site.css', 'ux.css'].map((n) => fs.readFile(path.join(SRC, 'css', n), 'utf8').catch(() => '')))).join('\n');
  const r = await esbuild.transform(addressed(out), { loader: 'css', minify: true, target: ['chrome110', 'safari16', 'firefox115'] });
  await fs.mkdir(path.join(DIST, 'css'), { recursive: true });
  await fs.writeFile(path.join(DIST, 'css', 'site.css'), r.code);
  return r.code.trim();
}

async function js() {
  const r = await esbuild.build({
    entryPoints: [path.join(SRC, 'js', 'home.js')],
    bundle: true, splitting: true, format: 'esm', minify: !plain, sourcemap: false, metafile: true,
    outdir: path.join(DIST, 'js'), target: ['chrome110', 'safari16.4', 'firefox115'],
    entryNames: '[name]-[hash]', chunkNames: 'chunks/[name]-[hash]', legalComments: 'none',
    plugins: [{ name: 'addresses', setup(b) { b.onLoad({ filter: /[\\/]src[\\/]js[\\/].*\.js$/ }, async ({ path: p }) => ({ contents: addressed(await fs.readFile(p, 'utf8')), loader: 'js' })); } }],
  });
  // which files the page needs at once, and which only if it draws: named in the head, so nobody waits to find out
  const out = Object.entries(r.metafile.outputs), url = (p) => '/' + path.relative(DIST, path.resolve(p)).replaceAll('\\', '/'), made = (n) => out.find(([, o]) => o.entryPoint?.replaceAll('\\', '/').endsWith(n))[0];
  const all = (p, seen = new Set()) => { if (!seen.has(p)) { seen.add(p); for (const i of r.metafile.outputs[p].imports) if (i.kind === 'import-statement') all(i.path, seen); } return [...seen]; };
  const now = all(made('js/home.js')), draw = all(made('gl/stage.js')).filter((p) => !now.includes(p));
  return { home: url(now[0]), now: now.map(url), draw: draw.map(url) };
}

async function build() {
  const t = Date.now();
  await fs.rm(DIST, { recursive: true, force: true });
  await fs.mkdir(DIST, { recursive: true });
  await assets();
  await html(...await Promise.all([css(), js()]));
  // the marked folders may be kept for good. A page that was open while a new version went up still asks for the folder by its old mark, and gets the file from the new one
  const host = JSON.parse(await fs.readFile(path.join(ROOT, 'vercel.json'), 'utf8')), marked = Object.entries(named).filter(([n, to]) => n !== to).sort();
  // these are for a host that builds from the repository. dist/ is already built, and names its folders exactly
  for (const k of ['framework', 'buildCommand', 'outputDirectory']) delete host[k];
  host.headers = host.headers.filter((h) => !h.source.includes('[0-9a-f]{8}'));
  host.headers.unshift({ source: `/assets/(${marked.map(([, to]) => to).join('|')})/(.*)`, headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] });
  host.rewrites = marked.flatMap(([n, to]) => [`/assets/${n}/:file*`, `/assets/${n}-:old([0-9a-f]+)/:file*`].map((source) => ({ source, destination: `/assets/${to}/:file*` })));
  await fs.writeFile(path.join(DIST, 'vercel.json'), JSON.stringify(host, null, 2));
  console.log(`built in ${Date.now() - t}ms`);
}

await build();
if (watch) {
  let timer, busy = Promise.resolve();
  const { watch: fsWatch } = await import('node:fs');
  fsWatch(SRC, { recursive: true }, () => { clearTimeout(timer); timer = setTimeout(() => { busy = busy.then(build).catch((e) => console.error(e.message)); }, 80); });
}
