/**
 * community-rating (5.60.60): a show's score on its band's Songfish archive,
 * read from the show page's badge, cached a day, behind the metadata limit.
 *
 *   node tests/setlists/communityRating.test.js
 */

const { test, run } = require('../email/harness');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createFakeDb } = require('../email/fakeFirestore');
const { __setTestFirebase } = require('../../netlify/functions/lib/firebaseAdmin');
const fn = require('../../netlify/functions/community-rating');
const {
  parseRatingBadge, permalinkFor, lookUpRating, cacheKey, CACHE_COLLECTION, CACHE_TTL_MS,
} = require('../../netlify/functions/lib/communityRating');

const PAGE = fs.readFileSync(path.join(__dirname, 'fixture-elgoose-show.html'), 'utf8');
const PERMALINK = 'goose-june-15-2024-constellation-brands-marvin-sands-performing-arts-center-canandaigua-ny-usa.html';
const SHOWS = { error: false, data: [{ artist_id: 1, artist: 'Goose', permalink: PERMALINK, showdate: '2024-06-15' }] };
const PAGE_URL = `https://elgoose.net/setlists/${PERMALINK}`;

function deps(overrides = {}) {
  const calls = [];
  return {
    calls,
    db: overrides.db || createFakeDb(),
    now: overrides.now || Date.UTC(2026, 11, 6),
    fetchJson: async (url) => { calls.push(url); return overrides.json || { status: 200, data: SHOWS }; },
    fetchText: async (url) => { calls.push(url); return overrides.page || { status: 200, text: PAGE }; },
    beforeUpstream: overrides.beforeUpstream,
  };
}

test('the badge on a real elgoose.net page reads as 4.3 / 5 from 20 ratings', () => {
  assert.deepStrictEqual(parseRatingBadge(PAGE), { average: 4.3, scale: 5, count: 20 });
});

test('no badge, nobody rated, or nonsense: no score', () => {
  assert.strictEqual(parseRatingBadge('<html></html>'), null);
  assert.strictEqual(parseRatingBadge(PAGE.replace('20 rating(s)', '0 rating(s)')), null);
  assert.strictEqual(parseRatingBadge(PAGE.replace('>4.3<', '>9.9<')), null, 'above the scale');
  assert.strictEqual(parseRatingBadge(null), null);
});

test('the permalink comes from the day’s show list, for the mapped artist only', () => {
  const site = { baseUrl: 'https://elgoose.net' };
  assert.strictEqual(permalinkFor(SHOWS.data, 1, site), PAGE_URL);
  assert.strictEqual(permalinkFor(SHOWS.data, 2, site), null);
  assert.strictEqual(permalinkFor([{ artist_id: 1, permalink: '../../etc/passwd' }], 1, site), null);
  assert.strictEqual(permalinkFor([{ artist_id: 1, permalink: 'https://evil.example/x.html' }], 1, site), null);
});

test('a Goose show: two requests, then the cache for a day', async () => {
  const d = deps();
  const first = await lookUpRating({ artist: 'Goose', date: '2024-06-15' }, d);
  assert.deepStrictEqual(first.rating, {
    site: 'elgoose.net', label: 'El Goose', average: 4.3, scale: 5, count: 20, url: PAGE_URL,
  });
  assert.deepStrictEqual(d.calls, ['https://elgoose.net/api/v2/shows/showdate/2024-06-15.json', PAGE_URL]);
  const again = await lookUpRating({ artist: 'goose', date: '2024-06-15' }, { ...d, now: d.now + CACHE_TTL_MS - 1 });
  assert.strictEqual(again.cached, true);
  assert.strictEqual(again.rating.average, 4.3);
  assert.strictEqual(d.calls.length, 2, 'no new requests inside the day');
  const doc = d.db._list(CACHE_COLLECTION)[0];
  assert.strictEqual(doc.id, cacheKey('elgoose', 1, '2024-06-15'));
});

test('after a day it asks again', async () => {
  const d = deps();
  await lookUpRating({ artist: 'Goose', date: '2024-06-15' }, d);
  await lookUpRating({ artist: 'Goose', date: '2024-06-15' }, { ...d, now: d.now + CACHE_TTL_MS + 1 });
  assert.strictEqual(d.calls.length, 4);
});

test('a band no enabled archive covers: nothing is asked, nothing cached', async () => {
  const d = deps();
  const r = await lookUpRating({ artist: 'Phish', date: '2024-06-15' }, d);
  assert.deepStrictEqual(r, { rating: null, cached: false, unmapped: true });
  assert.strictEqual(d.calls.length, 0);
  assert.strictEqual(d.db._list(CACHE_COLLECTION).length, 0);
});

test('an unrated show is cached as "no score"; a failed upstream is not cached', async () => {
  const d = deps({ page: { status: 200, text: '<html>no badge</html>' } });
  assert.strictEqual((await lookUpRating({ artist: 'Goose', date: '2024-06-15' }, d)).rating, null);
  assert.strictEqual(d.db._list(CACHE_COLLECTION).length, 1);

  const bad = deps({ page: { status: 503, text: '' } });
  await assert.rejects(() => lookUpRating({ artist: 'Goose', date: '2024-06-15' }, bad));
  assert.strictEqual(bad.db._list(CACHE_COLLECTION).length, 0);
});

test('the metadata limit is checked before the site is asked', async () => {
  const refusal = { statusCode: 429, body: '{}' };
  const d = deps({ beforeUpstream: async () => refusal });
  const r = await lookUpRating({ artist: 'Goose', date: '2024-06-15' }, d);
  assert.strictEqual(r.refused, refusal);
  assert.strictEqual(d.calls.length, 0);
});

test('the function: validates input, answers CORS, never fails a show page', async () => {
  const db = createFakeDb();
  __setTestFirebase({ db });
  const call = (q, method = 'GET') => fn.handler({ httpMethod: method, headers: { origin: 'capacitor://localhost', 'x-nf-client-connection-ip': '203.0.113.9' }, queryStringParameters: q });

  assert.strictEqual((await call({ artist: 'Goose', date: '2024-13-40' })).statusCode, 400);
  assert.strictEqual((await call({ date: '2024-06-15' })).statusCode, 400);
  assert.strictEqual((await call({}, 'POST')).statusCode, 405);
  assert.strictEqual((await call({}, 'OPTIONS')).statusCode, 204);

  fn.__setFetch(async (url) => (url.endsWith('.json')
    ? { status: 200, json: async () => SHOWS }
    : { status: 200, text: async () => PAGE }));
  const ok = await call({ artist: 'Goose', date: '2024-06-15' });
  assert.strictEqual(ok.statusCode, 200);
  assert.strictEqual(JSON.parse(ok.body).rating.count, 20);
  assert.match(ok.headers['Cache-Control'], /s-maxage=21600/);
  assert.strictEqual(ok.headers['Access-Control-Allow-Origin'] || ok.headers['access-control-allow-origin'], 'capacitor://localhost');

  fn.__setFetch(async () => { throw new Error('network down'); });
  const down = await call({ artist: 'Goose', date: '2024-06-16' });
  assert.strictEqual(down.statusCode, 200);
  assert.deepStrictEqual(JSON.parse(down.body), { ok: true, rating: null });
  assert.strictEqual(down.headers['Cache-Control'], 'no-store');
});

run('community rating');
