/**
 * The morning after a show (5.60.73): lib/morningAfter.js, lib/songFacts.js
 * and netlify/functions/lib/morningAfterAlerts.js against an in-memory
 * Firestore, a fake FCM and fake setlist sources.
 *
 *   node tests/notifications/morningAfter.test.js
 */

const { test, run } = require('../email/harness');
const assert = require('node:assert');
const { createFakeDb, createFakeAuth } = require('../email/fakeFirestore');
const { __setTestFirebase } = require('../../netlify/functions/lib/firebaseAdmin');
const { loadPushTokens, prefFor } = require('../../netlify/functions/lib/pushDelivery');
const { runMorningAfter } = require('../../netlify/functions/lib/morningAfterAlerts');
const { showRecapSvg } = require('../../netlify/functions/lib/showRecapCard');
const { localClock, dayBefore, whatNow, morningAfterMessage, recapCardDue, bandList } = require('../../lib/morningAfter');
const { showRecap, newForYou } = require('../../lib/songFacts');
const FACTS = require('../../fixtures/song-facts/recap.json');

const UID = 'aliceUid000001';
const NY = 'America/New_York';
// June 16, 2026, 10 am in New York: last night is June 15.
const at = (hourNY) => new Date(Date.UTC(2026, 5, 16, hourNY + 4));

const goose = (extra = {}) => ({ artist: 'Goose', venue: 'Red Rocks', city: 'Morrison, CO', date: '2026-06-15', ...extra });
const songs = (...names) => names.map((name) => ({ name }));
const SFM = (date, names) => ({
  setlist: [{ id: 'sfm1', eventDate: date.split('-').reverse().join('-'), url: 'https://www.setlist.fm/x', artist: { name: 'x' }, sets: { set: [{ song: songs(...names) }] } }],
});

function setup({ shows = {}, upcoming = {}, prefs, timezone = NY, tokens = ['iphone'], sfm = null, dead = [], failing = [], profile = {} } = {}) {
  const db = createFakeDb();
  __setTestFirebase({ db });
  db._put(`userProfiles/${UID}`, { ...(prefs ? { notificationPrefs: { morningAfter: prefs } } : {}), ...profile });
  for (const [id, s] of Object.entries(shows)) db._put(`users/${UID}/shows/${id}`, s);
  for (const [id, s] of Object.entries(upcoming)) db._put(`users/${UID}/upcomingShows/${id}`, s);
  tokens.forEach((t) => db._put(`pushTokens/${t}`, { userId: UID, platform: 'ios' }));
  const world = { sfm, failing: new Set(failing), pushes: [], emails: [], lookups: 0 };
  const go = (now, opts = {}) => runMorningAfter({
    db,
    now,
    profiles: new Map([[UID, db._get(`userProfiles/${UID}`)]]),
    timeZones: timezone ? new Map([[UID, timezone]]) : new Map(),
    loadTokens: (p) => loadPushTokens(db, p),
    createdAt: now,
    deps: {
      bandSetlist: async () => null,
      searchSetlists: async () => { world.lookups++; return world.sfm; },
    },
    sendEmail: async (m) => { world.emails.push(m); return 'sent'; },
    sendPush: async (token, m) => {
      if (dead.includes(token)) throw Object.assign(new Error('gone'), { code: 'messaging/registration-token-not-registered' });
      if (world.failing.has(token)) throw new Error('FCM unavailable');
      world.pushes.push({ token, ...m });
    },
    ...opts,
  });
  return { db, world, go };
}
const inbox = (db) => db._list('notifications');

// ── The rules ────────────────────────────────────────────────────────

test('the shared fixture: songs, new for you, bust-outs, jam charts, times seen', () => {
  for (const show of FACTS.shows) assert.deepStrictEqual(showRecap(show, FACTS.shows), FACTS.expected[show.id], show.id);
  assert.strictEqual(newForYou(FACTS.shows).g3, undefined, 'nothing new is absent, not 0');
});

