/**
 * find-show-states (5.60.86): the state of a show the map couldn't place.
 * Never a guess, only the caller's own shows, and nothing is written.
 *
 *   node tests/stats/findShowStates.test.js
 */

const { test, run } = require('../email/harness');
const assert = require('node:assert');
const { createFakeDb, createFakeAuth } = require('../email/fakeFirestore');
const { __setTestFirebase } = require('../../netlify/functions/lib/firebaseAdmin');
const { handle } = require('../../netlify/functions/find-show-states');
const { lookupVenueState } = require('../../netlify/functions/lib/venueLookup');

const NOW = Date.parse('2026-12-27T14:00:00Z');
const show = (city, extra = {}) => ({ artist: 'Goose', venue: 'Fox Theater', city, date: '2024-05-05', ...extra });
const setlistIn = (name, stateCode, code = 'US') => ({ venue: { name: 'Fox Theater', city: { name, stateCode, country: { code, name: code } } } });

async function setup(shows, other = {}) {
  const db = createFakeDb();
  const user = (uid) => ({ uid, email: `${uid}@example.com`, firebase: { sign_in_provider: 'password' } });
  __setTestFirebase({ db, auth: createFakeAuth({ users: [{ uid: 'alice', email: 'alice@example.com' }], tokens: { alice: user('alice') } }) });
  for (const [id, s] of Object.entries(shows)) await db.doc(`users/alice/shows/${id}`).set(s);
  for (const [id, s] of Object.entries(other)) await db.doc(`users/bob/shows/${id}`).set(s);
  return db;
}
const none = { setlists: {}, notFound: [], pending: [] };
const ask = async (groups, opts = {}, token = 'alice') => {
  const r = await handle(
    { httpMethod: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify({ groups }) },
    { setlistKey: 'k', ticketmasterKey: 'k', now: () => NOW, setlists: async () => none, venueState: async () => ({ state: null, country: null }), ...opts },
  );
  return { status: r.statusCode, ...JSON.parse(r.body) };
};
const CA = { state: 'CA', country: 'US', countryName: 'United States' };

test('setlist.fm knows the state of its own setlist, and nothing is saved', async () => {
  const db = await setup({ a: show('Oakland', { setlistfmId: '63de4613' }) });
  const r = await ask([['a']], { setlists: async (_, ids) => ({ ...none, setlists: { [ids[0]]: setlistIn('Oakland', 'CA') } }) });
  assert.deepStrictEqual(r.results, [{ status: 'found', option: CA, source: 'setlistfm' }]);
  assert.deepStrictEqual((await db.doc('users/alice/shows/a').get()).data(), show('Oakland', { setlistfmId: '63de4613' }));
});

test('setlist.fm in another city or country is no answer', async () => {
  await setup({ a: show('Oakland', { setlistfmId: '63de4613' }), b: show('Portland', { setlistfmId: '63de4614', country: 'United States' }) });
  const r = await ask([['a'], ['b']], { setlists: async () => ({ ...none, setlists: { '63de4613': setlistIn('Berkeley', 'CA'), '63de4614': setlistIn('Portland', '08', 'AU') } }) });
  assert.deepStrictEqual(r.results.map((x) => x.status), ['unclear', 'unclear']);
});

test('no setlist.fm link: Ticketmaster is asked, once for the venue', async () => {
  await setup({ a: show('Oakland'), b: show('Oakland') });
  let calls = 0;
  const r = await ask([['a', 'b']], { venueState: async (q) => { calls++; assert.strictEqual(q.name, 'Fox Theater'); return { state: 'CA', country: 'US' }; } });
  assert.deepStrictEqual(r.results, [{ status: 'found', option: CA, source: 'ticketmaster' }]);
  assert.strictEqual(calls, 1);
});

test('rate limited on setlist.fm: pending, and Ticketmaster is not asked instead', async () => {
  await setup({ a: show('Oakland', { setlistfmId: '63de4613' }) });
  const r = await ask([['a']], { setlists: async (_, ids) => ({ ...none, pending: ids }), venueState: async () => { throw new Error('asked'); } });
  assert.strictEqual(r.results[0].status, 'pending');
});

test('a show that is already one place, has no city, or is gone is left alone', async () => {
  await setup({ a: show('Oakland', { state: 'CA' }), b: show('') });
  const r = await ask([['a'], ['b'], ['gone']], { venueState: async () => { throw new Error('asked'); } });
  assert.deepStrictEqual(r.results.map((x) => x.status), ['unclear', 'unclear', 'unclear']);
});

test('sign-in needed, only your own shows, and the request is checked', async () => {
  await setup({}, { b1: show('Oakland', { setlistfmId: '63de4613' }) });
  assert.strictEqual((await ask([['b1']], {}, null)).status, 401);
  assert.strictEqual((await ask([['b1']], { venueState: async () => { throw new Error('asked'); } })).results[0].status, 'unclear');
  for (const bad of [null, [], [[]], ['a'], [['a/b']], [['..']], [[1]], Array(7).fill(['a']), [Array(6).fill('a')]]) {
    assert.strictEqual((await ask(bad)).status, 400, JSON.stringify(bad));
  }
});

test('60 requests a day each', async () => {
  await setup({});
  for (let i = 0; i < 60; i++) assert.strictEqual((await ask([['a']])).status, 200);
  assert.strictEqual((await ask([['a']])).status, 429);
});

test('Ticketmaster: the exact name, in one state only, from a complete list', async () => {
  const v = (name, city, state, cc = 'US') => ({ name, city: { name: city }, state: { stateCode: state }, country: { countryCode: cc } });
  const look = (venues, total = venues.length, q = {}) => lookupVenueState({ name: 'Fox Theatre', city: 'Oakland', ...q }, {
    apiKey: 'k', get: async () => ({ statusCode: 200, body: { _embedded: { venues }, page: { totalElements: total } } }),
  });
  const ca = v('Fox Theater', 'Oakland', 'CA');
  const nobody = { state: null, country: null };
  assert.deepStrictEqual(await look([ca, ca, v('Fox Theater', 'Tucson', 'AZ')]), { state: 'CA', country: 'US' });
  assert.deepStrictEqual(await look([ca, v('Fox Theater', 'Oakland', 'MD')]), nobody);
  assert.deepStrictEqual(await look([v('Fox Theater Lounge', 'Oakland', 'CA')]), nobody);
  assert.deepStrictEqual(await look([ca], 300), nobody);
  assert.deepStrictEqual(await look([ca], 1, { country: 'Canada' }), nobody);
  assert.strictEqual(await lookupVenueState({ name: 'X', city: 'Y' }, { apiKey: 'k', get: async () => ({ statusCode: 429, body: {} }) }), null);
});

run();
