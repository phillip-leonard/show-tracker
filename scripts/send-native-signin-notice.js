#!/usr/bin/env node
/**
 * send-native-signin-notice — the one-off "sign in once more" email to
 * Apple and email/password accounts (native app cutover, Q-01). Who gets
 * it and what it says: scripts/lib/nativeSigninNotice.js.
 *
 *   node scripts/send-native-signin-notice.js
 *       Dry run (the default). Prints the counts and writes every recipient
 *       (uid, email, variant) to scripts/output/native-signin-notice-dryrun.csv,
 *       which is gitignored. Reads only; sends and writes nothing in Firestore.
 *
 *   node scripts/send-native-signin-notice.js --test-to=you@example.com --variant=apple|password
 *       Sends one email of that variant, with a sample name, to that address.
 *       Records nothing. Its unsubscribe link is real: clicking it
 *       unsubscribes that address.
 *
 *   node scripts/send-native-signin-notice.js --apply
 *       Sends to everyone the dry run lists, after you type the recipient
 *       count to confirm.
 *
 * NEVER TWICE. Each send is recorded at oneOffEmails/nativeSigninNotice/sent/{uid}
 * (server-only in firestore.rules): claimed as 'sending' before it goes to
 * Resend, then 'sent' with the Resend id, or 'failed' with the error. A uid
 * recorded 'sent' is never selected again, so a rerun sends only to the
 * rest. The Resend Idempotency-Key is fixed per uid, so a claim left
 * 'sending' by a run that died is re-posted under the same key and Resend
 * doesn't deliver it twice (within its 24-hour key window).
 *
 * THROTTLE. One email per request, at most one request a second: half of
 * Resend's default 2 requests/second, so the site's own emails (welcome,
 * notifications, resets) keep the other half. 429 and 5xx are retried with
 * Retry-After or backoff; a failure is logged and the run carries on, with
 * a summary at the end.
 *
 * ENVIRONMENT (.env / .env.local or the shell):
 *   FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY  dry run, --apply
 *   RESEND_API_KEY, UNSUBSCRIBE_SECRET, MAILING_ADDRESS               --test-to, --apply
 *   ANNOUNCEMENT_REPLY_TO (optional; else the admin address)          --test-to, --apply
 * UNSUBSCRIBE_SECRET must be production's, or the unsubscribe links won't verify.
 *
 * RUNBOOK
 *   1. Apple private relay: Apple Developer → Certificates, Identifiers &
 *      Profiles → Services → Sign in with Apple for Email Communication.
 *      Register mysetlists.net and phillip@mysetlists.net, or relay
 *      addresses bounce without warning.
 *   2. Dry run; check the counts and the CSV.
 *   3. --test-to yourself, both variants; check Gmail and an iPhone, light
 *      and dark mode.
 *   4. --apply.
 *   5. Resend dashboard: bounces, especially privaterelay.appleid.com.
 *   6. Only then raise minSupportedIosVersion (docs/ios-native/GATED-CLEANUPS.md).
 */

const path = require('path');
const fs = require('fs');
const readline = require('readline');

const notice = require('./lib/nativeSigninNotice');
const { buildEmail, resendRequest, FROM_PHILLIP } = require('../netlify/functions/lib/outgoingEmail');
const { isValidEmail, normalizeEmail } = require('../netlify/functions/lib/unsubscribeToken');
const { ADMIN_EMAILS } = require('../netlify/functions/lib/firebaseAdmin');

const OUTPUT_CSV = path.join(__dirname, 'output', 'native-signin-notice-dryrun.csv');
const MIN_GAP_MS = 1000;
const MAX_TRIES = 4;

let sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ── Arguments and environment ────────────────────────────────────────

function parseArgs(argv) {
  const opts = { mode: 'dry-run', testTo: null, variant: null };
  for (const arg of argv) {
    if (arg === '--apply') opts.apply = true;
    else if (arg.startsWith('--test-to=')) opts.testTo = arg.slice('--test-to='.length);
    else if (arg.startsWith('--variant=')) opts.variant = arg.slice('--variant='.length);
    else throw new Error(`Unknown argument: ${arg}`);
  }
  if (opts.apply && opts.testTo) throw new Error('--apply and --test-to can’t be combined');
  if (opts.variant && !opts.testTo) throw new Error('--variant is only for --test-to');
  if (opts.testTo) {
    if (!isValidEmail(opts.testTo)) throw new Error(`Not an email address: ${opts.testTo}`);
    if (!notice.VARIANTS.includes(opts.variant)) throw new Error('--test-to needs --variant=apple or --variant=password');
    opts.mode = 'test';
  } else if (opts.apply) {
    opts.mode = 'apply';
  }
  delete opts.apply;
  return opts;
}

