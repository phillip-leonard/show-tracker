/**
 * The anniversary job (netlify/functions/lib/anniversaryAlerts.js, 5.60.71)
 * against an in-memory Firestore and a fake FCM:
 *   - one email and one push per user per local day, covering every item;
 *     a rerun, or two runs at once, send nothing more
 *   - a multi-day festival once, on its earliest day
 *   - push and email switched, claimed and recorded separately: a failed
 *     push neither blocks the email nor makes it go twice
 *   - opt-outs, "reminders off", dead tokens, the user's own time zone
 *   - the copy and where each tap goes (that the apps route those links:
 *     lib/__tests__/alertChannels.test.js)
 *   - the admin preview and test send (admin-anniversary-preview)
 * The grouping rule itself: lib/__tests__/anniversaryDigest.test.js.
 *
 *   node tests/notifications/anniversaries.test.js
 */

const { test, run } = require('../email/harness');
const assert = require('node:assert');
const { createFakeDb, createFakeAuth } = require('../email/fakeFirestore');
const { __setTestFirebase } = require('../../netlify/functions/lib/firebaseAdmin');
const { __setTestTransport, sendNotificationEmail } = require('../../netlify/functions/lib/outgoingEmail');
const { loadPushTokens } = require('../../netlify/functions/lib/pushDelivery');
const {
  planDigests, readFestivals, deliverDigests, decideClaim, digestPush, digestEmail, anniversaryDetails, longShowDate, MAX_ATTEMPTS,
} = require('../../netlify/functions/lib/anniversaryAlerts');
const { buildAnniversaryDigest } = require('../../lib/anniversaryDigest');
const { anniversaryIdsForShow } = require('../../lib/anniversaryRead');
const { hashEmail } = require('../../netlify/functions/lib/unsubscribeToken');
const READ_FIXTURE = require('../../fixtures/notifications/anniversary-read.json');

const ALICE = { uid: 'aliceUid000001', email: 'alice@example.com' };
const IPHONE = 'fcm-token-alice-iphone';
const IPAD = 'fcm-token-alice-ipad';
const DAY1 = new Date('2026-06-16T13:00:00Z'); // the job's hour
const DAY2 = new Date('2026-06-17T13:00:00Z');

const show = (showId, date, artist, extra = {}) => ({
  uid: ALICE.uid, showId, show: { artist, venue: `${artist} Hall`, city: 'Nashville', date, ...extra },
});
// June 16: Goose 2021 and Phish 2019, plus Bonnaroo 2022's first day.
// June 17: Bonnaroo day 2, and nothing else.
const SHOWS = [
  show('goose21', '2021-06-16', 'Goose'),
  show('phish19', '2019-06-16', 'Phish'),
  show('roo1', '2022-06-16', 'Khruangbin', { festivalId: 'att_roo' }),
  show('roo2', '2022-06-17', 'Tame Impala', { festivalId: 'att_roo' }),
  show('roo3', '2022-06-17', 'Big Thief', { festivalId: 'att_roo' }),
  show('other', '2020-03-01', 'Not Today'),
];

function fakePush({ dead = [], failing = [] } = {}) {
  const calls = [];
  const sendPush = async (token, msg) => {
    calls.push({ token, ...msg });
    if (dead.includes(token)) {
      const err = new Error('Requested entity was not found.');
      err.code = 'messaging/registration-token-not-registered';
      throw err;
    }
    if (failing.includes(token)) throw new Error('FCM unavailable');
    return 'projects/x/messages/1';
  };
  return { calls, sendPush };
}

