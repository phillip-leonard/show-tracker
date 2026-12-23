/**
 * The setlist.fm account import (option B), end to end against the
 * in-memory Firestore and a made-up setlist.fm account:
 *   - setlistfm-attended page: rows without songs, cached, 404 / 429 / 5xx,
 *     accounts only, the daily limit
 *   - the paging both apps follow: retry, cancel, resume, stop at the limit
 *   - review: by id, by artist + venue + day, two shows in a day, an early
 *     and a late show, a possible match, future dates
 *   - saving through normalize-show: no setlist.fm or Phish.net setlist is
 *     ever stored, the band's own is, no activity entry, one welcome email
 *   - a second run adds nothing
 *   - no scan or re-fetch fills an imported show in from setlist.fm
 *
 *   node tests/shows/setlistfmAttended.test.js
 */

const { test, run } = require('../email/harness');
const assert = require('node:assert');
const { createFakeDb, createFakeAuth } = require('../email/fakeFirestore');
const { __setTestFirebase } = require('../../netlify/functions/lib/firebaseAdmin');
const { __setTestDeps: setNormalizeDeps } = require('../../netlify/functions/lib/normalizeShowServer');
const attended = require('../../netlify/functions/setlistfm-attended');
const normalizeShow = require('../../netlify/functions/normalize-show');
const ops = require('../../netlify/functions/lib/setlistOps');
const paging = require('../../netlify/functions/lib/heardImportPaging');
const lib = require('../../lib/attendedImport');

process.env.SETLISTFM_API_KEY = 'test-key';

const ALICE = { uid: 'aliceUid000001', email: 'alice@example.com', name: 'Alice' };
const GUEST = { uid: 'guestUid000001', firebase: { sign_in_provider: 'anonymous' } };
const TODAY = '2026-12-22';

const ddmmyyyy = (iso) => iso.split('-').reverse().join('-');
const setlist = (id, artist, iso, venue = 'The Hall', extra = {}) => ({
  id, eventDate: ddmmyyyy(iso), url: `https://www.setlist.fm/setlist/x/${id}.html`,
  artist: { name: artist, mbid: '' },
  venue: { name: venue, city: { name: 'Denver', stateCode: 'CO', country: { name: 'United States' } } },
  sets: { set: [{ song: [{ name: 'A Song We May Not Keep' }] }] },
  ...extra,
});

/** 231 nights: 226 plain ones and the five that need care. */
function bigAccount() {
  const list = [];
  for (let i = 0; i < 226; i++) {
    const d = new Date(Date.UTC(2010, 0, 1 + i * 20)).toISOString().slice(0, 10);
    list.push(setlist(`p${i}`, i % 10 === 0 ? 'Goose' : i % 10 === 1 ? 'Phish' : `Band ${i % 7}`, d));
  }
  list.push(setlist('f1', 'Goose', '2027-06-01'));                          // still to come
  list.push(setlist('d1', 'Wilco', '2019-05-05', 'Early Hall'));            // two venues, one day
  list.push(setlist('d2', 'Wilco', '2019-05-05', 'Late Club'));
  list.push(setlist('e1', 'Medeski', '2018-03-03', 'Blue Note'));           // early and late, one venue
  list.push(setlist('e2', 'Medeski', '2018-03-03', 'Blue Note'));
  return list;
}

const GOOSE_SONGS = {
  ok: true, songs: [{ id: 'eg0', name: 'Arcadia', set: 'Set I' }], sourceShowId: '1', sourcePermalink: 'https://elgoose.net/x', setlistNotes: '', tour: '',
};

let db; let account; let upstream; let script; let bandAsked; let welcomes; let festivalAsked;
function setup(list = bigAccount()) {
  db = createFakeDb();
  __setTestFirebase({ db, auth: createFakeAuth({ tokens: { alice: ALICE, guest: GUEST }, users: [ALICE, { uid: GUEST.uid, providerData: [] }] }) });
  account = list; upstream = []; script = {}; bandAsked = []; welcomes = 0; festivalAsked = 0;
  db._put(`userProfiles/${ALICE.uid}`, { displayName: 'Alice' });
  attended.__setTestDeps({
    getJson: async (path) => {
      const [, user, p] = path.match(/^\/user\/([^/]+)\/attended\?p=(\d+)$/);
      const page = Number(p);
      upstream.push(page);
      const next = (script[page] || []).shift();
      if (next === 'throw') throw new Error('network');
      if (next) return { statusCode: next, data: null, retryAfter: next === 429 ? '2' : undefined };
      if (user !== 'alice_fm') return { statusCode: 404, data: null };
      const items = account.slice((page - 1) * 20, page * 20);
      if (!items.length && page > 1) return { statusCode: 404, data: null };
      return { statusCode: 200, data: { total: account.length, itemsPerPage: 20, setlist: items } };
    },
  });
  setNormalizeDeps(() => ({
    bandSetlist: async (params) => { bandAsked.push(params.source); return params.source === 'elgoose' ? GOOSE_SONGS : { ok: true, songs: [{ id: 'x', name: 'Not Ours To Keep', set: 'Set I' }] }; },
    festivalsForShow: async () => { festivalAsked++; return []; },
  }));
  normalizeShow.__setTestWelcomeEmail(async () => { welcomes++; return { sent: true }; });
}

