/**
 * The one-off "sign in once more" email (scripts/send-native-signin-notice.js,
 * scripts/lib/nativeSigninNotice.js): who gets it, which variant, the exact
 * wording, and the dry run / test send / --apply modes against an in-memory
 * Firestore and a fake Resend.
 *
 *   node tests/email/nativeSigninNotice.test.js
 */

const { test, run } = require('./harness');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { createFakeDb } = require('./fakeFirestore');
const { __setTestTransport } = require('../../netlify/functions/lib/outgoingEmail');
const { hashEmail, verify } = require('../../netlify/functions/lib/unsubscribeToken');
const notice = require('../../scripts/lib/nativeSigninNotice');
const script = require('../../scripts/send-native-signin-notice');

script.__setSleep(async () => {});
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

function fakeAuth(users = USERS) {
  return {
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

function fakeResend({ failFor = new Set(), rateLimitFirst = false } = {}) {
  const calls = [];
  let n = 0;
  __setTestTransport((p, payload, opts) => {
    calls.push({ path: p, payload, opts });
    if (rateLimitFirst && calls.length === 1) return { status: 429, body: 'slow down', retryAfter: 1 };
    if (failFor.has(payload.to)) return { status: 422, body: '{"message":"invalid to"}' };
    n++;
    return { status: 200, body: JSON.stringify({ id: `re_${n}` }) };
  });
  return calls;
}

function noResend() {
  __setTestTransport(() => { throw new Error('Resend must not be called'); });
}

const tmpCsv = () => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'nsn-')), 'out.csv');
const silent = () => {};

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
  const { recipients, counts } = notice.buildRecipients(USERS, { profiles, suppressions, sentUids: new Set(['applePw']) });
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
    skipped: { disabled: 1, noEmail: 1, optedOut: 3, alreadySent: 1 },
    toSend: { apple: 3, password: 2, total: 5 },
  });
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
  assert.throws(() => notice.nativeSigninNoticeEmail({ variant: 'google' }), /Unknown variant/);
});

test('payload: from Phillip, reply-to the admin address, announcements unsubscribe with the mailing address', () => {
  const p = script.payloadFor({ email: 'ann@example.com', uid: 'apple1', variant: 'apple', firstName: 'Ann' });
  assert.strictEqual(p.from, 'Phillip <phillip@mysetlists.net>');
  assert.strictEqual(p.reply_to, 'phillip.leonard@gmail.com');
  assert.strictEqual(p.to, 'ann@example.com');
  assert.ok(p.html.includes('Unsubscribe from announcements'));
  assert.ok(p.html.includes(process.env.MAILING_ADDRESS));
  assert.ok(p.text.includes('Unsubscribe from announcements: '));
  assert.ok(!p.html.includes('<!--MYSETLISTS_UNSUBSCRIBE_FOOTER-->'));
  const url = p.headers['List-Unsubscribe'].slice(1, -1);
  const token = new URL(url).searchParams.get('t') || new URL(url).searchParams.get('token');
  const payload = verify(token);
  assert.deepStrictEqual(payload, { kind: 'uid', id: 'apple1', scope: 'announcements', source: 'announcement:nativeSigninNotice' });
  process.env.ANNOUNCEMENT_REPLY_TO = 'support@mysetlists.net';
  try {
    assert.strictEqual(script.payloadFor({ email: 'a@example.com', uid: 'u', variant: 'apple' }).reply_to, 'support@mysetlists.net');
  } finally { delete process.env.ANNOUNCEMENT_REPLY_TO; }
});

// ── Arguments ────────────────────────────────────────────────────────

