/**
 * venueDates — every upcoming concert at the venues people have on their
 * venue bucket list, by any band (5.60.84). tourDates.js is the same thing
 * for followed bands. Kept in
 *
 *   venueDates/{hash of the name, city and state}
 *     { name, city, state, tmVenueIds, reason, lookedUpAtMs, triedAtMs, checkedAtMs,
 *       dates: [{ band, bands, date, venue, city, state, country, lat, lng, url, source, status }] }
 *
 * No uid anywhere. Server only: no rule opens it, and the app reads it
 * through venue-dates.js.
 *
 * WHICH VENUE. lib/venueLookup.js lookupVenueIds: the Ticketmaster ids are
 * looked up once and kept 30 days (7 when there were none). A venue
 * Ticketmaster doesn't list, that could be two places, or that was saved with
 * no city has no ids and says why in `reason`.
 *
 * ONE SHOW, NOT ONE NIGHT. tourDates.js assumes one band, so a day is one
 * show. A venue can have two bands on one day, so here a listing is the same
 * show only when the bands say so (sameShow). The rest is as there: parking
 * and VIP never stand in for a show, cancelled is gone from every source.
 *
 * GAPS. Shows sold elsewhere come from what bandTourDates holds at the same
 * venue: only bands somebody follows, but from their own sites and emails too.
 *
 * WHEN. The daily followed-band job runs this after the bands are done
 * (followed-band-notifications-background.js), least recently tried first.
 * The whole document is replaced on a good check. A failed one only sets
 * `triedAtMs`, so good dates stay until they're STALE_MS old, when they stop
 * being shown.
 */

const crypto = require('crypto');
const { countryCode } = require('../../../lib/countryCode');
const { showPlace } = require('../../../lib/venueDetails');
const { normalizeCity } = require('./onsaleAlerts');
const { nameKey } = require('./venueLookup');
const { regionOf } = require('./showPlaces');
const { BAND_TOUR_DATES, STALE_MS, MAX_DATES, EXTRA_LISTING, isDay, isCancelled, row } = require('./tourDates');

const VENUE_DATES = 'venueDates';
const DAY_MS = 24 * 60 * 60 * 1000;
const FOUND_MS = 30 * DAY_MS;
const MISSING_MS = 7 * DAY_MS;
// Per person, so one long list can't take the whole run.
const MAX_VENUES = 200;
// Ticketmaster allows 5,000 calls a day: the on-sale scans may use 3,600 and
// venue-info 1,000, and the followed bands have gone before this.
const MAX_CALLS = 400;
const MAX_BANDS_KEPT = 10;

const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** A bucketListVenues document as a venue to look up: { id, name, city, state, country }, or null with no name. */
function venueOf(saved) {
  const name = text(saved?.venueName, 200);
  if (!nameKey(name)) return null;
  const place = showPlace({ city: text(saved.venueCity, 120), state: text(saved.venueState, 60) });
  const state = regionOf(place.state)?.code || place.state;
  const id = crypto.createHash('sha256')
    .update([nameKey(name), normalizeCity(place.city), state.toLowerCase(), place.country.toLowerCase()].join('|'))
    .digest('hex').slice(0, 32);
  return { id, name, city: place.city, state, country: place.country };
}

/** One person's venues from their bucketListVenues snapshots, in a fixed order: [{ key, venue }]. */
function listedVenues(docs) {
  return [...docs].sort((a, b) => (a.id < b.id ? -1 : 1))
    .map((d) => ({ key: d.data().venueKey || null, venue: venueOf(d.data()) }))
    .filter((v) => v.venue)
    .slice(0, MAX_VENUES);
}

// ── One venue's shows ───────────────────────────────────────────────────

const BUILDING_WORDS = new Set(['the', 'theater', 'amphitheater', 'arena', 'center', 'centre', 'hall', 'music', 'pavilion']);

/**
 * "Red Rocks" and "Red Rocks Amphitheatre", but not "Moody Center" and "Moody
 * Theater", or "Madison Square Garden" and the theater at it: the longer name
 * may only add words for a kind of building.
 */
function sameVenueName(a, b) {
  const words = (v) => nameKey(v).split(' ').filter(Boolean);
  const [small, big] = [words(a), words(b)].sort((x, y) => x.length - y.length);
  if (!small.length || !small.every((w) => big.includes(w))) return false;
  return big.every((w) => small.includes(w) || BUILDING_WORDS.has(w));
}

