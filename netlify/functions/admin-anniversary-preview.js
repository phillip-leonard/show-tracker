/**
 * admin-anniversary-preview — the daily anniversary email and push, for an
 * admin to look at and send to themselves (5.60.71). Admin → Emails →
 * "Anniversary email" (components/admin/AnniversaryEmailCard.jsx).
 *
 * POST { sample, action: 'preview' }
 *   → 200 { subject, html, push: { title, body, link }, source, items }
 * POST { sample, action: 'send' }
 *   → 200 { to, emailed, devices, reached, source }
 *
 * sample: 'single_show' | 'single_festival' | 'several' | 'festival_plus_show'
 *
 * Built from the caller's own shows where they have the right ones (so a
 * test push opens a real show or festival), sample data otherwise
 * (netlify/functions/lib/anniversarySamples.js). The email and push are
 * the real job's (lib/anniversaryAlerts.js digestEmail / digestPush) with
 * "[Test]" in front, and go only to the caller: their own address and
 * their own devices. Writes nothing but a daily send limit.
 *
 * Admins only (isAdmin). The push additionally needs the `admin` claim,
 * the rule send-test-push follows (Stage 3 C-7).
 */

const { withAppCheck } = require('./lib/appCheck');
const { corsHeaders } = require('./lib/cors');
const { getDb, verifyUser, isAdmin, hasAdminClaim } = require('./lib/firebaseAdmin');
const { buildEmail, sendOne } = require('./lib/outgoingEmail');
const { normalizeEmail } = require('./lib/unsubscribeToken');
const { takeDailyQuota } = require('./lib/rateLimit');
const { PUSH_TOKENS, pushToDevices, fcmMessage } = require('./lib/pushDelivery');
const { digestEmail, digestPush, readFestivals } = require('./lib/anniversaryAlerts');
const { SAMPLE_KINDS, sampleDigest } = require('./lib/anniversarySamples');

const SENDS_PER_DAY = 40;

let testSend = null;
/** Tests: replaces FCM's send(message). */
function __setTestSend(fn) { testSend = fn; }

async function digestFor(db, uid, sample, now) {
  const snap = await db.collection(`users/${uid}/shows`).get();
  const shows = snap.docs.map((d) => ({ ...d.data(), id: d.id }));
  const festivalIds = [...new Set(shows.map((s) => s.festivalId).filter(Boolean))];
  const festivals = festivalIds.length ? await readFestivals(db, uid, festivalIds) : {};
  return sampleDigest(sample, { shows, festivals, now });
}

/** What the preview lists: enough to see which shows it picked. */
const summary = (items) => items.map((i) => (i.type === 'festival'
  ? { type: 'festival', title: i.title, date: i.date, yearsAgo: i.yearsAgo, daysAttended: i.daysAttended, setCount: i.setCount }
  : { type: 'show', artist: i.artist, venue: i.venue, date: i.date, yearsAgo: i.yearsAgo }));

exports.handler = async function (event) {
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
  if (!SAMPLE_KINDS.includes(sample)) return reply(400, { error: `sample must be one of ${SAMPLE_KINDS.join(', ')}` });
  const action = body.action === 'send' ? 'send' : 'preview';

  try {
    const db = getDb();
    const now = new Date();
    const { items, source } = await digestFor(db, decoded.uid, sample, now);
    const year = now.getUTCFullYear();
    const email = digestEmail(items);
    const push = digestPush(items, { uid: decoded.uid, year });

    if (action === 'preview') {
      return reply(200, {
        subject: email.subject, html: email.html, push: { title: push.title, body: push.body, link: push.link }, source, items: summary(items),
      });
    }

    if (!process.env.RESEND_API_KEY) return reply(500, { error: 'RESEND_API_KEY not configured' });
    if (!process.env.UNSUBSCRIBE_SECRET) return reply(500, { error: 'UNSUBSCRIBE_SECRET not configured' });
    if (!(await takeDailyQuota(db, `anniversary_test_${decoded.uid}`, SENDS_PER_DAY, { uid: decoded.uid })).allowed) {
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
        source: 'notification:anniversary',
      }));
      emailed = !!r.ok;
      if (!r.ok) console.warn('[admin-anniversary-preview] email failed:', r.error);
    }

    let devices = 0;
    let reached = false;
    if (hasAdminClaim(decoded)) {
      const snap = await db.collection(PUSH_TOKENS).where('userId', '==', decoded.uid).get();
      const list = snap.docs.map((d) => ({ uid: decoded.uid, token: d.id, legacy: false }));
      devices = list.length;
      if (devices) {
        const send = testSend || ((message) => require('firebase-admin/messaging').getMessaging().send(message));
        const r = await pushToDevices({
          db,
          devices: list,
          sendPush: (token, msg) => send(fcmMessage(token, msg)),
          // No notificationId: a test marks nothing read.
          msg: { ...push, title: `[Test] ${push.title}`, threadId: 'test', notificationId: '' },
          tag: 'anniversary-test',
        });
        reached = r.reached;
      }
    }
    return reply(200, { to, emailed, devices, reached, pushAllowed: hasAdminClaim(decoded), source });
  } catch (e) {
    console.error('[admin-anniversary-preview] failed:', e.message);
    return reply(500, { error: 'Something went wrong. Please try again.' });
  }
};

exports.__setTestSend = __setTestSend;

// App Check, log-only until APP_CHECK_ENFORCE_FUNCTIONS (lib/appCheck.js, 5.60.65).
exports.handler = withAppCheck('admin-anniversary-preview', exports.handler);
