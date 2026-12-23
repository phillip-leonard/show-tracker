/**
 * export-my-data (5.60.74): a person's own data as three files.
 *
 *   node tests/security/exportMyData.test.js
 *
 * Against an in-memory Firestore: whose data it is, what is left out, what
 * a setlist source allows, spreadsheet formulas, and the way back in
 * through the importer.
 */

const { test, run } = require('../email/harness');
const assert = require('node:assert');
const Module = require('module');
const { createFakeDb, createFakeAuth } = require('../email/fakeFirestore');

let db;
let auth;
const fakeModules = {
  'firebase-admin/app': { getApps: () => [{}], initializeApp: () => ({}), cert: () => ({}) },
  'firebase-admin/auth': { getAuth: () => auth },
  'firebase-admin/firestore': { getFirestore: () => db, FieldValue: { serverTimestamp: () => new Date() } },
};
const realLoad = Module._load;
Module._load = function load(request, parent, isMain) {
  if (fakeModules[request]) return fakeModules[request];
  return realLoad.call(this, request, parent, isMain);
};

const { __setTestFirebase } = require('../../netlify/functions/lib/firebaseAdmin');
const exportMyData = require('../../netlify/functions/export-my-data');
const { csvCell, mayExportWhole, SHOW_HEADERS } = require('../../lib/exportData');
const { csvTable } = require('../../lib/sheetFile');
const { detectColumns, buildRows, planShows } = require('../../lib/importSheet');

const ALICE = { uid: 'aliceUid000001', email: 'alice@example.com', firebase: { sign_in_provider: 'password', identities: { email: ['alice@example.com'] } } };
const BOB = { uid: 'bobUid00000001', email: 'bob@example.com', firebase: { sign_in_provider: 'password', identities: { email: ['bob@example.com'] } } };
const GUEST = { uid: 'guestUid000001', firebase: { sign_in_provider: 'anonymous', identities: {} } };

const song = (name, extra = {}) => ({ id: `id-${name}`, name, set: 'Set I', ...extra });
const SHOWS = {
  s1: { artist: 'Goose', date: '2024-06-15', venue: 'Forest Hills Stadium', city: 'Queens', country: 'United States', rating: 9, venueRating: 8,
    comment: 'Rain, then "Arcadia"\nand a rainbow', setlistSource: 'elgoose', sourcePermalink: 'https://elgoose.net/setlists/x.html', isManual: false,
    createdAt: '2024-06-16T10:00:00.000Z', taggedFriendUids: [BOB.uid], taggedBy: 'Bob Friendly', taggedByUid: BOB.uid, festivalId: 'att1',
    setlist: [song('Hungersite', { rating: 10 }), song('Arcadia'), song('Tumble', { set: 'Encore' })] },
  s2: { artist: 'Radiohead', date: '05-08-2008', venue: 'All Points West', city: 'Jersey City', setlistfmId: 'abc', setlistfmUrl: 'https://www.setlist.fm/setlist/radiohead/x.html',
    setlist: [song('Airbag'), song('Nude', { rating: 9 }), song('Bodysnatchers', { comment: '=loud' }), song('Mine', { manuallyAdded: true }), song('Idioteque')] },
  s3: { artist: 'Phish', date: '2023-12-31', venue: 'Madison Square Garden', city: 'New York', state: 'NY', setlistSource: 'phishnet', sourcePermalink: 'https://phish.net/setlists/y.html',
    setlist: [song('Tweezer'), song('Ghost', { rating: 8 })] },
  s4: { artist: '+44', date: '2006-11-13', venue: '@ The Garage', city: 'Köln', isManual: true, rating: 7, comment: '-', setlist: [song('Baby, Come On')] },
};

