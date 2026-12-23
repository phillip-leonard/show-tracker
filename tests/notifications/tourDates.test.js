/**
 * Tour dates for followed bands (5.60.76), against an in-memory Firestore:
 *   - merging: one night once, whatever the sources and spellings; cancelled
 *     nights gone; nothing past
 *   - reading a band site's schema.org events
 *   - the daily job stores the dates, and a failure there costs no alert
 *   - tour-dates answers with the caller's own bands and nobody else's
 *
 *   node tests/notifications/tourDates.test.js
 */

const { test, run } = require('../email/harness');
const assert = require('node:assert');
const { createFakeDb, createFakeAuth } = require('../email/fakeFirestore');
const { __setTestFirebase } = require('../../netlify/functions/lib/firebaseAdmin');
const { mergeTourDates, saveTourDates, BAND_TOUR_DATES } = require('../../netlify/functions/lib/tourDates');
const { parseSiteEvents, tourPageFor, fetchSiteEvents } = require('../../netlify/functions/lib/bandSiteEvents');
const { runFollowedBandJob, ledgerId, LEDGER_COLLECTION } = require('../../netlify/functions/lib/followedBandAlerts');
const tourDates = require('../../netlify/functions/tour-dates');

const NOW = Date.parse('2026-12-22T14:00:00Z');
const FROM = '2026-12-21';
const tm = (id, date, venue, city, extra = {}) => ({ id, name: 'Goose', date, venue, city, state: 'CO', country: 'US', lat: 39.7, lng: -105, url: `https://tm.example/${id}`, ...extra });
const merge = (p) => mergeTourDates({ from: FROM, ...p });

test('one night listed by three sources is one date, Ticketmaster first, gaps filled', () => {
  const out = merge({
    ticketmaster: [tm('a', '2027-06-01', 'Red Rocks Amphitheatre', 'Morrison', { url: null })],
    website: [{ date: '2027-06-01', venue: 'Red Rocks', city: 'Morrison', url: 'https://band.example/rr' }],
    intel: [{ status: 'accepted', ticketUrl: 'https://mail.example', shows: [{ date: '2027-06-01', venue: 'Red Rocks', city: 'Morrison' }] }],
  });
  assert.strictEqual(out.length, 1);
  assert.strictEqual(out[0].source, 'ticketmaster');
  assert.strictEqual(out[0].url, 'https://band.example/rr');
});

test('two nights, and two cities on one day, stay apart; sorted by day', () => {
  const out = merge({ ticketmaster: [tm('b', '2027-06-02', 'Red Rocks', 'Morrison'), tm('a', '2027-06-01', 'Red Rocks', 'Morrison'), tm('c', '2027-06-02', 'The Gorge', 'George')] });
  assert.deepStrictEqual(out.map((d) => [d.date, d.city]), [['2027-06-01', 'Morrison'], ['2027-06-02', 'Morrison'], ['2027-06-02', 'George']]);
});

test('a parking or VIP listing never stands in for the show', () => {
  const out = merge({ ticketmaster: [tm('p', '2027-06-01', 'Red Rocks', 'Morrison', { name: 'Goose - Parking' }), tm('a', '2027-06-01', 'Red Rocks', 'Morrison')] });
  assert.deepStrictEqual(out.map((d) => d.url), ['https://tm.example/a']);
});

test('cancelled anywhere is gone everywhere; postponed is said; the past and undated are left out', () => {
  const out = merge({
    ticketmaster: [
      tm('x', '2027-06-01', 'Red Rocks', 'Morrison', { status: 'cancelled' }),
      tm('y', '2027-06-03', 'Red Rocks', 'Morrison', { status: 'postponed' }),
      tm('z', '2026-12-01', 'Red Rocks', 'Morrison'),
      tm('t', null, 'Red Rocks', 'Morrison'),
    ],
    website: [{ date: '2027-06-01', venue: 'Red Rocks', city: 'Morrison' }],
  });
  assert.deepStrictEqual(out.map((d) => [d.date, d.status]), [['2027-06-03', 'postponed']]);
});

