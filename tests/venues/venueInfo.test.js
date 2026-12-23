/**
 * Venue pages' location and visiting details (5.60.77):
 *   - only the right venue counts, never the nearest guess
 *   - the function: signed in, cached, limited, and safe when it fails
 *   - whose words are shown, and the map links
 *
 *   node tests/venues/venueInfo.test.js
 */

const { test, run } = require('../email/harness');
const assert = require('node:assert');
const { createFakeDb, createFakeAuth } = require('../email/fakeFirestore');
const { __setTestFirebase } = require('../../netlify/functions/lib/firebaseAdmin');
const { lookupVenue, pickVenue, mapVenue, plain } = require('../../netlify/functions/lib/venueLookup');
const { handle, cacheId, VENUE_INFO } = require('../../netlify/functions/venue-info');
const { visitDetails, addressLine, mapLinks, mapEmbed } = require('../../lib/venueDetails');
const { countryCode, countryName } = require('../../lib/countryCode');

const NOW = Date.parse('2026-12-22T14:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const v = (name, city, state, cc = 'US', extra = {}) => ({
  name, city: { name: city }, state: { stateCode: state }, country: { countryCode: cc },
  address: { line1: '1 Main St' }, location: { latitude: '39.6655', longitude: '-105.2057' }, ...extra,
});

test('countries: names, codes, everyday spellings, and nothing for a mistake', () => {
  for (const c of ['United States', 'USA', 'u.s.a.', 'us', 'United States of America']) assert.strictEqual(countryCode(c), 'US', c);
  for (const c of ['UK', 'England', 'United Kingdom', 'Scotland']) assert.strictEqual(countryCode(c), 'GB', c);
  assert.strictEqual(countryCode('The Netherlands'), 'NL');
  assert.strictEqual(countryCode('México'), 'MX');
  assert.strictEqual(countryCode('Germany'), 'DE');
  for (const c of ['', null, 'Narnia', 'ZZ']) assert.strictEqual(countryCode(c), null);
  assert.strictEqual(countryName('US'), 'United States');
});

test('the venue with that name in that city, state and country', () => {
  const rows = [v('The Fillmore', 'Philadelphia', 'PA'), v('The Fillmore', 'San Francisco', 'CA'), v('Fillmore Auditorium', 'Denver', 'CO')];
  assert.strictEqual(pickVenue(rows, { name: 'Fillmore', city: 'San Francisco', state: 'CA' }), rows[1]);
  assert.strictEqual(pickVenue(rows, { name: 'The Fillmore', city: 'Boston' }), null);
  assert.strictEqual(pickVenue([v('Paradiso', 'Paris', 'TX')], { name: 'Paradiso', city: 'Paris', country: 'France' }), null);
  assert.strictEqual(pickVenue([v('Red Rocks Amphitheatre', 'Morrison', 'CO')], { name: 'Red Rocks Amphitheater', city: 'morrison', state: 'Colorado' }), null, 'a full state name needs the record to have it');
});

test('two states with the same city and name is no answer; a street address wins otherwise', () => {
  assert.strictEqual(pickVenue([v('Orpheum', 'Springfield', 'IL'), v('Orpheum', 'Springfield', 'MA')], { name: 'Orpheum', city: 'Springfield' }), null);
  const bare = v('Orpheum', 'Boston', 'MA', 'US', { address: {}, upcomingEvents: { _total: 90 } });
  const street = v('Orpheum', 'Boston', 'MA');
  assert.strictEqual(pickVenue([bare, street], { name: 'Orpheum', city: 'Boston' }), street);
});

test('a longer name counts only when it is the single one in town, and a parking lot never does', () => {
  const rr = v('Red Rocks Amphitheatre', 'Morrison', 'CO');
  assert.strictEqual(pickVenue([rr, v('Red Rocks Parking', 'Morrison', 'CO')], { name: 'Red Rocks', city: 'Morrison', state: 'CO' }), rr);
  assert.strictEqual(pickVenue([rr, v('Red Rocks Visitor Center', 'Morrison', 'CO')], { name: 'Red Rocks', city: 'Morrison', state: 'CO' }), null);
});

