// Shared by the widget, the Events window and the tests. No Electron or browser APIs in here.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const IST_OFFSET_MIN = 330; // India has no daylight saving, so a fixed offset is exact.

  // ---- Reading events.json (tolerates comments, trailing commas and curly quotes) ----
  function tolerantParse(text) {
    text = text.replace(/^﻿/, '').replace(/[“”„]/g, '"');
    let out = '', inString = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i], n = text[i + 1];
      if (inString) {
        out += c;
        if (c === '\\') out += text[++i] || '';
        else if (c === '"') inString = false;
      } else if (c === '"') { inString = true; out += c; }
      else if (c === '/' && n === '/') { while (i < text.length && text[i] !== '\n') i++; out += '\n'; }
      else if (c === '/' && n === '*') { i += 2; while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++; i++; }
      else out += c;
    }
    return JSON.parse(out.replace(/,(\s*[\]}])/g, '$1'));
  }

  function decode(text) {
    try {
      const list = tolerantParse(text);
      if (!Array.isArray(list)) return null;
      return list.filter(e => e && typeof e.name === 'string' && typeof e.date === 'string')
                 .map(e => (e.theme ? { name: e.name, date: e.date, theme: String(e.theme) } : { name: e.name, date: e.date }));
    } catch (e) { return null; }
  }

  // ---- Dates: events are written in India time, whatever zone this PC is in ----
  function parseDate(text) {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(String(text).trim());
    if (!m) return null;
    const [y, mo, d, h, mi, s] = m.slice(1).map(v => (v === undefined ? 0 : Number(v)));
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59 || s > 59) return null;
    const utc = Date.UTC(y, mo - 1, d, h, mi, s);
    const back = new Date(utc);
    if (back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null; // 31 Feb and the like
    return new Date(utc - IST_OFFSET_MIN * 60000);
  }
  function istParts(date) {
    const t = new Date(date.getTime() + IST_OFFSET_MIN * 60000);
    return { y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate(), h: t.getUTCHours(), mi: t.getUTCMinutes(), wd: t.getUTCDay() };
  }
  const pad = n => String(n).padStart(2, '0');
  function stamp(date) { const p = istParts(date); return `${p.y}-${pad(p.mo)}-${pad(p.d)} ${pad(p.h)}:${pad(p.mi)}`; }
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function pretty(date) { // "Fri 5 Feb, 5:13 AM"
    const p = istParts(date);
    return `${DAYS[p.wd]} ${p.d} ${MONTHS[p.mo - 1]}, ${p.h % 12 || 12}:${pad(p.mi)} ${p.h < 12 ? 'AM' : 'PM'}`;
  }
  function split(when, now) {
    const s = Math.max(0, Math.ceil((when.getTime() - now.getTime()) / 1000));
    return { days: Math.floor(s / 86400), h: pad(Math.floor(s % 86400 / 3600)), m: pad(Math.floor(s % 3600 / 60)), s: pad(s % 60) };
  }

  // ---- Themes. Fonts are the closest open-licence matches to the Mac version's. ----
  const F = {
    didot: "'Playfair Display'", barlow: "'Barlow'", script: "'Yellowtail'", cond: "'Barlow Condensed'", cabin: "'Cabin'",
    lato: "'Lato'", jost: "'Jost'", baskerville: "'Libre Baskerville'", slab: "'Roboto Slab'",
  };
  const T = (id, words, paper, text, soft, name, number, numberSize, extra) =>
    Object.assign({ id, words, paper, text, soft, name, number, numberSize, titleFont: null, titleSize: 16, top: 16, left: 18 }, extra || {});
  const font = (family, weight) => ({ family, weight });
  const THEMES = [
    T('newyear', ['new year', 'newyear', 'nye'], '#0E3B2E', '#F6EBCF', '#E3B65B', font(F.didot, 700), font(F.didot, 700), 76),
    T('birthday', ['birthday', 'bday', 'party', 'anniversary'], '#BE1749', '#FFF3DF', '#FFD25E', font(F.barlow, 700), font(F.script, 400), 100,
      { titleFont: font(F.script, 400), titleSize: 25, top: 12 }),
    T('cricket', ['cricket', 'ipl', 'test match', 't20', 'odi'], '#2A6B3C', '#FFFFFF', '#E4EFD9', font(F.barlow, 700), font(F.cond, 700), 78),
    T('match', ['match', 'football', 'cup', 'tournament', 'league', 'game', 'marathon', 'race'], '#2A6B3C', '#FFFFFF', '#E4EFD9', font(F.barlow, 700), font(F.cond, 700), 78),
    T('exam', ['exam', 'test', 'quiz', 'gate', 'jee', 'neet', 'upsc', 'ssc', 'cat', 'midterm', 'semester', 'paper', 'viva'], '#0E2B45', '#FFF4DC', '#FFC53D', font(F.cabin, 700), font(F.lato, 900), 66, { top: 15, left: 32 }),
    T('travel', ['trip', 'travel', 'flight', 'train', 'vacation', 'holiday', 'tour', 'trek', 'goa', 'visit'], '#F4F1E6', '#1D2B3A', '#4A5866', font(F.jost, 700), font(F.cond, 800), 72, { top: 23, left: 23 }),
    T('festival', ['diwali', 'deepavali', 'holi', 'puja', 'pooja', 'eid', 'navratri', 'dussehra', 'onam', 'pongal', 'rakhi', 'raksha', 'ganesh', 'christmas', 'festival', 'wedding', 'shaadi', 'marriage', 'engagement', 'sangeet'],
      '#7B1531', '#FFEFD0', '#F7C52B', font(F.baskerville, 700), font(F.baskerville, 700), 56, { top: 38 }),
    T('show', ['movie', 'film', 'concert', 'show', 'play', 'gig', 'premiere', 'release', 'episode', 'fest'], '#F0785A', '#2A1210', '#4B1F18', font(F.slab, 800), font(F.slab, 900), 64),
    T('deadline', ['deadline', 'due', 'submission', 'submit', 'assignment', 'project', 'launch', 'bill', 'payment'], '#FFCE00', '#141414', '#3A3208', font(F.cond, 900), font(F.cond, 900), 82),
  ];
  const CALENDAR = T('calendar', [], '#FCFCFA', '#1B1B1B', '#5C5A57', font(F.cond, 800), font(F.cond, 800), 74, { top: 10 });
  THEMES.push(CALENDAR);
  const THEME_IDS = THEMES.map(t => t.id);

  function pickTheme(name, chosen) {
    if (chosen) { const t = THEMES.find(t => t.id === String(chosen).toLowerCase()); if (t) return t; }
    const text = ' ' + name.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ' ') + ' ';
    // Short words must match whole ("cat", "test"); longer ones may carry an ending ("exams").
    return THEMES.find(t => t.words.some(w => text.includes(' ' + w + (w.length > 4 ? '' : ' ')))) || CALENDAR;
  }

  // ---- What the widget shows ----
  function upcoming(list, now) {
    const problems = [];
    const out = [];
    list.forEach((e, i) => {
      const when = parseDate(e.date);
      if (!when) { problems.push('Bad date for ' + e.name); return; }
      if (e.theme && !THEME_IDS.includes(String(e.theme).toLowerCase())) problems.push('No theme called ' + e.theme);
      out.push({ id: i, name: e.name, when, theme: pickTheme(e.name, e.theme) });
    });
    out.sort((a, b) => a.when - b.when);
    return { events: out.filter(e => e.when > now), problem: problems.length ? problems[problems.length - 1] : null };
  }

  return { decode, parseDate, stamp, pretty, split, istParts, THEMES, THEME_IDS, pickTheme, upcoming, IST_OFFSET_MIN };
});