const post = (fn, token, body) => fn.handler({ httpMethod: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body) });
const json = (res) => JSON.parse(res.body);
const paths = () => [...db._store.keys()];
const page = (n, username = 'alice_fm', token = 'alice') => post(attended, token, { action: 'page', username, page: n });
const stored = () => paths().filter((p) => p.startsWith(`users/${ALICE.uid}/shows/`)).map((p) => db._get(p));

/** Every page read as the apps read them, on a clock that doesn't wait. */
function read({ cancelled } = {}) {
  let clock = 0;
  const starts = [];
  return paging.importAttended({
    now: () => clock, sleep: async (ms) => { clock += ms; }, cancelled,
    merge: (rows) => { const unique = lib.uniqueRows(rows); return { rows: unique, attended: unique.length }; },
    fetchPage: async (n) => {
      starts.push(clock);
      const res = await page(n);
      const body = json(res);
      return { status: res.statusCode, json: { ...body, nights: body.rows } };
    },
  }).then((out) => ({ ...out, starts }));
}

async function review(rows) {
  const res = await post(attended, 'alice', { action: 'review', rows, today: TODAY });
  assert.strictEqual(res.statusCode, 200, res.body);
  return rows.map((r, i) => ({ ...r, ...json(res).reviews[i] }));
}

let nextId = 1766000000000;
async function save(rows) {
  const results = [];
  for (const batch of lib.attendedBatches(rows)) {
    const res = await post(normalizeShow, 'alice', { mode: 'commit', inputs: batch.map((r) => lib.attendedInput(r, String(nextId++))) });
    assert.strictEqual(res.statusCode, 200, res.body);
    results.push(...json(res).results);
  }
  return results;
}
const by = (rows, status) => rows.filter((r) => r.status === status);

test('a page: every band, no songs, and how much there is', async () => {
  setup();
  const res = await page(1);
  assert.strictEqual(res.statusCode, 200, res.body);
  const p = json(res);
  assert.deepStrictEqual([p.page, p.pages, p.total, p.count, p.rows.length], [1, 12, 231, 20, 20]);
  assert.deepStrictEqual(p.rows[0], {
    setlistfmId: 'p0', url: 'https://www.setlist.fm/setlist/x/p0.html', date: '2010-01-01', artist: 'Goose', artistMbid: '',
    venue: 'The Hall', city: 'Denver', state: 'CO', country: 'United States', tour: null,
  });
  assert.ok(!JSON.stringify(paths().map((k) => db._get(k))).includes('May Not Keep'), 'no song is cached either');
});

test('accounts only; a guest can neither read a list nor send its rows', async () => {
  setup();
  assert.strictEqual((await page(1, 'alice_fm', null)).statusCode, 401);
  const guest = await page(1, 'alice_fm', 'guest');
  assert.strictEqual(guest.statusCode, 403);
  assert.strictEqual(json(guest).code, 'account_required');
  const row = lib.attendedPage({ setlist: [setlist('a', 'Goose', '2024-01-01')] }).rows[0];
  assert.strictEqual((await post(normalizeShow, 'guest', { mode: 'commit', inputs: [lib.attendedInput(row)] })).statusCode, 403);
  assert.deepStrictEqual(upstream, []);
});

test('unknown user, a bad name, an empty list, setlist.fm down, busy', async () => {
  setup([]);
  assert.strictEqual(json(await page(1, 'nobody')).error, 'not_found');
  assert.strictEqual(json(await page(1, 'no/../body')).error, 'not_found');
  const empty = json(await page(1));
  assert.deepStrictEqual([empty.ok, empty.total, empty.pages], [true, 0, 1]);
  script = { 2: [503, 'throw', 429] };
  assert.strictEqual(json(await page(2)).error, 'unavailable');
  assert.strictEqual(json(await page(2)).error, 'unavailable');
  const busy = await page(2);
  assert.deepStrictEqual([busy.statusCode, json(busy).error, json(busy).retryAfter], [429, 'busy', 2]);
  assert.strictEqual((await page(0)).statusCode, 400);
});