/** The dates followed bands have at this venue. `bandDates` is bandTourDates' data. */
function fromBands(venue, tmName, bandDates, nowMs) {
  const city = normalizeCity(venue.city);
  if (!city) return [];
  const state = (v) => regionOf(v)?.code || null;
  const clash = (a, b) => !!a && !!b && a !== b;
  return bandDates
    .filter((b) => nowMs - (b.checkedAtMs || 0) <= STALE_MS)
    .flatMap((b) => (b.dates || []).map((d) => ({ ...d, bands: [b.name] })))
    .filter((d) => normalizeCity(d.city) === city
      && !clash(state(d.state), state(venue.state))
      && !clash(countryCode(d.country), countryCode(venue.country))
      && [venue.name, tmName].some((n) => n && sameVenueName(n, d.venue)));
}

const within = (part, whole) => !!part && ` ${whole} `.includes(` ${part} `);

/** Two listings are one show when each has the other's headliner, or a listing with no act names the other's. */
function sameShow(a, b) {
  if (a.date !== b.date) return false;
  if (a.keys.length && b.keys.length) return a.keys.includes(b.keys[0]) && b.keys.includes(a.keys[0]);
  if (!a.keys.length && !b.keys.length) return a.title === b.title;
  const [act, bare] = a.keys.length ? [a, b] : [b, a];
  return within(act.keys[0], bare.title);
}

/**
 * mergeVenueDates({ ticketmaster, bands, from }) -> shows, soonest first.
 * `ticketmaster` is fetchVenueEvents' events, `bands` is fromBands' dates, and
 * `from` the first day kept.
 */
function mergeVenueDates({ ticketmaster = [], bands = [], from }) {
  const listing = (e, source) => {
    const acts = (e.bands || []).filter((b) => !EXTRA_LISTING.test(b));
    return { e, source, date: e.date, acts, keys: [...new Set(acts.map(nameKey).filter(Boolean))], title: nameKey(e.name) };
  };
  const wanted = (l) => isDay(l.date) && l.date >= from && (l.keys.length || l.title);
  const extra = (l) => EXTRA_LISTING.test(l.e.name || '');
  const listings = ticketmaster.map((e) => listing(e, 'ticketmaster')).filter(wanted);
  const own = bands.map((e) => listing(e, e.source)).filter(wanted);
  // A followed band can be the support: its date is any show it's on.
  const plays = (show, l) => show.date === l.date && (show.keys.includes(l.keys[0]) || (!show.keys.length && within(l.keys[0], show.title)));

  const off = listings.filter((l) => isCancelled(l.e) && !extra(l));
  const out = [];
  for (const l of [...listings].sort((a, b) => extra(a) - extra(b))) {
    if (isCancelled(l.e) || off.some((o) => sameShow(o, l))) continue;
    // Parking with no act named is only ever parking.
    if (extra(l) && !l.keys.length) continue;
    const kept = out.find((k) => sameShow(k, l));
    if (!kept) out.push({ ...l, row: row(l.e, l.source) });
    else kept.row.url = kept.row.url || l.e.url || null;
  }
  for (const l of own) {
    if (off.some((o) => plays(o, l)) || out.some((k) => plays(k, l))) continue;
    out.push({ ...l, row: row(l.e, l.source) });
  }
  return out
    .map((l) => ({ band: l.acts[0] || l.e.name, bands: l.acts.slice(0, MAX_BANDS_KEPT), ...l.row }))
    .sort((a, b) => a.date.localeCompare(b.date) || a.band.localeCompare(b.band))
    .slice(0, MAX_DATES);
}

// ── The run ─────────────────────────────────────────────────────────────

/**
 * Checks every listed venue once, however many people list it. Injected:
 *   findIds(venue)   lookupVenueIds' answer
 *   fetchEvents(ids) fetchVenueEvents' answer
 *   calls()          Ticketmaster calls made so far, against maxCalls
 *   pause(), now(), deadline  as in runFollowedBandJob
 * Resolves counts for the log: `venues` is the distinct venues listed.
 */
