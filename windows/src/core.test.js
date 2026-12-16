const assert = require('assert');
const C = require('./core');
const now = new Date('2026-12-16T18:00:00Z');   // 23:30 in India
// Time zone independence: the same event gives the same countdown whatever TZ this runs in.
const d = C.parseDate('2027-02-06 00:00');
assert.strictEqual(d.toISOString(), '2027-02-05T18:30:00.000Z');
const s = C.split(d, now);
assert.deepStrictEqual([s.days, s.h, s.m, s.s], [51, '00', '30', '00']);
assert.strictEqual(C.pretty(d), 'Sat 6 Feb, 12:00 AM');
assert.strictEqual(C.pretty(C.parseDate('2027-03-06 07:30')), 'Sat 6 Mar, 7:30 AM');
assert.strictEqual(C.pretty(C.parseDate('2027-03-06 13:05')), 'Sat 6 Mar, 1:05 PM');
assert.strictEqual(C.stamp(d), '2027-02-06 00:00');
assert.strictEqual(C.parseDate('2027-02-31'), null);
assert.strictEqual(C.parseDate('20 Jan'), null);
assert.strictEqual(C.parseDate('2027-01-20').toISOString(), '2027-01-19T18:30:00.000Z');
// Hand-edited files
const hand = '// my events\n[\n { “name”: “Priya’s exam”, “date”: “2027-01-20 09:30” }, /* x */\n { "name": "Trip // not a comment", "date": "2027-02-01", },\n]\n';
const list = C.decode(hand);
assert.strictEqual(list.length, 2); assert.strictEqual(list[1].name, 'Trip // not a comment');
assert.strictEqual(C.decode('[{"name":'), null);
assert.strictEqual(C.decode('{"a":1}'), null);
// Themes
const id = (n, t) => C.pickTheme(n, t).id;
assert.strictEqual(id('Gate Exam'), 'exam'); assert.strictEqual(id('Maths test'), 'exam'); assert.strictEqual(id('Riya’s birthday'), 'birthday');
assert.strictEqual(id('New Year 2027'), 'newyear'); assert.strictEqual(id('Trip to Manali'), 'travel'); assert.strictEqual(id('Diwali'), 'festival');
assert.strictEqual(id('Cathy visit'), 'travel'); assert.strictEqual(id('Contest results'), 'calendar'); assert.strictEqual(id('Maths', 'Exam'), 'exam');
assert.strictEqual(id('IPL opener'), 'cricket'); assert.strictEqual(id('Arijit concert'), 'show'); assert.strictEqual(id('Project deadline'), 'deadline');
// Passed events drop off, problems are reported
const r = C.upcoming([{ name: 'old', date: '2026-01-01' }, { name: 'x', date: 'oops' }, { name: 'a', date: '2027-01-01', theme: 'foo' }], now);
assert.strictEqual(r.events.length, 1); assert.strictEqual(r.problem, 'No theme called foo');
console.log('core tests passed in TZ=' + (process.env.TZ || 'default'));