function setup() {
  db = createFakeDb();
  auth = createFakeAuth({ tokens: { alice: ALICE, bob: BOB, guest: GUEST }, users: [{ uid: ALICE.uid, email: ALICE.email }, { uid: BOB.uid, email: BOB.email }] });
  __setTestFirebase({ db, auth });
  for (const [id, s] of Object.entries(SHOWS)) db._put(`users/${ALICE.uid}/shows/${id}`, s);
  db._put(`users/${BOB.uid}/shows/b1`, { artist: 'Bobs Secret Band', date: '2020-01-01', venue: 'Bob Hall', city: 'X', setlist: [] });
  db._put(`userProfiles/${ALICE.uid}`, { displayName: 'Alice', handle: 'alice', favoriteArtists: ['Goose', { name: 'Phish', mbid: 'm', addedAt: '2024-01-01T00:00:00.000Z' }],
    notificationPrefs: { followedBands: { push: true } }, welcomeEmail: { sentAt: 'INTERNAL' }, guestSessionId: 'INTERNAL', emailOptOut: true });
  db._put(`users/${ALICE.uid}/festivals/att1`, { festivalId: 'fest1', notes: 'Muddy', rating: 9, myLineup: ['Goose'] });
  db._put('festivals/fest1', { name: 'Governors Ball', startDate: '2024-06-14', location: 'New York', createdBy: BOB.uid, createdByName: 'Bob Friendly' });
  db._put(`users/${ALICE.uid}/friends/${BOB.uid}`, { friendUid: BOB.uid, name: 'Bob Friendly', email: BOB.email });
  db._put(`users/${ALICE.uid}/upcomingShows/u1`, { artist: 'Eggy', date: '2027-02-01', venue: 'Cap', city: 'Port Chester, NY', notes: 'Bring earplugs', taggedBy: 'Bob Friendly', taggedByUid: BOB.uid, taggedFriendUids: [BOB.uid] });
  db._put(`users/${ALICE.uid}/savedSearches/x`, { name: 'With them', filters: { artist: 'Goose', friendUid: BOB.uid }, savedAt: 1 });
  db._put(`wishlists/${ALICE.uid}_g`, { userId: ALICE.uid, artistName: 'Goose', songs: { a: { title: 'Factory Fiction', addedAt: '2024-01-01T00:00:00.000Z' } } });
  db._put(`bucketList/${ALICE.uid}_b`, { userId: ALICE.uid, artist: 'Wilco', date: '2027-05-01' });
  db._put(`showComments/c1`, { authorUid: ALICE.uid, authorName: 'Alice', text: 'What a night', artist: 'Goose', likedBy: [BOB.uid], createdAt: new Date() });
  db._put(`showComments/c2`, { authorUid: BOB.uid, authorName: 'Bob Friendly', text: 'Bob was here', artist: 'Goose' });
  db._put(`venueRatings/v1`, { userId: ALICE.uid, userDisplayName: 'Alice', venueDisplayName: 'Capitol Theatre', overallRating: 5, subRatings: { soundQuality: 5, sightlines: 0 } });
  db._put(`pushTokens/PUSHTOKEN`, { userId: ALICE.uid, platform: 'ios' });
}

const ask = (token, body, extra = {}) => exportMyData.handler({
  httpMethod: 'POST', headers: { ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body), ...extra,
});
const quiet = async (fn) => { const { log, warn, error } = console; Object.assign(console, { log() {}, warn() {}, error() {} }); try { return await fn(); } finally { Object.assign(console, { log, warn, error }); } };
const file = async (name, token = 'alice') => { const res = await quiet(() => ask(token, { file: name })); assert.strictEqual(res.statusCode, 200, res.body); return res; };
const table = (csv) => { const [headers, ...data] = csvTable(csv); return data.map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i]]))); };

test('no token is 401, a guest is 403 account_required, an unknown file is 400', async () => {
  setup();
  await quiet(async () => {
    assert.strictEqual((await ask(null, { file: 'shows.csv' })).statusCode, 401);
    const guest = await ask('guest', { file: 'shows.csv' });
    assert.strictEqual(guest.statusCode, 403);
    assert.strictEqual(JSON.parse(guest.body).code, 'account_required');
    assert.strictEqual((await ask('alice', { file: '../secrets' })).statusCode, 400);
    assert.strictEqual((await ask('alice', {}, { httpMethod: 'GET' })).statusCode, 405);
  });
});

