/**
 * lib/anniversaryDigest.js — one user's anniversary list for one day, the
 * list both the email and the push are built from.
 *
 *   node lib/__tests__/anniversaryDigest.test.js
 */

const assert = require('assert');
const { buildAnniversaryDigest, festivalTitle } = require('../anniversaryDigest');
const { localIsoDateIn } = require('../../netlify/functions/lib/anniversaryMatch');

let passed = 0;
let failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failed++;
    console.error(`  ✗ ${name}`);
    console.error(`    ${e.message}`);
  }
}

const show = (id, date, artist, extra = {}) => ({ id, date, artist, venue: `${artist} venue`, city: 'Somewhere', ...extra });
const kinds = (items) => items.map((i) => (i.type === 'festival' ? `festival:${i.festivalId}` : `show:${i.showId}`));

// Bonnaroo 2022: three days, twelve sets, attendance id "att_roo".
const ROO = [
  show('r1', '2022-06-16', 'Goose', { festivalId: 'att_roo' }),
  show('r2', '2022-06-16', 'Khruangbin', { festivalId: 'att_roo' }),
  show('r3', '2022-06-17', 'Tame Impala', { festivalId: 'att_roo' }),
  show('r4', '2022-06-17', 'Goose', { festivalId: 'att_roo' }), // same band twice: one artist
  ...Array.from({ length: 8 }, (_, i) => show(`r${i + 5}`, '2022-06-18', `Band ${i + 1}`, { festivalId: 'att_roo' })),
];
const FESTIVALS = { att_roo: { name: 'Bonnaroo' } };

test('two shows on the same month and day in different years: one digest, two items, newest first', () => {
  const items = buildAnniversaryDigest({
    shows: [show('a', '2019-10-29', 'Phish'), show('b', '2021-10-29', 'Goose'), show('c', '2021-10-30', 'Other')],
    today: '2026-10-29',
  });
  assert.deepStrictEqual(kinds(items), ['show:b', 'show:a']);
  assert.deepStrictEqual(items.map((i) => i.yearsAgo), [5, 7]);
  assert.strictEqual(items[0].type, 'show');
  assert.strictEqual(items[0].artist, 'Goose');
});

test('festival with three attended days: one item on the earliest day, nothing on days 2 and 3', () => {
  const day1 = buildAnniversaryDigest({ shows: ROO, festivals: FESTIVALS, today: '2026-06-16' });
  assert.deepStrictEqual(kinds(day1), ['festival:att_roo']);
  const f = day1[0];
  assert.strictEqual(f.name, 'Bonnaroo');
  assert.strictEqual(f.title, 'Bonnaroo 2022');
  assert.strictEqual(f.year, 2022);
  assert.strictEqual(f.yearsAgo, 4);
  assert.strictEqual(f.daysAttended, 3);
  assert.strictEqual(f.setCount, 12);
  assert.strictEqual(f.artists.length, 11, 'Goose counted once');
  assert.deepStrictEqual(f.days.map((d) => d.date), ['2022-06-16', '2022-06-17', '2022-06-18']);
  assert.deepStrictEqual(f.days[0].artists, ['Goose', 'Khruangbin']);
  assert.strictEqual(f.firstShowId, 'r1');
  assert.strictEqual(f.showIds.length, 12);

  assert.deepStrictEqual(buildAnniversaryDigest({ shows: ROO, festivals: FESTIVALS, today: '2026-06-17' }), []);
  assert.deepStrictEqual(buildAnniversaryDigest({ shows: ROO, festivals: FESTIVALS, today: '2026-06-18' }), []);
});

test('the earliest attended day counts, not the festival’s first day: shows arriving in any order', () => {
  const shuffled = [...ROO].reverse().filter((s) => s.date !== '2022-06-16');
  assert.deepStrictEqual(kinds(buildAnniversaryDigest({ shows: shuffled, festivals: FESTIVALS, today: '2026-06-17' })), ['festival:att_roo']);
  assert.deepStrictEqual(buildAnniversaryDigest({ shows: shuffled, festivals: FESTIVALS, today: '2026-06-18' }), []);
});

