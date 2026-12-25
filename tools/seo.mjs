// What search engines, link previews and AI assistants read. Everything here comes from
// src/js/data.js and src/index.html, so it cannot say something the page does not.
import { SITE, DATA } from './partials.mjs';

const { EVENTS, SCHEDULE, DAYS, PARTNERS, minutes } = DATA;
const ROOT = SITE.url + '/';
const SHARE = ['og', 'wide', 'classic', 'square'].map((n) => `${SITE.url}/assets/share/${n}.jpg`);
export const NAME = 'E-Summit 2027, BIT Mesra';

const clock = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const at = (day, m) => `${DAYS[day].iso}T${clock(m)}:00+05:30`;
const span = (day, time) => { const [a, b] = minutes(time); return { startDate: at(day, a), endDate: at(day, b) }; };
const days = Object.keys(SCHEDULE);
const first = minutes(SCHEDULE[days[0]][0].time)[0];
const last = Math.max(...SCHEDULE[days.at(-1)].map((r) => minutes(r.time)[1]));

const address = { '@type': 'PostalAddress', streetAddress: 'Mesra', addressLocality: 'Ranchi', addressRegion: 'Jharkhand', postalCode: '835215', addressCountry: 'IN' };
const place = (hall) => ({ '@type': 'Place', name: hall ? `${hall}, Birla Institute of Technology, Mesra` : 'Birla Institute of Technology, Mesra', address, hasMap: MAP });
const ORG = { '@id': ROOT + '#edc' }, EVENT = { '@id': ROOT + '#esummit' }, SERIES = { '@id': ROOT + '#series' }, MAP = 'https://www.google.com/maps/search/?api=1&query=Birla+Institute+of+Technology+Mesra+Ranchi';

// the questions, read from the page itself
export function questions(html) {
  const text = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  return [...html.matchAll(/<details><summary>(.*?)<\/summary>(.*?)<\/details>/gs)].map(([, q, a]) => [text(q), text(a)]);
}