test('the token decides whose data it is, whatever the request says', async () => {
  setup();
  const res = await quiet(() => ask('bob', { file: 'everything.json', uid: ALICE.uid, userId: ALICE.uid }, { queryStringParameters: { uid: ALICE.uid } }));
  const data = JSON.parse(res.body);
  assert.deepStrictEqual(data.shows.map((s) => s.band), ['Bobs Secret Band']);
  assert.ok(!res.body.includes('Radiohead') && !res.body.includes('alice'));
});

test('answers are never cached, and are named files', async () => {
  setup();
  const res = await file('shows.csv');
  assert.strictEqual(res.headers['Cache-Control'], 'no-store');
  assert.match(res.headers['Content-Disposition'], /mysetlists-shows\.csv/);
  assert.match(res.headers['Content-Type'], /^text\/csv; charset=utf-8/);
  assert.ok(res.body.startsWith('\uFEFF'), 'Excel needs the mark to read accents');
});

test('nobody else, no token and no internal field is in any file', async () => {
  setup();
  for (const name of ['shows.csv', 'songs.csv', 'everything.json']) {
    const { body } = await file(name);
    for (const no of ['Bob', BOB.uid, BOB.email, ALICE.uid, 'PUSHTOKEN', 'INTERNAL', 'att1', 'fest1']) {
      assert.ok(!body.includes(no), `${name} contains ${no}`);
    }
  }
});

test('shows.csv: every column, oldest first, a legacy date as ISO', async () => {
  setup();
  const rows = table((await file('shows.csv')).body);
  assert.deepStrictEqual(Object.keys(rows[0]), SHOW_HEADERS);
  assert.deepStrictEqual(rows.map((r) => r.Date), ['2006-11-13', '2008-08-05', '2023-12-31', '2024-06-15']);
  const goose = rows[3];
  assert.strictEqual(goose.Festival, 'Governors Ball');
  assert.strictEqual(goose.Notes, 'Rain, then "Arcadia"\nand a rainbow');
  assert.deepStrictEqual([goose.Rating, goose['Venue rating'], goose['Setlist source'], goose['Source link']], ['9', '8', 'El Goose', 'https://elgoose.net/setlists/x.html']);
  assert.strictEqual(rows[0].City, 'Köln');
  assert.deepStrictEqual([rows[1]['Setlist source'], rows[1]['Source link']], ['setlist.fm', 'https://www.setlist.fm/setlist/radiohead/x.html']);
});

test('setlist.fm and phish.net: only the songs rated, noted or added', async () => {
  setup();
  const rows = table((await file('songs.csv')).body);
  const of = (band) => rows.filter((r) => r.Band === band).map((r) => [r.Position, r.Song]);
  assert.deepStrictEqual(of('Radiohead'), [['2', 'Nude'], ['3', 'Bodysnatchers'], ['4', 'Mine']]);
  assert.deepStrictEqual(of('Phish'), [['2', 'Ghost']]);
  assert.deepStrictEqual(of('Goose'), [['1', 'Hungersite'], ['2', 'Arcadia'], ['3', 'Tumble']]);
  assert.deepStrictEqual(of("'+44"), [['1', 'Baby, Come On']]);
  const { body } = await file('everything.json');
  assert.ok(!body.includes('Idioteque') && !body.includes('Tweezer'));
  assert.strictEqual(JSON.parse(body).shows.find((s) => s.band === 'Radiohead').songsNotIncluded, 2);
});

test('a source nobody has cleared is treated as not allowing it', () => {
  assert.strictEqual(mayExportWhole({ setlistSource: 'somewhere-new' }), false);
  assert.strictEqual(mayExportWhole({ setlistSource: 'setlistfm' }), false);
  assert.strictEqual(mayExportWhole({ setlistSource: 'archive' }), true);
  assert.strictEqual(mayExportWhole({ isManual: true }), true);
});

