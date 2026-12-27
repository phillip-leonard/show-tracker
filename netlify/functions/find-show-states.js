/**
 * find-show-states — which "Portland"? For the shows the map left off because
 * their city could be several places (5.60.86). Shows added from setlist.fm
 * before 5.60.78 lost their state, so this looks it up again.
 *
 *   POST /.netlify/functions/find-show-states   Auth: Bearer {idToken}
 *   { groups: [[showId, …], …] }   one group per venue on the map's list
 *     (`userStats.places.unplaced[].ids`), at most 6 groups of 5 ids
 *   -> { ok: true, results: [{ status, option, source }] }   in the same order
 *      status  'found'     `option` is { state, country, countryName }, as the
 *                          map's own choices are, and `source` says who knows:
 *                          'setlistfm' or 'ticketmaster'
 *              'unclear'   nobody could say for certain
 *              'pending'   not asked this time (time, rate limit); ask again
 *
 * It only answers. Nothing is written: the app shows what was found, and
 * saves it on the shows when the user says so, the way picking a place by
 * hand does.
 *
 * Never a guess. setlist.fm is asked about the very show it came from, and
 * counts only when it has it in the same city. Ticketmaster counts only when
 * every venue it has by that exact name in a city of that name is in one
 * state. Either way the answer has to make the city one place on the map
 * (resolvePlace, lib/showPlaces.js).
 */

const { withAppCheck } = require('./lib/appCheck');
const { withCors } = require('./lib/cors');
const { withProxyLimit } = require('./lib/proxyLimit');
const { setlistfmKey } = require('./lib/setlistfmKey');
const { getDb } = require('./lib/firebaseAdmin');
const { requireUser } = require('./lib/requestAuth');
const { takeDailyQuota } = require('./lib/rateLimit');
const { getSetlists, isSetlistId } = require('./lib/setlistfmSetlist');
const { lookupVenueState } = require('./lib/venueLookup');
const { resolvePlace, sharedIndex, cityKey } = require('./lib/showPlaces');
const { countryCode, countryName } = require('../../lib/countryCode');
const { venueCountKey } = require('../../lib/venueCount');

const MAX_GROUPS = 6;
const MAX_IDS = 5;
const PER_USER = 60;       // requests a day: 360 venues
const TICKETMASTER_ALL = 1000; // the same counter as venue-info, so no new share of the 5,000
const SETLISTFM_MS = 4500;
const TOTAL_MS = 7500;     // Netlify stops a function at 10 seconds
const HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const reply = (statusCode, body) => ({ statusCode, headers: HEADERS, body: JSON.stringify(body) });
const text = (v) => (typeof v === 'string' ? v.trim() : '');
const UNCLEAR = { status: 'unclear', option: null, source: null };
const PENDING = { status: 'pending', option: null, source: null };

/** The body's groups, or null when it isn't a list of lists of show ids. */
function readGroups(body) {
  const groups = body?.groups;
  if (!Array.isArray(groups) || !groups.length || groups.length > MAX_GROUPS) return null;
  const isId = (id) => typeof id === 'string' && id.length > 0 && id.length <= 200 && !id.includes('/') && id !== '.' && id !== '..';
  return groups.every((g) => Array.isArray(g) && g.length > 0 && g.length <= MAX_IDS && g.every(isId)) ? groups : null;
}

/** { state, country, countryName } when it makes the show's city one place, else null. */
function optionFor(show, { state, country }) {
  const cc = countryCode(country);
  const saved = countryCode(show.country);
  if (!cc || (saved && saved !== cc)) return null;
  const { place } = resolvePlace({ city: show.city, state: state || '', country: cc }, sharedIndex());
  return place ? { state: place.region || null, country: place.cc, countryName: countryName(place.cc) } : null;
}

/** What setlist.fm says about this show's own setlist. */
function fromSetlist(show, setlist) {
  const city = setlist?.venue?.city;
  if (!city || cityKey(city.name) !== cityKey(show.city)) return null;
  return optionFor(show, { state: city.stateCode, country: city.country?.code || city.country?.name });
}