function setup({ prefs, profile = {}, tokens = [IPHONE, IPAD], dead = [], failing = [], shows = SHOWS, timezone = null } = {}) {
  const db = createFakeDb();
  __setTestFirebase({ db });
  db._put(`userProfiles/${ALICE.uid}`, {
    email: ALICE.email,
    ...(prefs ? { notificationPrefs: { anniversaries: prefs } } : {}),
    ...profile,
  });
  if (timezone) db._put(`alertSettings/${ALICE.uid}`, { timezone });
  db._put(`users/${ALICE.uid}/festivals/att_roo`, { festivalId: 'roo', notes: '' });
  db._put('festivals/roo', { name: 'Bonnaroo', startDate: '2022-06-16', endDate: '2022-06-19' });
  tokens.forEach((t) => db._put(`pushTokens/${t}`, { userId: ALICE.uid, platform: 'ios' }));

  const sent = [];
  let emailFails = false;
  __setTestTransport((path, payload) => {
    if (emailFails) return { status: 500, body: '{"message":"down"}' };
    sent.push(payload);
    return { status: 200, body: '{"id":"x"}' };
  });
  const push = fakePush({ dead, failing });

  // What the handler does, minus collectionGroup('shows') and FCM.
  const job = async (now = DAY1) => {
    const timeZones = new Map(timezone ? [[ALICE.uid, timezone]] : []);
    const plans = await planDigests({ shows, timeZones, now, readFestivals: (uid, ids) => readFestivals(db, uid, ids) });
    const profiles = new Map(plans.map((p) => [p.uid, db._get(`userProfiles/${p.uid}`)]));
    return deliverDigests({
      db,
      plans,
      profiles,
      tokens: await loadPushTokens(db, profiles),
      createdAt: now,
      now,
      sendEmail: (msg) => sendNotificationEmail({ db, ...msg }),
      sendPush: push.sendPush,
    });
  };
  return { db, sent, push, job, failEmail: (on) => { emailFails = on; } };
}

const inbox = (db) => db._list('notifications').filter((n) => n.type === 'anniversary');
const record = (db, date) => db._get(`anniversarySends/${ALICE.uid}_${date}`);
const pushesTo = (push, token) => push.calls.filter((c) => c.token === token);

// ── One per day ─────────────────────────────────────────────────────

test('three things on one day: one email and one push (to each device), three inbox entries', async () => {
  const { db, sent, push, job } = setup();
  const r = await job();
  assert.strictEqual(r.users, 1);
  assert.strictEqual(r.emailed, 1);
  assert.strictEqual(r.pushed, 1);
  assert.strictEqual(sent.length, 1, 'one email');
  assert.strictEqual(pushesTo(push, IPHONE).length, 1, 'one push to the iPhone');
  assert.strictEqual(pushesTo(push, IPAD).length, 1, 'one push to the iPad');
  assert.strictEqual(push.calls[0].title, '3 anniversaries on this day');
  assert.strictEqual(push.calls[0].body, 'Bonnaroo (2022), Goose (2021) and 1 more', 'newest first');
  assert.strictEqual(push.calls[0].link, 'https://mysetlists.net/shows/');
  assert.strictEqual(sent[0].subject, '3 anniversaries on this day');
  assert.deepStrictEqual(inbox(db).map((n) => n.showId).sort(), ['goose21', 'phish19', 'roo1']);
  const fest = db._get(`notifications/anniversary_${ALICE.uid}_roo1_2026`);
  assert.strictEqual(fest.festivalId, 'att_roo');
  assert.strictEqual(fest.message, '4 years ago today: Bonnaroo 2022, 3 sets over 2 days');
  const rec = record(db, '2026-06-16');
  assert.strictEqual(rec.email.status, 'sent');
  assert.strictEqual(rec.push.status, 'sent');
});

test('two runs the same day: one email, one push', async () => {
  const { db, sent, push, job } = setup();
  await job();
  const id = `notifications/anniversary_${ALICE.uid}_goose21_2026`;
  db._put(id, { ...db._get(id), read: true });
  const again = await job(new Date('2026-06-16T20:00:00Z'));
  assert.strictEqual(again.emailed + again.pushed, 0);
  assert.strictEqual(again.duplicates, 2);
  assert.strictEqual(sent.length, 1, 'no second email');
  assert.strictEqual(push.calls.length, 2, 'no second push');
  assert.strictEqual(db._get(id).read, true, 'a read reminder stays read');
  assert.strictEqual(inbox(db).length, 3, 'no second inbox entry');
});

test('two runs at once: still one email, one push', async () => {
  const { sent, push, job } = setup();
  await Promise.all([job(), job()]);
  assert.strictEqual(sent.length, 1);
  assert.strictEqual(pushesTo(push, IPHONE).length, 1);
});

test('the festival’s later days send nothing; the next day with a show sends again', async () => {
  const { db, sent, push, job } = setup();
  await job(DAY1);
  const r = await job(DAY2);
  assert.strictEqual(r.users, 0, 'June 17 is Bonnaroo day 2 only');
  assert.strictEqual(sent.length, 1);
  assert.strictEqual(record(db, '2026-06-17'), undefined);
  assert.strictEqual(push.calls.length, 2);
});

// ── The channels, separately ────────────────────────────────────────