test('an email nobody has accepted adds nothing', () => {
  assert.deepStrictEqual(merge({ intel: [{ status: 'pending_review', shows: [{ date: '2027-06-01', venue: 'X', city: 'Y' }] }] }), []);
});

test('site events: arrays, @graph, string addresses, entities; bad JSON and bad links skipped', () => {
  const ld = (v) => `<script type="application/ld+json">${typeof v === 'string' ? v : JSON.stringify(v)}</script>`;
  const events = parseSiteEvents([
    ld('{ broken'),
    ld([{ '@type': 'MusicEvent', name: 'A', startDate: '2027-04-22T19:00:00-05:00', url: 'https://b.example/1', location: { name: 'Jazz &amp; Heritage', address: { addressLocality: 'New Orleans', addressRegion: 'LA', addressCountry: 'USA' } } }]),
    ld({ '@graph': [{ '@type': ['Event'], name: 'B', startDate: '2027-03-19', location: { name: 'Picnic', address: 'Bogotá, Colombia' }, offers: { url: 'javascript:alert(1)' }, eventStatus: 'https://schema.org/EventCancelled' }] }),
    ld({ '@type': 'Organization', name: 'Not a show' }),
  ].join('\n'));
  assert.deepStrictEqual(events, [
    { date: '2027-04-22', venue: 'Jazz & Heritage', city: 'New Orleans', state: 'LA', country: 'USA', url: 'https://b.example/1', status: null },
    { date: '2027-03-19', venue: 'Picnic', city: 'Bogotá', state: null, country: null, url: null, status: 'cancelled' },
  ]);
});

test('only a page marked for it is read, and a site that is down is no dates', async () => {
  const asked = [];
  const get = async (url) => { asked.push(url); throw new Error('down'); };
  assert.deepStrictEqual(await fetchSiteEvents('Khruangbin', { get }), []);
  assert.deepStrictEqual(await fetchSiteEvents('Some Other Band', { get }), []);
  assert.deepStrictEqual(asked, []);
  assert.deepStrictEqual(await fetchSiteEvents(' widespread panic ', { get }), []);
  assert.deepStrictEqual(asked, [tourPageFor('Widespread Panic').url]);
});

// ── The job and the endpoint ────────────────────────────────────────────

const ALICE = { uid: 'aliceUid000001', email: 'alice@example.com' };
const BOB = { uid: 'bobUid00000001', email: 'bob@example.com' };

function setup() {
  const db = createFakeDb();
  __setTestFirebase({ db, auth: createFakeAuth({ users: [ALICE, BOB], tokens: { alice: ALICE, bob: BOB } }) });
  db._put(`userProfiles/${ALICE.uid}`, { favoriteArtists: [{ name: 'Goose' }, { name: 'New Follow' }, { name: 'goose ' }, { name: 'Old News' }] });
  db._put(`userProfiles/${BOB.uid}`, { favoriteArtists: [{ name: 'Phish' }] });
  return db;
}
const ask = async (token, body = {}) => {
  const res = await tourDates.handle(
    { httpMethod: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body) },
    { now: () => NOW },
  );
  return { status: res.statusCode, ...JSON.parse(res.body) };
};

