/**
 * admin-native-signin-notice — the one-off "sign in once more" email to
 * Apple and email/password accounts (native app cutover, Q-01), sent from
 * Admin → Announcements. Who gets it: lib/nativeSigninNotice.js; the
 * wording: lib/nativeSigninNoticeEmail.js.
 *
 * It runs here rather than as a script on a Mac because UNSUBSCRIBE_SECRET
 * is a Netlify secret: it can be written but never read back, and every
 * unsubscribe, unfollow and referral link already sent depends on it.
 *
 * POST body: { mode, … }   Authorization: Bearer {idToken}   (admin only)
 *   'preview'  counts, the recipient list (address and variant) and the
 *              progress so far. Sends nothing, writes nothing.
 *   'test'     { variant: 'apple' | 'password' } — that variant, with a
 *              sample name, to the signed-in admin only. Records nothing.
 *              Its unsubscribe link is real.
 *   'send'     { confirmCount } starts: refused unless confirmCount is the
 *              number it would send to right now.
 *              { resume: true } carries on where the last call stopped.
 *              { retryFailed: true, confirmCount } sends again to the ones
 *              recorded 'failed' (confirmCount counts them in).
 *              Each call works for TIME_BUDGET_MS and answers
 *              { counts, remaining }; the card calls again until it's 0.
 *
 * NEVER TWICE. One record per account at oneOffEmails/nativeSigninNotice/sent/{uid}
 * (server-only in firestore.rules). A batch is claimed ('sending', a
 * batchKey, and what's needed to rebuild the exact email) before it goes to
 * Resend, and the batchKey is Resend's Idempotency-Key; then each record
 * becomes 'sent' (with the Resend id) or 'failed' (with the error), and the
 * address is cleared from it. A uid recorded 'sent' is never selected
 * again. A claim left 'sending' by a call that died is re-posted first, with
 * the same key and the same payloads, so Resend doesn't deliver it again
 * (within its 24-hour key window). A lease on oneOffEmails/nativeSigninNotice
 * stops two windows sending at once.
 *
 * THROTTLE. /emails/batch of up to BATCH_SIZE, at most one request a
 * second: half of Resend's default 2 requests/second, so the site's own
 * emails keep the other half. 429 and 5xx are retried with Retry-After or
 * backoff inside the time budget.
 *
 * Refuses a test or a send without RESEND_API_KEY or UNSUBSCRIBE_SECRET.
 *
 * NO MAILING ADDRESS (decided 2026-12-12). Unlike announcements, this email
 * leaves MAILING_ADDRESS out of the footer: it tells existing account
 * holders how to get back into their account after an app change, which
 * Phillip treats as a relationship message rather than a commercial one.
 * It still carries the announcements unsubscribe link and respects
 * announcement opt-outs. Every other announcement keeps the address.
 */

const { withAppCheck } = require('./lib/appCheck');
const crypto = require('crypto');
const { withCors } = require('./lib/cors');
const { getDb, getAdminAuth, verifyUser, isAdmin, ADMIN_EMAILS } = require('./lib/firebaseAdmin');
const { buildEmail, resendRequest, sendOne, FROM_PHILLIP } = require('./lib/outgoingEmail');
const { normalizeEmail } = require('./lib/unsubscribeToken');
const notice = require('./lib/nativeSigninNotice');

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const TIME_BUDGET_MS = 7000; // of Netlify's 10s
const BATCH_SIZE = 50;
const MIN_GAP_MS = 1000;
const MAX_TRIES = 4;
const LEASE_MS = TIME_BUDGET_MS + 15000;

const reply = (statusCode, body) => ({ statusCode, headers: CORS_HEADERS, body: JSON.stringify(body) });
let sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function missingConfig() {
  return ['RESEND_API_KEY', 'UNSUBSCRIBE_SECRET'].filter((k) => !String(process.env[k] || '').trim());
}

const toIso = (v) => v?.toDate?.()?.toISOString?.() || (v instanceof Date ? v.toISOString() : null);
const recordRef = (db, uid) => db.doc(`${notice.SENT_COLLECTION}/${uid}`);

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

async function loadState(db, auth, { retryFailed = false } = {}) {
  const [users, profilesSnap, supSnap, recSnap] = await Promise.all([
    listAllUsers(auth),
    db.collection('userProfiles').select('emailOptOut', 'announcementsOptOut', 'firstName', 'displayName').get(),
    db.collection('emailSuppressions').get(),
    db.collection(notice.SENT_COLLECTION).get(),
  ]);
  const records = new Map(recSnap.docs.map((d) => [d.id, d.data()]));
  const { recipients, counts } = notice.buildRecipients(users, {
    profiles: new Map(profilesSnap.docs.map((d) => [d.id, d.data()])),
    suppressions: new Map(supSnap.docs.map((d) => [d.id, d.data().scope || 'all'])),
    statuses: new Map([...records].map(([uid, r]) => [uid, r.status])),
    retryFailed,
  });
  return { recipients, counts, records };
}