function loadDotEnv() {
  for (const name of ['.env', '.env.local']) {
    const file = path.join(__dirname, '..', name);
    if (!fs.existsSync(file)) continue;
    for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
      const m = raw.trim().match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
      if (!m) continue;
      let value = m[2].trim();
      if (/^(["']).*\1$/.test(value)) value = value.slice(1, -1);
      if (process.env[m[1]] === undefined) process.env[m[1]] = value;
    }
  }
}

function missingEnv(keys) {
  return keys.filter((k) => !String(process.env[k] || '').trim());
}

// ── Reads ────────────────────────────────────────────────────────────

async function listAllUsers(auth) {
  const users = [];
  let pageToken;
  do {
    const page = await auth.listUsers(1000, pageToken);
    users.push(...page.users);
    pageToken = page.pageToken;
  } while (pageToken);
  return users;
}

async function loadRecipients({ db, auth }) {
  const [users, profilesSnap, supSnap, sentSnap] = await Promise.all([
    listAllUsers(auth),
    db.collection('userProfiles').select('emailOptOut', 'announcementsOptOut', 'firstName', 'displayName').get(),
    db.collection('emailSuppressions').get(),
    db.collection(notice.SENT_COLLECTION).get(),
  ]);
  return notice.buildRecipients(users, {
    profiles: new Map(profilesSnap.docs.map((d) => [d.id, d.data()])),
    suppressions: new Map(supSnap.docs.map((d) => [d.id, d.data().scope || 'all'])),
    sentUids: new Set(sentSnap.docs.filter((d) => d.data().status === 'sent').map((d) => d.id)),
  });
}

function csvCell(v) {
  const s = String(v == null ? '' : v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function writeCsv(file, recipients) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const lines = ['uid,email,variant', ...recipients.map((r) => [r.uid, r.email, r.variant].map(csvCell).join(','))];
  fs.writeFileSync(file, lines.join('\n') + '\n');
}

function printCounts(counts, log) {
  log(`Accounts in Firebase Auth:        ${counts.accounts}`);
  log(`  guests (excluded):              ${counts.anonymous}`);
  log(`  Google-only or other (excluded): ${counts.otherProvider}`);
  log(`Apple accounts:                   ${counts.apple}  (private relay: ${counts.applePrivateRelay})`);
  log(`Email/password accounts:          ${counts.password}`);
  log(`  of those, also linked to Google (included): ${counts.alsoGoogle}`);
  log('Skipped:');
  log(`  opted out of announcements:     ${counts.skipped.optedOut}`);
  log(`  already sent:                   ${counts.skipped.alreadySent}`);
  log(`  disabled:                       ${counts.skipped.disabled}`);
  log(`  no email address:               ${counts.skipped.noEmail}`);
  log(`To send: ${counts.toSend.total}  (apple ${counts.toSend.apple}, password ${counts.toSend.password})`);
}

// ── Sending ──────────────────────────────────────────────────────────

function replyTo() {
  return String(process.env.ANNOUNCEMENT_REPLY_TO || '').trim() || ADMIN_EMAILS[0];
}

function payloadFor({ email, uid, variant, firstName }) {
  const { subject, html, text } = notice.nativeSigninNoticeEmail({ variant, firstName });
  return buildEmail({
    recipient: { email, uid: uid || null },
    subject,
    html,
    text,
    scope: 'announcements',
    source: notice.SOURCE,
    from: FROM_PHILLIP,
    replyTo: replyTo(),
    mailingAddress: process.env.MAILING_ADDRESS.trim(),
  });
}

const idempotencyKey = (uid) => `${notice.CAMPAIGN}-${uid}`;

/** POST one email, retrying 429/5xx/network errors. → { ok, id } | { ok: false, error } */
async function sendWithRetry(payload, key) {
  let last = null;
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    last = await resendRequest('/emails', payload, key ? { idempotencyKey: key } : {});
    if (last.status >= 200 && last.status < 300) {
      let id = null;
      try { id = JSON.parse(last.body || '{}').id || null; } catch { /* id is informational */ }
      return { ok: true, id };
    }
    const retryable = last.status === 429 || last.status >= 500 || last.status === 0;
    if (!retryable || attempt === MAX_TRIES - 1) break;
    await sleep(last.retryAfter ? last.retryAfter * 1000 : 1000 * 2 ** attempt);
  }
  return { ok: false, error: `Resend ${last.status}: ${String(last.body || '').slice(0, 300)}` };
}

/**
 * Claim a uid for sending. False when another run recorded it 'sent'
 * since the list was read.
 */
async function claim(db, r, now) {
  const ref = db.doc(`${notice.SENT_COLLECTION}/${r.uid}`);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const prev = snap.exists ? snap.data() : null;
    if (prev && prev.status === 'sent') return false;
    tx.set(ref, {
      status: 'sending',
      variant: r.variant,
      claimedAt: now(),
      attempts: (Number(prev?.attempts) || 0) + 1,
    }, { merge: true });
    return true;
  });
}