async function handle(event, {
  db = null, setlists = getSetlists, venueState = lookupVenueState,
  setlistKey = setlistfmKey(), ticketmasterKey = process.env.TICKETMASTER_API_KEY, now = () => Date.now(),
} = {}) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: HEADERS, body: '' };
  if (event.httpMethod !== 'POST') return reply(405, { error: 'method_not_allowed' });
  const user = await requireUser(event, HEADERS);
  if (user.response) return user.response;
  let body;
  try { body = JSON.parse(event.body || '{}'); } catch { return reply(400, { error: 'Invalid JSON body.' }); }
  const groups = readGroups(body);
  if (!groups) return reply(400, { error: `Send 1 to ${MAX_GROUPS} groups of 1 to ${MAX_IDS} show ids.` });

  try {
    const store = db || getDb();
    const startedAt = now();
    const quota = await takeDailyQuota(store, `show_states_${user.uid}`, PER_USER, { now: startedAt, uid: user.uid });
    if (!quota.allowed) return reply(429, { error: 'That’s all we can look up today. Try again tomorrow.' });

    // The caller's own shows, and only those at the first one's venue.
    const mine = store.collection('users').doc(user.uid).collection('shows');
    const rooms = await Promise.all(groups.map(async (ids) => {
      const found = (await Promise.all(ids.map((id) => mine.doc(id).get()))).filter((s) => s.exists).map((s) => s.data());
      return found.filter((s) => venueCountKey(s) === venueCountKey(found[0]) && cityKey(s.city) === cityKey(found[0].city));
    }));
    const results = rooms.map((shows) => {
      const show = shows[0];
      return !show || !cityKey(show.city) || resolvePlace(show, sharedIndex()).reason !== 'ambiguous' ? UNCLEAR : null;
    });
    const open = () => results.map((r, i) => (r ? -1 : i)).filter((i) => i >= 0);

    const idOf = (shows) => shows.map((s) => text(s.setlistfmId)).find(isSetlistId) || null;
    const asked = setlistKey ? open().filter((i) => idOf(rooms[i])) : [];
    const waiting = new Set();
    if (asked.length) {
      const got = await setlists(store, asked.map((i) => idOf(rooms[i])), { budgetMs: SETLISTFM_MS });
      asked.forEach((i) => {
        const id = idOf(rooms[i]);
        const option = got.setlists[id] ? fromSetlist(rooms[i][0], got.setlists[id]) : null;
        if (option) results[i] = { status: 'found', option, source: 'setlistfm' };
        else if (got.pending.includes(id)) waiting.add(i);
      });
    }

    for (const i of open()) {
      // setlist.fm still has the better answer: ask it again first.
      if (waiting.has(i)) { results[i] = PENDING; continue; }
      const show = rooms[i][0];
      if (!ticketmasterKey || !text(show.venue)) { results[i] = UNCLEAR; continue; }
      if (now() - startedAt > TOTAL_MS) { results[i] = PENDING; continue; }
      const all = await takeDailyQuota(store, 'venue_info_all', TICKETMASTER_ALL, { now: startedAt });
      if (!all.allowed) { results[i] = UNCLEAR; continue; }
      const answer = await venueState({ name: text(show.venue), city: text(show.city).split(',')[0], country: text(show.country) }, { apiKey: ticketmasterKey });
      const option = answer?.state ? optionFor(show, answer) : null;
      results[i] = option ? { status: 'found', option, source: 'ticketmaster' } : UNCLEAR;
    }
    return reply(200, { ok: true, results });
  } catch (err) {
    console.error('[find-show-states] failed:', err && err.message);
    return reply(500, { error: 'server_error' });
  }
}

exports.handler = (event) => handle(event);
exports.handle = handle;
exports.fromSetlist = fromSetlist;
exports.MAX_GROUPS = MAX_GROUPS;
exports.MAX_IDS = MAX_IDS;

module.exports.handler = withCors(withAppCheck('find-show-states', withProxyLimit('setlists', module.exports.handler)));