test('push off: email only. Email off: push only. Old method prefs read the same way', async () => {
  for (const [prefs, wantPushes, wantEmails] of [
    [{ push: false, email: true }, 0, 1],
    [{ push: true, email: false }, 2, 0],
    [{ method: 'email' }, 0, 1],
    [{ method: 'push' }, 2, 0],
  ]) {
    const { db, sent, push, job } = setup({ prefs });
    await job();
    assert.strictEqual(push.calls.length, wantPushes, JSON.stringify(prefs));
    assert.strictEqual(sent.length, wantEmails, JSON.stringify(prefs));
    assert.strictEqual(inbox(db).length, 3, 'still in Notifications');
  }
});

test('reminders off: nothing at all', async () => {
  const { db, sent, push, job } = setup({ prefs: { enabled: false } });
  await job();
  assert.strictEqual(inbox(db).length, 0);
  assert.strictEqual(sent.length + push.calls.length, 0);
  assert.strictEqual(record(db, '2026-06-16'), undefined);
});

test('opted out of email: no email, recorded as skipped and not retried; the push still goes', async () => {
  const { db, sent, push, job } = setup({ profile: { emailOptOut: true } });
  await job();
  assert.strictEqual(sent.length, 0);
  assert.strictEqual(record(db, '2026-06-16').email.status, 'skipped');
  assert.strictEqual(pushesTo(push, IPHONE).length, 1);
  await job();
  assert.strictEqual(sent.length, 0);
});

test('a suppressed address gets no email', async () => {
  const { db, sent, job } = setup();
  db._put(`emailSuppressions/${hashEmail(ALICE.email)}`, { scope: 'all' });
  await job();
  assert.strictEqual(sent.length, 0);
});

test('a failed push neither blocks the email nor sends it twice; the push is retried, at most three times', async () => {
  const { db, sent, push, job } = setup({ failing: [IPHONE, IPAD] });
  const r = await job();
  assert.strictEqual(r.emailed, 1);
  assert.strictEqual(r.pushed, 0);
  assert.strictEqual(record(db, '2026-06-16').push.status, 'failed');
  assert.strictEqual(record(db, '2026-06-16').email.status, 'sent');
  await job();
  await job();
  await job();
  assert.strictEqual(sent.length, 1, 'the email went once');
  assert.strictEqual(pushesTo(push, IPHONE).length, MAX_ATTEMPTS, 'push tried three times in all');
  assert.strictEqual(record(db, '2026-06-16').push.attempts, MAX_ATTEMPTS);
});

test('a failed email is retried on the next run without pushing again', async () => {
  const { db, sent, push, job, failEmail } = setup();
  failEmail(true);
  await job();
  assert.strictEqual(record(db, '2026-06-16').email.status, 'failed');
  failEmail(false);
  await job();
  assert.strictEqual(sent.length, 1);
  assert.strictEqual(record(db, '2026-06-16').email.status, 'sent');
  assert.strictEqual(pushesTo(push, IPHONE).length, 1, 'the push went once');
});

test('a claim left "sending" by a run that died is never sent again', () => {
  assert.deepStrictEqual(decideClaim(undefined), { claim: true, attempts: 1 });
  assert.deepStrictEqual(decideClaim({ status: 'sending', attempts: 1 }), { claim: false, reason: 'already_handled' });
  assert.deepStrictEqual(decideClaim({ status: 'failed', attempts: 1 }), { claim: true, attempts: 2 });
  assert.deepStrictEqual(decideClaim({ status: 'failed', attempts: 3 }), { claim: false, reason: 'max_attempts' });
});

test('a dead token is deleted; the live one still gets the push', async () => {
  const { db, push, job } = setup({ dead: [IPAD] });
  const r = await job();
  assert.strictEqual(r.deadTokens, 1);
  assert.strictEqual(r.pushed, 1);
  assert.strictEqual(db._get(`pushTokens/${IPAD}`), undefined);
  assert.ok(db._get(`pushTokens/${IPHONE}`));
  assert.strictEqual(push.calls.length, 2);
});

test('every device dead: recorded as skipped, not retried', async () => {
  const { db, push, job } = setup({ dead: [IPHONE, IPAD] });
  await job();
  assert.strictEqual(record(db, '2026-06-16').push.status, 'skipped');
  assert.strictEqual(push.calls.length, 2);
});

