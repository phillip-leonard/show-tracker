/**
 * community-rating — a show's score on its band's Songfish archive (5.60.60),
 * e.g. "elgoose.net 4.3/5 · 20 ratings" on a Goose show page.
 *
 *   GET /.netlify/functions/community-rating?artist=<name>&date=<YYYY-MM-DD>
 *
 *   200 { ok: true, rating: { site, label, average, scale, count, url } | null }
 *   400 { ok: false, error }   405   429 (the metadata network limit)
 *
 * Public and read-only, like setlist-source: guests and the website ask it
 * without a token. It writes only its own cache (lib/communityRating.js),
 * from the site's answer, never from the request; the inputs are validated
 * first (lib/cacheGuard.js) and every cache miss counts against the
 * `metadata` limit (lib/proxyLimit.js), so a script can't use it to hammer
 * a volunteer-run archive.
 */

const { withAppCheck } = require('./lib/appCheck');
const { corsHeaders } = require('./lib/cors');
const { checkProxyLimit } = require('./lib/proxyLimit');
const { cacheName, isoDay } = require('./lib/cacheGuard');
const { getDb } = require('./lib/firebaseAdmin');
const { USER_AGENT } = require('./lib/userAgent');
const { lookUpRating } = require('./lib/communityRating');

const TIMEOUT_MS = 8000;
// Six hours at the CDN and in the browser; a day stale while refreshing.
const CACHE = 'public, max-age=21600, s-maxage=21600, stale-while-revalidate=86400';
// A band no archive covers never changes its answer between deploys.
const CACHE_UNMAPPED = 'public, max-age=86400, s-maxage=86400';

let fetchImpl = (...args) => fetch(...args);

async function fetchJson(url) {
  const res = await fetchImpl(url, { headers: { Accept: 'application/json', 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}

async function fetchText(url) {
  const res = await fetchImpl(url, { headers: { Accept: 'text/html', 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  return { status: res.status, text: await res.text() };
}

exports.handler = async function (event) {
  const headers = corsHeaders(event, { methods: 'GET, OPTIONS' });
  const reply = (statusCode, body, cache = 'no-store') => ({ statusCode, headers: { ...headers, 'Cache-Control': cache }, body: JSON.stringify(body) });

  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  if (event.httpMethod !== 'GET') return reply(405, { ok: false, error: 'method_not_allowed' });

  const q = event.queryStringParameters || {};
  const artist = cacheName(q.artist);
  const date = isoDay(q.date);
  if (!artist || !date) return reply(400, { ok: false, error: 'artist_and_date_required' });

  try {
    const result = await lookUpRating({ artist, date }, {
      db: getDb(),
      now: Date.now(),
      fetchJson,
      fetchText,
      beforeUpstream: () => checkProxyLimit(event, 'metadata'),
    });
    if (result.refused) return result.refused;
    return reply(200, { ok: true, rating: result.rating }, result.unmapped ? CACHE_UNMAPPED : CACHE);
  } catch (e) {
    console.warn('[community-rating] upstream failed:', e.message);
    // No score is better than an error on a show page; not cached.
    return reply(200, { ok: true, rating: null });
  }
};

exports.__setFetch = (fn) => { fetchImpl = fn; };

// App Check, log-only until APP_CHECK_ENFORCE_FUNCTIONS (lib/appCheck.js, 5.60.65).
exports.handler = withAppCheck('community-rating', exports.handler);
