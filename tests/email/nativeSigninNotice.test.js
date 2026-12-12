/**
 * The one-off "sign in once more" email (netlify/functions/lib/nativeSigninNotice.js,
 * lib/nativeSigninNoticeEmail.js, admin-native-signin-notice.js): who gets
 * it, which variant, the exact wording, and the admin function's preview /
 * test / send / resume / retry against an in-memory Firestore and a fake
 * Resend.
 *
 *   node tests/email/nativeSigninNotice.test.js
 */

const { test, run } = require('./harness');
const assert = require('node:assert');
const { createFakeDb, createFakeAuth } = require('./fakeFirestore');
const { __setTestFirebase } = require('../../netlify/functions/lib/firebaseAdmin');
const { __setTestTransport } = require('../../netlify/functions/lib/outgoingEmail');
const { hashEmail, verify } = require('../../netlify/functions/lib/unsubscribeToken');
const notice = require('../../netlify/functions/lib/nativeSigninNotice');
const mod = require('../../netlify/functions/admin-native-signin-notice');

mod.__setSleep(async () => {});
delete process.env.ANNOUNCEMENT_REPLY_TO;

// ── Fixtures ─────────────────────────────────────────────────────────

const provider = (id) => ({ providerId: id });
const user = (uid, providers, extra = {}) => ({
  uid,
  email: `${uid}@example.com`,
  disabled: false,
  providerData: providers.map(provider),
  ...extra,
});

const USERS = [
  user('apple1', ['apple.com']),
  user('apple2', ['apple.com'], { email: 'abc123@privaterelay.appleid.com' }),
  user('pw1', ['password']),
  user('appleGoogle', ['apple.com', 'google.com']),
  user('pwGoogle', ['password', 'google.com']),
  user('applePw', ['apple.com', 'password']),
  user('google1', ['google.com']),
  user('guest1', [], { email: undefined }),
  user('disabled1', ['password'], { disabled: true }),
  user('noEmail1', ['apple.com'], { email: undefined }),
  user('optOut1', ['password']),
  user('annOptOut1', ['apple.com']),
  user('suppressed1', ['password']),
];

const PROFILES = {
  apple1: { firstName: 'Ann' },
  pw1: { displayName: 'Pat Smith' },
  optOut1: { emailOptOut: true },
  annOptOut1: { announcementsOptOut: true },
};

const ADMIN = { uid: 'adminUid000001', email: 'phillip.leonard@gmail.com', email_verified: true };
const MEMBER = { uid: 'member1', email: 'member@example.com', email_verified: true };

function fakeAuth(users = USERS) {
  return {
    ...createFakeAuth({ tokens: { admin: ADMIN, member: MEMBER }, users: [ADMIN, MEMBER] }),
    async listUsers(max, pageToken) {
      const start = pageToken ? Number(pageToken) : 0;
      const page = users.slice(start, start + 5); // several pages
      const next = start + 5 < users.length ? String(start + 5) : undefined;
      return { users: page, pageToken: next };
    },
  };
}

function seededDb() {
  const db = createFakeDb();
  for (const [uid, data] of Object.entries(PROFILES)) db._put(`userProfiles/${uid}`, data);
  db._put(`emailSuppressions/${hashEmail('suppressed1@example.com')}`, { scope: 'announcements' });
  return db;
}

const EXPECTED_UIDS = ['apple1', 'apple2', 'pw1', 'appleGoogle', 'pwGoogle', 'applePw'];

// Resend: /emails answers { id }, /emails/batch { data: [{ id }] }. A batch
// with an address in failFor is refused whole, as Resend refuses a batch.
function fakeResend({ failFor = new Set(), rateLimitFirst = false } = {}) {
  const calls = [];
  let n = 0;
  __setTestTransport((p, payload, opts) => {
    calls.push({ path: p, payload, opts });
    if (rateLimitFirst && calls.length === 1) return { status: 429, body: 'slow down', retryAfter: 1 };
    const list = Array.isArray(payload) ? payload : [payload];
    if (list.some((e) => failFor.has(e.to))) return { status: 422, body: '{"message":"invalid to"}' };
    const ids = list.map(() => ({ id: `re_${++n}` }));
    return { status: 200, body: JSON.stringify(Array.isArray(payload) ? { data: ids } : ids[0]) };
  });
  return calls;
}

function noResend() {
  __setTestTransport(() => { throw new Error('Resend must not be called'); });
}

function setup({ users = USERS } = {}) {
  const db = seededDb();
  __setTestFirebase({ db, auth: fakeAuth(users) });
  return db;
}

