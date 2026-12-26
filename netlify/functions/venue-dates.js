/**
 * venue-dates — upcoming concerts, by any band, at the venues on the caller's
 * venue bucket list (5.60.84). The venue half of tour-dates.js.
 *
 *   POST /.netlify/functions/venue-dates   Auth: Bearer {idToken}
 *   { today?: 'YYYY-MM-DD' }               the device's local day
 *   -> { ok: true, nearMiles, venues: [{ key, name, city, state, status, reason, checkedAt, dates }] }
 *      key     the bucketListVenues document's venueKey
 *      status  'ok'        checked in the last few days (dates may be empty)
 *              'pending'   listed since the last daily run
 *              'stale'     not checked for days: no dates, rather than old ones
 *              'unlisted'  Ticketmaster has no answer for it. Dates followed
 *                          bands announced there are still in `dates`.
 *      reason  why it's unlisted: 'not_found', 'ambiguous' (it could be two
 *              places) or 'no_city'; else null
 *      dates   tour-dates' fields plus `band` (the headliner, or the event's
 *              name) and `bands` (every act, headliner first; may be empty)
 *
 * Which venues comes from the caller's own list, never the request. A guest
 * has a list too, so a guest may ask. It reads what the daily job stored
 * (lib/venueDates.js) and spends no outside quota.
 */

const { withAppCheck } = require('./lib/appCheck');
const { withCors } = require('./lib/cors');
const { getDb } = require('./lib/firebaseAdmin');
const { requireUser } = require('./lib/requestAuth');
const { viewerDay, viewerHome, forViewer } = require('./lib/tourDates');
const { VENUE_DATES, listedVenues, statusOf } = require('./lib/venueDates');

const HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const reply = (statusCode, body) => ({ statusCode, headers: HEADERS, body: JSON.stringify(body) });

async function handle(event, { db = null, now = () => Date.now() } = {}) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: HEADERS, body: '' };
  if (event.httpMethod !== 'POST') return reply(405, { error: 'method_not_allowed' });
  const user = await requireUser(event, HEADERS);
  if (user.response) return user.response;
  let body;
  try { body = JSON.parse(event.body || '{}') || {}; } catch { return reply(400, { error: 'Invalid JSON body.' }); }

  try {
    const store = db || getDb();
    const nowMs = now();
    const today = viewerDay(body.today, nowMs);
    const [bucket, settings] = await Promise.all([
      store.collection('bucketListVenues').where('userId', '==', user.uid).get(),
      store.collection('alertSettings').doc(user.uid).get(),
    ]);
    const { home, nearMiles } = viewerHome(settings.exists ? settings.data() : null);
    const venues = await Promise.all(listedVenues(bucket.docs).map(async ({ key, venue }) => {
      const snap = await store.collection(VENUE_DATES).doc(venue.id).get();
      const saved = snap.exists ? snap.data() : null;
      const status = statusOf(saved, nowMs);
      const known = status === 'ok' || status === 'unlisted';
      return {
        key,
        name: venue.name,
        city: venue.city || null,
        state: venue.state || null,
        status,
        reason: status === 'unlisted' ? saved.reason || 'not_found' : null,
        checkedAt: saved?.checkedAtMs ? new Date(saved.checkedAtMs).toISOString() : null,
        dates: known ? (saved.dates || []).filter((d) => d.date >= today).map((d) => forViewer(d, home)) : [],
      };
    }));
    venues.sort((a, b) => a.name.localeCompare(b.name));
    return reply(200, { ok: true, nearMiles, venues });
  } catch (err) {
    console.error('[venue-dates] failed:', err && err.message);
    return reply(500, { error: 'server_error' });
  }
}

exports.handler = withCors(withAppCheck('venue-dates', (event) => handle(event)));
exports.handle = handle;