test('parseArgs: dry run by default; test send needs an address and a variant; no mixing', () => {
  assert.deepStrictEqual(script.parseArgs([]), { mode: 'dry-run', testTo: null, variant: null });
  assert.strictEqual(script.parseArgs(['--apply']).mode, 'apply');
  assert.deepStrictEqual(script.parseArgs(['--test-to=me@example.com', '--variant=apple']), { mode: 'test', testTo: 'me@example.com', variant: 'apple' });
  assert.throws(() => script.parseArgs(['--test-to=me@example.com']), /--variant/);
  assert.throws(() => script.parseArgs(['--test-to=me@example.com', '--variant=google']), /--variant/);
  assert.throws(() => script.parseArgs(['--test-to=nope', '--variant=apple']), /Not an email/);
  assert.throws(() => script.parseArgs(['--apply', '--test-to=me@example.com', '--variant=apple']), /combined/);
  assert.throws(() => script.parseArgs(['--variant=apple']), /only for --test-to/);
  assert.throws(() => script.parseArgs(['--send']), /Unknown argument/);
});

// ── Modes ────────────────────────────────────────────────────────────

test('dry run: sends nothing, writes nothing to Firestore, writes the CSV', async () => {
  noResend();
  const db = seededDb();
  const csvPath = tmpCsv();
  const out = await script.run({ mode: 'dry-run' }, { db, auth: fakeAuth(), log: silent, csvPath });
  assert.strictEqual(db._writes.length, 0);
  assert.deepStrictEqual(out.recipients.map((r) => r.uid), EXPECTED_UIDS);
  const lines = fs.readFileSync(csvPath, 'utf8').trim().split('\n');
  assert.strictEqual(lines[0], 'uid,email,variant');
  assert.deepStrictEqual(lines.slice(1, 3), ['apple1,apple1@example.com,apple', 'apple2,abc123@privaterelay.appleid.com,apple']);
  assert.strictEqual(lines.length, 1 + EXPECTED_UIDS.length);
});

test('apply: anything but the exact count cancels, with nothing sent or written', async () => {
  noResend();
  const db = seededDb();
  for (const answer of ['', 'yes', '5', ' 7 ']) {
    const out = await script.run({ mode: 'apply' }, { db, auth: fakeAuth(), log: silent, prompt: async () => answer });
    assert.strictEqual(out.cancelled, true);
  }
  assert.strictEqual(db._writes.length, 0);
});

test('apply: the prompt names the count; each send is recorded; a rerun has 0 to send', async () => {
  const calls = fakeResend();
  const db = seededDb();
  let asked = '';
  const out = await script.run({ mode: 'apply' }, {
    db, auth: fakeAuth(), log: silent, prompt: async (q) => { asked = q; return String(EXPECTED_UIDS.length); },
  });
  assert.ok(asked.includes(`Type ${EXPECTED_UIDS.length} `));
  assert.strictEqual(out.sent, EXPECTED_UIDS.length);
  assert.deepStrictEqual(out.failed, []);
  assert.deepStrictEqual(calls.map((c) => c.path), Array(EXPECTED_UIDS.length).fill('/emails'));
  assert.deepStrictEqual(calls.map((c) => c.opts.idempotencyKey), EXPECTED_UIDS.map((u) => `nativeSigninNotice-${u}`));
  const rec = db._get('oneOffEmails/nativeSigninNotice/sent/apple1');
  assert.strictEqual(rec.status, 'sent');
  assert.strictEqual(rec.variant, 'apple');
  assert.strictEqual(rec.resendId, 're_1');
  assert.ok(rec.sentAt instanceof Date);
  assert.strictEqual(rec.email, undefined, 'the record carries no address');

  noResend();
  const again = await script.run({ mode: 'dry-run' }, { db, auth: fakeAuth(), log: silent, csvPath: tmpCsv() });
  assert.strictEqual(again.counts.toSend.total, 0);
  assert.strictEqual(again.counts.skipped.alreadySent, EXPECTED_UIDS.length);
  const applyAgain = await script.run({ mode: 'apply' }, { db, auth: fakeAuth(), log: silent, prompt: async () => { throw new Error('no prompt with nothing to send'); } });
  assert.strictEqual(applyAgain.sent, 0);
});