async function sendAll({ db, recipients, log, now = () => new Date() }) {
  const result = { sent: 0, failed: [], skipped: 0 };
  let lastCall = 0;
  for (const [i, r] of recipients.entries()) {
    if (!(await claim(db, r, now))) { result.skipped++; continue; }
    const gap = lastCall + MIN_GAP_MS - Date.now();
    if (gap > 0) await sleep(gap);
    lastCall = Date.now();
    const ref = db.doc(`${notice.SENT_COLLECTION}/${r.uid}`);
    let res;
    try {
      res = await sendWithRetry(payloadFor(r), idempotencyKey(r.uid));
    } catch (e) {
      res = { ok: false, error: String(e && e.message) };
    }
    if (res.ok) {
      await ref.set({ status: 'sent', variant: r.variant, sentAt: now(), resendId: res.id, error: null }, { merge: true });
      result.sent++;
    } else {
      await ref.set({ status: 'failed', variant: r.variant, failedAt: now(), error: res.error }, { merge: true });
      result.failed.push({ uid: r.uid, error: res.error });
      log(`  ✗ ${r.uid}: ${res.error}`);
    }
    if ((i + 1) % 25 === 0) log(`  ${i + 1}/${recipients.length}…`);
  }
  return result;
}

function askCount(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (answer) => { rl.close(); resolve(answer); }));
}

// ── Modes ────────────────────────────────────────────────────────────

/**
 * run(opts, deps) → a summary object. deps: { db, auth, log, prompt, csvPath, now }.
 * The dry run never sends and never writes to Firestore.
 */
async function run(opts, deps = {}) {
  const log = deps.log || console.log;

  if (opts.mode === 'test') {
    const missing = missingEnv(['RESEND_API_KEY', 'UNSUBSCRIBE_SECRET', 'MAILING_ADDRESS']);
    if (missing.length) throw new Error(`Needs ${missing.join(', ')}`);
    const email = normalizeEmail(opts.testTo);
    const res = await sendWithRetry(payloadFor({ email, uid: null, variant: opts.variant, firstName: notice.SAMPLE_FIRST_NAME }));
    if (!res.ok) throw new Error(`Test send failed: ${res.error}`);
    log(`Sent the ${opts.variant} variant to ${email} (Resend id ${res.id}). Nothing recorded.`);
    log('Its unsubscribe link is real: clicking it unsubscribes that address.');
    return { mode: 'test', resendId: res.id };
  }

  const { recipients, counts } = await loadRecipients(deps);
  printCounts(counts, log);

  if (opts.mode === 'dry-run') {
    const csvPath = deps.csvPath || OUTPUT_CSV;
    writeCsv(csvPath, recipients);
    log(`\nDry run: nothing sent. Recipients written to ${path.relative(process.cwd(), csvPath)}`);
    return { mode: 'dry-run', counts, recipients };
  }

  // --apply
  if (!recipients.length) {
    log('\nNothing to send.');
    return { mode: 'apply', counts, sent: 0, failed: [], skipped: 0 };
  }
  const missing = missingEnv(['RESEND_API_KEY', 'UNSUBSCRIBE_SECRET', 'MAILING_ADDRESS']);
  if (missing.length) throw new Error(`Needs ${missing.join(', ')}`);
  const prompt = deps.prompt || askCount;
  const answer = String(await prompt(`\nType ${recipients.length} to send to ${recipients.length} recipients (anything else cancels): `)).trim();
  if (answer !== String(recipients.length)) {
    log('Cancelled. Nothing sent.');
    return { mode: 'apply', counts, cancelled: true, sent: 0, failed: [], skipped: 0 };
  }
  log(`Sending to ${recipients.length}…`);
  const result = await sendAll({ db: deps.db, recipients, log, now: deps.now });
  log(`\nSent ${result.sent}. Failed ${result.failed.length}. Skipped (sent by another run) ${result.skipped}.`);
  if (result.failed.length) {
    log('Failures (rerun --apply to retry them; sent ones are skipped):');
    for (const f of result.failed) log(`  ${f.uid}: ${f.error}`);
  }
  return { mode: 'apply', counts, ...result };
}

async function main() {
  loadDotEnv();
  const opts = parseArgs(process.argv.slice(2));
  const deps = {};
  if (opts.mode !== 'test') {
    const missing = missingEnv(['FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY']);
    if (missing.length) throw new Error(`Needs ${missing.join(', ')} (.env.local)`);
    const { getDb, getAdminAuth } = require('../netlify/functions/lib/firebaseAdmin');
    deps.db = getDb();
    deps.auth = getAdminAuth();
  }
  const result = await run(opts, deps);
  if (result.failed && result.failed.length) process.exitCode = 1;
}

if (require.main === module) {
  main().catch((err) => { console.error('send-native-signin-notice:', err.message); process.exit(1); });
}

function __setSleep(fn) { sleep = fn; }

module.exports = { parseArgs, run, payloadFor, sendWithRetry, idempotencyKey, writeCsv, OUTPUT_CSV, MIN_GAP_MS, __setSleep };