test('no cell can run as a formula', async () => {
  for (const s of ['=1+1', '+1', '-1', '@SUM(A1)', '\t=1', '\r=1', '=HYPERLINK("http://x","y")']) {
    assert.ok(/^"?'/.test(csvCell(s)), JSON.stringify(s));
  }
  assert.strictEqual(csvCell(9), '9');
  assert.strictEqual(csvCell('Goose'), 'Goose');
  setup();
  for (const name of ['shows.csv', 'songs.csv']) {
    for (const row of csvTable((await file(name)).body)) for (const c of row) assert.ok(!/^[=+\-@]/.test(c), c);
  }
});

test('everything.json has the lists and settings', async () => {
  setup();
  const d = JSON.parse((await file('everything.json')).body);
  assert.strictEqual(d.profile.email, ALICE.email);
  assert.strictEqual(d.settings.allEmailsOff, true);
  assert.deepStrictEqual(d.followedBands.map((b) => b.name), ['Goose', 'Phish']);
  assert.strictEqual(d.upcomingShows[0].note, 'Bring earplugs');
  assert.strictEqual(d.songWishlist[0].songs[0].song, 'Factory Fiction');
  assert.strictEqual(d.bucketList[0].band, 'Wilco');
  assert.strictEqual(d.festivals[0].note, 'Muddy');
  assert.deepStrictEqual(d.yourComments.map((c) => c.text), ['What a night']);
  assert.deepStrictEqual(d.venueReviews[0].details, { soundQuality: 5 });
  assert.deepStrictEqual(d.savedSearches[0], { name: 'With them', filters: { artist: 'Goose' } });
});

test('the way back in: same shows, dates and ratings; nothing new for the same account', async () => {
  setup();
  const [headers, ...data] = csvTable((await file('shows.csv')).body);
  const mapping = detectColumns(headers);
  const rows = buildRows(data, mapping);
  const fresh = planShows(rows, { existingShows: [] });
  assert.ok(fresh.every((s) => !s.problem && !s.duplicate), JSON.stringify(fresh.map((s) => [s.problem, s.duplicate])));
  assert.deepStrictEqual(fresh.map((s) => [s.artist, s.date, s.venue, s.city, s.rating, s.comment]), [
    ['+44', '2006-11-13', '@ The Garage', 'Köln', 7, '-'],
    ['Radiohead', '2008-08-05', 'All Points West', 'Jersey City', null, ''],
    ['Phish', '2023-12-31', 'Madison Square Garden', 'New York', null, ''],
    ['Goose', '2024-06-15', 'Forest Hills Stadium', 'Queens', 9, 'Rain, then "Arcadia"\nand a rainbow'],
  ]);
  const existing = Object.entries(SHOWS).map(([id, s]) => ({ id, ...s }));
  assert.ok(planShows(rows, { existingShows: existing }).every((s) => s.duplicate === 'Already in your shows'));
});

test('30 files a day, then 429', async () => {
  setup();
  await quiet(async () => {
    for (let i = 0; i < exportMyData.DAILY_FILES; i++) assert.strictEqual((await ask('alice', { file: 'shows.csv' })).statusCode, 200);
    assert.strictEqual((await ask('alice', { file: 'shows.csv' })).statusCode, 429);
    assert.strictEqual((await ask('bob', { file: 'shows.csv' })).statusCode, 200, 'counted per person');
  });
});

test('2,000 shows of 25 rated songs, a note on one in five: each file under the size limit, quickly', async () => {
  setup();
  const setlist = Array.from({ length: 25 }, (_, i) => song(`A fairly long song title ${i}`, { rating: 8, ...(i % 5 === 0 ? { comment: 'Stretched out nicely' } : {}) }));
  for (let i = 0; i < 2000; i++) db._put(`users/${ALICE.uid}/shows/n${i}`, { ...SHOWS.s1, date: `20${10 + (i % 15)}-0${1 + (i % 9)}-1${i % 9}`, venue: `Venue ${i}`, setlist });
  const start = Date.now();
  const sizes = [];
  const over = [];
  for (const name of ['shows.csv', 'songs.csv', 'everything.json']) {
    const res = await quiet(() => ask('alice', { file: name }));
    sizes.push(`${name} ${(Buffer.byteLength(res.body) / 1048576).toFixed(1)} MB (${res.statusCode})`);
    if (res.statusCode !== 200) over.push(name);
  }
  console.log(`    ${sizes.join(', ')} in ${Date.now() - start} ms`);
  assert.deepStrictEqual(over, []);
  assert.ok(Date.now() - start < 9000);
});

run('export-my-data');
