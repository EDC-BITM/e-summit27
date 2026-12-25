// The form: every route ends here, with as much filled in as we know.
// It sends nothing itself. It writes an email to the EDC team, and the visitor sends it.
import { EVENTS, EMAIL, DAYS, eventById, minutes } from './data.js';
import { motion } from './core.js';

const TOPICS = {
  register: 'Event registration',
  investor: 'Investor',
  partner: 'Partner or sponsor',
  speaker: 'Speaker or guest',
  press: 'Press or media',
  other: 'Something else',
};
// the hint under the message, by topic
const ASK = {
  register: 'Coming as a group? Tell us how many people and which events.',
  investor: 'Anything the team should know.',
  partner: 'A few lines on what you have in mind.',
  speaker: 'Tell us who you represent, or whom you suggest.',
  press: 'Tell us who you write for and what you need.',
  other: 'Alumni, college groups, stalls or anything else: tell us what you need.',
};
// ?topic=other&about=...: links that already know what the message is about
const ABOUT = {
  access: { subject: 'access needs', ask: 'Tell us what you need, such as a step-free route, a lift, an accessible toilet or a seat.' },
  open: { start: 'I need to know about: ' },
  alumni: { start: 'I studied at BIT Mesra and would like to ' },
};
const UNSURE = 'not-sure';
const KEY = 'es27-form', SENT = 'es27-sent';
const DEBUG = new URLSearchParams(location.search).has('debug'); // read once: links rewrite the query later
const dash = (t) => String(t).replace(/\s*–\s*/, '–');
const day = (e) => `${DAYS[e.day].short}, ${dash(e.time)}`;
const ss = {
  get: (k) => { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch { return null; } },
  set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

// reach(el): bring part of the form to the top of the screen, at once
export function initRegister(form, { reach = () => {}, small = () => false } = {}) {
  if (!form) return null;
  const root = form.closest('[data-reg]'), f = (s) => form.querySelector(s);
  const done = root.querySelector('[data-done]'), summary = f('[data-summary]'), topics = f('[data-topics]');
  const eventField = f('[data-event-field]'), select = f('[data-event-select]'), evHint = f('[data-event-hint]'), pickBox = f('[data-event-pick]');
  const chip = f('[data-event-chip]'), chipLine = f('[data-chip-line]');
  const meetField = f('[data-meet-field]'), teamField = f('[data-team-field]');
  const orgOpt = f('[data-org-opt]'), msgLabel = f('[data-msg-label]'), msgHint = f('[data-msg-hint]');
  const el = form.elements;

  select.innerHTML = `<option value="">Choose an event</option><option value="${UNSURE}">Not sure yet</option>` + EVENTS.map((e) => `<option value="${e.id}">${e.title}</option>`).join('');
  const hour = (e) => dash(e.time).split('–')[0];
  f('[data-meet-opts]').innerHTML = EVENTS.filter((e) => e.invest).sort((a, b) => a.day - b.day || minutes(a.time)[0] - minutes(b.time)[0])
    .map((e) => `<label class="tick"><input type="checkbox" name="meet" value="${e.id}"><span><b>${e.title}</b>, <span class="nw">${DAYS[e.day].short}, ${hour(e)}</span> (${e.invest})</span></label>`).join('');
  const boxes = [...meetField.querySelectorAll('input')];

  let about = '';                                                   // a key of ABOUT, set by a link
  const topic = () => f('input[name="topic"]:checked')?.value || 'register';
  const setTopic = (v) => { const r = f(`input[name="topic"][value="${v}"]`); if (r) r.checked = true; };
  const isReg = () => topic() === 'register', isInv = () => topic() === 'investor';
  const ev = () => (isReg() ? eventById(select.value) : null);
  const meets = () => boxes.filter((b) => b.checked).map((b) => eventById(b.value));
  const start = () => ABOUT[about]?.start || '';
  // a message somebody has typed is never replaced; one that a link began is
  function setAbout(k) {
    const v = el.message.value.trim(), ours = !v || Object.values(ABOUT).some((a) => a.start?.trim() === v);
    about = k; if (ours) el.message.value = start();
  }

  /* ---------- the form adapts to the topic and the event ---------- */
  function sync() {
    const reg = isReg(), inv = isInv(), e = ev(), locked = !!e && chip.dataset.locked === '1';
    eventField.hidden = !reg; meetField.hidden = !inv; teamField.hidden = !e?.team;
    orgOpt.previousSibling.data = inv ? 'Fund or organisation ' : 'College or organisation '; orgOpt.hidden = reg;
    msgLabel.innerHTML = reg || inv ? 'Message <span>(optional)</span>' : 'Message';
    msgHint.textContent = e?.ask || ABOUT[about]?.ask || ASK[topic()];
    evHint.textContent = e ? [`${day(e)}, ${e.venue}.`, e.note].filter(Boolean).join(' ') : '';
    chip.hidden = !locked; pickBox.hidden = locked;
    if (locked) {
      const c = (s) => chip.querySelector(s);
      c('[data-chip-verb]').textContent = e.apply ? 'Applying for' : 'Registering for'; c('[data-chip-title]').textContent = e.title;
      c('[data-chip-when]').textContent = day(e); c('[data-chip-hall]').textContent = e.venue;
      c('[data-chip-note]').textContent = e.note || ''; c('[data-chip-note]').hidden = !e.note;
    }
  }
  chip.querySelector('[data-chip-change]').addEventListener('click', () => { chip.dataset.locked = '0'; sync(); save(); select.focus(); });

  // fill from a link: an event, a topic, and what it is about
  function pick({ event, topic: tp, about: ab } = {}) {
    const e = eventById(event);
    // the last email was written: its message and team size do not belong to the next one
    if (!done.hidden) { done.hidden = true; form.hidden = false; el.message.value = el.team.value = ''; ss.set(SENT, null); }
    if (tp === 'investor') { setTopic(tp); if (e?.invest) boxes.forEach((b) => { b.checked = b.value === e.id; }); }
    else if (e) { setTopic('register'); select.value = e.id; chip.dataset.locked = '1'; }
    else if (TOPICS[tp]) setTopic(tp);
    setAbout(tp === 'other' && ABOUT[ab] ? ab : '');
    clear(); sync(); save();
  }

  // Where a link into the form lands (at) and what it hands over (focus).
  // On a phone that is never a text field: the keyboard would cover what was just chosen.
  const head = () => (isReg() && !select.value ? select : chip.hidden ? f('input[name="topic"]:checked') : chipLine);
  function arrive() {
    if (!done.hidden) return { at: small() ? done : null, focus: done };
    const focus = head();
    if (focus === select || small()) return { at: focus === chipLine ? chipLine : focus === select ? null : topics, focus };
    return { at: null, focus: [el.name, el.email, isReg() ? el.org : null, isReg() || isInv() ? null : el.message].find((x) => x && !x.value.trim()) || head() };
  }

  /* ---------- validation, in the order of the page ---------- */
  const rules = {
    event: (v) => (!isReg() || v ? '' : 'Choose an event, or pick Not sure yet'),
    meet: () => (!isInv() || meets().length ? '' : 'Choose at least one event'),
    name: (v) => (v.trim() ? '' : 'Enter your full name'),
    email: (v) => (!v.trim() ? 'Enter your email address' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Enter an email address like name@example.com'),
    phone: (v) => (!v.trim() || /^[+\d][\d\s-]{6,}$/.test(v.trim()) ? '' : 'Enter a phone number with digits only, or leave it empty'),
    org: (v) => (!isReg() || v.trim() ? '' : 'Enter your college or organisation'),
    team: (v) => (!ev()?.team || v ? '' : 'Choose a team size, or pick Not sure yet'),
    message: (v) => (isReg() || isInv() ? '' : start() && v.trim() === start().trim() ? 'Finish the sentence, so we know what you need' : v.trim().length >= 10 ? '' : 'Write a short message, at least 10 characters'),
  };
  const inputs = (name) => (name === 'meet' ? boxes : [el[name]]);
  const wrong = (name) => inputs(name)[0].getAttribute('aria-invalid') === 'true';
  const errorOf = (name) => f(`[data-field="${name}"] .field__error`);
  function mark(name, msg) {
    const err = errorOf(name), hint = f(`[data-field="${name}"] .field__hint`);
    const ids = [hint?.id, msg ? err.id : null].filter(Boolean).join(' ');
    for (const i of inputs(name)) {
      i.setAttribute('aria-invalid', String(!!msg));
      if (ids) i.setAttribute('aria-describedby', ids); else i.removeAttribute('aria-describedby');
    }
    err.querySelector('span').textContent = msg; err.hidden = !msg;
  }
  const check = (name) => { const msg = rules[name](inputs(name)[0].value); mark(name, msg); return !msg; };
  // a new start: old complaints go
  function clear() { summary.hidden = true; Object.keys(rules).forEach((n) => { if (wrong(n)) mark(n, ''); }); }
  Object.keys(rules).forEach((name) => inputs(name).forEach((i) => {
    if (i.matches('input:not([type="checkbox"]), textarea')) i.addEventListener('blur', () => { if (i.value.trim() && i.value.trim() !== start().trim()) check(name); });
    i.addEventListener('input', () => { if (wrong(name)) check(name); save(); });
  }));
  form.addEventListener('change', (e) => {
    if (e.target.name === 'event') chip.dataset.locked = '0';
    if (e.target.name === 'topic') { setAbout(''); clear(); }
    if (e.target.name === 'topic' || e.target.name === 'event') { sync(); if (wrong('team')) check('team'); }
    save();
  });

  /* ---------- what was typed survives a trip to the mail app ---------- */
  function save() {
    ss.set(KEY, { topic: topic(), event: select.value, meet: meets().map((e) => e.id), about, locked: chip.dataset.locked, name: el.name.value, email: el.email.value, phone: el.phone.value, org: el.org.value, team: el.team.value, message: el.message.value });
  }
  function restore() {
    const v = ss.get(KEY);
    if (!v) return;
    setTopic(v.topic); about = ABOUT[v.about] ? v.about : '';
    select.value = v.event || ''; chip.dataset.locked = v.locked || '0';
    boxes.forEach((b) => { b.checked = !!v.meet?.includes(b.value); });
    for (const k of ['name', 'email', 'phone', 'org', 'team', 'message']) if (v[k]) el[k].value = v[k];
  }
  const what = () => [topic(), isReg() ? select.value : meets().map((e) => e.id), about].join('|');   // which email this is

  /* ---------- compose ---------- */
  function compose() {
    const reg = isReg(), inv = isInv(), e = ev(), msg = el.message.value.trim(), line = (x) => `${x.title} (${day(x)}, ${x.venue})`;
    const subject = reg ? `E-Summit ’27 ${e?.apply ? 'application' : 'registration'}: ${e ? e.title : 'not sure which event yet'}` : `E-Summit ’27: ${ABOUT[about]?.subject || TOPICS[topic()]}`;
    const body = [
      msg || null,
      msg ? '' : null,
      `Name: ${el.name.value.trim()}`,
      `Email: ${el.email.value.trim()}`,
      el.phone.value.trim() ? `Phone: ${el.phone.value.trim()}` : null,
      el.org.value.trim() ? `${inv ? 'Fund' : 'College'} or organisation: ${el.org.value.trim()}` : null,
      reg ? `Event: ${e ? line(e) : 'Not sure yet'}` : null,
      ...(inv ? meets().map((x) => `Taking part in: ${line(x)}, to ${x.invest.replace('your', 'my')}`) : []),
      e?.team ? `Team size: ${el.team.value}` : null,
    ].filter((l) => l !== null).join('\n');
    const enc = encodeURIComponent;
    return {
      subject, body, events: reg ? [e].filter(Boolean) : inv ? meets() : [],
      mailto: `mailto:${EMAIL}?subject=${enc(subject)}&body=${enc(body)}`,
      gmail: `https://mail.google.com/mail/?view=cm&fs=1&to=${enc(EMAIL)}&su=${enc(subject)}&body=${enc(body)}`,
      outlook: `https://outlook.office.com/mail/deeplink/compose?to=${enc(EMAIL)}&subject=${enc(subject)}&body=${enc(body)}`,
    };
  }

  /* ---------- after sending: the email is written, not sent ---------- */
  // a crossfade when the browser has one; a hidden tab or still motion just swaps
  const swap = (fn) => {
    if (!document.startViewTransition || document.hidden || motion.paused) { fn(); return Promise.resolve(); }
    const vt = document.startViewTransition(fn);
    vt.ready.catch(() => {}); vt.finished.catch(() => {});
    return vt.updateCallbackDone.catch(() => {});
  };
  const show = (part) => swap(() => { done.hidden = part !== done; form.hidden = part !== form; reach(root); });
  function showForm() { ss.set(SENT, null); show(form).then(() => head().focus({ preventScroll: true })); }
  function fillDone(m) {
    const q = (s) => done.querySelector(s);
    q('[data-done-what]').innerHTML = m.events.length ? m.events.map((e) => `<li><strong>${e.title}</strong><span>${day(e)}, ${e.venue}</span></li>`).join('') : `<li><strong>${m.subject.split(': ')[1].replace(/^./, (c) => c.toUpperCase())}</strong><span>To ${EMAIL}</span></li>`;
    q('[data-done-mail]').href = m.mailto; q('[data-done-gmail]').href = m.gmail; q('[data-done-outlook]').href = m.outlook;
    q('[data-done-again]').textContent = m.events.length ? 'Register for another event' : 'Register for an event';
  }
  // ?debug keeps the hand-off in the page, so the flow can be tested without a mail app
  const openMail = (m) => { if (DEBUG) window.__lastMail = m.mailto; else location.href = m.mailto; };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const bad = Object.keys(rules).filter((n) => !check(n));
    if (bad.length) {
      summary.innerHTML = `<p class="form__summary-title">Check ${bad.length === 1 ? '1 field' : `${bad.length} fields`}</p><ul>${bad.map((n) => `<li><a href="#${inputs(n)[0].id || 'register'}" data-jump="${n}">${errorOf(n).textContent}</a></li>`).join('')}</ul>`;
      summary.hidden = false;
      reach(summary); summary.focus({ preventScroll: true });
      return;
    }
    summary.hidden = true;
    save();
    const m = compose();
    ss.set(SENT, { what: what() });
    openMail(m);
    setTimeout(() => { fillDone(m); show(done).then(() => done.focus({ preventScroll: true })); }, 400);
  });
  summary.addEventListener('click', (e) => {
    const a = e.target.closest('[data-jump]');
    if (!a) return;
    e.preventDefault(); e.stopPropagation();
    if (a.dataset.jump === 'event' && pickBox.hidden) { chip.dataset.locked = '0'; sync(); }
    inputs(a.dataset.jump)[0].focus();
  });

  done.addEventListener('click', async (e) => {
    const t = e.target.closest('[data-done-mail], [data-done-copy], [data-done-edit], [data-done-again]');
    if (!t) return;
    const m = compose();
    if (t.matches('[data-done-mail]')) { e.preventDefault(); openMail(m); }
    else if (t.matches('[data-done-copy]')) {
      const status = done.querySelector('[data-done-status]');
      try { await navigator.clipboard.writeText(`To: ${EMAIL}\nSubject: ${m.subject}\n\n${m.body}`); status.textContent = `Copied. Paste it into a new email to ${EMAIL} and press send.`; }
      catch { status.textContent = `Copy did not work in this browser. Write to ${EMAIL}.`; }
    } else if (t.matches('[data-done-edit]')) showForm();
    else {
      // keep the person's details, clear what belonged to the last email
      select.value = ''; chip.dataset.locked = '0'; el.message.value = ''; el.team.value = ''; about = '';
      setTopic('register'); sync(); save(); showForm();
    }
  });

  /* ---------- start ---------- */
  restore();
  const params = new URLSearchParams(location.search), sent = ss.get(SENT);
  if (params.get('event') || params.get('topic')) pick({ event: params.get('event'), topic: params.get('topic'), about: params.get('about') });
  sync();
  // the panel returns with the same email; a link to something else starts fresh
  if (sent?.what === what()) { ss.set(SENT, sent); fillDone(compose()); done.hidden = false; form.hidden = true; } else ss.set(SENT, null);

  return { pick, arrive };
}