const call = (body, token = 'admin') => mod.handler({ httpMethod: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
// `http` rather than `status`: a send response has its own `status` field.
const parse = async (p) => { const r = await p; return { ...JSON.parse(r.body), http: r.statusCode }; };
const rec = (db, uid) => db._get(`oneOffEmails/nativeSigninNotice/sent/${uid}`);
const batchesOf = (calls) => calls.filter((c) => c.path === '/emails/batch');
const quiet = async (fn) => { const e = console.error; console.error = () => {}; try { return await fn(); } finally { console.error = e; } };

// ── Recipient filter and variant ─────────────────────────────────────

test('classify: Apple only and password only are included, with their variant', () => {
  assert.deepStrictEqual(notice.classify(user('a', ['apple.com'])), { include: true, variant: 'apple' });
  assert.deepStrictEqual(notice.classify(user('p', ['password'])), { include: true, variant: 'password' });
});

test('classify: linked to Google is still included (Part 1 decision: carry-over follows the device session)', () => {
  assert.deepStrictEqual(notice.classify(user('ag', ['apple.com', 'google.com'])), { include: true, variant: 'apple' });
  assert.deepStrictEqual(notice.classify(user('pg', ['google.com', 'password'])), { include: true, variant: 'password' });
});

test('classify: Apple wins over password', () => {
  assert.strictEqual(notice.variantFor(user('ap', ['password', 'apple.com'])), 'apple');
});

test('classify: Google only and guests are excluded', () => {
  assert.strictEqual(notice.classify(user('g', ['google.com'])).reason, 'otherProvider');
  assert.strictEqual(notice.classify(user('anon', [], { email: undefined })).reason, 'anonymous');
});

test('classify: disabled, no address, opted out, suppressed and already sent are excluded', () => {
  assert.strictEqual(notice.classify(user('d', ['apple.com'], { disabled: true })).reason, 'disabled');
  assert.strictEqual(notice.classify(user('e', ['apple.com'], { email: '' })).reason, 'noEmail');
  assert.strictEqual(notice.classify(user('o', ['password']), { profile: { emailOptOut: true } }).reason, 'optedOut');
  assert.strictEqual(notice.classify(user('o', ['password']), { profile: { announcementsOptOut: true } }).reason, 'optedOut');
  assert.strictEqual(notice.classify(user('s', ['password']), { suppressionScope: 'announcements' }).reason, 'optedOut');
  assert.strictEqual(notice.classify(user('s', ['password']), { suppressionScope: 'all' }).reason, 'optedOut');
  assert.strictEqual(notice.classify(user('x', ['apple.com']), { alreadySent: true }).reason, 'alreadySent');
});

test('buildRecipients: the list, the counts, and first names', () => {
  const profiles = new Map(Object.entries(PROFILES));
  const suppressions = new Map([[hashEmail('suppressed1@example.com'), 'announcements']]);
  const { recipients, counts } = notice.buildRecipients(USERS, { profiles, suppressions, statuses: new Map([['applePw', 'sent']]) });
  assert.deepStrictEqual(recipients.map((r) => r.uid), ['apple1', 'apple2', 'pw1', 'appleGoogle', 'pwGoogle']);
  assert.deepStrictEqual(recipients.map((r) => r.variant), ['apple', 'apple', 'password', 'apple', 'password']);
  assert.deepStrictEqual(recipients.map((r) => r.firstName), ['Ann', '', 'Pat', '', '']);
  assert.deepStrictEqual(counts, {
    accounts: 13,
    anonymous: 1,
    otherProvider: 1,
    apple: 6, // apple1, apple2, appleGoogle, applePw, noEmail1, annOptOut1
    password: 5, // pw1, pwGoogle, disabled1, optOut1, suppressed1
    alsoGoogle: 2,
    applePrivateRelay: 1,
    skipped: { disabled: 1, noEmail: 1, optedOut: 3, alreadySent: 1, failedBefore: 0 },
    toSend: { apple: 3, password: 2, total: 5 },
  });
});

test('buildRecipients: a failed send is left out unless retrying; one still "sending" stays in', () => {
  const statuses = new Map([['apple1', 'failed'], ['pw1', 'sending'], ['apple2', 'skipped']]);
  const plain = notice.buildRecipients(USERS, { statuses });
  assert.ok(!plain.recipients.some((r) => r.uid === 'apple1'));
  assert.ok(plain.recipients.some((r) => r.uid === 'pw1'));
  assert.ok(plain.recipients.some((r) => r.uid === 'apple2'));
  assert.strictEqual(plain.counts.skipped.failedBefore, 1);
  const retry = notice.buildRecipients(USERS, { statuses, retryFailed: true });
  assert.ok(retry.recipients.some((r) => r.uid === 'apple1'));
  assert.strictEqual(retry.counts.skipped.failedBefore, 0);
});

test('the wording module requires nothing server-only (the admin card renders it)', () => {
  const src = require('fs').readFileSync(require.resolve('../../netlify/functions/lib/nativeSigninNoticeEmail'), 'utf8');
  assert.deepStrictEqual([...src.matchAll(/require\('([^']+)'\)/g)].map((m) => m[1]), ['./emailLayout']);
});

// ── The email ────────────────────────────────────────────────────────

const WHATS_NEW = `What's new:
• Faster everywhere, with standard iPhone navigation, swipe-back and sheets
• Setlist-first show cards that call out the new songs you heard that night
• Bustouts, gaps and debuts highlighted in every setlist
• Song history: tap any song to see every time you've heard it, plus the band's full history with it (times played, first and last played, current gap)
• Band pages: tours, stats and your history with every band you've seen
• Long-press any show to rate it, tag friends, or follow the band
• Tap any stat to jump straight to those shows, bands or venues
• Listen to the night: Internet Archive recordings of a show when they exist
• Show filters and search that match the website
• The Community leaderboard is back`;

const expectedText = (name, method, forgot) => [
  `Hi ${name},`,
  "MySetlists has been rebuilt from the ground up as a native iPhone app. It's faster and smoother, and the setlist is front and center on every show.",
  `One quick thing: when you update, the app will ask you to sign in again. Use the same way you signed in before (${method}), and all your shows, stats, friends and photos will be right where you left them. Nothing has been lost.`,
  ...(forgot ? ['Forgot your password? Tap "Forgot password" on the sign-in screen and we\'ll email you a reset link.'] : []),
  WHATS_NEW,
  'Update in the App Store: https://apps.apple.com/us/app/mysetlists-concert-tracker/id6760633144',
  'One last thing: shows are always better with friends. Share your invite link from the Friends tab so they can join you on MySetlists, then tag them in the shows you saw together.',
  'Thanks for being part of this. If anything looks off after you sign in, just reply to this email.',
  'Phillip\nMySetlists',
].join('\n\n');

test('email: subject and the exact wording of both variants', () => {
  const apple = notice.nativeSigninNoticeEmail({ variant: 'apple', firstName: 'Ann' });
  const pw = notice.nativeSigninNoticeEmail({ variant: 'password', firstName: 'Pat' });
  assert.strictEqual(apple.subject, "The new MySetlists app: sign in once and you're set");
  assert.strictEqual(pw.subject, apple.subject);
  assert.strictEqual(apple.text, expectedText('Ann', 'Sign in with Apple', false));
  assert.strictEqual(pw.text, expectedText('Pat', 'your email and password', true));
});

test('email: the Apple variant has no "Forgot password" paragraph; the password one does', () => {
  const apple = notice.nativeSigninNoticeEmail({ variant: 'apple' });
  const pw = notice.nativeSigninNoticeEmail({ variant: 'password' });
  assert.ok(!/Forgot/.test(apple.html) && !/Forgot/.test(apple.text));
  assert.ok(/Forgot your password\?/.test(pw.html));
  assert.ok(apple.html.includes('<strong style="color:#111827">Sign in with Apple</strong>'));
  assert.ok(pw.html.includes('<strong style="color:#111827">your email and password</strong>'));
});

test('email: "Hi there," without a name; a name is escaped', () => {
  assert.ok(notice.nativeSigninNoticeEmail({ variant: 'apple' }).text.startsWith('Hi there,\n'));
  assert.ok(notice.nativeSigninNoticeEmail({ variant: 'apple', firstName: '  ' }).html.includes('Hi there,'));
  const html = notice.nativeSigninNoticeEmail({ variant: 'apple', firstName: '<b>x</b>' }).html;
  assert.ok(html.includes('Hi &lt;b&gt;x&lt;/b&gt;,') && !html.includes('<b>x</b>'));
});

test('email: shared layout, dark mode, the App Store link, every bullet, an unknown variant throws', () => {
  const { html } = notice.nativeSigninNoticeEmail({ variant: 'password', firstName: 'Pat' });
  assert.ok(html.includes('https://mysetlists.net/logo.svg'));
  assert.ok(html.includes('prefers-color-scheme: dark'));
  assert.ok(html.includes('<!--MYSETLISTS_UNSUBSCRIBE_FOOTER-->'));
  assert.ok(html.includes(`href="${notice.APP_STORE_URL}"`));
  assert.strictEqual((html.match(/<li /g) || []).length, 10);
  assert.ok(html.indexOf('shows are always better with friends') > html.indexOf(notice.APP_STORE_URL), 'the friends paragraph comes after the App Store link');
  assert.ok(html.indexOf('shows are always better with friends') < html.indexOf('Thanks for being part of this'), 'and before the thanks');
  assert.throws(() => notice.nativeSigninNoticeEmail({ variant: 'google' }), /Unknown variant/);
});

// ── admin-native-signin-notice ───────────────────────────────────────

test('auth: signed out is 401, a non-admin is 403', async () => {
  setup();
  noResend();
  assert.strictEqual((await call({ mode: 'preview' }, 'nobody')).statusCode, 401);
  assert.strictEqual((await call({ mode: 'preview' }, 'member')).statusCode, 403);
  assert.strictEqual((await call({ mode: 'send', confirmCount: 6 }, 'member')).statusCode, 403);
});

test('preview: counts, the list and progress; nothing sent or written', async () => {
  const db = setup();
  noResend();
  const r = await parse(call({ mode: 'preview' }));
  assert.strictEqual(r.http, 200);
  assert.strictEqual(r.counts.toSend.total, EXPECTED_UIDS.length);
  assert.deepStrictEqual(r.recipients.slice(0, 2), [
    { email: 'apple1@example.com', variant: 'apple' },
    { email: 'abc123@privaterelay.appleid.com', variant: 'apple' },
  ]);
  assert.strictEqual(r.recipients.length, EXPECTED_UIDS.length);
  assert.deepStrictEqual(r.progress, { sent: 0, failed: 0, skipped: 0, pending: 6, total: 6 });
  assert.strictEqual(r.campaign, null);
  assert.deepStrictEqual(r.missingConfig, []);
  assert.strictEqual(db._writes.length, 0);
});

test('test: that variant to the signed-in admin only, with a sample name, nothing recorded', async () => {
  const db = setup();
  const calls = fakeResend();
  const r = await parse(call({ mode: 'test', variant: 'password' }));
  assert.strictEqual(r.http, 200);
  assert.strictEqual(r.sentTo, ADMIN.email);
  assert.strictEqual(calls.length, 1);
  const p = calls[0].payload;
  assert.strictEqual(calls[0].path, '/emails');
  assert.strictEqual(p.to, ADMIN.email);
  assert.strictEqual(p.subject, "[Test] The new MySetlists app: sign in once and you're set");
  assert.ok(p.text.startsWith(`Hi ${notice.SAMPLE_FIRST_NAME},`));
  assert.ok(p.html.includes('Forgot your password?'));
  assert.strictEqual(db._writes.length, 0);
  assert.strictEqual((await call({ mode: 'test', variant: 'google' })).statusCode, 400);
});

test('test and send refuse without the email settings; preview reports them', async () => {
  setup();
  noResend();
  const saved = process.env.UNSUBSCRIBE_SECRET;
  delete process.env.UNSUBSCRIBE_SECRET;
  try {
    assert.strictEqual((await call({ mode: 'test', variant: 'apple' })).statusCode, 412);
    assert.strictEqual((await call({ mode: 'send', confirmCount: 6 })).statusCode, 412);
    assert.deepStrictEqual((await parse(call({ mode: 'preview' }))).missingConfig, ['UNSUBSCRIBE_SECRET']);
  } finally { process.env.UNSUBSCRIBE_SECRET = saved; }
});

test('no mailing address in this email, and none needed to send it (decided 2026-12-12)', async () => {
  setup();
  const calls = fakeResend();
  const saved = process.env.MAILING_ADDRESS;
  try {
    const withEnv = await parse(call({ mode: 'test', variant: 'apple' }));
    assert.strictEqual(withEnv.http, 200);
    const p = calls[0].payload;
    assert.ok(!p.html.includes(saved) && !p.text.includes(saved), 'the address is left out even when MAILING_ADDRESS is set');
    assert.ok(p.html.includes('Unsubscribe from announcements'));
    delete process.env.MAILING_ADDRESS;
    assert.deepStrictEqual((await parse(call({ mode: 'preview' }))).missingConfig, []);
    assert.strictEqual((await call({ mode: 'test', variant: 'password' })).statusCode, 200);
  } finally { process.env.MAILING_ADDRESS = saved; }
});

test('send: refused unless confirmCount is the current count, with nothing sent or written', async () => {
  const db = setup();
  noResend();
  for (const confirmCount of [undefined, 0, 5, 7, '6x']) {
    const r = await parse(call({ mode: 'send', confirmCount }));
    assert.strictEqual(r.http, 409);
    assert.strictEqual(r.countChanged, true);
    assert.strictEqual(r.toSend, 6);
  }
  assert.strictEqual(db._writes.length, 0);
});

test('send: resume before it has started is refused', async () => {
  setup();
  noResend();
  assert.strictEqual((await call({ mode: 'send', resume: true })).statusCode, 409);
});

test('send: one batch, every account recorded sent with no address kept; a second send has nobody', async () => {
  const db = setup();
  const calls = fakeResend();
  const r = await parse(call({ mode: 'send', confirmCount: 6 }));
  assert.strictEqual(r.http, 200);
  assert.strictEqual(r.remaining, 0);
  assert.strictEqual(r.status, 'completed');
  assert.deepStrictEqual(r.counts, { sent: 6, failed: 0, skipped: 0, pending: 0, total: 6 });
  const batches = batchesOf(calls);
  assert.strictEqual(batches.length, 1);
  assert.match(batches[0].opts.idempotencyKey, /^nativeSigninNotice-[0-9a-f]{16}$/);
  assert.deepStrictEqual(batches[0].payload.map((p) => p.to), [
    'apple1@example.com', 'abc123@privaterelay.appleid.com', 'pw1@example.com',
    'applegoogle@example.com', 'pwgoogle@example.com', 'applepw@example.com',
  ]);
  const first = batches[0].payload[0];
  assert.strictEqual(first.from, 'Phillip <phillip@mysetlists.net>');
  assert.strictEqual(first.reply_to, 'phillip.leonard@gmail.com');
  assert.ok(first.text.startsWith('Hi Ann,'));
  assert.ok(!first.html.includes(process.env.MAILING_ADDRESS));
  const token = new URL(first.headers['List-Unsubscribe'].slice(1, -1)).searchParams.get('token');
  assert.deepStrictEqual(verify(token), { kind: 'uid', id: 'apple1', scope: 'announcements', source: 'announcement:nativeSigninNotice' });
  assert.ok(batches[0].payload[2].html.includes('Forgot your password?'));

  const a = rec(db, 'apple1');
  assert.strictEqual(a.status, 'sent');
  assert.strictEqual(a.variant, 'apple');
  assert.strictEqual(a.resendId, 're_1');
  assert.strictEqual(a.attempts, 1);
  assert.ok(a.sentAt instanceof Date);
  assert.strictEqual(a.email, null, 'the address is cleared once sent');
  assert.strictEqual(a.batchKey, null);
  const campaign = db._get('oneOffEmails/nativeSigninNotice');
  assert.strictEqual(campaign.status, 'completed');
  assert.strictEqual(campaign.startedBy, ADMIN.email);
  assert.strictEqual(campaign.leaseUntil, null);

  noResend();
  const p = await parse(call({ mode: 'preview' }));
  assert.strictEqual(p.counts.toSend.total, 0);
  assert.strictEqual(p.counts.skipped.alreadySent, 6);
  assert.deepStrictEqual(p.progress, { sent: 6, failed: 0, skipped: 0, pending: 0, total: 6 });
  assert.strictEqual(p.campaign.status, 'completed');
  const again = await parse(call({ mode: 'send', confirmCount: 0 }));
  assert.strictEqual(again.http, 200);
  assert.strictEqual(again.remaining, 0);
});

test('send: batches of BATCH_SIZE', async () => {
  const many = Array.from({ length: mod.BATCH_SIZE * 2 + 3 }, (_, i) => user(`u${i}`, ['password']));
  setup({ users: many });
  const calls = fakeResend();
  const r = await parse(call({ mode: 'send', confirmCount: many.length }));
  assert.strictEqual(r.counts.sent, many.length);
  assert.deepStrictEqual(batchesOf(calls).map((c) => c.payload.length), [mod.BATCH_SIZE, mod.BATCH_SIZE, 3]);
  assert.strictEqual(new Set(batchesOf(calls).map((c) => c.opts.idempotencyKey)).size, 3);
});

test('send: a refused batch is recorded failed, a resume leaves it, and retryFailed sends it again', async () => {
  const db = setup();
  const calls = fakeResend({ failFor: new Set(['pw1@example.com']) });
  const r = await parse(call({ mode: 'send', confirmCount: 6 }));
  assert.strictEqual(r.status, 'completed_with_errors');
  assert.strictEqual(r.remaining, 0);
  assert.deepStrictEqual(r.counts, { sent: 0, failed: 6, skipped: 0, pending: 0, total: 6 });
  assert.strictEqual(calls.length, 1, 'a 4xx is not retried');
  assert.match(rec(db, 'pw1').error, /Resend 422/);
  assert.strictEqual(rec(db, 'pw1').email, null);

  noResend();
  const resumed = await parse(call({ mode: 'send', resume: true }));
  assert.strictEqual(resumed.remaining, 0);

  const retryCalls = fakeResend();
  const refused = await parse(call({ mode: 'send', retryFailed: true, confirmCount: 0 }));
  assert.strictEqual(refused.http, 409);
  const retried = await parse(call({ mode: 'send', retryFailed: true, confirmCount: 6 }));
  assert.strictEqual(retried.status, 'completed');
  assert.strictEqual(retried.counts.sent, 6);
  assert.strictEqual(batchesOf(retryCalls).length, 1);
  assert.strictEqual(rec(db, 'pw1').status, 'sent');
  assert.strictEqual(rec(db, 'pw1').attempts, 2);
});

test('send: a 429 is retried with the same idempotency key', async () => {
  setup();
  const calls = fakeResend({ rateLimitFirst: true });
  const r = await parse(call({ mode: 'send', confirmCount: 6 }));
  assert.strictEqual(r.counts.sent, 6);
  assert.strictEqual(calls.length, 2);
  assert.strictEqual(calls[0].opts.idempotencyKey, calls[1].opts.idempotencyKey);
});

test('send: a claim left "sending" by a call that died is re-posted first, under its key, as it was', async () => {
  const db = setup();
  for (const uid of EXPECTED_UIDS.slice(2)) db._put(`oneOffEmails/nativeSigninNotice/sent/${uid}`, { status: 'sent', variant: 'x' });
  db._put('oneOffEmails/nativeSigninNotice', { status: 'sending', startedAt: new Date(), leaseUntil: null });
  db._put('oneOffEmails/nativeSigninNotice/sent/apple1', {
    status: 'sending', batchKey: 'nativeSigninNotice-deadbeefdeadbeef', email: 'apple1@example.com', variant: 'apple', firstName: 'Ann', attempts: 1,
  });
  const calls = fakeResend();
  const r = await parse(call({ mode: 'send', resume: true }));
  assert.strictEqual(r.remaining, 0);
  const batches = batchesOf(calls);
  assert.strictEqual(batches.length, 2);
  assert.strictEqual(batches[0].opts.idempotencyKey, 'nativeSigninNotice-deadbeefdeadbeef');
  assert.deepStrictEqual(batches[0].payload.map((p) => p.to), ['apple1@example.com']);
  assert.ok(batches[0].payload[0].text.startsWith('Hi Ann,'));
  assert.deepStrictEqual(batches[1].payload.map((p) => p.to), ['abc123@privaterelay.appleid.com']);
  assert.notStrictEqual(batches[1].opts.idempotencyKey, batches[0].opts.idempotencyKey);
  assert.strictEqual(rec(db, 'apple1').status, 'sent');
  assert.strictEqual(rec(db, 'apple1').attempts, 1, 'a re-post is not a new attempt');
});

test('send: another window holding the lease gets 409 busy, with nothing sent', async () => {
  const db = setup();
  db._put('oneOffEmails/nativeSigninNotice', { status: 'sending', startedAt: new Date(), leaseUntil: new Date(Date.now() + 60000) });
  noResend();
  const r = await parse(call({ mode: 'send', resume: true }));
  assert.strictEqual(r.http, 409);
  assert.strictEqual(r.busy, true);
  assert.strictEqual(r.remaining, 6);
});

test('send: an error hands the lease back', async () => {
  const db = setup();
  __setTestTransport(() => { throw new Error('network down'); });
  const r = await quiet(() => parse(call({ mode: 'send', confirmCount: 6 })));
  assert.strictEqual(r.http, 500);
  assert.strictEqual(db._get('oneOffEmails/nativeSigninNotice').leaseUntil, null);
  assert.strictEqual(rec(db, 'apple1').status, 'sending', 'the claim stays, to be re-posted under its key');
});

run('Native sign-in notice email').finally(() => { __setTestTransport(null); __setTestFirebase({}); });
