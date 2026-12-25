// Single source for every list on the site. What is not settled is written down once, as still to be announced.

export const EMAIL = 'team.edc@bitmesra.ac.in';

export const DAYS = {
  1: { date: 'Friday 5 March', short: 'Fri 5 March', iso: '2027-03-05' },
  2: { date: 'Saturday 6 March', short: 'Sat 6 March', iso: '2027-03-06' },
  3: { date: 'Sunday 7 March', short: 'Sun 7 March', iso: '2027-03-07' },
};

// The nine events of E-Summit '27, in the order of their stones (js/gl/stones.js has the same order).
// open: what is not settled yet, for the two events people must prepare for. note: what sending the form does not do.
// invest: what an investor does there.
export const EVENTS = [
  {
    id: 'capital-eleven', title: 'Capital Eleven', day: 2, time: '10 AM – 1 PM', venue: 'Seminar Hall 1',
    flagship: true, roles: ['founders', 'investors', 'students'], team: true,
    desc: 'The investor summit. Founders get eleven minutes each in front of investors, with live questions, after two screening rounds.',
    detail: 'Open to founders and student teams who already have a working product, or a simple first version (MVP). Investors come to listen and ask live questions.',
    see: { id: 'b-plan', text: 'Only have an idea? See B-Plan' },
    open: 'Still to be announced: deadline, screening dates, how to submit and which investors will attend.',
    apply: true, note: 'Sending this does not confirm a pitch slot. Teams are chosen after two screening rounds.',
    ask: 'What your product does, its stage, and a link to it or to your deck if you have one.',
    invest: 'hear pitches',
  },
  {
    id: 'reverse-shark-tank', title: 'Reverse Shark Tank', day: 3, time: '10 AM – 1 PM', venue: 'LH1',
    flagship: true, roles: ['investors'],
    desc: 'Investors explain what they back and why. Founders question them on timing, risk and exits.',
    detail: 'The day after Capital Eleven, the roles swap. Scored live, with counter-questions.',
    invest: 'pitch your thesis',
  },
  {
    id: 'b-plan', title: 'B-Plan', day: 3, time: '10 AM – 1 PM', venue: 'Seminar Hall 1',
    flagship: true, roles: ['founders'], team: true,
    desc: 'Teams take an idea from scratch to a business plan and a pitch deck, then pitch it live to a jury.',
    detail: 'Decks are screened in two stages. The jury checks whether the numbers work and what stops others from copying you.',
    open: 'Still to be announced: deadline, screening dates, how to submit and prizes.',
    note: 'Sending this does not confirm a place before the jury. Decks are screened in two stages.',
  },
  {
    id: 'ui-ux-arena', title: 'UI/UX Arena', day: 3, time: '2 PM – 4 PM', venue: 'Classroom',
    flagship: true, roles: ['students'], team: true,
    desc: 'Design a product flow from a surprise brief in a live sprint, then explain every decision.',
    detail: 'Scored on usability, visual hierarchy and flow clarity, with feedback from product people.',
  },
  {
    id: 'maze-of-markets', title: 'Maze of Markets', day: 2, time: '11 AM – 1 PM', venue: 'LH1',
    roles: ['students'], team: true,
    desc: 'Business simulation. Run a company while the market keeps changing. Decide where the money goes and what to give up.',
  },
  {
    id: 'fault-lines', title: 'Fault Lines', day: 2, time: '11 AM – 1 PM', venue: 'LH2',
    roles: ['students'], team: true,
    desc: 'Live case competition. Teams get tough company problems, pick a way out and defend it live before a jury.',
  },
  {
    id: 'workshop', title: 'Workshop', day: 2, time: '2 PM – 4 PM', venue: 'CAT Hall',
    roles: [],
    desc: 'A two-hour, hands-on session. We’ll post the topic and the host here.',
  },
  {
    id: 'ad-venture', title: 'Ad-Venture', day: 2, time: '3 PM – 5 PM', venue: 'LH2',
    roles: ['students'], team: true,
    desc: 'Fuse two brands into one, design their joint visual story and make a short reel.',
  },
  {
    id: 'intelligent-investor', title: 'Intelligent Investor', day: 3, time: '2 PM – 4 PM', venue: 'LH1',
    roles: ['students'], team: true,
    desc: 'Virtual trading contest. Read the economy, trade virtual shares and derivatives, and explain why you made each trade.',
  },
];

