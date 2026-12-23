/**
 * tour-dates — upcoming dates for the bands the caller follows (5.60.76).
 *
 *   POST /.netlify/functions/tour-dates   Auth: Bearer {idToken}
 *   { today?: 'YYYY-MM-DD' }              the device's local day
 *   -> { ok: true, nearMiles, bands: [{ name, status, checkedAt, tourPage, dates }] }
 *      status  'ok'       checked in the last few days (dates may be empty)
 *              'pending'  followed since the last daily run
 *              'stale'    not checked for days: no dates, rather than old ones
 *      dates   [{ date, venue, city, state, country, url, source, status, miles }]
 *              source 'ticketmaster' | 'website' | 'email'
 *
 *      nearMiles  the caller's alert radius when they've set a home city, else null
 *
 * Which bands comes from the caller's own profile, never the request, and
 * `miles` from their own alertSettings home city, which isn't sent back.
 * Guests follow bands too (D-2), so a guest may ask. It reads what the daily
 * job stored (lib/tourDates.js) and spends no outside quota.
 */

const { withAppCheck } = require('./lib/appCheck');
const { withCors } = require('./lib/cors');
const { getDb } = require('./lib/firebaseAdmin');
const { requireUser } = require('./lib/requestAuth');
const { isoDay } = require('./lib/cacheGuard');
const { artistKey, ledgerId } = require('./lib/followedBandAlerts');
const { tourPageFor } = require('./lib/bandSiteEvents');
const { DEFAULT_RADIUS_MILES } = require('./lib/onsaleAlerts');
const { BAND_TOUR_DATES, STALE_MS, forViewer } = require('./lib/tourDates');

const MAX_BANDS = 200;
const HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const reply = (statusCode, body) => ({ statusCode, headers: HEADERS, body: JSON.stringify(body) });

/** The caller's day, when it's a day it could be somewhere; else UTC's. */
function dayOf(asked, nowMs) {
  const day = isoDay(asked);
  const near = day && Math.abs(Date.parse(`${day}T12:00:00Z`) - nowMs) < 48 * 60 * 60 * 1000;
  return near ? day : new Date(nowMs).toISOString().slice(0, 10);
}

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
    const today = dayOf(body.today, nowMs);
    const [profile, settings] = await Promise.all([
      store.collection('userProfiles').doc(user.uid).get(),
      store.collection('alertSettings').doc(user.uid).get(),
    ]);
    const alert = settings.exists ? settings.data() : {};
    const at = alert.homeLocation;
    const home = Number.isFinite(at?.lat) && Number.isFinite(at?.lng) ? { lat: at.lat, lng: at.lng } : null;

    const follows = new Map();
    const list = profile.exists && Array.isArray(profile.data().favoriteArtists) ? profile.data().favoriteArtists : [];
    for (const f of list) {
      const name = String((typeof f === 'string' ? f : f?.name) || '').trim();
      if (name && !follows.has(artistKey(name))) follows.set(artistKey(name), name);
    }
    const bands = await Promise.all([...follows].slice(0, MAX_BANDS).map(async ([key, name]) => {
      const snap = await store.collection(BAND_TOUR_DATES).doc(ledgerId(key)).get();
      const saved = snap.exists ? snap.data() : null;
      const status = !saved ? 'pending' : nowMs - (saved.checkedAtMs || 0) > STALE_MS ? 'stale' : 'ok';
      return {
        name,
        status,
        checkedAt: saved?.checkedAtMs ? new Date(saved.checkedAtMs).toISOString() : null,
        tourPage: tourPageFor(name)?.url || null,
        dates: status === 'ok' ? (saved.dates || []).filter((d) => d.date >= today).map((d) => forViewer(d, home)) : [],
      };
    }));
    bands.sort((a, b) => a.name.localeCompare(b.name));
    return reply(200, { ok: true, nearMiles: home ? alert.alertRadiusMiles || DEFAULT_RADIUS_MILES : null, bands });
  } catch (err) {
    console.error('[tour-dates] failed:', err && err.message);
    return reply(500, { error: 'server_error' });
  }
}

exports.handler = withCors(withAppCheck('tour-dates', (event) => handle(event)));
exports.handle = handle;