test('a page read twice asks setlist.fm once', async () => {
  setup();
  await page(3); await page(3, 'ALICE_fm'); await page(3, '@alice_fm');
  assert.deepStrictEqual(upstream, [3]);
});

test('the per-user daily limit ends the reading with what was read, and says why', async () => {
  setup();
  const day = new Date().toISOString().slice(0, 10);
  db._put(`rateLimits/attended_${ALICE.uid}_${day}`, { count: attended.PAGES_PER_DAY - 3 });
  const out = await read();
  assert.strictEqual(out.rows.length, 60);
  assert.strictEqual(out.stoppedBy, 'daily_limit');
  assert.deepStrictEqual(upstream, [1, 2, 3], 'nothing asked past the limit');
});

test('paging: all 231, at most two a second, retried through a 429 and a failure', async () => {
  setup();
  script = { 4: [429], 7: ['throw', 503] };
  const out = await read();
  assert.deepStrictEqual([out.rows.length, out.checked, out.total, out.skipped.length], [231, 231, 231, 0]);
  for (let i = 1; i < out.starts.length; i++) assert.ok(out.starts[i] - out.starts[i - 1] >= 500);
});

test('Cancel keeps what was read, and starting again reads only the rest', async () => {
  setup();
  let n = 0;
  const first = await read({ cancelled: () => n++ > 12 });
  assert.ok(first.cancelled);
  const readPages = upstream.length;
  assert.ok(readPages > 0 && readPages < 12);
  assert.strictEqual((await read()).rows.length, 231);
  assert.strictEqual(upstream.length, 12, 'pages already read came from the cache');
});

test('review: future, two shows a day, an early and a late show', async () => {
  setup();
  const rows = await review((await read()).rows);
  assert.deepStrictEqual(by(rows, 'future').map((r) => r.setlistfmId), ['f1']);
  assert.deepStrictEqual(by(rows, 'repeat').map((r) => r.setlistfmId), ['e2']);
  assert.strictEqual(by(rows, 'new').length, 229);
  assert.ok(by(rows, 'new').some((r) => r.setlistfmId === 'd1') && by(rows, 'new').some((r) => r.setlistfmId === 'd2'));
});

test('review: already logged by id and by artist + venue + day; a different spelling is only possible', async () => {
  setup();
  const show = (id, data) => db._put(`users/${ALICE.uid}/shows/${id}`, { setlist: [], ...data });
  show('1', { artist: 'Renamed', venue: 'Elsewhere', date: '2001-01-01', setlistfmId: 'p2' });
  show('2', { artist: 'band 3', venue: 'the hall', date: account.find((s) => s.id === 'p3').eventDate });
  show('3', { artist: 'Wilco', venue: 'Early Hall Theatre', date: '2019-05-05' });
  const rows = await review((await read()).rows);
  const at = (id) => rows.find((r) => r.setlistfmId === id);
  assert.strictEqual(at('p2').status, 'logged');
  assert.strictEqual(at('p3').status, 'logged');
  assert.deepStrictEqual([at('d1').status, at('d1').existing.venue], ['possible', 'Early Hall Theatre']);
});

test('the whole import: the count adds up, nothing we may not keep is stored, a second run adds 0', async () => {
  setup();
  const rows = await review((await read()).rows);
  const results = await save(by(rows, 'new'));
  assert.ok(results.every((r) => r.created), 'every ticked show was created');
  const skipped = by(rows, 'future').length + by(rows, 'repeat').length;
  assert.strictEqual(stored().length, 231 - skipped);

  const goose = stored().filter((s) => s.artist === 'Goose');
  assert.ok(goose.length > 20 && goose.every((s) => s.setlistSource === 'elgoose' && s.setlist.length === 1 && !s.setlistOmitted), 'the band’s own setlist');
  const rest = stored().filter((s) => s.artist !== 'Goose');
  assert.ok(rest.every((s) => s.setlist.length === 0 && s.setlistOmitted === 'setlistfm-attended' && s.setlistfmId && s.setlistfmUrl), 'no setlist, but the link');
  assert.ok(!bandAsked.includes('phishnet'), 'Phish.net is not asked for what we may not store');
  assert.ok(!JSON.stringify(stored()).includes('Not Ours To Keep') && !JSON.stringify(stored()).includes('May Not Keep'));

  assert.strictEqual(welcomes, 1, 'one welcome email');
  assert.strictEqual(festivalAsked, 0);
  assert.deepStrictEqual(paths().filter((p) => /activity|notifications/i.test(p)), [], 'no activity, no notifications');

  const again = await review((await read()).rows);
  assert.strictEqual(by(again, 'new').length + by(again, 'possible').length, 0);
  await save(by(again, 'new'));
  assert.strictEqual(stored().length, 231 - skipped);
});

