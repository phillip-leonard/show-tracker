/**
 * Upcoming shows at the venues on people's bucket lists (5.60.84), against an
 * in-memory Firestore and a made-up Ticketmaster:
 *   - which venue: every record of one building, never a guess between two
 *   - merging: two bands one day are two shows, one show is listed once
 *   - the run: each venue once, oldest first, safe when a call fails or the
 *     quota is gone
 *   - venue-dates answers with the caller's own venues and nobody else's
 *
 *   node tests/venues/venueDates.test.js
 */

const { test, run } = require('../email/harness');
const assert = require('node:assert');
const { createFakeDb, createFakeAuth } = require('../email/fakeFirestore');
const { __setTestFirebase } = require('../../netlify/functions/lib/firebaseAdmin');
const { fetchVenueEvents } = require('../../netlify/functions/lib/ticketmasterEvents');
const { lookupVenueIds } = require('../../netlify/functions/lib/venueLookup');
const { VENUE_DATES, venueOf, sameVenueName, fromBands, mergeVenueDates, runVenueDates } = require('../../netlify/functions/lib/venueDates');
const { handle } = require('../../netlify/functions/venue-dates');
const { report } = require('../../scripts/report-venue-dates');

const NOW = Date.parse('2026-12-26T14:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const FROM = '2026-12-25';

// ── Which venue ─────────────────────────────────────────────────────────

const rec = (id, name, city, state, extra = {}) => ({
  id, name, city: { name: city }, state: { stateCode: state }, country: { countryCode: 'US' },
  address: { line1: '1 Main St' }, location: { latitude: '39.6655', longitude: '-105.2057' }, ...extra,
});
const RR = { name: 'Red Rocks Amphitheatre', city: 'Morrison', state: 'CO', country: '' };
const ids = async (rows, asked = RR) => lookupVenueIds(asked, { apiKey: 'k', get: async () => ({ statusCode: 200, body: { _embedded: { venues: rows } } }) });

test('one building with several records gives all their ids', async () => {
  const rows = [
    rec('B', 'Red Rocks Amphitheatre', 'Morrison', 'CO', { address: { line1: '1 Main Street' }, location: { latitude: '39', longitude: '-105' } }),
    rec('A', 'Red Rocks Amphitheater', 'Morrison', 'CO'),
    rec('C', 'Red Rocks Amphitheatre', 'Morrison', 'CO', { address: {}, location: {} }),
    rec('P', 'Red Rocks Parking', 'Morrison', 'CO'),
  ];
  const r = await ids(rows);
  assert.deepStrictEqual([r.ids, r.reason], [['A', 'B', 'C'], null]);
});

test('two that could be different places are ambiguous, not a guess; none is not_found', async () => {
  const far = { address: { line1: '900 Elm Ave' }, location: { latitude: '39.80', longitude: '-105.2' } };
  assert.deepStrictEqual(await ids([rec('A', RR.name, 'Morrison', 'CO'), rec('B', RR.name, 'Morrison', 'CO', far)]), { ids: [], reason: 'ambiguous', name: null });
  const orpheum = { name: 'Orpheum', city: 'Springfield', state: '' };
  assert.strictEqual((await ids([rec('A', 'Orpheum', 'Springfield', 'IL'), rec('B', 'Orpheum', 'Springfield', 'MA')], orpheum)).reason, 'ambiguous');
  assert.strictEqual((await ids([rec('A', 'Orpheum Annex', 'Springfield', 'IL'), rec('B', 'Orpheum Hall', 'Springfield', 'IL')], orpheum)).reason, 'ambiguous');
  assert.deepStrictEqual(await ids([]), { ids: [], reason: 'not_found', name: null });
});

test('a common name past the first page is asked for again in its state', async () => {
  const urls = [];
  const get = async (u) => {
    urls.push(u);
    return { statusCode: 200, body: { page: { totalElements: 80 }, _embedded: { venues: [u.includes('stateCode=CO') ? rec('A', RR.name, 'Morrison', 'CO') : rec('X', RR.name, 'Elsewhere', 'NY')] } } };
  };
  assert.deepStrictEqual((await lookupVenueIds(RR, { apiKey: 'k', get })).ids, ['A']);
  assert.strictEqual(urls.length, 2);
});

test('a failure is null and a refusal says so, for both calls', async () => {
  const says = (statusCode) => ({ apiKey: 'k', get: async () => ({ statusCode, body: {} }) });
  assert.strictEqual(await lookupVenueIds(RR, says(500)), null);
  assert.deepStrictEqual(await lookupVenueIds(RR, says(429)), { quotaUsed: true });
  assert.strictEqual(await fetchVenueEvents(['A'], says(500)), null);
  assert.deepStrictEqual(await fetchVenueEvents(['A'], says(429)), { quotaUsed: true });
  assert.strictEqual(await fetchVenueEvents(['A'], {}), null);
});

test('fetchVenueEvents: music at those ids, every page, acts in order, no affiliate parameter', async () => {
  const urls = [];
  const get = async (u) => {
    urls.push(u);
    const page = Number(new URL(u).searchParams.get('page'));
    return { statusCode: 200, body: { page: { totalPages: 2 }, _embedded: { events: [{ id: `e${page}`, name: 'Goose', url: 'https://tm.example/1', dates: { start: { localDate: '2027-06-01' } }, _embedded: { attractions: [{ name: 'Goose' }, { name: 'Dawes' }] } }] } } };
  };
  const { events } = await fetchVenueEvents(['A', 'B'], { apiKey: 'k', get });
  assert.deepStrictEqual(events.map((e) => [e.id, e.bands, e.url]), [['e0', ['Goose', 'Dawes'], 'https://tm.example/1'], ['e1', ['Goose', 'Dawes'], 'https://tm.example/1']]);
  const q = new URL(urls[0]).searchParams;
  assert.deepStrictEqual([q.get('venueId'), q.get('classificationName'), q.get('attractionId')], ['A,B', 'music', null]);
});

test('one venue however it was typed; a city with its state in it; a name alone', () => {
  const id = (venueName, venueCity, venueState) => venueOf({ venueName, venueCity, venueState }).id;
  const one = id('Red Rocks Amphitheatre', 'Morrison', 'CO');
  assert.strictEqual(id('the red rocks amphitheater ', 'morrison', 'Colorado'), one);
  assert.notStrictEqual(id('Red Rocks Amphitheatre', 'Morrison', 'NY'), one);
  assert.strictEqual(venueOf({ venueName: 'Red Rocks', venueCity: 'Morrison, CO' }).state, 'CO');
  assert.strictEqual(venueOf({ venueName: 'O2', venueCity: 'London, UK' }).country, 'UK');
  assert.strictEqual(venueOf({ venueName: 'Ryman' }).city, '');
  assert.strictEqual(venueOf({ venueName: ' !! ' }), null);
});

// ── Merging ─────────────────────────────────────────────────────────────

const tm = (date, bands, extra = {}) => ({
  id: `${date}${bands[0]}`, name: bands[0], bands, date, venue: 'Red Rocks Amphitheatre', city: 'Morrison', state: 'CO', country: 'US',
  lat: 39.66, lng: -105.2, url: `https://tm.example/${encodeURIComponent(bands[0] || 'x')}`, ...extra,
});
const gap = (band, date, extra = {}) => ({ bands: [band], date, venue: 'Red Rocks', city: 'Morrison', state: 'CO', source: 'website', url: 'https://band.example', ...extra });
const merge = (p) => mergeVenueDates({ from: FROM, ...p });
const brief = (dates) => dates.map((d) => [d.date, d.band]);

test('two bands on one day are two shows; the same band listed twice is one', () => {
  const out = merge({ ticketmaster: [tm('2027-06-01', ['Goose']), tm('2027-06-01', ['Dawes']), tm('2027-06-01', ['Goose', 'Mikaela Davis'], { id: 'again' })] });
  assert.deepStrictEqual(brief(out), [['2027-06-01', 'Dawes'], ['2027-06-01', 'Goose']]);
});

test('co-headliners in either order are one show; a support act\'s own late show is another', () => {
  assert.strictEqual(merge({ ticketmaster: [tm('2027-06-01', ['Goose', 'Dawes']), tm('2027-06-01', ['Dawes', 'Goose'])] }).length, 1);
  assert.deepStrictEqual(brief(merge({ ticketmaster: [tm('2027-06-01', ['Goose', 'Dawes']), tm('2027-06-01', ['Dawes'])] })), [['2027-06-01', 'Dawes'], ['2027-06-01', 'Goose']]);
});

test('one show from two sources is one, Ticketmaster\'s; a followed support act adds nothing', () => {
  const out = merge({ ticketmaster: [tm('2027-06-01', ['Goose', 'Dawes'])], bands: [gap('Goose', '2027-06-01'), gap('Dawes', '2027-06-01'), gap('Phish', '2027-06-02')] });
  assert.deepStrictEqual(out.map((d) => [d.band, d.source]), [['Goose', 'ticketmaster'], ['Phish', 'website']]);
  const named = merge({ ticketmaster: [tm('2027-06-01', [], { name: 'An Evening with Goose' })], bands: [gap('Goose', '2027-06-01')] });
  assert.deepStrictEqual(brief(named), [['2027-06-01', 'An Evening with Goose']]);
});

test('parking and VIP: never a show of their own, never instead of the show', () => {
  const out = merge({ ticketmaster: [
    tm('2027-06-01', ['Goose'], { name: 'Goose - VIP Package', url: 'https://tm.example/vip' }), tm('2027-06-01', ['Goose']),
    tm('2027-06-01', [], { name: 'Parking: Goose' }), tm('2027-06-02', [], { name: 'Red Rocks Parking' }), tm('2027-06-02', ['Red Rocks Parking']),
  ] });
  assert.deepStrictEqual(out.map((d) => d.url), ['https://tm.example/Goose']);
});

test('cancelled is gone from every source, but only that band; postponed is said; the past is out', () => {
  const out = merge({
    ticketmaster: [
      tm('2027-06-01', ['Goose'], { status: 'cancelled' }), tm('2027-06-01', ['Goose'], { id: 'dup' }), tm('2027-06-01', ['Dawes']),
      tm('2027-06-03', ['Goose'], { status: 'postponed' }),
      tm('2027-06-04', ['Phish']), tm('2027-06-04', ['Phish'], { name: 'Phish - VIP Package', status: 'canceled' }),
      tm('2026-12-01', ['Goose']), tm(null, ['Goose']),
    ],
    bands: [gap('Goose', '2027-06-01')],
  });
  assert.deepStrictEqual(out.map((d) => [d.date, d.band, d.status]), [['2027-06-01', 'Dawes', null], ['2027-06-03', 'Goose', 'postponed'], ['2027-06-04', 'Phish', null]]);
});

test('a band\'s date counts only at the same venue in the same city', () => {
  assert.ok(sameVenueName('Red Rocks', 'Red Rocks Amphitheatre'));
  assert.ok(sameVenueName('The Orpheum Theatre', 'Orpheum'));
  for (const [a, b] of [['Moody Center', 'Moody Theater'], ['Madison Square Garden', 'The Theater at Madison Square Garden'], ['House of Blues', 'House of Blues Foundation Room'], ['', 'Red Rocks']]) assert.ok(!sameVenueName(a, b), `${a} / ${b}`);
  const venue = venueOf({ venueName: 'Red Rocks', venueCity: 'Morrison', venueState: 'Colorado' });
  const at = (d, checkedAtMs = NOW) => fromBands(venue, null, [{ name: 'Goose', checkedAtMs, dates: [{ date: '2027-06-01', venue: 'Red Rocks Amphitheatre', city: 'Morrison', state: 'CO', ...d }] }], NOW).length;
  assert.strictEqual(at({}), 1);
  assert.strictEqual(at({ state: null }), 1);
  assert.strictEqual(at({ state: 'IL' }), 0);
  assert.strictEqual(at({ city: 'Denver' }), 0);
  assert.strictEqual(at({}, NOW - 5 * DAY), 0, 'a band not checked for days');
  const london = venueOf({ venueName: 'The Palace', venueCity: 'London, UK' });
  assert.strictEqual(fromBands(london, null, [{ name: 'X', checkedAtMs: NOW, dates: [{ date: '2027-06-01', venue: 'Palace', city: 'London', state: 'ON', country: 'CA' }] }], NOW).length, 0);
});

// ── The run ─────────────────────────────────────────────────────────────

const ALICE = 'aliceUid000001';
const BOB = 'bobUid00000001';
const GUEST = 'guestUid000001';

function setup() {
  const db = createFakeDb();
  const token = (uid, provider) => ({ uid, firebase: { sign_in_provider: provider, identities: {} } });
  __setTestFirebase({ db, auth: createFakeAuth({ users: [{ uid: ALICE }, { uid: BOB }], tokens: { alice: token(ALICE, 'password'), bob: token(BOB, 'password'), guest: token(GUEST, 'anonymous') } }) });
  return db;
}
function list(db, uid, venueName, venueCity, venueState = null) {
  const venueKey = `${venueName}::${venueCity || ''}`.toLowerCase();
  db._put(`bucketListVenues/${uid}_${venueKey}`, { userId: uid, venueKey, venueName, venueCity, venueState });
  const { id } = venueOf({ venueName, venueCity, venueState });
  return `${VENUE_DATES}/${id}`;
}
const job = (db, over = {}) => runVenueDates({
  db, now: () => NOW, findIds: async (v) => ({ ids: [v.name], reason: null, name: v.name }), fetchEvents: async () => ({ events: [tm('2027-06-01', ['Goose'])] }), ...over,
});
const quietly = async (fn) => { const w = console.warn; console.warn = () => {}; try { return await fn(); } finally { console.warn = w; } };

test('each venue once however many people list it, with no uid stored; nobody\'s list is no calls', async () => {
  const db = setup();
  assert.strictEqual((await job(db)).venues, 0);
  const path = list(db, ALICE, 'Red Rocks', 'Morrison', 'CO');
  list(db, BOB, 'The Red Rocks', 'morrison', 'Colorado');
  const asked = [];
  const t = await job(db, { fetchEvents: async (i) => { asked.push(i); return { events: [tm('2027-06-01', ['Goose'])] }; } });
  assert.deepStrictEqual([t.venues, t.checked, t.listed, t.shows, asked.length], [1, 1, 1, 1, 1]);
  assert.ok(!JSON.stringify(db._get(path)).includes('Uid'));
});

test('two spellings of one building cost one events call', async () => {
  const db = setup();
  list(db, ALICE, 'Red Rocks', 'Morrison', 'CO');
  list(db, BOB, 'Red Rocks Amphitheatre', 'Morrison', 'CO');
  let calls = 0;
  await job(db, { findIds: async () => ({ ids: ['A'], reason: null, name: 'Red Rocks' }), fetchEvents: async () => { calls++; return { events: [] }; } });
  assert.strictEqual(calls, 1);
});

test('ids are looked up once a month, or once a week when there were none', async () => {
  const db = setup();
  list(db, ALICE, 'Red Rocks', 'Morrison', 'CO');
  list(db, ALICE, 'The Barn', 'Lyons', 'CO');
  let looked = [];
  const at = async (days) => {
    looked = [];
    await job(db, { now: () => NOW + days * DAY, findIds: async (v) => { looked.push(v.name); return v.name === 'The Barn' ? { ids: [], reason: 'not_found', name: null } : { ids: ['A'], reason: null, name: v.name }; } });
    return looked.sort();
  };
  assert.deepStrictEqual(await at(0), ['Red Rocks', 'The Barn']);
  assert.deepStrictEqual(await at(1), []);
  assert.deepStrictEqual(await at(8), ['The Barn']);
  assert.deepStrictEqual(await at(31), ['Red Rocks', 'The Barn']);
});

test('a failed check keeps the dates it had; the next good one replaces them', async () => {
  const db = setup();
  const path = list(db, ALICE, 'Red Rocks', 'Morrison', 'CO');
  await job(db);
  const t = await quietly(() => job(db, { now: () => NOW + DAY, fetchEvents: async () => null }));
  assert.strictEqual(t.failed, 1);
  assert.deepStrictEqual([db._get(path).dates.length, db._get(path).checkedAtMs, db._get(path).triedAtMs], [1, NOW, NOW + DAY]);
  await job(db, { now: () => NOW + 2 * DAY, fetchEvents: async () => ({ events: [] }) });
  assert.strictEqual(db._get(path).dates.length, 0);
});

test('a failed re-lookup of the ids still checks with the ones it had', async () => {
  const db = setup();
  const path = list(db, ALICE, 'Red Rocks', 'Morrison', 'CO');
  await job(db);
  const t = await job(db, { now: () => NOW + 31 * DAY, findIds: async () => null });
  assert.deepStrictEqual([t.checked, db._get(path).tmVenueIds, db._get(path).lookedUpAtMs], [1, ['Red Rocks'], NOW]);
});

test('quota used up: retried once, then the run stops and the rest go first tomorrow', async () => {
  const db = setup();
  const paths = ['A Room', 'B Room', 'C Room'].map((n) => list(db, ALICE, n, 'Denver', 'CO'));
  await job(db, { fetchEvents: async () => ({ events: [tm('2027-06-01', ['Goose'])] }) });
  let calls = 0;
  const t = await quietly(() => job(db, { now: () => NOW + DAY, fetchEvents: async ([n]) => { calls++; return n === 'A Room' ? { events: [] } : { quotaUsed: true }; } }));
  assert.deepStrictEqual([t.quotaUsed, t.checked, t.failed, t.notReached, calls], [true, 1, 1, 1, 3]);
  paths.slice(1).forEach((p) => assert.deepStrictEqual([db._get(p).dates.length, db._get(p).triedAtMs], [1, NOW]));
  const order = [];
  await job(db, { now: () => NOW + 2 * DAY, fetchEvents: async ([n]) => { order.push(n); return { events: [] }; } });
  assert.strictEqual(order[2], 'A Room');
  // One refusal is the five a second, not the day's limit.
  let first = true;
  const spike = await job(db, { fetchEvents: async () => { if (first) { first = false; return { quotaUsed: true }; } return { events: [] }; } });
  assert.deepStrictEqual([spike.quotaUsed, spike.checked], [false, 3]);
});

test('its own share of the calls and the clock both end the run', async () => {
  const db = setup();
  ['A Room', 'B Room', 'C Room'].forEach((n) => list(db, ALICE, n, 'Denver', 'CO'));
  let n = 0;
  const capped = await job(db, { calls: () => n, maxCalls: 2, fetchEvents: async () => { n++; return { events: [] }; } });
  assert.deepStrictEqual([capped.checked, capped.notReached, capped.calls], [2, 1, 2]);
  assert.strictEqual((await job(db, { deadline: NOW - 1 })).notReached, 3);
});

test('one person\'s long list is cut at 200', async () => {
  const db = setup();
  for (let i = 0; i < 230; i++) list(db, ALICE, `Room ${i}`, 'Denver', 'CO');
  list(db, BOB, 'Red Rocks', 'Morrison', 'CO');
  assert.strictEqual((await job(db)).venues, 201);
});

// ── The endpoint ────────────────────────────────────────────────────────

const ask = async (token, body = {}, now = NOW) => {
  const res = await handle({ httpMethod: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body) }, { now: () => now });
  return { status: res.statusCode, ...JSON.parse(res.body) };
};