test('text is plain, short and never invented; a 0,0 place is no place', () => {
  assert.strictEqual(plain('<p>Lot A &amp; B</p><script>x</script>  $20'), 'Lot A & B\nx $20');
  assert.ok(plain('word '.repeat(500)).length <= 1201);
  const m = mapVenue(v('X', 'Y', 'CO', 'US', { location: { latitude: '0', longitude: '0' }, url: 'javascript:alert(1)', parkingDetail: ' ' }));
  assert.deepStrictEqual([m.lat, m.lng, m.url, m.parking, m.address], [null, null, null, null, '1 Main St']);
});

test('lookupVenue: null when Ticketmaster fails, { venue: null } when it has none', async () => {
  const q = { name: 'Red Rocks', city: 'Morrison', state: 'CO', country: 'USA' };
  let url;
  const ok = await lookupVenue(q, { apiKey: 'k', get: async (u) => { url = u; return { statusCode: 200, body: { _embedded: { venues: [v('Red Rocks', 'Morrison', 'CO')] } } }; } });
  assert.strictEqual(ok.venue.lat, 39.6655);
  assert.ok(url.includes('countryCode=US'));
  assert.deepStrictEqual(await lookupVenue(q, { apiKey: 'k', get: async () => ({ statusCode: 200, body: {} }) }), { venue: null });
  assert.strictEqual(await lookupVenue(q, { apiKey: 'k', get: async () => ({ statusCode: 429, body: {} }) }), null);
  assert.strictEqual(await lookupVenue(q, {}), null);
});

function setup() {
  const db = createFakeDb();
  __setTestFirebase({ db, auth: createFakeAuth({ users: [{ uid: 'alice', email: 'a@example.com' }], tokens: { alice: { uid: 'alice', email: 'a@example.com', firebase: { sign_in_provider: 'password' } } } }) });
  return db;
}
const ask = async (token, body, opts) => {
  const r = await handle({ httpMethod: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body) }, { apiKey: 'k', now: () => NOW, ...opts });
  return { status: r.statusCode, ...JSON.parse(r.body) };
};
const RR = { name: 'Red Rocks', city: 'Morrison', state: 'CO', country: 'United States' };

test('venue-info: sign-in needed; one lookup serves everyone until it is old', async () => {
  setup();
  let calls = 0;
  const lookup = async () => { calls++; return { venue: { name: 'Red Rocks', address: '1 Main St' } }; };
  assert.strictEqual((await ask(null, RR, { lookup })).status, 401);
  assert.strictEqual((await ask('alice', RR, { lookup })).venue.address, '1 Main St');
  await ask('alice', { ...RR, name: ' the RED ROCKS ', country: 'USA' }, { lookup });
  assert.strictEqual(calls, 1);
  await ask('alice', RR, { lookup, now: () => NOW + 29 * DAY });
  assert.strictEqual(calls, 1);
  await ask('alice', RR, { lookup, now: () => NOW + 31 * DAY });
  assert.strictEqual(calls, 2);
});

test('venue-info: "not listed" is kept a week, a failure not at all, and no city asks nothing', async () => {
  const db = setup();
  let calls = 0;
  const none = async () => { calls++; return { venue: null }; };
  await ask('alice', RR, { lookup: none });
  await ask('alice', RR, { lookup: none, now: () => NOW + 6 * DAY });
  assert.strictEqual(calls, 1);
  await ask('alice', RR, { lookup: none, now: () => NOW + 8 * DAY });
  assert.strictEqual(calls, 2);
  const other = { name: 'Ryman', city: 'Nashville' };
  const failed = await ask('alice', other, { lookup: async () => null });
  assert.deepStrictEqual([failed.status, failed.venue], [200, null]);
  assert.ok(!db._get(`${VENUE_INFO}/${cacheId({ ...other, state: '', country: '' })}`));
  await ask('alice', { name: 'Ryman' }, { lookup: none });
  await ask('alice', { name: '!!', city: 'Nashville' }, { lookup: none });
  assert.strictEqual(calls, 2);
});

