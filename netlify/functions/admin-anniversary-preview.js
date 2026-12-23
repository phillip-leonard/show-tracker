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
const { adminAlertPreview } = require('./lib/adminAlertPreview');
const { digestEmail, digestPush, readFestivals } = require('./lib/anniversaryAlerts');
const { SAMPLE_KINDS, sampleDigest } = require('./lib/anniversarySamples');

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

exports.handler = adminAlertPreview({
  name: 'admin-anniversary-preview',
  type: 'anniversary',
  samples: SAMPLE_KINDS,
  testSend: () => testSend,
  build: async (db, uid, sample, now) => {
    const { items, source } = await digestFor(db, uid, sample, now);
    return { email: digestEmail(items), push: digestPush(items, { uid, year: now.getUTCFullYear() }), source, items: summary(items) };
  },
});

exports.__setTestSend = __setTestSend;

// App Check, log-only until APP_CHECK_ENFORCE_FUNCTIONS (lib/appCheck.js, 5.60.65).
exports.handler = withAppCheck('admin-anniversary-preview', exports.handler);