test('venue-dates: signed in only, own venues only, and why there are none', async () => {
  const db = setup();
  list(db, ALICE, 'Red Rocks', 'Morrison', 'CO');
  list(db, ALICE, 'Paradiso', 'Paris', 'TX');
  list(db, ALICE, 'The Barn', 'Lyons', 'CO');
  list(db, ALICE, 'Zed Hall', null);
  list(db, BOB, 'Ryman', 'Nashville', 'TN');
  db._put('bandTourDates/x', { name: 'Billy Strings', checkedAtMs: NOW, dates: [gap('', '2027-07-01', { venue: 'The Barn', city: 'Lyons' })] });
  const reasons = { 'The Barn': 'not_found', Paradiso: 'ambiguous' };
  const looked = [];
  await job(db, { findIds: async (v) => { looked.push(v.name); return reasons[v.name] ? { ids: [], reason: reasons[v.name], name: null } : { ids: [v.name], reason: null, name: v.name }; } });
  assert.ok(!looked.includes('Zed Hall'), 'no city, nothing asked');
  list(db, ALICE, 'Added Today', 'Denver', 'CO');

  assert.strictEqual((await ask(null)).status, 401);
  const r = await ask('alice', { uid: BOB, venues: ['Ryman'] });
  assert.deepStrictEqual(r.venues.map((v) => [v.name, v.status, v.reason, v.dates.map((d) => d.band)]), [
    ['Added Today', 'pending', null, []],
    ['Paradiso', 'unlisted', 'ambiguous', []],
    ['Red Rocks', 'ok', null, ['Goose']],
    ['The Barn', 'unlisted', 'not_found', ['Billy Strings']],
    ['Zed Hall', 'unlisted', 'no_city', []],
  ]);
  const red = r.venues[2];
  assert.strictEqual(red.key, 'red rocks::morrison');
  assert.deepStrictEqual(red.dates[0], {
    band: 'Goose', bands: ['Goose'], date: '2027-06-01', venue: 'Red Rocks Amphitheatre', city: 'Morrison', state: 'CO', country: 'US',
    url: 'https://tm.example/Goose', source: 'ticketmaster', status: null, miles: null,
  });
  assert.ok(!JSON.stringify(r).includes('tmVenueId'));
});

