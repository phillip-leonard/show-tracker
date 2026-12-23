// netlify/functions/setlistfm-attended.js — the setlist.fm account import,
// every band (Add show → Import → setlist.fm).
//
//   POST /.netlify/functions/setlistfm-attended   Auth: Bearer {idToken}
//   { action: 'page', username, page }
//     -> { ok, username, page, pages, total, count, unreadable, rows }
//   { action: 'review', rows, today }
//     -> { ok, reviews: [{ status, lookup, existing? }] }   one per row
//   errors: { ok: false, error, message, retryAfter?, final? }
//
// page   One page (20 setlists) of a user's public "I was there" list. The
//        app reads the pages one after another, about 2 a second, with
//        retries (lib/heardImportPaging.js on the web; the Swift app's own),
//        so no call comes near the 10-second limit and Cancel is just not
//        asking again. Rows carry no songs (lib/attendedImport.js).
// review The rows against the caller's own stored shows: what is new,
//        already logged, possibly logged or still to come. Nothing is
//        written; the app then sends what the user ticked to normalize-show.
//
// Accounts only. PAGES_PER_DAY pages that reach setlist.fm and
// REVIEWS_PER_DAY reviews per user per UTC day, and the per-IP setlist.fm
// limit (lib/proxyLimit.js). A page is cached for an hour (setlistCache
// holds every entry to 24 at most), so cancelling and starting again
// doesn't ask setlist.fm twice. The username is never stored on the user.

const { withAppCheck } = require('./lib/appCheck');
const { withCors } = require('./lib/cors');
const { withProxyLimit } = require('./lib/proxyLimit');
const { getDb } = require('./lib/firebaseAdmin');
const { requireAccount } = require('./lib/requestAuth');
const { takeDailyQuota } = require('./lib/rateLimit');
const { userShows } = require('./lib/normalizeShowServer');
const { getSetlistfmJson } = require('./lib/publicArtistSources');
const { readFresh, writeEntry } = require('./lib/setlistCache');
const { attendedPage, reviewAttended } = require('../../lib/attendedImport');

const USERNAME = /^[A-Za-z0-9_.-]{1,64}$/;
const MAX_PAGE = 1000;
const MAX_ROWS = 10000;
const CACHE_TTL_HOURS = 1;
const PAGES_PER_DAY = 300; // 6,000 shows
const REVIEWS_PER_DAY = 40;

const HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const reply = (statusCode, body, extra = {}) => ({ statusCode, headers: { ...HEADERS, ...extra }, body: JSON.stringify(body) });

const MESSAGES = {
  not_found: 'setlist.fm has no user with that name. Check the spelling: it’s the name in your profile’s address.',
  busy: 'setlist.fm is busy. Trying again in a moment.',
  unavailable: 'setlist.fm isn’t answering right now. Try again in a few minutes.',
  daily_limit: 'That’s as much of setlist.fm as one account can read in a day. Import what’s here, then run it again tomorrow for the rest.',
  bad_request: 'That request couldn’t be read.',
};
const refuse = (statusCode, error, extra = {}) => reply(statusCode, { ok: false, error, message: MESSAGES[error], ...extra });

let getJson = getSetlistfmJson;
function __setTestDeps(deps = {}) { getJson = deps.getJson || getSetlistfmJson; }

const cacheKey = (username, page) => `attendedall_${username.toLowerCase()}_${page}`;

async function readPage(db, uid, body, apiKey) {
  const username = String(body.username || '').trim().replace(/^@/, '');
  const page = body.page == null ? 1 : Number(body.page);
  if (!Number.isInteger(page) || page < 1 || page > MAX_PAGE) return refuse(400, 'bad_request');
  if (!USERNAME.test(username)) return refuse(404, 'not_found');

  const answer = (p) => reply(200, {
    ok: true, username, page,
    pages: Math.max(1, Math.ceil(p.total / p.itemsPerPage)),
    total: p.total, count: p.count, unreadable: p.unreadable, rows: p.rows,
  });

  const key = cacheKey(username, page);
  const cached = await readFresh(db, key);
  if (cached) {
    try { return answer(JSON.parse(cached.response)); } catch { /* a bad entry: fetch again */ }
  }
  if (!apiKey) return refuse(503, 'unavailable');
  const quota = await takeDailyQuota(db, `attended_${uid}`, PAGES_PER_DAY, { uid });
  if (!quota.allowed) return refuse(429, 'daily_limit', { final: true });

  let res;
  try {
    res = await getJson(`/user/${encodeURIComponent(username)}/attended?p=${page}`, apiKey);
  } catch (err) {
    console.warn('setlistfm-attended: setlist.fm not reached:', err && err.message);
    return refuse(502, 'unavailable');
  }
  if (res.statusCode === 404) {
    // Past the end of a list that got shorter is an empty page; on page 1
    // there is no such user.
    return page === 1 ? refuse(404, 'not_found') : answer({ total: 0, itemsPerPage: 20, count: 0, unreadable: 0, rows: [] });
  }
  if (res.statusCode === 429) {
    const retryAfter = Number(res.retryAfter) || 0;
    return refuse(429, 'busy', retryAfter > 0 ? { retryAfter } : {});
  }
  if (res.statusCode !== 200 || !res.data) return refuse(502, 'unavailable');

  const read = attendedPage(res.data);
  await writeEntry(db, key, { response: JSON.stringify(read), ttlHours: CACHE_TTL_HOURS, queryParams: { kind: 'attended-all', page } });
  return answer(read);
}

async function review(db, uid, body) {
  const { rows } = body;
  const ok = Array.isArray(rows) && rows.length <= MAX_ROWS
    && rows.every((r) => r && typeof r === 'object' && ['setlistfmId', 'artist', 'date'].every((k) => typeof r[k] === 'string' && r[k].length <= 300));
  const today = String(body.today || '');
  if (!ok || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return refuse(400, 'bad_request');
  const quota = await takeDailyQuota(db, `attendedreview_${uid}`, REVIEWS_PER_DAY, { uid });
  if (!quota.allowed) return refuse(429, 'daily_limit', { final: true });
  return reply(200, { ok: true, reviews: reviewAttended(rows, await userShows(db, uid), { today }) });
}

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: HEADERS, body: '' };
  if (event.httpMethod !== 'POST') return reply(405, { ok: false, error: 'method_not_allowed' });

  const user = await requireAccount(event, HEADERS);
  if (user.response) return user.response;

  let body;
  try { body = JSON.parse(event.body || '{}') || {}; } catch { return refuse(400, 'bad_request'); }

  try {
    const db = getDb();
    if (body.action === 'page') return await readPage(db, user.uid, body, process.env.SETLISTFM_API_KEY);
    if (body.action === 'review') return await review(db, user.uid, body);
    return refuse(400, 'bad_request');
  } catch (err) {
    console.error('setlistfm-attended failed:', err && err.message);
    return refuse(500, 'unavailable');
  }
};
exports.__setTestDeps = __setTestDeps;
exports.PAGES_PER_DAY = PAGES_PER_DAY;
exports.REVIEWS_PER_DAY = REVIEWS_PER_DAY;

module.exports.handler = withCors(withAppCheck('setlistfm-attended', withProxyLimit('setlists', module.exports.handler)));