test('the job stores each band\'s dates; a failed save costs neither the ledger nor the run', async () => {
  const db = setup();
  const job = (saveDates) => runFollowedBandJob({
    db, fetchEvents: async () => ({ events: [tm('a', '2027-06-01', 'Red Rocks', 'Morrison')] }), sendEmail: null, sendPush: null, createdAt: new Date(NOW), now: () => NOW, saveDates,
  });
  const totals = await job((band, events) => saveTourDates({ db, band, events, nowMs: NOW }));
  assert.strictEqual(totals.datesSaved, 4);
  assert.strictEqual(db._get(`${BAND_TOUR_DATES}/${ledgerId('goose')}`).dates.length, 1);

  const db2 = setup();
  const failed = await runFollowedBandJob({
    db: db2, fetchEvents: async () => ({ events: [] }), sendEmail: null, sendPush: null, createdAt: new Date(NOW), now: () => NOW, saveDates: async () => { throw new Error('no'); },
  });
  assert.strictEqual(failed.bands, 4);
  assert.strictEqual(failed.datesSaved, 0);
  assert.ok(db2._get(`${LEDGER_COLLECTION}/${ledgerId('goose')}`));
});

test('the next run replaces a band\'s dates, emailed shows included', async () => {
  const db = setup();
  const band = { key: 'goose', name: 'Goose' };
  db._put('presaleIntel/i1', { artistId: ledgerId('goose'), status: 'accepted', shows: [{ date: '2027-08-01', venue: 'The Barn', city: 'Lyons' }] });
  db._put('presaleIntel/i2', { artistId: ledgerId('phish'), status: 'accepted', shows: [{ date: '2027-08-02', venue: 'Other', city: 'Else' }] });
  await saveTourDates({ db, band, events: [tm('a', '2027-06-01', 'Red Rocks', 'Morrison')], nowMs: NOW });
  await saveTourDates({ db, band, events: [], nowMs: NOW });
  assert.deepStrictEqual(db._get(`${BAND_TOUR_DATES}/${ledgerId('goose')}`).dates.map((d) => [d.venue, d.source]), [['The Barn', 'email']]);
});

test('tour-dates: signed in only, own bands only, once each, with a reason when there are none', async () => {
  const db = setup();
  const put = (name, checkedAtMs, dates) => db._put(`${BAND_TOUR_DATES}/${ledgerId(name)}`, { name, checkedAtMs, dates });
  put('goose', NOW, merge({ ticketmaster: [tm('t', '2026-12-22', 'A', 'B'), tm('y', '2026-12-21', 'A', 'B')] }));
  put('old news', NOW - 5 * 24 * 3600 * 1000, merge({ ticketmaster: [tm('a', '2027-06-01', 'A', 'B')] }));
  put('phish', NOW, merge({ ticketmaster: [tm('p', '2027-06-01', 'A', 'B')] }));
  assert.strictEqual((await ask(null)).status, 401);

  const r = await ask('alice', { today: '2026-12-22', uid: BOB.uid, bands: ['Phish'] });
  assert.deepStrictEqual(r.bands.map((b) => [b.name, b.status, b.dates.map((d) => d.date)]), [
    ['Goose', 'ok', ['2026-12-22']], ['New Follow', 'pending', []], ['Old News', 'stale', []],
  ]);
  assert.strictEqual(r.bands[0].tourPage, 'https://www.goosetheband.com/tour');
  assert.strictEqual(r.nearMiles, null);
  assert.strictEqual(r.bands[0].dates[0].miles, null);
  assert.ok(!('lat' in r.bands[0].dates[0]));
});

test('tour-dates: miles from home, without sending the home back; an odd day is ignored', async () => {
  const db = setup();
  db._put(`alertSettings/${ALICE.uid}`, { homeLocation: { label: 'Boulder, CO', lat: 40.01, lng: -105.27 }, alertRadiusMiles: 50 });
  db._put(`${BAND_TOUR_DATES}/${ledgerId('goose')}`, { checkedAtMs: NOW, dates: merge({ ticketmaster: [tm('a', '2027-06-01', 'A', 'B')] }) });
  const r = await ask('alice', { today: '2031-01-01' });
  assert.strictEqual(r.nearMiles, 50);
  assert.ok(r.bands[0].dates[0].miles > 15 && r.bands[0].dates[0].miles < 40);
  assert.ok(!JSON.stringify(r).includes('Boulder'));
});

run();
