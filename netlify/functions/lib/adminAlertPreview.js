/**
 * adminAlertPreview — "preview" and "send a test to me" for an alert email
 * and push (admin-anniversary-preview, admin-morning-after-preview).
 *
 * POST { sample, action: 'preview' }
 *   → 200 { subject, html, push: { title, body, link }, source, items }
 * POST { sample, action: 'send' }
 *   → 200 { to, emailed, devices, reached, source }
 *
 * The email and push are the real job's with "[Test]" in front, and go only
 * to the caller: their own address and their own devices. Writes nothing
 * but a daily send limit. Admins only (isAdmin); the push additionally
 * needs the `admin` claim, the rule send-test-push follows (Stage 3 C-7).
 */

const { corsHeaders } = require('./cors');
const { getDb, verifyUser, isAdmin, hasAdminClaim } = require('./firebaseAdmin');
const { buildEmail, sendOne } = require('./outgoingEmail');
const { normalizeEmail } = require('./unsubscribeToken');
const { takeDailyQuota } = require('./rateLimit');
const { PUSH_TOKENS, pushToDevices, fcmMessage } = require('./pushDelivery');

const SENDS_PER_DAY = 40;

/**
 *   name     the function's name, for logs
 *   type     'anniversary' | 'morning_after': the quota, tag and email source
 *   samples  the allowed `sample` values
 *   build    async (db, uid, sample, now) → { email: { subject, html }, push, source, items }
 *   testSend () → a replacement for FCM's send, or null (tests)
 */
function adminAlertPreview({ name, type, samples, build, testSend = () => null }) {
  return async function handler(event) {
    const headers = corsHeaders(event, { methods: 'POST, OPTIONS' });
    const reply = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) });
    if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
    if (event.httpMethod !== 'POST') return reply(405, { error: 'Method not allowed' });

    const decoded = await verifyUser(event);
    if (!decoded) return reply(401, { error: 'Sign in required', code: 'auth_required' });
    if (!isAdmin(decoded)) return reply(403, { error: 'Admin only', code: 'forbidden' });

    let body;
    try { body = JSON.parse(event.body || '{}'); } catch { return reply(400, { error: 'Invalid JSON body' }); }
    const sample = body.sample;
    if (!samples.includes(sample)) return reply(400, { error: `sample must be one of ${samples.join(', ')}` });
    const action = body.action === 'send' ? 'send' : 'preview';

    try {
      const db = getDb();
      const now = new Date();
      const { email, push, source, items } = await build(db, decoded.uid, sample, now);

      if (action === 'preview') {
        return reply(200, {
          subject: email.subject, html: email.html, push: { title: push.title, body: push.body, link: push.link }, source, items,
        });
      }

      if (!process.env.RESEND_API_KEY) return reply(500, { error: 'RESEND_API_KEY not configured' });
      if (!process.env.UNSUBSCRIBE_SECRET) return reply(500, { error: 'UNSUBSCRIBE_SECRET not configured' });
      if (!(await takeDailyQuota(db, `${type}_test_${decoded.uid}`, SENDS_PER_DAY, { uid: decoded.uid })).allowed) {
        return reply(429, { error: 'That’s enough test sends for today.' });
      }

      const to = normalizeEmail(decoded.email);
      let emailed = false;
      if (to) {
        const r = await sendOne(buildEmail({
          recipient: { email: to, uid: decoded.uid },
          subject: `[Test] ${email.subject}`,
          html: email.html,
          scope: 'all',
          source: `notification:${type}`,
        }));
        emailed = !!r.ok;
        if (!r.ok) console.warn(`[${name}] email failed:`, r.error);
      }

      let devices = 0;
      let reached = false;
      if (hasAdminClaim(decoded)) {
        const snap = await db.collection(PUSH_TOKENS).where('userId', '==', decoded.uid).get();
        const list = snap.docs.map((d) => ({ uid: decoded.uid, token: d.id, legacy: false }));
        devices = list.length;
        if (devices) {
          const send = testSend() || ((message) => require('firebase-admin/messaging').getMessaging().send(message));
          const r = await pushToDevices({
            db,
            devices: list,
            sendPush: (token, msg) => send(fcmMessage(token, msg)),
            // No notificationId: a test marks nothing read.
            msg: { ...push, title: `[Test] ${push.title}`, threadId: 'test', notificationId: '' },
            tag: `${name}-test`,
          });
          reached = r.reached;
        }
      }
      return reply(200, { to, emailed, devices, reached, pushAllowed: hasAdminClaim(decoded), source });
    } catch (e) {
      console.error(`[${name}] failed:`, e.message);
      return reply(500, { error: 'Something went wrong. Please try again.' });
    }
  };
}

module.exports = { adminAlertPreview };
