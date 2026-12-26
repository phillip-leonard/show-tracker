/**
 * tourDates — a followed band's upcoming dates, kept so the app can list
 * them (5.60.76). The daily followed-band job already asks Ticketmaster for
 * every date of every followed band; this stores the answer, merged with
 * the band's own website (lib/bandSiteEvents.js) and the shows its emails
 * announce (presaleIntel), in
 *
 *   bandTourDates/{ledgerId}
 *     { artistKey, name, checkedAtMs,
 *       dates: [{ date, venue, city, state, country, lat, lng, url, source, status }] }
 *
 * Server only: no rule opens it, and the app reads it through tour-dates.js.
 * The document is replaced on every good lookup, so nothing from
 * Ticketmaster outlives its next check, and one not checked for STALE_MS is
 * not shown: a cancelled show must not linger because a job stopped.
 *
 * ONE NIGHT IS ONE DATE. The same day in the same city, or at a venue of the
 * same name, is one show however many sources and listings carry it.
 * Ticketmaster's comes first, then the band's site, then its emails. A night
 * any source calls cancelled is dropped from all of them.
 */

const { ledgerId } = require('./followedBandAlerts');
const { isoDay } = require('./cacheGuard');
const { DEFAULT_RADIUS_MILES, normalizeCity, venuesMatch, haversineMiles } = require('./onsaleAlerts');

const BAND_TOUR_DATES = 'bandTourDates';
const DAY_MS = 24 * 60 * 60 * 1000;
const STALE_MS = 4 * DAY_MS;
const MAX_DATES = 300;
// Ticketmaster sells these as events of the band's own, on the same night.
const EXTRA_LISTING = /\b(parking|vip|package|upgrade|shuttle|suites?|camping|locker)\b/i;

const isCancelled = (e) => /^cancell?ed$/.test(e.status || '');
const isDay = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || ''));

function sameNight(a, b) {
  if (a.date !== b.date) return false;
  const x = normalizeCity(a.city);
  const y = normalizeCity(b.city);
  if (x && y && x === y) return true;
  return venuesMatch(a.venue, b.venue);
}

function row(e, source) {
  return {
    date: e.date,
    venue: e.venue || null,
    city: e.city || null,
    state: e.state || null,
    country: e.country || null,
    lat: Number.isFinite(e.lat) ? e.lat : null,
    lng: Number.isFinite(e.lng) ? e.lng : null,
    url: e.url || null,
    source,
    status: e.status === 'postponed' ? 'postponed' : null,
  };
}

/** mergeTourDates({ ticketmaster, website, intel, from }) -> dates, soonest first. `from` is the first day kept. */
function mergeTourDates({ ticketmaster = [], website = [], intel = [], from }) {
  const emailed = intel
    .filter((i) => i.status === 'accepted')
    .sort((a, b) => (b.parsedAtMs || 0) - (a.parsedAtMs || 0))
    .flatMap((i) => (i.shows || []).map((s) => ({ ...s, url: i.ticketUrl || null })));
  const listings = [...ticketmaster].sort((a, b) => EXTRA_LISTING.test(a.name || '') - EXTRA_LISTING.test(b.name || ''));
  const all = [
    ...listings.map((e) => ({ e, source: 'ticketmaster' })),
    ...website.map((e) => ({ e, source: 'website' })),
    ...emailed.map((e) => ({ e, source: 'email' })),
  ].filter(({ e }) => isDay(e.date) && e.date >= from && (e.venue || e.city));

  const off = all.filter(({ e }) => isCancelled(e)).map(({ e }) => e);
  const out = [];
  for (const { e, source } of all) {
    if (off.some((o) => sameNight(o, e))) continue;
    const kept = out.find((k) => sameNight(k, e));
    if (!kept) { out.push(row(e, source)); continue; }
    for (const f of ['venue', 'city', 'state', 'country', 'url']) kept[f] = kept[f] || e[f] || null;
    if (kept.lat == null && Number.isFinite(e.lat) && Number.isFinite(e.lng)) { kept.lat = e.lat; kept.lng = e.lng; }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date)).slice(0, MAX_DATES);
}

/** Replaces the band's stored dates. Called by the daily job after its alerts. */
async function saveTourDates({ db, band, events, siteEvents = [], nowMs = Date.now() }) {
  const id = ledgerId(band.key);
  const snap = await db.collection('presaleIntel').where('artistId', '==', id).get();
  // A day behind UTC, so a night still going in Hawaii isn't dropped early.
  const from = new Date(nowMs - DAY_MS).toISOString().slice(0, 10);
  const dates = mergeTourDates({ ticketmaster: events, website: siteEvents, intel: snap.docs.map((d) => d.data()), from });
  await db.collection(BAND_TOUR_DATES).doc(id).set({ artistKey: band.key, name: band.name, dates, checkedAtMs: nowMs });
  return dates.length;
}

/** One date as the app gets it: no coordinates, but the miles from home when it's known. */
function forViewer(d, home) {
  const { lat, lng, ...rest } = d;
  const near = home && lat != null && lng != null;
  return { ...rest, miles: near ? Math.round(haversineMiles(home, { lat, lng })) : null };
}

/** The caller's day, when it's a day it could be somewhere; else UTC's. */
function viewerDay(asked, nowMs) {
  const day = isoDay(asked);
  const near = day && Math.abs(Date.parse(`${day}T12:00:00Z`) - nowMs) < 48 * 60 * 60 * 1000;
  return near ? day : new Date(nowMs).toISOString().slice(0, 10);
}

/** From alertSettings: { home: { lat, lng } | null, nearMiles }. */
function viewerHome(alert) {
  const at = alert?.homeLocation;
  const home = Number.isFinite(at?.lat) && Number.isFinite(at?.lng) ? { lat: at.lat, lng: at.lng } : null;
  return { home, nearMiles: home ? alert.alertRadiusMiles || DEFAULT_RADIUS_MILES : null };
}

module.exports = { BAND_TOUR_DATES, STALE_MS, MAX_DATES, EXTRA_LISTING, isDay, isCancelled, row, mergeTourDates, saveTourDates, forViewer, viewerDay, viewerHome };