test('the user’s clock: zones around midnight, an unknown zone, and none', () => {
  const now = new Date('2026-06-16T03:30:00Z');
  assert.deepStrictEqual(localClock(NY, now), { date: '2026-06-15', hour: 23 });
  assert.deepStrictEqual(localClock('Pacific/Auckland', now), { date: '2026-06-16', hour: 15 });
  assert.deepStrictEqual(localClock('America/New_York', new Date('2026-06-16T04:00:00Z')), { date: '2026-06-16', hour: 0 });
  for (const none of [undefined, 'Not/AZone']) {
    assert.deepStrictEqual(localClock(none, new Date('2026-06-16T17:00:00Z')), { date: '2026-06-16', hour: 10 }, '17:00 UTC is 10 am');
  }
  assert.strictEqual(dayBefore('2026-03-01'), '2026-02-28');
  assert.strictEqual(dayBefore('2026-01-01'), '2025-12-31');
});

test('when: now if the setlists are in, else wait, and 5 pm is the last word', () => {
  assert.strictEqual(whatNow({ hour: 10, allSetlistsIn: true }), 'send');
  assert.strictEqual(whatNow({ hour: 10, allSetlistsIn: false }), 'wait');
  assert.strictEqual(whatNow({ hour: 17, allSetlistsIn: false }), 'send');
  for (const hour of [0, 9, 11, 18, 23]) assert.strictEqual(whatNow({ hour, allSetlistsIn: true }), 'no', String(hour));
});

test('the words', () => {
  const show = goose({ id: 's1' });
  const say = (m) => { const r = morningAfterMessage(m); return [r.title, r.body, r.target.kind]; };
  assert.deepStrictEqual(say({ unconfirmed: [{ show, setlistIn: true }] }), ['Did you make it to Goose last night?', 'The setlist is in. Add it to your shows.', 'upcoming']);
  assert.deepStrictEqual(say({ unconfirmed: [{ show, setlistIn: false }] }), ['Did you make it to Goose last night?', 'Add it to your shows.', 'upcoming']);
  assert.deepStrictEqual(say({ confirmed: [{ show, setlistIn: true, newForYou: 6 }] }), ['Goose at Red Rocks: 6 songs new to you', 'See the setlist and rate the night.', 'show']);
  assert.strictEqual(say({ confirmed: [{ show, setlistIn: true, newForYou: 1 }] })[0], 'Goose at Red Rocks: 1 song new to you');
  assert.strictEqual(say({ confirmed: [{ show, setlistIn: true, newForYou: null }] })[0], 'Goose at Red Rocks: the setlist is in', 'never "0 songs"');
  assert.deepStrictEqual(say({ confirmed: [{ show, setlistIn: false, newForYou: null }] }), ['How was Goose last night?', 'Rate the night while you remember it.', 'show']);
  const phish = { ...show, id: 's2', artist: 'Phish' };
  assert.deepStrictEqual(say({ confirmed: [{ show, setlistIn: true, newForYou: 2 }, { show: phish, setlistIn: true, newForYou: 3 }] }), ['Goose and Phish: 5 songs new to you', 'See the setlists and rate the night.', 'shows']);
  assert.deepStrictEqual(say({ confirmed: [{ show, setlistIn: true, newForYou: 2 }], unconfirmed: [{ show: phish, setlistIn: true }] }), ['How was Goose last night?', 'Rate the night, and add Phish if you made it.', 'shows']);
  assert.strictEqual(bandList(['Goose', 'Goose', 'Phish', 'Lotus', 'Moe'].map((artist) => ({ artist }))), 'Goose, Phish and 2 more');
});

test('the card: from the next day through the seventh', () => {
  assert.strictEqual(recapCardDue(goose(), '2026-06-15'), false, 'not the same day');
  assert.strictEqual(recapCardDue(goose(), '2026-06-16'), true);
  assert.strictEqual(recapCardDue(goose(), '2026-06-22'), true);
  assert.strictEqual(recapCardDue(goose(), '2026-06-23'), false);
  assert.strictEqual(recapCardDue({ date: 'soon' }, '2026-06-16'), false);
});