test('festival with only one attended show is a normal show', () => {
  const items = buildAnniversaryDigest({ shows: [show('solo', '2022-06-17', 'Goose', { festivalId: 'att_x' })], today: '2026-06-17' });
  assert.deepStrictEqual(kinds(items), ['show:solo']);
});

test('two sets on a single festival day: one festival item, one day', () => {
  const items = buildAnniversaryDigest({
    shows: [show('d1', '2023-08-05', 'A', { festivalId: 'att_day' }), show('d2', '2023-08-05', 'B', { festivalId: 'att_day' })],
    festivals: { att_day: { name: 'Day Fest' } },
    today: '2026-08-05',
  });
  assert.deepStrictEqual(kinds(items), ['festival:att_day']);
  assert.strictEqual(items[0].daysAttended, 1);
  assert.strictEqual(items[0].setCount, 2);
});

test('festival day plus an unrelated show on the same date: both items', () => {
  const items = buildAnniversaryDigest({
    shows: [...ROO, show('other', '2019-06-16', 'Phish')],
    festivals: FESTIVALS,
    today: '2026-06-16',
  });
  assert.deepStrictEqual(kinds(items), ['festival:att_roo', 'show:other']);
});

test('a later festival day plus an unrelated show: only the show', () => {
  const items = buildAnniversaryDigest({ shows: [...ROO, show('other', '2019-06-17', 'Phish')], festivals: FESTIVALS, today: '2026-06-17' });
  assert.deepStrictEqual(kinds(items), ['show:other']);
});

test('a show and its aftershow on the same night are two items', () => {
  const items = buildAnniversaryDigest({ shows: [show('main', '2021-10-29', 'Goose'), show('late', '2021-10-29', 'Aftershow Band')], today: '2026-10-29' });
  assert.deepStrictEqual(kinds(items).sort(), ['show:late', 'show:main']);
});

test('a festival across the year boundary: its anniversary is Dec 30, in the year it started', () => {
  const nye = [
    show('n1', '2023-12-30', 'A', { festivalId: 'att_nye' }),
    show('n2', '2023-12-31', 'B', { festivalId: 'att_nye' }),
    show('n3', '2024-01-01', 'C', { festivalId: 'att_nye' }),
  ];
  const festivals = { att_nye: { name: 'NYE Run' } };
  const dec30 = buildAnniversaryDigest({ shows: nye, festivals, today: '2026-12-30' });
  assert.deepStrictEqual(kinds(dec30), ['festival:att_nye']);
  assert.strictEqual(dec30[0].year, 2023);
  assert.strictEqual(dec30[0].yearsAgo, 3);
  assert.strictEqual(dec30[0].title, 'NYE Run 2023');
  assert.deepStrictEqual(buildAnniversaryDigest({ shows: nye, festivals, today: '2026-12-31' }), []);
  assert.deepStrictEqual(buildAnniversaryDigest({ shows: nye, festivals, today: '2027-01-01' }), []);
});

test('a festival across a month boundary keeps its first day', () => {
  const fest = [show('m1', '2022-07-31', 'A', { festivalId: 'f' }), show('m2', '2022-08-01', 'B', { festivalId: 'f' })];
  assert.deepStrictEqual(kinds(buildAnniversaryDigest({ shows: fest, today: '2026-07-31' })), ['festival:f']);
  assert.deepStrictEqual(buildAnniversaryDigest({ shows: fest, today: '2026-08-01' }), []);
  assert.strictEqual(buildAnniversaryDigest({ shows: fest, today: '2026-07-31' })[0].name, 'Festival', 'no name known');
});