test('the email keeps the unsubscribe link and List-Unsubscribe headers', async () => {
  const { sent, job } = setup();
  await job();
  const payload = JSON.stringify(sent[0]);
  assert.match(payload, /List-Unsubscribe/);
  assert.match(sent[0].html, /unsubscribe/i);
  assert.match(sent[0].html, /prefers-color-scheme: dark/, 'dark mode');
});

// ── Time zone ───────────────────────────────────────────────────────

test('the user’s own day: at 13:00 UTC on June 15 it is already June 16 in Auckland', async () => {
  const { db, sent, job } = setup({ timezone: 'Pacific/Auckland' });
  await job(new Date('2026-06-15T13:00:00Z'));
  assert.strictEqual(sent.length, 1);
  assert.ok(record(db, '2026-06-16'), 'recorded on the local date');
});

test('no time zone stored: the UTC date', async () => {
  const { sent, job } = setup();
  await job(new Date('2026-06-15T13:00:00Z'));
  assert.strictEqual(sent.length, 0);
});

// ── Copy and where a tap goes ───────────────────────────────────────

const ROO = [
  { id: 'r1', date: '2022-06-16', artist: 'Goose', venue: 'Great Stage Park', festivalId: 'att_roo' },
  { id: 'r2', date: '2022-06-16', artist: 'Khruangbin', venue: 'Great Stage Park', festivalId: 'att_roo' },
  { id: 'r3', date: '2022-06-17', artist: 'Tame Impala', venue: 'Great Stage Park', festivalId: 'att_roo' },
];
const digest = (shows) => buildAnniversaryDigest({ shows, festivals: { att_roo: { name: 'Bonnaroo' } }, today: '2026-06-16' });
const RR = { id: 'rr', date: '2021-06-16', artist: 'Goose', venue: 'Red Rocks Amphitheatre', city: 'Morrison' };

test('one show: "5 years ago tonight: Goose at Red Rocks Amphitheatre", and a tap opens the show', () => {
  const items = digest([RR]);
  const p = digestPush(items, { uid: 'u', year: 2026 });
  assert.strictEqual(p.title, '5 years ago tonight: Goose at Red Rocks Amphitheatre');
  assert.strictEqual(p.body, 'Wednesday, June 16, 2021');
  assert.strictEqual(p.link, 'https://mysetlists.net/shows/?show=rr');
  assert.strictEqual(p.notificationId, 'anniversary_u_rr_2026', 'a tap clears it');
  const e = digestEmail(items);
  assert.strictEqual(e.subject, p.title);
  assert.match(e.html, /Relive this show/);
  assert.match(e.html, /https:\/\/mysetlists\.net\/shows\/\?show=rr/);
});

test('one festival: "4 years ago: Bonnaroo 2022", "You caught 3 sets over 2 days.", a tap opens the festival', () => {
  const items = digest(ROO);
  const p = digestPush(items, { uid: 'u', year: 2026 });
  assert.strictEqual(p.title, '4 years ago: Bonnaroo 2022');
  assert.strictEqual(p.body, 'You caught 3 sets over 2 days.');
  assert.strictEqual(p.link, 'https://mysetlists.net/festivals/?festival=att_roo');
  const e = digestEmail(items);
  assert.strictEqual(e.subject, '4 years ago: Bonnaroo 2022');
  assert.match(e.html, /THURSDAY, JUNE 16<\/strong><br>Goose, Khruangbin/);
  assert.match(e.html, /FRIDAY, JUNE 17<\/strong><br>Tame Impala/);
  assert.match(e.html, /Relive this festival/);
  assert.ok(!/show=r2/.test(e.html), 'the festival’s shows are not rows of their own');
});

test('several: "3 shows on this day", "Goose (2021), Phish (2019) and 1 more", a tap opens the Shows tab', () => {
  const items = digest([RR, { id: 'p', date: '2019-06-16', artist: 'Phish', venue: 'MSG' }, { id: 'b', date: '2015-06-16', artist: 'Billy Strings', venue: 'Fillmore' }]);
  const p = digestPush(items, { uid: 'u', year: 2026 });
  assert.strictEqual(p.title, '3 shows on this day');
  assert.strictEqual(p.body, 'Goose (2021), Phish (2019) and 1 more');
  assert.strictEqual(p.link, 'https://mysetlists.net/shows/');
  assert.strictEqual(p.notificationId, '');
  const e = digestEmail(items);
  assert.strictEqual(e.subject, '3 shows on this day');
  for (const id of ['rr', 'p', 'b']) assert.match(e.html, new RegExp(`shows/\\?show=${id}"`), `a row links to ${id}`);
});