test('preferences: push on and email off until changed', () => {
  assert.deepStrictEqual(prefFor({}, 'morningAfter'), { enabled: true, push: true, email: false });
  assert.deepStrictEqual(prefFor({ notificationPrefs: { morningAfter: { email: true } } }, 'morningAfter'), { enabled: true, push: true, email: true });
  assert.deepStrictEqual(prefFor({}, 'anniversaries'), { enabled: true, push: true, email: true }, 'the others are unchanged');
});

// ── The job ──────────────────────────────────────────────────────────

test('confirmed, setlist in: one push at 10 am, one inbox entry, no email', async () => {
  const { db, world, go } = setup({ shows: { s1: goose({ setlist: songs('Arcadia', 'Tumble') }), old: goose({ date: '2025-01-01', setlist: songs('Arcadia') }) } });
  assert.strictEqual((await go(at(9))).users, 0, 'not before 10');
  await go(at(10));
  assert.strictEqual(world.pushes.length, 1);
  assert.strictEqual(world.pushes[0].title, 'Goose at Red Rocks: 1 song new to you');
  assert.strictEqual(world.pushes[0].link, 'https://mysetlists.net/shows/?show=s1');
  assert.strictEqual(world.emails.length, 0);
  const [n] = inbox(db);
  assert.strictEqual(n.type, 'morning_after');
  assert.strictEqual(n.showId, 's1');
  assert.strictEqual(n.id || world.pushes[0].notificationId, world.pushes[0].notificationId);
  for (const h of [12, 14, 16, 17]) await go(at(h));
  assert.strictEqual(world.pushes.length, 1, 'never twice');
  assert.strictEqual(inbox(db).length, 1);
});

test('unconfirmed: asks, opens the upcoming show, and marks nothing attended', async () => {
  const { db, world, go } = setup({ upcoming: { u1: goose() }, sfm: SFM('2026-06-15', ['Arcadia']) });
  await go(at(10));
  assert.strictEqual(world.pushes[0].title, 'Did you make it to Goose last night?');
  assert.strictEqual(world.pushes[0].body, 'The setlist is in. Add it to your shows.');
  assert.strictEqual(world.pushes[0].link, 'https://mysetlists.net/shows/?upcoming=u1');
  assert.strictEqual(db._list(`users/${UID}/shows`).length, 0);
  assert.ok(db._get(`users/${UID}/upcomingShows/u1`), 'still upcoming');
});

test('the same band in both lists is one confirmed night', async () => {
  const { world, go } = setup({ shows: { s1: goose({ artist: 'Goose (US)', setlist: songs('Arcadia') }) }, upcoming: { u1: goose() } });
  await go(at(10));
  assert.strictEqual(world.pushes.length, 1);
  assert.match(world.pushes[0].link, /show=s1$/);
});

test('neither, or another day: nothing', async () => {
  const { db, world, go } = setup({ shows: { s1: goose({ date: '2026-06-14' }), s2: goose({ date: '2026-06-16' }) }, upcoming: { u1: goose({ date: '2026-06-20' }) } });
  await go(at(10));
  assert.strictEqual(world.pushes.length + inbox(db).length, 0);
});

test('two shows in one night: one push for both, opening Shows', async () => {
  const { db, world, go } = setup({ shows: { s1: goose({ setlist: songs('Arcadia') }), s2: goose({ artist: 'Phish', setlist: songs('Tweezer', 'Harpua') }) } });
  await go(at(10));
  assert.deepStrictEqual(world.pushes.map((p) => [p.title, p.link]), [['Goose and Phish: 3 songs new to you', 'https://mysetlists.net/shows/']]);
  assert.strictEqual(inbox(db).length, 1);
});

test('a festival day is the festival’s', async () => {
  const fest = (artist, name) => goose({ artist, festivalId: 'att', setlist: songs(name) });
  const { db, world, go } = setup({ shows: { a: fest('Goose', 'Arcadia'), b: fest('Phish', 'Tweezer'), c: fest('Lotus', 'Umbilical Moonset') } });
  db._put(`users/${UID}/festivals/att`, { festivalId: 'roo' });
  db._put('festivals/roo', { name: 'Bonnaroo' });
  await go(at(10));
  assert.deepStrictEqual(world.pushes.map((p) => [p.title, p.link]), [['Bonnaroo: 3 songs new to you', 'https://mysetlists.net/festivals/?festival=att']]);
});