test('Feb 29: matches only on Feb 29, never on Feb 28 or Mar 1', () => {
  const leap = [show('leap', '2016-02-29', 'Leap Band')];
  assert.deepStrictEqual(kinds(buildAnniversaryDigest({ shows: leap, today: '2024-02-29' })), ['show:leap']);
  assert.deepStrictEqual(buildAnniversaryDigest({ shows: leap, today: '2026-02-28' }), []);
  assert.deepStrictEqual(buildAnniversaryDigest({ shows: leap, today: '2026-03-01' }), []);
});

test('a show less than a year old is left out; this year’s date too', () => {
  assert.deepStrictEqual(buildAnniversaryDigest({ shows: [show('now', '2026-10-29', 'X')], today: '2026-10-29' }), []);
  assert.deepStrictEqual(buildAnniversaryDigest({ shows: [show('future', '2027-10-29', 'X')], today: '2026-10-29' }), []);
});

test('legacy DD-MM-YYYY dates match; unreadable dates are skipped and don’t make a festival', () => {
  assert.deepStrictEqual(kinds(buildAnniversaryDigest({ shows: [show('legacy', '29-10-2015', 'X')], today: '2026-10-29' })), ['show:legacy']);
  const items = buildAnniversaryDigest({
    shows: [show('ok', '2022-06-16', 'A', { festivalId: 'f' }), show('bad', 'sometime', 'B', { festivalId: 'f' })],
    today: '2026-06-16',
  });
  assert.deepStrictEqual(kinds(items), ['show:ok'], 'one readable show: a normal show');
});

test('nothing today: an empty list', () => {
  assert.deepStrictEqual(buildAnniversaryDigest({ shows: ROO, today: '2026-01-01' }), []);
  assert.deepStrictEqual(buildAnniversaryDigest({ shows: [], today: '2026-01-01' }), []);
  assert.deepStrictEqual(buildAnniversaryDigest({ shows: ROO }), [], 'no today');
});

test('festivals may be a Map', () => {
  const items = buildAnniversaryDigest({ shows: ROO, festivals: new Map([['att_roo', { name: 'Bonnaroo' }]]), today: '2026-06-16' });
  assert.strictEqual(items[0].name, 'Bonnaroo');
});

test('the festival title adds the year only when the name lacks it', () => {
  assert.strictEqual(festivalTitle('Bonnaroo', 2022), 'Bonnaroo 2022');
  assert.strictEqual(festivalTitle('Bonnaroo 2022', 2022), 'Bonnaroo 2022');
  assert.strictEqual(festivalTitle('', 2022), 'Festival 2022');
});

test('the local date, not UTC, around midnight', () => {
  // 03:30 UTC on Oct 30 is still the evening of Oct 29 in New York.
  const late = new Date('2026-10-30T03:30:00Z');
  assert.strictEqual(localIsoDateIn('America/New_York', late), '2026-10-29');
  assert.strictEqual(localIsoDateIn(null, late), '2026-10-30', 'no zone: the UTC date');
  assert.strictEqual(localIsoDateIn('Not/AZone', late), '2026-10-30', 'unknown zone: the UTC date');
  // The job's hour: 13:00 UTC is already tomorrow in Auckland.
  const run = new Date('2026-10-29T13:00:00Z');
  assert.strictEqual(localIsoDateIn('Pacific/Auckland', run), '2026-10-30');
  assert.strictEqual(localIsoDateIn('America/Los_Angeles', run), '2026-10-29');
  const shows = [show('a', '2021-10-29', 'Goose'), show('b', '2021-10-30', 'Phish')];
  assert.deepStrictEqual(kinds(buildAnniversaryDigest({ shows, today: localIsoDateIn('Pacific/Auckland', run) })), ['show:b']);
  assert.deepStrictEqual(kinds(buildAnniversaryDigest({ shows, today: localIsoDateIn('America/Los_Angeles', run) })), ['show:a']);
});

console.log(`\nanniversaryDigest: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