test('two items: "A and B"; a festival among several says "anniversaries" and links to the festival', () => {
  const items = digest([...ROO, { id: 'p', date: '2019-06-16', artist: 'Phish', venue: 'MSG' }]);
  const p = digestPush(items);
  assert.strictEqual(p.title, '2 anniversaries on this day');
  assert.strictEqual(p.body, 'Bonnaroo (2022) and Phish (2019)');
  const html = digestEmail(items).html;
  assert.match(html, /festivals\/\?festival=att_roo/);
  assert.match(html, /shows\/\?show=p"/);
});

test('"1 year", not "1 years"; no emoji anywhere', () => {
  const items = digest([{ id: 'x', date: '2025-06-16', artist: 'A', venue: 'V' }]);
  assert.strictEqual(digestPush(items).title, '1 year ago tonight: A at V');
  const all = [digestPush(items).title, digestPush(digest(ROO)).body, digestEmail(digest(ROO)).subject].join(' ');
  assert.ok(!/\p{Extended_Pictographic}/u.test(all));
});

// ── The richer one-show email (5.60.57) ─────────────────────────────

const RICH = {
  id: 's1', artist: 'Goose', venue: 'Red Rocks <Amphitheatre>', city: 'Morrison', date: '2021-10-29',
  rating: 9, comment: 'Arcadia > Hot Tea was the moment.',
  setlist: [
    { name: 'Arcadia', set: 'Set I', rating: 10, tape: true },
    { name: 'Hot Tea', set: 'Set I', rating: 8 },
    { name: 'Tumble', set: 'Set II', rating: 10 },
    { name: 'Madhuvan', set: 'Encore' },
    { name: 'Rockdale', set: 'Set II', rating: 6 },
  ],
};
const oneShowEmail = (s) => digestEmail(buildAnniversaryDigest({ shows: [s], today: `2026-${s.date.slice(5)}` }));

test('the one-show email carries your rating, note, top-rated songs and the setlist by set', () => {
  const { html } = oneShowEmail(RICH);
  assert.match(html, /You rated it <strong[^>]*>★ 9\/10/);
  assert.match(html, /Your note/);
  assert.match(html, /Arcadia &gt; Hot Tea was the moment\./);
  assert.match(html, /Your favorites that night/);
  assert.match(html, /SET I<\/strong><br>Arcadia <span[^>]*>&gt;<\/span> Hot Tea/);
  assert.match(html, /SET II<\/strong><br>Tumble, Rockdale/);
  assert.match(html, /ENCORE<\/strong><br>Madhuvan/);
  assert.match(html, /Setlist · 5 songs/);
  assert.match(html, /Friday, October 29, 2021/);
  assert.match(html, /Red Rocks &lt;Amphitheatre&gt;/, 'escaped');
  assert.ok(!/<Amphitheatre>/.test(html));
});

test('favorites: best rating first, ties in playing order, at most three', () => {
  assert.deepStrictEqual(anniversaryDetails(RICH).favorites, [
    { name: 'Arcadia', rating: 10 }, { name: 'Tumble', rating: 10 }, { name: 'Hot Tea', rating: 8 },
  ]);
});

test('a bare show: no rating, note, favorites or setlist sections', () => {
  const { html } = oneShowEmail(RR);
  for (const part of ['You rated it', 'Your note', 'Your favorites', 'Setlist ·']) assert.ok(!html.includes(part), part);
  assert.match(html, /Relive this show/);
});

test('a long setlist stops at 60 songs with "and N more"; a long note is cut', () => {
  const setlist = Array.from({ length: 75 }, (_, i) => ({ name: `Song ${i + 1}`, set: 'Set I' }));
  const d = anniversaryDetails({ setlist, comment: 'x'.repeat(400) });
  assert.strictEqual(d.sets[0].songs.length, 60);
  assert.strictEqual(d.moreSongs, 15);
  assert.strictEqual(d.note.length, 300);
  assert.ok(d.note.endsWith('…'));
  assert.match(oneShowEmail({ id: 'x', artist: 'A', venue: 'V', date: '2025-10-29', setlist }).html, /and 15 more/);
  assert.strictEqual(longShowDate('29-10-2025'), 'Wednesday, October 29, 2025');
});

// ── Opening a show clears its reminder (5.60.57) ────────────────────

test('opening a show marks that show’s anniversary reminders read (shared fixture)', () => {
  for (const c of READ_FIXTURE.cases) {
    assert.deepStrictEqual(anniversaryIdsForShow(c.unread, c.uid, c.showId), c.expected, JSON.stringify(c));
  }
});

// ── Admin preview and test send ─────────────────────────────────────

const preview = require('../../netlify/functions/admin-anniversary-preview');
const ADMIN = { uid: 'adminUid000001', email: 'admin@example.com', admin: true };
const USER = { uid: 'userUid0000001', email: 'user@example.com' };

function adminSetup({ withShows = true } = {}) {
  const db = createFakeDb();
  const auth = createFakeAuth({ tokens: { admin: ADMIN, user: USER }, users: [ADMIN, USER] });
  __setTestFirebase({ db, auth });
  if (withShows) {
    for (const s of SHOWS) db._put(`users/${ADMIN.uid}/shows/${s.showId}`, s.show);
    db._put(`users/${ADMIN.uid}/festivals/att_roo`, { festivalId: 'roo' });
    db._put('festivals/roo', { name: 'Bonnaroo' });
  }
  db._put('pushTokens/adminPhone', { userId: ADMIN.uid, platform: 'ios' });
  db._put('pushTokens/userPhone', { userId: USER.uid, platform: 'ios' });
  const emails = [];
  __setTestTransport((path, payload) => { emails.push(payload); return { status: 200, body: '{"id":"x"}' }; });
  const pushes = [];
  preview.__setTestSend(async (m) => { pushes.push(m); return 'ok'; });
  return { db, emails, pushes };
}
const callPreview = (token, body) => preview.handler({
  httpMethod: 'POST', headers: token ? { authorization: `Bearer ${token}` } : {}, body: JSON.stringify(body),
}).then((r) => ({ status: r.statusCode, body: JSON.parse(r.body) }));

test('admin preview: admins only', async () => {
  adminSetup();
  assert.strictEqual((await callPreview(null, { sample: 'single_show' })).status, 401);
  assert.strictEqual((await callPreview('user', { sample: 'single_show' })).status, 403);
  assert.strictEqual((await callPreview('admin', { sample: 'nope' })).status, 400);
});

test('admin preview: all four samples, from the admin’s own shows', async () => {
  adminSetup();
  const want = {
    single_show: /ago tonight: Goose at Goose Hall$/,
    single_festival: /^4 years ago: Bonnaroo 2022$/,
    several: / shows on this day$/,
    festival_plus_show: /^2 anniversaries on this day$/,
  };
  for (const [sample, title] of Object.entries(want)) {
    const r = await callPreview('admin', { sample, action: 'preview' });
    assert.strictEqual(r.status, 200, JSON.stringify(r.body));
    assert.match(r.body.push.title, title, sample);
    assert.strictEqual(r.body.subject, r.body.push.title);
    assert.strictEqual(r.body.source, 'your_shows');
    assert.match(r.body.html, /<html/);
  }
  const fest = await callPreview('admin', { sample: 'single_festival', action: 'preview' });
  assert.strictEqual(fest.body.push.link, 'https://mysetlists.net/festivals/?festival=att_roo', 'a real festival');
});

test('admin preview with no shows of their own: sample data', async () => {
  adminSetup({ withShows: false });
  const r = await callPreview('admin', { sample: 'single_festival', action: 'preview' });
  assert.strictEqual(r.body.source, 'sample');
  assert.match(r.body.push.title, /Bonnaroo 2022$/);
  assert.strictEqual(r.body.push.body, 'You caught 12 sets over 3 days.');
});

test('admin test send: [Test] email to the admin, push to the admin’s own devices only, nothing recorded', async () => {
  const { db, emails, pushes } = adminSetup();
  const r = await callPreview('admin', { sample: 'single_festival', action: 'send' });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.emailed, true);
  assert.strictEqual(r.body.reached, true);
  assert.strictEqual(emails.length, 1);
  assert.strictEqual([].concat(emails[0].to)[0], ADMIN.email);
  assert.match(emails[0].subject, /^\[Test\] 4 years ago: Bonnaroo 2022$/);
  assert.deepStrictEqual(pushes.map((m) => m.token), ['adminPhone']);
  assert.match(pushes[0].notification.title, /^\[Test\] /);
  assert.strictEqual(pushes[0].data.notificationId, '');
  assert.strictEqual(db._list('notifications').length, 0);
  assert.strictEqual(db._list('anniversarySends').length, 0);
});

run('anniversary reminders');