test('setlist late: waits, writes it to the show, then sends once', async () => {
  const { db, world, go } = setup({ shows: { s1: goose() } });
  assert.strictEqual((await go(at(10))).waiting, 1);
  await go(at(12));
  assert.strictEqual(world.pushes.length + inbox(db).length, 0);
  await go(at(13));
  assert.strictEqual(world.lookups, 2, 'only at the checking hours');
  world.sfm = SFM('2026-06-15', ['Arcadia', 'Tumble']);
  await go(at(14));
  assert.strictEqual(world.pushes[0].title, 'Goose at Red Rocks: 2 songs new to you');
  assert.strictEqual(db._get(`users/${UID}/shows/s1`).setlist.length, 2);
  await go(at(16));
  assert.strictEqual(world.pushes.length, 1);
});

test('setlist never: once at 5 pm without song facts, and nothing after', async () => {
  const { world, go } = setup({ shows: { s1: goose() }, sfm: SFM('2026-06-15', []) });
  for (const h of [10, 12, 14, 16]) await go(at(h));
  assert.strictEqual(world.pushes.length, 0, 'a setlist with no songs is no setlist');
  await go(at(17));
  await go(at(18));
  assert.deepStrictEqual(world.pushes.map((p) => p.title), ['How was Goose last night?']);
});

test('no stored time zone: 17:00 UTC', async () => {
  const { world, go } = setup({ timezone: null, shows: { s1: goose({ setlist: songs('Arcadia') }) } });
  await go(new Date('2026-06-16T14:00:00Z'));
  assert.strictEqual(world.pushes.length, 0);
  await go(new Date('2026-06-16T17:00:00Z'));
  assert.strictEqual(world.pushes.length, 1);
});

test('a legacy DD-MM-YYYY date is last night too', async () => {
  const { world, go } = setup({ shows: { s1: goose({ date: '15-06-2026', setlist: songs('Arcadia') }) } });
  await go(at(10));
  assert.strictEqual(world.pushes.length, 1);
});

test('opted out: off means nothing; push off still leaves the inbox; email on sends one', async () => {
  const shows = { s1: goose({ setlist: songs('Arcadia') }) };
  const off = setup({ shows, prefs: { enabled: false } });
  await off.go(at(10));
  assert.strictEqual(off.world.pushes.length + inbox(off.db).length, 0);
  const quiet = setup({ shows, prefs: { push: false } });
  await quiet.go(at(10));
  assert.strictEqual(quiet.world.pushes.length, 0);
  assert.strictEqual(inbox(quiet.db).length, 1);
  const mail = setup({ shows, prefs: { push: true, email: true } });
  await mail.go(at(10));
  assert.strictEqual(mail.world.emails.length, 1);
  assert.strictEqual(mail.world.emails[0].subject, 'Goose at Red Rocks: 1 song new to you');
});

test('a guest with a device gets the push; there is no address to email', async () => {
  const { world, go } = setup({ profile: { isGuest: true }, shows: { s1: goose({ setlist: songs('Arcadia') }) } });
  await go(at(10));
  assert.strictEqual(world.pushes.length, 1);
  assert.strictEqual(world.emails.length, 0);
});

test('two overlapping runs send once', async () => {
  const { db, world, go } = setup({ shows: { s1: goose({ setlist: songs('Arcadia') }) } });
  await Promise.all([go(at(10)), go(at(10))]);
  assert.strictEqual(world.pushes.length, 1);
  assert.strictEqual(inbox(db).length, 1);
});