/** sent / failed / skipped from the records, and what's still to send. */
function progressOf(records, remaining) {
  const counts = { sent: 0, failed: 0, skipped: 0, pending: remaining };
  for (const r of records.values()) {
    if (r.status === 'sent') counts.sent++;
    else if (r.status === 'failed') counts.failed++;
    else if (r.status === 'skipped') counts.skipped++;
  }
  counts.total = counts.sent + counts.failed + counts.skipped + counts.pending;
  return counts;
}

async function campaignState(db) {
  const snap = await db.doc(notice.CAMPAIGN_DOC).get();
  if (!snap.exists) return null;
  const c = snap.data() || {};
  return { status: c.status || null, startedAt: toIso(c.startedAt), startedBy: c.startedBy || null, updatedAt: toIso(c.updatedAt) };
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
    // No mailingAddress: see NO MAILING ADDRESS above.
  });
}

async function commitInChunks(db, writes) {
  for (let i = 0; i < writes.length; i += 400) {
    const batch = db.batch();
    for (const [ref, data] of writes.slice(i, i + 400)) batch.set(ref, data, { merge: true });
    await batch.commit();
  }
}

/** Post one claimed batch, retrying 429/5xx/network errors with the same key. */
async function postBatch(payloads, batchKey, deadline) {
  let last = null;
  for (let attempt = 0; attempt < MAX_TRIES; attempt++) {
    last = await resendRequest('/emails/batch', payloads, { idempotencyKey: batchKey });
    if (last.status >= 200 && last.status < 300) return { ok: true, res: last };
    const retryable = last.status === 429 || last.status >= 500 || last.status === 0;
    if (!retryable) return { ok: false, res: last, final: true };
    const wait = last.retryAfter ? last.retryAfter * 1000 : 1000 * 2 ** attempt;
    if (Date.now() + wait > deadline) return { ok: false, res: last, final: false };
    await sleep(wait);
  }
  // Out of tries on a 429 stays claimed for the next call (same key, safe);
  // a persistent 5xx is recorded as a failure.
  return { ok: false, res: last, final: last.status !== 429 };
}

// The fields cleared once a claim is settled: the address is kept only
// while a re-post might need it.
const SETTLED = { email: null, firstName: null, batchKey: null };

async function settle(db, records, entries) {
  await commitInChunks(db, entries.map(([uid, data]) => [recordRef(db, uid), data]));
  for (const [uid, data] of entries) records.set(uid, data);
}

/**
 * Send claimed batches until the time budget runs out.
 * → { remaining } (eligible accounts not yet sent or failed)
 */
async function runSend(db, state, deadline, now = () => new Date()) {
  const { recipients, records } = state;
  let lastCall = 0;

  // Claims left by a call that died, grouped by their key: re-posted as
  // they were claimed.
  const stranded = new Map();
  for (const [uid, r] of records) {
    if (r.status !== 'sending' || !r.batchKey || !r.email) continue;
    if (!stranded.has(r.batchKey)) stranded.set(r.batchKey, []);
    stranded.get(r.batchKey).push({ uid, email: r.email, variant: r.variant, firstName: r.firstName || '' });
  }
  const strandedUids = new Set([...stranded.values()].flat().map((r) => r.uid));
  const eligible = new Set(recipients.map((r) => r.uid));
  const queue = recipients.filter((r) => !strandedUids.has(r.uid));
  const jobs = [...stranded].map(([batchKey, group]) => ({ batchKey, group, claimed: true }));

  let remaining = recipients.length;
  while (Date.now() < deadline) {
    let job = jobs.shift();
    if (!job) {
      if (!queue.length) break;
      job = { batchKey: `${notice.CAMPAIGN}-${crypto.randomBytes(8).toString('hex')}`, group: queue.splice(0, BATCH_SIZE), claimed: false };
    }

    if (!job.claimed) {
      const at = now();
      await commitInChunks(db, job.group.map((r) => [recordRef(db, r.uid), {
        status: 'sending', batchKey: job.batchKey, email: r.email, variant: r.variant, firstName: r.firstName || '',
        claimedAt: at, attempts: (Number(records.get(r.uid)?.attempts) || 0) + 1,
      }]));
      for (const r of job.group) records.set(r.uid, { status: 'sending', batchKey: job.batchKey });
    }

    const gap = lastCall + MIN_GAP_MS - Date.now();
    if (gap > 0) await sleep(gap);
    lastCall = Date.now();

    const result = await postBatch(job.group.map(payloadFor), job.batchKey, deadline);
    const done = now();
    if (result.ok) {
      let ids = [];
      try { ids = JSON.parse(result.res.body).data || []; } catch { /* ids are informational */ }
      await settle(db, records, job.group.map((r, i) => [r.uid, { ...SETTLED, status: 'sent', sentAt: done, resendId: ids[i]?.id || null, error: null }]));
    } else if (result.final) {
      const error = `Resend ${result.res.status}: ${String(result.res.body || '').slice(0, 300)}`;
      await settle(db, records, job.group.map((r) => [r.uid, { ...SETTLED, status: 'failed', failedAt: done, error }]));
    } else {
      break; // rate-limited past the budget: stays claimed, re-posted next call
    }
    remaining -= job.group.filter((r) => eligible.has(r.uid)).length;
  }
  return { remaining: Math.max(0, remaining) };
}

