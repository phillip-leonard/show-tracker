// netlify/functions/followed-band-notifications-background.js
//
// The daily followed-band run: new-tour alerts and bucket-list venue
// matches for every band someone follows. What it decides, and why nobody
// is told twice, is in lib/followedBandAlerts.js; this file only connects
// it to Firestore, Ticketmaster, Resend and push (FCM: iOS and web).
//
// Replaces venue-bucket-list-notifications.js (5.24.0–5.45.x), which wrote
// its notification with set(merge) and emailed on every run, so the same
// match was re-sent each morning until the show. Its notification ids are
// kept, so nothing it already sent is sent again.
//
// Started only by followed-band-notifications.js, with a one-shot nonce
// from jobTriggers/{nonce} (deleted before the run, ignored after 10
// minutes). A background function: Netlify answers 202 at once and allows
// 15 minutes; the run stops taking new bands at 12.
//
// Then, with the time left (to 13.5 minutes), the shows at every venue on
// someone's venue bucket list (lib/venueDates.js, 5.60.84). Bands go first,
// and nothing that goes wrong there touches them.

const { getDb } = require('./lib/firebaseAdmin');
const { sendNotificationEmail } = require('./lib/outgoingEmail');
const { fetchArtistEvents, fetchVenueEvents, httpsGetJson } = require('./lib/ticketmasterEvents');
const { runFollowedBandJob } = require('./lib/followedBandAlerts');
const { saveTourDates } = require('./lib/tourDates');
const { lookupVenueIds } = require('./lib/venueLookup');
const { runVenueDates } = require('./lib/venueDates');
const { fetchSiteEvents } = require('./lib/bandSiteEvents');
const { fcmMessage } = require('./lib/pushDelivery');

const TOKEN_TTL_MS = 10 * 60 * 1000;
const RUN_BUDGET_MS = 12 * 60 * 1000;
const VENUE_BUDGET_MS = 13.5 * 60 * 1000;

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function claimNonce(db, event) {
  let body = {};
  try { body = JSON.parse(event.body || '{}'); } catch { /* no body */ }
  const nonce = String(body.nonce || '');
  if (!/^[a-f0-9]{32,64}$/.test(nonce)) return false;
  const ref = db.collection('jobTriggers').doc(nonce);
  const snap = await ref.get();
  if (!snap.exists) return false;
  await ref.delete();
  const t = snap.data();
  return t.job === 'followed-band-notifications' && Date.now() - (t.createdAtMs || 0) < TOKEN_TTL_MS;
}

exports.handler = async function (event) {
  const db = getDb();
  if (!(await claimNonce(db, event))) {
    console.warn('[followedBands] refused: missing or stale trigger');
    return { statusCode: 403, body: '' };
  }
  const apiKey = process.env.TICKETMASTER_API_KEY;
  if (!apiKey) {
    console.warn('[followedBands] skipped: TICKETMASTER_API_KEY not configured');
    return { statusCode: 200, body: '' };
  }
  const affiliateId = process.env.TICKETMASTER_AFFILIATE_ID;
  const { FieldValue } = require('firebase-admin/firestore');
  const started = Date.now();

  const totals = await runFollowedBandJob({
    db,
    fetchEvents: (name, ledger) => fetchArtistEvents(name, { apiKey, affiliateId, attractionId: ledger?.tmAttractionId || null }),
    // Ticketmaster allows 5 requests a second; a band costs up to two.
    pause: () => sleep(500),
    sendEmail: (msg) => sendNotificationEmail({ db, ...msg }),
    sendPush: (token, msg) => require('firebase-admin/messaging').getMessaging().send(fcmMessage(token, msg)),
    saveDates: async (band, events) => saveTourDates({ db, band, events, siteEvents: await fetchSiteEvents(band.name) }),
    createdAt: FieldValue.serverTimestamp(),
    deadline: started + RUN_BUDGET_MS,
  });
  console.log('[followedBands] run finished', JSON.stringify({ ...totals, ms: Date.now() - started }));

  try {
    let calls = 0;
    const tm = { apiKey, pause: () => sleep(500), get: (url) => { calls++; return httpsGetJson(url); } };
    const venues = await runVenueDates({
      db,
      findIds: (venue) => lookupVenueIds(venue, tm),
      fetchEvents: (ids) => fetchVenueEvents(ids, tm),
      calls: () => calls,
      pause: tm.pause,
      deadline: started + VENUE_BUDGET_MS,
    });
    console.log('[venueDates] run finished', JSON.stringify({ ...venues, ms: Date.now() - started }));
  } catch (err) {
    console.error('[venueDates] run failed:', err.message);
  }
  return { statusCode: 200, body: '' };
};