async function runVenueDates({ db, findIds, fetchEvents, calls = () => 0, maxCalls = MAX_CALLS, pause = async () => {}, now = () => Date.now(), deadline = Infinity }) {
  const [bucket, saved, bandSnap] = await Promise.all([
    db.collection('bucketListVenues').get(), db.collection(VENUE_DATES).get(), db.collection(BAND_TOUR_DATES).get(),
  ]);
  const byUser = new Map();
  bucket.docs.forEach((d) => {
    const { userId } = d.data();
    if (!userId) return;
    if (!byUser.has(userId)) byUser.set(userId, []);
    byUser.get(userId).push(d);
  });
  const venues = new Map();
  byUser.forEach((docs) => listedVenues(docs).forEach(({ venue }) => { if (!venues.has(venue.id)) venues.set(venue.id, venue); }));
  const docs = new Map(saved.docs.map((d) => [d.id, d.data()]));
  const bandDates = bandSnap.docs.map((d) => d.data());

  const queue = [...venues.values()].map((venue) => ({ venue, doc: docs.get(venue.id) || {} }))
    .sort((a, b) => (a.doc.triedAtMs || 0) - (b.doc.triedAtMs || 0));
  const totals = { venues: queue.length, checked: 0, listed: 0, unlisted: 0, failed: 0, notReached: 0, calls: 0, shows: 0, quotaUsed: false };
  const answers = new Map(); // one building saved under two spellings is asked about once

  // Refused once can be the five a second; refused again is the day's 5,000.
  const ask = async (fn) => {
    let answer = await fn();
    if (answer?.quotaUsed) { await pause(); await pause(); answer = await fn(); }
    if (answer?.quotaUsed) totals.quotaUsed = true;
    await pause();
    return answer?.quotaUsed ? null : answer;
  };

  for (const { venue, doc } of queue) {
    if (now() > deadline || totals.quotaUsed || calls() >= maxCalls) { totals.notReached = queue.length - totals.checked - totals.failed; break; }
    const ref = db.collection(VENUE_DATES).doc(venue.id);
    try {
      let { tmVenueIds: ids = [], reason = null, lookedUpAtMs = 0, tmName = null } = doc;
      if (!venue.city) {
        // Any "The Fillmore" could be the one, so nothing is asked.
        ids = []; reason = 'no_city'; lookedUpAtMs = now();
      } else if (now() - lookedUpAtMs > (ids.length ? FOUND_MS : MISSING_MS)) {
        const found = await ask(() => findIds(venue));
        if (found) { ({ ids, reason, name: tmName } = found); lookedUpAtMs = now(); }
        // Ids we already had still work; with none there's nothing to go on.
        else if (!ids.length) throw new Error('venue lookup failed');
      }
      let events = [];
      if (ids.length) {
        const key = ids.join(',');
        if (!answers.has(key)) {
          const got = totals.quotaUsed ? null : await ask(() => fetchEvents(ids));
          if (!got) throw new Error('events lookup failed');
          answers.set(key, got.events);
        }
        events = answers.get(key);
      }
      // A day behind UTC, as in saveTourDates.
      const from = new Date(now() - DAY_MS).toISOString().slice(0, 10);
      const dates = mergeVenueDates({ ticketmaster: events, bands: fromBands(venue, tmName, bandDates, now()), from });
      await ref.set({
        name: venue.name, city: venue.city || null, state: venue.state || null,
        tmVenueIds: ids, tmName: tmName || null, reason: ids.length ? null : reason || 'not_found',
        lookedUpAtMs, triedAtMs: now(), checkedAtMs: now(), dates,
      });
      totals.checked++;
      totals[ids.length ? 'listed' : 'unlisted']++;
      totals.shows += dates.length;
    } catch (err) {
      totals.failed++;
      console.warn('[venueDates] not updated:', venue.name, err.message);
      // Tried, so it goes to the back of the queue; its dates are untouched.
      // Out of quota isn't a try: it stays in front for tomorrow.
      if (!totals.quotaUsed) await ref.set({ triedAtMs: now() }, { merge: true }).catch(() => {});
    }
  }
  totals.calls = calls();
  return totals;
}

/** 'pending' | 'stale' | 'unlisted' | 'ok' for a stored document, or none. */
function statusOf(doc, nowMs) {
  if (!doc?.checkedAtMs) return 'pending';
  if (nowMs - doc.checkedAtMs > STALE_MS) return 'stale';
  return doc.tmVenueIds?.length ? 'ok' : 'unlisted';
}

module.exports = { VENUE_DATES, MAX_VENUES, MAX_CALLS, venueOf, listedVenues, sameVenueName, fromBands, mergeVenueDates, runVenueDates, statusOf };