test('venue-dates: stale shows no dates; a venue only ever tried is still pending', async () => {
  const db = setup();
  list(db, ALICE, 'Red Rocks', 'Morrison', 'CO');
  await quietly(() => job(db, { findIds: async () => null }));
  assert.strictEqual((await ask('alice')).venues[0].status, 'pending');
  await job(db);
  const old = (await ask('alice', {}, NOW + 5 * DAY)).venues[0];
  assert.deepStrictEqual([old.status, old.dates], ['stale', []]);
});

test('venue-dates: a guest may ask; no venues is an empty list; today and miles are the caller\'s', async () => {
  const db = setup();
  assert.deepStrictEqual((await ask('guest')).venues, []);
  list(db, GUEST, 'Red Rocks', 'Morrison', 'CO');
  db._put(`alertSettings/${GUEST}`, { homeLocation: { label: 'Boulder, CO', lat: 40.01, lng: -105.27 }, alertRadiusMiles: 50 });
  await job(db, { fetchEvents: async () => ({ events: [tm('2026-12-25', ['Dawes']), tm('2026-12-26', ['Goose'])] }) });
  const r = await ask('guest', { today: '2026-12-26' });
  assert.deepStrictEqual(brief(r.venues[0].dates), [['2026-12-26', 'Goose']]);
  assert.ok(r.nearMiles === 50 && r.venues[0].dates[0].miles > 15);
  assert.ok(!JSON.stringify(r).includes('Boulder'));
});

test('the report counts venues and calls, and names only the list it was asked for', async () => {
  const db = setup();
  list(db, ALICE, 'Red Rocks', 'Morrison', 'CO');
  list(db, BOB, 'Red Rocks', 'Morrison', 'CO');
  list(db, BOB, 'The Barn', 'Lyons', 'CO');
  await job(db, { findIds: async (v) => (v.name === 'The Barn' ? { ids: [], reason: 'not_found', name: null } : { ids: ['A'], reason: null, name: v.name }) });
  list(db, BOB, 'Ryman', 'Nashville', 'TN');
  const docs = async (c) => (await db.collection(c).get()).docs;
  const r = report(await docs('bucketListVenues'), await docs(VENUE_DATES), { uid: ALICE, now: NOW });
  assert.deepStrictEqual(r, { venues: 3, ok: 1, unlisted: 1, stale: 0, pending: 1, callsADay: 2, mine: [{ name: 'Red Rocks', status: 'ok', reason: null, shows: 1 }] });
});

run();