/* ---------- schema.org ---------- */
export function jsonLd({ html, title, description, modified }) {
  const host = { ...ORG, '@type': 'Organization', name: 'Entrepreneurship Development Cell, BIT Mesra', url: ROOT };
  const register = { '@type': 'RegisterAction', name: 'Register for E-Summit ’27', target: { '@type': 'EntryPoint', urlTemplate: ROOT + '#register' } };
  // the openings, keynotes and the closing are in the timetable but are not among the nine events
  const sessions = days.flatMap((d) => SCHEDULE[d].filter((r) => !EVENTS.some((e) => e.title === r.title)).map((r) => ({ d, r })));
  const shared = { inLanguage: 'en-IN', eventStatus: 'https://schema.org/EventScheduled', eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode' };
  const graph = [
    {
      '@type': 'Organization', ...ORG, name: 'Entrepreneurship Development Cell, BIT Mesra', alternateName: 'EDC BIT Mesra', url: ROOT,
      logo: `${SITE.url}/assets/img/icon-192.png`, email: SITE.email, contactPoint: { '@type': 'ContactPoint', email: SITE.email, contactType: 'Event enquiries', url: ROOT + '#register' }, sameAs: [SITE.instagram, SITE.linkedin], address,
      parentOrganization: { '@type': 'CollegeOrUniversity', name: 'Birla Institute of Technology, Mesra', alternateName: 'BIT Mesra', url: 'https://bitmesra.ac.in/', address },
    },
    { '@type': 'WebSite', '@id': ROOT + '#website', url: ROOT, name: 'E-Summit ’27, BIT Mesra', alternateName: ['E-Summit 2027', 'BIT Mesra E-Summit'], inLanguage: 'en-IN', publisher: ORG },
    { '@type': 'WebPage', '@id': ROOT + '#webpage', url: ROOT, name: title, description, inLanguage: 'en-IN', isPartOf: { '@id': ROOT + '#website' }, about: EVENT, mainEntity: EVENT, publisher: ORG, dateModified: modified, primaryImageOfPage: { '@type': 'ImageObject', url: SHARE[0], width: 1200, height: 630 }, speakable: { '@type': 'SpeakableSpecification', cssSelector: ['#about .lead', '[data-facts]'] }, potentialAction: register },
    { '@type': 'EventSeries', ...SERIES, name: 'E-Summit, BIT Mesra', url: ROOT, organizer: host, location: place() },
    {
      '@type': 'Event', ...EVENT, name: NAME, alternateName: ['E-Summit ’27', 'The Economy of Ideas'], description, url: ROOT, image: SHARE,
      startDate: at(days[0], first), endDate: at(days.at(-1), last), ...shared, location: place(), organizer: host, superEvent: SERIES, potentialAction: register,
      subEvent: [...EVENTS.map((e) => ({
        '@type': 'Event', '@id': `${ROOT}#${e.id}`, name: `${e.title}, E-Summit ’27`, description: [e.desc, e.detail].filter(Boolean).join(' '), url: `${ROOT}#${e.id}`, image: [`${SITE.url}/assets/share/events/${e.id}.jpg`, ...SHARE],
        ...span(e.day, e.time), ...shared, location: place(e.venue), organizer: host, superEvent: EVENT,
      })), ...sessions.map(({ d, r }) => {
        const [a, b] = minutes(r.time), day = DAYS[d].date.split(' ')[0];
        return { '@type': 'Event', name: `${r.kind === 'Keynote' ? `${day} keynote` : r.title}, E-Summit ’27`, url: ROOT + '#schedule', image: SHARE, startDate: at(d, a), ...(r.time.includes('–') && { endDate: at(d, b) }), ...shared, location: place(r.venue), organizer: host, superEvent: EVENT };
      })],
    },
    { '@type': 'FAQPage', '@id': ROOT + '#questions', isPartOf: { '@id': ROOT + '#webpage' }, mainEntity: questions(html).map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
  ];
  return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;
}

/* ---------- files at the root ---------- */
// Everyone may read everything. The assistants' readers are named because some of them, and some site checkers, look for their own name before they look at *
const READERS = ['Googlebot', 'Bingbot', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'Claude-User', 'Claude-SearchBot', 'PerplexityBot', 'Perplexity-User', 'Google-Extended', 'Applebot', 'Applebot-Extended', 'Amazonbot', 'DuckAssistBot', 'meta-externalagent', 'MistralAI-User', 'CCBot'];
export const robots = () => `User-agent: *\nAllow: /\n\n${READERS.map((n) => `User-agent: ${n}`).join('\n')}\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n\n# For AI assistants: ${SITE.url}/llms.txt (short) and ${SITE.url}/llms-full.txt (every word on the page)\n`;

// one page, so one address: parts of a page (#events) do not belong in a sitemap
export const sitemap = (modified) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${ROOT}</loc>
    <lastmod>${modified}</lastmod>
${[...SHARE, ...EVENTS.map((e) => `${SITE.url}/assets/share/events/${e.id}.jpg`)].map((u) => `    <image:image><image:loc>${u}</image:loc></image:image>`).join('\n')}
  </url>
</urlset>
`;

// a plain-text version for AI assistants (llmstxt.org)
export function llms({ html, description, modified }) {
  const t = (s) => s.replace(/\s*–\s*/, ' to ');
  const event = (e) => `- [${e.title}](${ROOT}#${e.id}): ${DAYS[e.day].date}, ${t(e.time)}, ${e.venue}. ${[e.desc, e.detail].filter(Boolean).join(' ')}`;
  return `# E-Summit 2027 (E-Summit ’27), BIT Mesra

> ${description}

- Theme: The Economy of Ideas
- Dates: Friday 5 to Sunday 7 March 2027. All times are IST.
- Place: Birla Institute of Technology, Mesra, Ranchi, Jharkhand 835215, India
- Organiser: Entrepreneurship Development Cell (EDC), BIT Mesra
- Past editions: 18,000+ people
- Speakers: to be announced
- Not announced yet: fees, team sizes, who can enter, last dates to register
- Website: ${ROOT}
- Every word on the page, as plain text: ${ROOT}llms-full.txt
- Last updated: ${modified}

## Events

${EVENTS.map(event).join('\n')}

## Schedule

${days.map((d) => `### ${DAYS[d].date} 2027\n\n${SCHEDULE[d].map((r) => `- ${t(r.time)}: ${r.title}, ${r.venue}`).join('\n')}`).join('\n\n')}

## Questions

${questions(html).map(([q, a]) => `### ${q}\n\n${a}`).join('\n\n')}

## Partners of past editions

${PARTNERS.map(([, n]) => n).join(', ')}

## Contact

- [Register](${ROOT}#register)
- [Email](mailto:${SITE.email}): ${SITE.email}
- [Instagram](${SITE.instagram})
- [LinkedIn](${SITE.linkedin})
`;
}

// every word on the page, in reading order, as Markdown. Forms and pop-ups are left out
export function llmsFull({ page, title, modified }) {
  const main = page.match(/<main[^>]*>([\s\S]*)<\/main>/)[1], full = (u) => { const a = u.replace(/&amp;/g, '&'); return /^(https?|mailto):/.test(a) ? a : ROOT + a.replace(/^\//, ''); };
  // what only shows while the form is being used is left out as well
  const said = main.replace(/<!--[\s\S]*?-->/g, '').replace(/<h[1-6][^>]*class="sr-only"/g, (t) => t.replace(' class="sr-only"', '')).replace(/<span class="sr-only">[\s\S]*?<\/span>/g, '').replace(/<div class="done"[\s\S]*?class="done__more"[\s\S]*?<\/p>/, '').replace(/<p\b[^>]*>This form needs JavaScript[\s\S]*?<\/p>/, '');
  const text = said.replace(/<(script|style|svg|form|dialog|template|noscript|fieldset|button|canvas)\b[\s\S]*?<\/\1>/g, (all, tag) => (/data-hall=/.test(all) ? all.replace(/<[^>]+>/g, '') : ''))
    .replace(/<(div|span|p|a|figure|i|b)\b[^>]*aria-hidden="true"[^>]*>(?:(?!<\1\b)[\s\S])*?<\/\1>/g, '')
    .replace(/<h1[\s\S]*?<\/h1>/, '').replace(/<h([2-6])[^>]*>([\s\S]*?)<\/h\1>/g, (_, n, t) => `\n\n${'#'.repeat(+n)} ${t.replace(/\s+/g, ' ')}\n\n`)
    .replace(/<summary>([\s\S]*?)<\/summary>/g, '\n\n### $1\n\n').replace(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g, (_, u, t) => (/\S/.test(t.replace(/<[^>]+>/g, '')) ? ` [${t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}](${full(u)}) ` : ' '))
    .replace(/<img\b[^>]*sponsors-mono[^>]*alt="([^"]+)"[^>]*>|<img\b[^>]*alt="([^"]+)"[^>]*>/g, (_, logo, photo) => logo || `\n\nPhoto: ${photo}\n\n`).replace(/<dt[^>]*>/g, '\n- ').replace(/<\/dt>/g, ': ').replace(/<li\b[^>]*>/g, '\n- ').replace(/<br\s*\/?>|<\/(span|time|strong|em|b|i|dd)>/g, ' ').replace(/<\/?(p|div|section|figure|figcaption|header|ul|ol|dl|details|article)\b[^>]*>/g, '\n').replace(/<[^>]+>/g, '');
  const lines = text.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').split('\n').map((l) => l.replace(/\s+/g, ' ').replace(/ ([.,:;!?])/g, '$1').trim());
  return `# ${title}\n\nEvery word on ${ROOT}, last updated ${modified}.\n\n${lines.join('\n').replace(/(^|\n)-\s*\n+(?=#)/g, '$1').replace(/(^|\n)-\s*\n+/g, '$1- ').replace(/ ?– ?/g, '–').replace(/\n{3,}/g, '\n\n').replace(/\n- ([^\n]*[AP]M)( Flagship)?\n\n([^\n]+)\n([^\n]+)\n/g, '\n- $1: $3, $4. ').replace(/ +(?=\n)/g, '').replace(/([^\n])\n(?=#{2,} )/g, '$1\n\n').replace(/(\n- [^\n]+)\n\n(?=- )/g, '$1\n').replace(/(\n- [^\n]+)\n\n(?=- )/g, '$1\n').trim()}\n`;
}

// one small page per event, so that a link sent in a chat shows the event itself. It opens the real page at that event
export const eventPage = (e) => {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'), title = esc(`${e.title}, E-Summit ’27 at BIT Mesra`), url = `${ROOT}${e.id}`, img = `${SITE.url}/assets/share/events/${e.id}.jpg`;
  return `<!doctype html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${esc(e.desc)}">
<meta name="theme-color" content="#070405">
<link rel="canonical" href="${ROOT}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="E-Summit ’27, BIT Mesra">
<meta property="og:locale" content="en_IN">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${esc(e.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${img}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(`The ${e.title} crystal, with the event’s name`)}">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0; url=/#${e.id}">
<script>location.replace('/' + location.search + '#${e.id}');</script>
<style>body { margin: 0; padding: 48px 24px; background: #070405; color: #f6ecf0; font: 18px/1.5 system-ui, sans-serif; } a { color: inherit; }</style>
</head>
<body><p><a href="/#${e.id}">${esc(e.title)} at E-Summit ’27, BIT Mesra</a></p></body>
</html>
`;
};