// The timetable: the ceremonies and keynotes, with the day's events put in by start time. An event's day, time and hall are written once, above.
const FIXED = {
  1: [
    { time: '5:30 PM', title: 'Inauguration ceremony', venue: 'CAT Hall', kind: 'Opening' },
    { time: '6 PM – 7:30 PM', title: 'Keynote session', venue: 'CAT Hall', kind: 'Keynote' },
  ],
  2: [
    { time: '5:30 PM – 7 PM', title: 'Keynote session', venue: 'CAT Hall', kind: 'Keynote' },
  ],
  3: [
    { time: '1:30 PM – 3 PM', title: 'Keynote session', venue: 'CAT Hall', kind: 'Keynote' },
    { time: '5:30 PM – 7 PM', title: 'Podcast session, prize distribution and closing ceremony', venue: 'GP Birla Auditorium and CAT Hall', kind: 'Closing' },
  ],
};
export const SCHEDULE = Object.fromEntries(Object.entries(FIXED).map(([d, rows]) => [d, [...EVENTS.filter((e) => e.day === +d).map(({ time, title, venue, id }) => ({ time, title, venue, id })), ...rows]
  .sort((x, y) => minutes(x.time)[0] - minutes(y.time)[0])]));

// Past partners: file, name, optical scale (so a tall mark and a wide one carry the same weight)
export const PARTNERS = [
  ['bmw-motorrad', 'BMW Motorrad', 1], ['mahindra', 'Mahindra', 0.907], ['nissan', 'Nissan', 1.005], ['ongc', 'ONGC', 1.123],
  ['uco', 'UCO Bank', 1.096], ['angelone', 'Angel One', 1.007], ['coinbase', 'Coinbase', 0.971], ['puma', 'Puma', 0.777],
  ['nikon', 'Nikon', 1.049], ['starbucks', 'Starbucks', 1.016], ['subway', 'Subway', 1.015], ['pizzahut', 'Pizza Hut', 1.045],
  ['plum', 'Plum', 1.008], ['beardo', 'Beardo', 0.737], ['rapido', 'Rapido', 0.817], ['unstop', 'Unstop', 1.077],
  ['gfg', 'GeeksforGeeks', 0.8], ['inc42', 'Inc42', 0.852], ['toi', 'The Times of India', 0.769], ['bigfm', 'BIG FM', 0.969],
  ['blogadda', 'BlogAdda', 0.823], ['winkies', 'Winkies', 1.063], ['nexus', 'Nexus', 1.415], ['ocean', 'Ocean', 0.745],
];

// "10 AM – 1:30 PM" -> minutes from midnight [start, end]; a single time lasts 30 minutes
export function minutes(t) {
  const m = [...String(t).matchAll(/(\d{1,2})(?::(\d{2}))?\s*(AM|PM)/g)].map(([, h, mm = 0, ap]) => ((+h % 12) + (ap === 'PM' ? 12 : 0)) * 60 + +mm);
  return [m[0], m[1] ?? m[0] + 30];
}
// Google Calendar link for a dated session, in IST
export function calendarUrl(title, day, time, venue) {
  const [a, b] = minutes(time), d = DAYS[day].iso.replace(/-/g, '');
  const hm = (x) => String(Math.floor(x / 60)).padStart(2, '0') + String(x % 60).padStart(2, '0') + '00';
  const q = new URLSearchParams({ action: 'TEMPLATE', text: `${title}, E-Summit ’27`, dates: `${d}T${hm(a)}/${d}T${hm(b)}`, ctz: 'Asia/Kolkata', location: `${venue}, BIT Mesra, Ranchi` });
  return 'https://calendar.google.com/calendar/render?' + q.toString();
}
export const eventById = (id) => EVENTS.find((e) => e.id === id);
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
