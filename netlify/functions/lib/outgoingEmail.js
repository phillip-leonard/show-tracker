/**
 * outgoingEmail — builds a Resend payload that is allowed to leave, and
 * sends it.
 *
 * Every user-facing email goes through buildEmail(), which is what makes
 * "no email without an unsubscribe" true rather than a convention:
 *   - the footer gets the recipient's own signed unsubscribe link
 *   - the message gets List-Unsubscribe + List-Unsubscribe-Post (RFC 8058),
 *     which is what puts the native "Unsubscribe" button in Gmail/Apple
 *     Mail and what Gmail/Yahoo require of bulk senders.
 *
 * Deliberately NOT used by report-content, notify-block and
 * moderation-sla-reminder: those only ever go to the admin, and an
 * unsubscribe on them would let one stray click switch off the moderation
 * alerts Guideline 1.2 depends on.
 */

const https = require('https');
const { unsubscribeUrl } = require('./unsubscribeToken');
const { injectUnsubscribeFooter, unsubscribeFooterText, FOOTER_MARKER } = require('./emailLayout');

const FROM_PHILLIP = 'Phillip <phillip@mysetlists.net>';

/**
 * recipient — { email, uid|null }
 * scope     — 'all' | 'announcements'
 * source    — 'notification:<type>' | 'announcement:<id>'
 */
function buildEmail({ recipient, subject, html, text, scope = 'all', source, from = FROM_PHILLIP, replyTo, mailingAddress = '' }) {
  const url = recipient.uid
    ? unsubscribeUrl({ kind: 'uid', id: recipient.uid, scope, source })
    : unsubscribeUrl({ kind: 'email', id: recipient.email, scope, source });
  const payload = {
    from,
    to: recipient.email,
    subject,
    html: injectUnsubscribeFooter(html, { url, scope, mailingAddress }),
    headers: {
      'List-Unsubscribe': `<${url}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  };
  // A plain-text part, when the caller has one, carries the same
  // unsubscribe link. Without one, Resend derives the text from the HTML.
  if (typeof text === 'string' && text.trim()) payload.text = text + unsubscribeFooterText({ url, scope, mailingAddress });
  if (replyTo) payload.reply_to = replyTo;
  return payload;
}

const FROM_NOREPLY = 'MySetlists <noreply@mysetlists.net>';

/**
 * A transactional email: one the recipient asked for just now (password
 * reset, 5.60.0). No unsubscribe footer and no List-Unsubscribe, and the
 * caller does not check canEmail(): an opt-out from notifications must not
 * stop someone getting back into their account, and an unsubscribe link
 * here would be a way to switch resets off. Only for emails that go to the
 * address that requested them; never for anything a third party triggers.
 */
function buildTransactionalEmail({ to, subject, html, from = FROM_NOREPLY }) {
  return {
    from,
    to,
    subject,
    html: String(html || '').split(FOOTER_MARKER).join(''),
  };
}

let testTransport = null;

/** POST to Resend. Resolves { status, body, retryAfter } and never throws. */
function resendRequest(path, payload, { idempotencyKey } = {}) {
  if (testTransport) return Promise.resolve(testTransport(path, payload, { idempotencyKey }));
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return Promise.resolve({ status: 500, body: 'RESEND_API_KEY not configured' });
  const data = JSON.stringify(payload);
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(data),
  };
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  return new Promise((resolve) => {
    const req = https.request({ hostname: 'api.resend.com', path, method: 'POST', headers }, (res) => {
      let body = '';
      res.on('data', (c) => { body += c; });
      res.on('end', () => {
        const ra = Number(res.headers['retry-after']);
        resolve({ status: res.statusCode, body, retryAfter: Number.isFinite(ra) ? ra : null });
      });
    });
    req.on('error', (err) => resolve({ status: 0, body: err.message }));
    req.setTimeout(15000, () => { req.destroy(new Error('Resend request timed out')); });
    req.write(data);
    req.end();
  });
}

async function sendOne(payload) {
  const r = await resendRequest('/emails', payload);
  if (r.status >= 200 && r.status < 300) {
    // Resend answers { id }. Kept when it's there (the welcome email
    // records it); a body that isn't JSON is still a successful send.
    let id = null;
    try { id = JSON.parse(r.body || '{}').id || null; } catch { /* not JSON */ }
    return { ok: true, id };
  }
  return { ok: false, status: r.status, error: String(r.body || '').slice(0, 500) };
}

/**
 * The server-side notification path (anniversary, venue bucket list,
 * roadmap shipped): opt-out check, signed footer + headers, send.
 * Resolves 'sent' | 'skipped' (opted out) | 'failed'. Never throws.
 */
async function sendNotificationEmail({ db, uid = null, email, subject, html, type, from = FROM_PHILLIP }) {
  try {
    const { canEmail, findProfileByEmail } = require('./emailPolicy');
    const { normalizeEmail } = require('./unsubscribeToken');
    let to = normalizeEmail(email);
    // Profiles stopped carrying `email` in 5.59.7 (S-01): a caller that
    // only knows the uid gets the account's address from Auth.
    if (!to && uid) {
      const { emailForUid } = require('./accountEmails');
      let auth = null;
      try { auth = require('./firebaseAdmin').getAdminAuth(); } catch { /* no credentials (tests) */ }
      to = (await emailForUid(auth, uid)) || '';
    }
    if (!to) return 'skipped';
    // An account holder gets an account-level link, even when the caller
    // only knew the address.
    if (!uid) uid = (await findProfileByEmail(db, to))?.uid || null;
    if (!(await canEmail({ uid, email: to, category: 'notification' }, { db }))) return 'skipped';
    if (!process.env.UNSUBSCRIBE_SECRET) {
      console.warn('[email] UNSUBSCRIBE_SECRET not set — not sending without an unsubscribe link');
      return 'failed';
    }
    const payload = buildEmail({ recipient: { email: to, uid }, subject, html, scope: 'all', source: `notification:${type}`, from });
    const r = await sendOne(payload);
    if (!r.ok) console.warn(`[email] Resend ${r.status} for notification:${type}: ${r.error}`);
    return r.ok ? 'sent' : 'failed';
  } catch (e) {
    console.warn('[email] notification send failed:', e.message);
    return 'failed';
  }
}

function __setTestTransport(fn) { testTransport = fn; }

module.exports = { buildEmail, buildTransactionalEmail, resendRequest, sendOne, sendNotificationEmail, FROM_PHILLIP, FROM_NOREPLY, __setTestTransport };