test('a failed push is tried at the next checking hour; a dead token is removed', async () => {
  const { world, go } = setup({ shows: { s1: goose({ setlist: songs('Arcadia') }) }, failing: ['iphone'] });
  await go(at(10));
  world.failing.clear();
  await go(at(12));
  await go(at(14));
  assert.strictEqual(world.pushes.length, 1);
  const gone = setup({ shows: { s1: goose({ setlist: songs('Arcadia') }) }, dead: ['iphone'] });
  assert.strictEqual((await gone.go(at(10))).deadTokens, 1);
  assert.strictEqual(gone.db._get('pushTokens/iphone'), undefined);
});

test('a dry run writes and sends nothing', async () => {
  const { db, world, go } = setup({ shows: { s1: goose() }, sfm: SFM('2026-06-15', ['Arcadia']) });
  const before = db._writes ? db._writes.length : null;
  const out = await go(at(17), { live: false });
  assert.strictEqual(out.users, 1);
  assert.strictEqual(world.pushes.length + inbox(db).length + db._list('morningAfterSends').length, 0);
  assert.strictEqual(db._get(`users/${UID}/shows/s1`).setlist, undefined);
  if (before !== null) assert.strictEqual(db._writes.length, before);
});

test('many users at once: one lookup per band and night, never two at a time', async () => {
  const { db, world, go } = setup({ timezone: null });
  const profiles = new Map();
  for (let i = 0; i < 40; i++) {
    const uid = `user${i}Uid00000`;
    profiles.set(uid, {});
    db._put(`users/${uid}/upcomingShows/u`, goose({ artist: i % 2 ? 'Goose' : 'Phish' }));
    db._put(`pushTokens/t${i}`, { userId: uid, platform: 'ios' });
  }
  let open = 0;
  let most = 0;
  let calls = 0;
  await go(new Date('2026-06-16T17:00:00Z'), {
    profiles,
    deps: {
      bandSetlist: async () => null,
      searchSetlists: async () => {
        calls++;
        most = Math.max(most, ++open);
        await new Promise((r) => setTimeout(r, 5));
        open--;
        return SFM('2026-06-15', ['Arcadia']);
      },
    },
  });
  assert.strictEqual(world.pushes.length, 40);
  assert.deepStrictEqual([calls, most], [2, 1]);
});

// ── The share card and the admin preview ─────────────────────────────

test('the share card has the night’s facts and nothing private', () => {
  const show = FACTS.shows.find((s) => s.id === 'p1');
  const svg = showRecapSvg({ ...show, rating: 7, comment: 'private note', taggedFriendUids: ['bob'], setlistSource: 'phishnet' }, showRecap(show, FACTS.shows), 'feed');
  for (const has of ['Phish', 'New for me', 'Bust-outs', 'Jam-chart version', 'mysetlists.net', 'Phish.net']) assert.ok(svg.includes(has), has);
  for (const no of ['private note', 'bob', '7/10']) assert.ok(!svg.includes(no), no);
  const bare = showRecapSvg({ ...show, setlist: [] }, showRecap({ ...show, setlist: [] }, FACTS.shows), 'story');
  assert.ok(!/Songs played|Bust-out|Setlist:/.test(bare), 'nothing it does not know');
});

test('admin preview: admins only, every sample', async () => {
  const preview = require('../../netlify/functions/admin-morning-after-preview');
  const db = createFakeDb();
  const ADMIN = { uid: 'adminUid000001', email: 'admin@example.com', admin: true };
  const USER = { uid: 'userUid0000001', email: 'user@example.com' };
  __setTestFirebase({ db, auth: createFakeAuth({ tokens: { admin: ADMIN, user: USER }, users: [ADMIN, USER] }) });
  const call = (token, sample) => preview.handler({ httpMethod: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ sample }) });
  assert.strictEqual((await call('user', 'confirmed')).statusCode, 403);
  const want = { confirmed: /6 songs new to you$/, unconfirmed: /^Did you make it to Goose/, no_setlist: /^How was Goose/, several: /^Goose and Phish: 7 songs/ };
  for (const [sample, title] of Object.entries(want)) {
    const r = await call('admin', sample);
    assert.strictEqual(r.statusCode, 200, r.body);
    assert.match(JSON.parse(r.body).push.title, title);
  }
});

run('morning after');