test('venue-info: 40 lookups a day each, and a cached venue still answers after that', async () => {
  setup();
  let calls = 0;
  const lookup = async () => { calls++; return { venue: { name: 'X' } }; };
  for (let i = 0; i < 45; i++) await ask('alice', { name: `Venue number ${i}`, city: 'Denver' }, { lookup });
  assert.strictEqual(calls, 40);
  assert.ok((await ask('alice', { name: 'Venue number 1', city: 'Denver' }, { lookup })).venue);
});

test('venue-info: with no place for the venue it says where the city is, unless that is a guess', async () => {
  setup();
  const near = (at, lat, lng) => assert.ok(at && Math.abs(at.lat - lat) < 0.2 && Math.abs(at.lng - lng) < 0.2, JSON.stringify(at));
  const noKey = await ask('alice', RR, { apiKey: '' });
  assert.strictEqual(noKey.venue, null);
  near(noKey.cityAt, 39.65, -105.19);
  near((await ask('alice', { name: 'Paradiso', city: 'Amsterdam', country: 'Netherlands' }, { lookup: async () => ({ venue: null }) })).cityAt, 52.37, 4.9);
  near((await ask('alice', { ...RR, name: 'No Spot' }, { lookup: async () => ({ venue: { name: 'No Spot', lat: null, lng: null } }) })).cityAt, 39.65, -105.19);
  assert.strictEqual((await ask('alice', { ...RR, name: 'Placed' }, { lookup: async () => ({ venue: { name: 'Placed', lat: 39.6, lng: -105.2 } }) })).cityAt, null);
  assert.strictEqual((await ask('alice', { name: 'The Hall', city: 'Springfield' }, { apiKey: '' })).cityAt, null);
  assert.strictEqual((await ask('alice', { name: 'The Hall', city: 'Nowhereville' }, { apiKey: '' })).cityAt, null);
});

test('details: the venue\'s own words need verification, and win on the same subject', () => {
  const doc = { isVerified: true, doorTimes: '7 PM', parkingInfo: 'Lot B', address: ' 9 Own Rd ' };
  const info = { parking: 'Garage', ageRule: '18+', address: '1 Main St', city: 'Morrison', state: 'CO', postalCode: '80465' };
  assert.deepStrictEqual(visitDetails(doc, info), {
    venue: [{ label: 'Doors', text: '7 PM' }, { label: 'Parking', text: 'Lot B' }],
    ticketmaster: [{ label: 'Ages', text: '18+' }],
  });
  assert.deepStrictEqual(visitDetails({ ...doc, isVerified: false }, info).venue, []);
  assert.strictEqual(addressLine(doc, info), '9 Own Rd');
  assert.strictEqual(addressLine({ ...doc, isVerified: false }, info), '1 Main St, Morrison, CO 80465');
  assert.strictEqual(addressLine(null, null), null);
  assert.deepStrictEqual(visitDetails(null, null), { venue: [], ticketmaster: [] });
});

test('map links carry the venue, and there is no embed without a place', () => {
  const l = mapLinks({ name: 'Tom & Jerry\'s', city: 'Denver', state: 'CO' });
  assert.strictEqual(new URL(l.directions).searchParams.get('destination'), 'Tom & Jerry\'s, Denver, CO');
  assert.ok(new URL(l.bars).searchParams.get('query').startsWith('bars near Tom & Jerry'));
  assert.strictEqual(mapEmbed(null, null), null);
  assert.strictEqual(new URL(mapEmbed(39.65, -105.19, { city: true })).searchParams.get('marker'), null);
  const e = new URL(mapEmbed(39.6655, -105.2057));
  assert.strictEqual(e.searchParams.get('marker'), '39.66550,-105.20570');
  const [w, s, east, n] = e.searchParams.get('bbox').split(',').map(Number);
  assert.ok(w < -105.2057 && east > -105.2057 && s < 39.6655 && n > 39.6655);
});

test('showPlace: an upcoming show\'s "Morrison, CO" is a city and a state (fixtures/venues, shared with the native app)', () => {
  const { showPlace } = require('../../lib/venueDetails');
  const { cases } = require('../../fixtures/venues/show-places.json');
  assert.ok(cases.length > 10);
  cases.forEach(({ show, place }) => assert.deepStrictEqual(showPlace(show), place, JSON.stringify(show)));
});

run('Venue info');