test('apply: a failure is logged and recorded, the rest still go, and a rerun retries only it', async () => {
  const calls = fakeResend({ failFor: new Set(['pw1@example.com']) });
  const db = seededDb();
  const logs = [];
  const out = await script.run({ mode: 'apply' }, { db, auth: fakeAuth(), log: (l) => logs.push(l), prompt: async () => String(EXPECTED_UIDS.length) });
  assert.strictEqual(out.sent, EXPECTED_UIDS.length - 1);
  assert.deepStrictEqual(out.failed.map((f) => f.uid), ['pw1']);
  assert.ok(/Resend 422/.test(out.failed[0].error));
  assert.strictEqual(calls.length, EXPECTED_UIDS.length, 'a 4xx is not retried');
  assert.ok(logs.some((l) => l.includes('pw1') && l.includes('Resend 422')));
  assert.strictEqual(db._get('oneOffEmails/nativeSigninNotice/sent/pw1').status, 'failed');

  const retryCalls = fakeResend();
  const second = await script.run({ mode: 'apply' }, { db, auth: fakeAuth(), log: silent, prompt: async () => '1' });
  assert.strictEqual(second.sent, 1);
  assert.deepStrictEqual(retryCalls.map((c) => c.payload.to), ['pw1@example.com']);
  const rec = db._get('oneOffEmails/nativeSigninNotice/sent/pw1');
  assert.strictEqual(rec.status, 'sent');
  assert.strictEqual(rec.attempts, 2);
});

test('apply: a 429 is retried with the same idempotency key', async () => {
  const calls = fakeResend({ rateLimitFirst: true });
  const db = seededDb();
  const out = await script.run({ mode: 'apply' }, { db, auth: fakeAuth(), log: silent, prompt: async () => String(EXPECTED_UIDS.length) });
  assert.strictEqual(out.sent, EXPECTED_UIDS.length);
  assert.strictEqual(calls.length, EXPECTED_UIDS.length + 1);
  assert.strictEqual(calls[0].opts.idempotencyKey, calls[1].opts.idempotencyKey);
});

test('apply: a claim left "sending" by a run that died is re-posted under the same key', async () => {
  const calls = fakeResend();
  const db = seededDb();
  for (const uid of EXPECTED_UIDS) {
    if (uid !== 'apple2') db._put(`oneOffEmails/nativeSigninNotice/sent/${uid}`, { status: 'sent', variant: 'x' });
  }
  db._put('oneOffEmails/nativeSigninNotice/sent/apple2', { status: 'sending', variant: 'apple', attempts: 1 });
  const out = await script.run({ mode: 'apply' }, { db, auth: fakeAuth(), log: silent, prompt: async () => '1' });
  assert.strictEqual(out.sent, 1);
  assert.deepStrictEqual(calls.map((c) => c.opts.idempotencyKey), ['nativeSigninNotice-apple2']);
});

test('apply: a uid another run marked sent meanwhile is skipped, not sent', async () => {
  const calls = fakeResend();
  const db = seededDb();
  const auth = fakeAuth([user('apple1', ['apple.com'])]);
  const out = await script.run({ mode: 'apply' }, {
    db, auth, log: silent,
    prompt: async () => { db._put('oneOffEmails/nativeSigninNotice/sent/apple1', { status: 'sent' }); return '1'; },
  });
  assert.strictEqual(out.sent, 0);
  assert.strictEqual(out.skipped, 1);
  assert.strictEqual(calls.length, 0);
});

test('test send: one email of that variant with a sample name, nothing recorded', async () => {
  const calls = fakeResend();
  const out = await script.run({ mode: 'test', testTo: 'Me@Example.com', variant: 'password' }, { log: silent });
  assert.strictEqual(out.resendId, 're_1');
  assert.strictEqual(calls.length, 1);
  const { payload, opts } = calls[0];
  assert.strictEqual(payload.to, 'me@example.com');
  assert.ok(payload.text.startsWith(`Hi ${notice.SAMPLE_FIRST_NAME},`));
  assert.ok(payload.html.includes('Forgot your password?'));
  assert.strictEqual(opts.idempotencyKey, undefined);
});

run('Native sign-in notice email').finally(() => __setTestTransport(null));