async function takeLease(db, startedBy, at) {
  const ref = db.doc(notice.CAMPAIGN_DOC);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const d = snap.exists ? snap.data() : {};
    const lease = d.leaseUntil?.toMillis?.() ?? (d.leaseUntil instanceof Date ? d.leaseUntil.getTime() : 0);
    if (lease > at.getTime()) return false;
    tx.set(ref, {
      leaseUntil: new Date(at.getTime() + LEASE_MS),
      ...(d.startedAt ? {} : { startedAt: at, startedBy }),
      status: 'sending',
    }, { merge: true });
    return true;
  });
}

// ── Handler ──────────────────────────────────────────────────────────

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: CORS_HEADERS, body: '' };
  if (event.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed' });

  const decoded = await verifyUser(event);
  if (!decoded) return reply(401, { error: 'Unauthorized' });
  if (!isAdmin(decoded)) return reply(403, { error: 'Forbidden' });

  let body;
  try { body = JSON.parse(event.body || '{}'); } catch { return reply(400, { error: 'Invalid JSON body' }); }
  const { mode } = body;
  const startedAt = Date.now();
  const db = getDb();
  let leased = false;

  try {
    if (mode === 'preview') {
      const state = await loadState(db, getAdminAuth());
      return reply(200, {
        counts: state.counts,
        recipients: state.recipients.map((r) => ({ email: r.email, variant: r.variant })),
        progress: progressOf(state.records, state.recipients.length),
        campaign: await campaignState(db),
        missingConfig: missingConfig(),
      });
    }

    if (mode !== 'test' && mode !== 'send') return reply(400, { error: "mode must be 'preview', 'test' or 'send'" });

    const missing = missingConfig();
    if (missing.length) return reply(412, { error: `Not configured: ${missing.join(', ')}. Set them in Netlify environment variables.`, missingConfig: missing });

    if (mode === 'test') {
      if (!notice.VARIANTS.includes(body.variant)) return reply(400, { error: "variant must be 'apple' or 'password'" });
      const email = normalizeEmail(decoded.email);
      if (!email) return reply(400, { error: 'Your account has no email address' });
      const payload = payloadFor({ email, uid: null, variant: body.variant, firstName: notice.SAMPLE_FIRST_NAME });
      payload.subject = `[Test] ${payload.subject}`;
      const result = await sendOne(payload);
      if (!result.ok) return reply(502, { error: `Resend ${result.status}: ${result.error}` });
      return reply(200, { success: true, sentTo: email, variant: body.variant });
    }

    // mode === 'send'
    const retryFailed = body.retryFailed === true;
    const state = await loadState(db, getAdminAuth(), { retryFailed });
    if (body.resume === true) {
      if (!(await campaignState(db))) return reply(409, { error: 'Nothing to resume: this email hasn’t been started' });
    } else if (Number(body.confirmCount) !== state.recipients.length) {
      return reply(409, {
        error: `The count has changed: it would now send to ${state.recipients.length}. Preview again and confirm that number.`,
        countChanged: true,
        toSend: state.recipients.length,
      });
    }
    if (!state.recipients.length) {
      return reply(200, { counts: progressOf(state.records, 0), remaining: 0, status: 'completed' });
    }

    if (!(await takeLease(db, decoded.email || decoded.uid, new Date()))) {
      return reply(409, { error: 'Already sending in another window', busy: true, counts: progressOf(state.records, state.recipients.length), remaining: state.recipients.length });
    }
    leased = true;

    const { remaining } = await runSend(db, state, startedAt + TIME_BUDGET_MS);
    const counts = progressOf(state.records, remaining);
    const status = remaining > 0 ? 'sending' : (counts.failed > 0 ? 'completed_with_errors' : 'completed');
    await db.doc(notice.CAMPAIGN_DOC).set({ status, counts, updatedAt: new Date(), leaseUntil: null }, { merge: true });
    leased = false;
    return reply(200, { counts, remaining, status });
  } catch (e) {
    console.error('[admin-native-signin-notice] error:', e);
    // Hand the lease back so Resume works straight away. Anything claimed
    // stays claimed and is re-posted under its original key.
    if (leased) await db.doc(notice.CAMPAIGN_DOC).set({ leaseUntil: null }, { merge: true }).catch(() => {});
    return reply(500, { error: e.message || 'Server error' });
  }
};

exports.__setSleep = (fn) => { sleep = fn; };
exports.TIME_BUDGET_MS = TIME_BUDGET_MS;
exports.BATCH_SIZE = BATCH_SIZE;

// CORS allowlist on every response (lib/cors.js).
module.exports.handler = withCors(withAppCheck('admin-native-signin-notice', module.exports.handler));