test('resume: closed halfway, a second run adds only what is missing', async () => {
  setup();
  const first = by(await review((await read()).rows), 'new');
  await save(first.slice(0, 100));
  assert.strictEqual(stored().length, 100);
  const second = by(await review((await read()).rows), 'new');
  assert.strictEqual(second.length, 129);
  await save(second);
  assert.strictEqual(stored().length, 229);
});

test('one ticked show alone is quiet too', async () => {
  setup([setlist('one', 'Wilco', '2024-02-02')]);
  const [row] = await review((await read()).rows);
  const res = await post(normalizeShow, 'alice', { mode: 'commit', input: lib.attendedInput(row, String(nextId++)) });
  assert.strictEqual(json(res).created, true);
  assert.deepStrictEqual(paths().filter((p) => /activity/i.test(p)), []);
});

test('songs smuggled into a row are not stored', async () => {
  setup([]);
  const row = { setlistfmId: 'x', artist: 'Wilco', date: '2024-02-02', venue: 'V', sets: setlist('x', 'W', '2024-02-02').sets };
  await post(normalizeShow, 'alice', { mode: 'commit', inputs: [{ kind: 'setlistfm-attended', row }] });
  assert.deepStrictEqual(stored()[0].setlist, []);
});

test('no scan or re-fetch fills an imported show in from setlist.fm or Phish.net; the band’s own may', async () => {
  setup();
  const asked = [];
  const deps = {
    bandSetlist: async (p) => { asked.push(p.source); return p.source === 'elgoose' ? GOOSE_SONGS : { ok: true, songs: [{ id: 'x', name: 'Tweezer', set: 'Set I' }] }; },
    searchSetlists: async () => { asked.push('setlistfm'); return { setlist: [setlist('w', 'Wilco', '2024-02-02')] }; },
  };
  const put = (id, artist, extra = {}) => db._put(`users/${ALICE.uid}/shows/${id}`, { artist, venue: 'V', date: '2024-02-02', setlist: [], setlistfmId: id, setlistOmitted: 'setlistfm-attended', ...extra });
  put('w', 'Wilco'); put('ph', 'Phish'); put('gd', 'Grateful Dead'); put('go', 'Goose');
  const pause = async () => {};
  const scheduled = await ops.scheduledScan(db, deps, { budgetMs: 60000, pause });
  assert.strictEqual(scheduled.candidates, 1, 'only the Goose show');
  assert.deepStrictEqual(asked, ['elgoose']);
  assert.strictEqual(db._get(`users/${ALICE.uid}/shows/go`).setlist.length, 1);
  const listed = await ops.scanMissingSetlists(db, ALICE.uid, deps, { showIds: ['w', 'ph', 'gd'], pause });
  assert.deepStrictEqual(listed.results.map((r) => r.status), ['source-terms', 'source-terms', 'source-terms']);
  for (const op of [ops.proposeSetlist, ops.resyncShow]) assert.strictEqual((await op(db, ALICE.uid, 'ph', deps)).reason, 'source-terms');
  const out = await ops.acceptProposal(db, ALICE.uid, 'ph', { result: { source: 'phishnet', songs: [{ name: 'Tweezer' }] } });
  assert.strictEqual(out.reason, 'source-terms');
  // The morning-after job (5.60.73) looks last night's setlists up itself.
  for (const [id, artist] of [['w', 'Wilco'], ['ph', 'Phish'], ['gd', 'Grateful Dead']]) {
    const show = { id, artist, ...db._get(`users/${ALICE.uid}/shows/${id}`) };
    assert.deepStrictEqual(await ops.nightSetlist(show, deps), { via: null }, artist);
  }
  const filled = await ops.fillSetlist(db, ALICE.uid, 'ph', { via: 'phishnet', kind: 'band', result: { source: 'phishnet', songs: [{ name: 'Tweezer', set: 'Set I' }] } });
  assert.strictEqual(filled.reason, 'source-terms');
  assert.deepStrictEqual(asked, ['elgoose']);
  assert.deepStrictEqual(db._get(`users/${ALICE.uid}/shows/ph`).setlist, []);
});

test('batches: 25 plain rows, or five that ask a band’s archive', () => {
  const sizes = (rows) => lib.attendedBatches(rows).map((b) => b.length);
  assert.deepStrictEqual(sizes(Array(60).fill({ lookup: false })), [25, 25, 10]);
  assert.deepStrictEqual(sizes(Array(12).fill({ lookup: true })), [5, 5, 2]);
});

run();
