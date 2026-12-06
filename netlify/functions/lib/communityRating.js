/**
 * communityRating — a Songfish archive's own fans' score for a show
 * (5.60.58), "4.3/5 from 20 ratings" on elgoose.net, shown on our show page
 * as a link to theirs. Your own rating is untouched; this only reads.
 *
 * Songfish's v2 API has no ratings (v_api_ratings and v_api_showratings are
 * "Invalid method"), so the score comes from the show's public page, whose
 * badge carries it in two ids:
 *
 *   <span class="sf-badge-score" id="sf-rating-avg">4.3</span>
 *   <span class="sf-badge-max">/5</span>
 *   <span class="sf-badge-count" id="sf-rating-count">20 rating(s)</span>
 *
 * Two requests per show per day at most, both to the site's own public
 * paths (robots.txt allows /setlists/; /api/ is the API we already use):
 * the show list for the day (/api/v2/shows/showdate/<date>.json) for the
 * page's permalink, then the page. The answer is cached a day
 * (communityRatingCache, written only here) and at the CDN.
 *
 * Only enabled sites (netlify/functions/lib/songfishSites.js) are asked,
 * and only for an artist mapped on one, so nothing reaches a site we don't
 * already use. Everything network-shaped is injected for the tests
 * (tests/setlists/communityRating.test.js).
 */

const { enabledSites, artistIdFor } = require('./songfishSites');

const CACHE_COLLECTION = 'communityRatingCache';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_PAGE_BYTES = 2 * 1024 * 1024;

/** The enabled site and artist id for a band name, or null. */
function siteForArtist(artist) {
  for (const site of enabledSites()) {
    const artistId = artistIdFor(site, { artist });
    if (artistId != null) return { site, artistId };
  }
  return null;
}

/** The cache document id: built here, never taken from the request. */
function cacheKey(siteId, artistId, date) {
  return `${siteId}_${artistId}_${date}`;
}

/**
 * The score on a Songfish show page: { average, scale, count }, or null when
 * the page has no badge or nobody has rated the show.
 */
function parseRatingBadge(html) {
  if (typeof html !== 'string' || !html) return null;
  const avg = html.match(/id=["']sf-rating-avg["'][^>]*>\s*([0-9]+(?:\.[0-9]+)?)\s*</);
  const count = html.match(/id=["']sf-rating-count["'][^>]*>\s*([0-9][0-9,]*)/);
  if (!avg || !count) return null;
  const max = html.match(/class=["']sf-badge-max["'][^>]*>\s*\/\s*([0-9]+)\s*</);
  const average = Number(avg[1]);
  const n = Number(count[1].replace(/,/g, ''));
  const scale = max ? Number(max[1]) : 5;
  if (!Number.isFinite(average) || !Number.isInteger(n) || n <= 0) return null;
  if (!(scale > 0) || average < 0 || average > scale) return null;
  return { average, scale, count: n };
}

/** The show's page on the site, from the day's show list; null if none. */
function permalinkFor(rows, artistId, site) {
  const list = Array.isArray(rows) ? rows : [];
  const row = list.find((r) => Number(r && r.artist_id) === Number(artistId) && r.permalink);
  if (!row) return null;
  const value = String(row.permalink).trim();
  if (!/^[A-Za-z0-9._-]+\.html$/.test(value)) return null;
  return `${site.baseUrl.replace(/\/+$/, '')}/setlists/${value}`;
}

/** What the function answers for a found score. */
function ratingAnswer(site, url, badge) {
  return {
    site: site.hostname,
    label: site.attribution && site.attribution.label ? site.attribution.label : site.displayName,
    average: badge.average,
    scale: badge.scale,
    count: badge.count,
    url,
  };
}

/**
 * The score for one show, from the cache or the site.
 *   deps: { db, now, fetchJson(url) → { status, data }, fetchText(url) → { status, text },
 *           beforeUpstream() → a refusal or null }
 * Resolves { rating, cached } or throws on an upstream failure (nothing is
 * cached then, so the next request tries again).
 */
async function lookUpRating({ artist, date }, deps) {
  const match = siteForArtist(artist);
  if (!match) return { rating: null, cached: false, unmapped: true };
  const { site, artistId } = match;
  const key = cacheKey(site.id, artistId, date);
  const ref = deps.db.collection(CACHE_COLLECTION).doc(key);

  const snap = await ref.get();
  if (snap.exists) {
    const doc = snap.data() || {};
    const fetchedAt = doc.fetchedAt && typeof doc.fetchedAt.toMillis === 'function' ? doc.fetchedAt.toMillis() : new Date(doc.fetchedAt).getTime();
    if (Number.isFinite(fetchedAt) && deps.now - fetchedAt < CACHE_TTL_MS) {
      return { rating: doc.rating || null, cached: true };
    }
  }

  const refused = deps.beforeUpstream ? await deps.beforeUpstream() : null;
  if (refused) return { refused };

  const base = site.baseUrl.replace(/\/+$/, '');
  const shows = await deps.fetchJson(`${base}/api/v2/shows/showdate/${date}.json`);
  if (!shows || shows.status !== 200 || !shows.data || shows.data.error) throw new Error(`${site.hostname} show list ${shows && shows.status}`);
  const url = permalinkFor(shows.data.data, artistId, site);

  let rating = null;
  if (url) {
    const page = await deps.fetchText(url);
    if (!page || page.status !== 200 || typeof page.text !== 'string') throw new Error(`${site.hostname} show page ${page && page.status}`);
    const badge = parseRatingBadge(page.text.slice(0, MAX_PAGE_BYTES));
    rating = badge ? ratingAnswer(site, url, badge) : null;
  }

  // A good answer, score or not ("nobody has rated it yet" is an answer).
  await ref.set({ rating, fetchedAt: new Date(deps.now) });
  return { rating, cached: false };
}

module.exports = {
  CACHE_COLLECTION, CACHE_TTL_MS,
  siteForArtist, cacheKey, parseRatingBadge, permalinkFor, lookUpRating,
};
