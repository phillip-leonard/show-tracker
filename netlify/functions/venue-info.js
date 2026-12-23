/**
 * venue-info — where a venue is and what Ticketmaster says about visiting it
 * (5.60.77), for the venue page on the website and in the app.
 *
 *   POST /.netlify/functions/venue-info   Auth: Bearer {idToken}
 *   { name, city, state?, country? }
 *   -> { ok: true, venue: {...} | null, checkedAt, cityAt }
 *      venue   lib/venueLookup.js mapVenue: address, city, state, postalCode,
 *              country, lat, lng, boxOfficePhone, boxOfficeHours, willCall,
 *              parking, accessibility, rules, ageRule, url. Every field but
 *              the name can be null: many venues fill in only some.
 *      null    Ticketmaster doesn't list it, or can't be asked just now
 *      cityAt  { lat, lng } of the city, when the venue's own place isn't
 *              known and the city is only one place (5.60.81), else null
 *
 * Kept for everyone in venueInfo/{hash of the name, city, state, country}
 * (server only: no rule opens it), 30 days when found and 7 when not. A miss
 * spends the shared Ticketmaster key (5,000 calls a day, which the daily
 * followed-band job needs too), so misses are limited per person and in all.
 * Guests can open a venue page, so a guest may ask.
 */

const crypto = require('crypto');
const { withAppCheck } = require('./lib/appCheck');
const { withCors } = require('./lib/cors');
const { getDb } = require('./lib/firebaseAdmin');
const { requireUser } = require('./lib/requestAuth');
const { takeDailyQuota } = require('./lib/rateLimit');
const { normalizeCity } = require('./lib/onsaleAlerts');
const { countryCode } = require('../../lib/countryCode');
const { lookupVenue, nameKey } = require('./lib/venueLookup');
const { resolvePlace, sharedIndex } = require('./lib/showPlaces');

const VENUE_INFO = 'venueInfo';
const DAY = 24 * 60 * 60 * 1000;
const FOUND_MS = 30 * DAY;
const MISSING_MS = 7 * DAY;
const PER_USER = 40;
const GLOBAL = 1000;
const HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const reply = (statusCode, body) => ({ statusCode, headers: HEADERS, body: JSON.stringify(body) });
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

const cacheId = ({ name, city, state, country }) => crypto.createHash('sha256')
  .update([nameKey(name), normalizeCity(city), state.toLowerCase(), countryCode(country) || ''].join('|'))
  .digest('hex').slice(0, 32);

/** The city, never guessed between two of the same name (lib/showPlaces.js). */
function cityPoint(asked) {
  const { place } = resolvePlace(asked, sharedIndex());
  return place ? { lat: place.lat, lng: place.lng } : null;
}

async function handle(event, { db = null, apiKey = process.env.TICKETMASTER_API_KEY, lookup = lookupVenue, now = () => Date.now() } = {}) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: HEADERS, body: '' };
  if (event.httpMethod !== 'POST') return reply(405, { error: 'method_not_allowed' });
  const user = await requireUser(event, HEADERS);
  if (user.response) return user.response;
  let body;
  try { body = JSON.parse(event.body || '{}') || {}; } catch { return reply(400, { error: 'Invalid JSON body.' }); }
  const asked = { name: text(body.name, 200), city: text(body.city, 120), state: text(body.state, 60), country: text(body.country, 80) };
  // With no city any "The Fillmore" could be the one, so there's no answer.
  if (!asked.name || !asked.city || !nameKey(asked.name)) return reply(200, { ok: true, venue: null, checkedAt: null, cityAt: null });

  try {
    const store = db || getDb();
    const nowMs = now();
    const ref = store.collection(VENUE_INFO).doc(cacheId(asked));
    const snap = await ref.get();
    const saved = snap.exists ? snap.data() : null;
    const answer = (doc) => reply(200, {
      ok: true,
      venue: doc?.venue || null,
      checkedAt: doc?.checkedAtMs ? new Date(doc.checkedAtMs).toISOString() : null,
      cityAt: Number.isFinite(doc?.venue?.lat) ? null : cityPoint(asked),
    });
    if (saved && nowMs - saved.checkedAtMs < (saved.venue ? FOUND_MS : MISSING_MS)) return answer(saved);
    // Not kept past its time: Ticketmaster's terms allow a reasonable cache only.
    if (!apiKey) {
      console.warn('[venue-info] skipped: TICKETMASTER_API_KEY not configured');
      return answer(null);
    }
    const mine = await takeDailyQuota(store, `venue_info_${user.uid}`, PER_USER, { now: nowMs, uid: user.uid });
    if (!mine.allowed) return answer(null);
    const all = await takeDailyQuota(store, 'venue_info_all', GLOBAL, { now: nowMs });
    if (!all.allowed) return answer(null);

    const found = await lookup(asked, { apiKey });
    if (!found) return answer(null);
    const doc = { name: asked.name, city: asked.city, venue: found.venue, checkedAtMs: nowMs };
    await ref.set(doc);
    return answer(doc);
  } catch (err) {
    console.error('[venue-info] failed:', err && err.message);
    return reply(500, { error: 'server_error' });
  }
}

exports.handler = withCors(withAppCheck('venue-info', (event) => handle(event)));
exports.handle = handle;
exports.cacheId = cacheId;
exports.VENUE_INFO = VENUE_INFO;
