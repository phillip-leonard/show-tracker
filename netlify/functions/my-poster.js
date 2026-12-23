// netlify/functions/my-poster.js
//
//   POST /api/my-poster  { action: 'image', kind: 'feed'|'story', record }
//                        -> image/png, drawn and stored nowhere
//   POST /api/my-poster  { action: 'share', record }
//                        -> { ok, code, url }, the record stored for /p/<code>/
//
// For the personal posters (lib/myPosters.js, /my-poster/ in the app).
// Signed-in users only: a Firebase ID token in Authorization. The record
// is cleaned by heardRecord.js's cleanPersonalRecord before it is drawn or
// stored, so only its listed fields survive; the token's uid is checked
// and never stored.
//
// CORS is open: the iOS app calls this from capacitor://localhost.
//
// The same two actions draw and share a Year in Review recap when the body
// carries `recap` instead of `record` (lib/yearRecapCard.js):
//   { action: 'image', kind, recap, buddyUid?, buddyShows? } -> image/png
//   { action: 'share', recap, buddyUid?, buddyShows? }       -> { ok, code, url }
// The show buddy's first name is added here, from Firestore, only for a
// friend of the caller whose profile is public; never from the request.
//
// Built from the caller's own stored shows (5.60.41, Stage 6, call G), so
// the app needn't build the record itself (lib/myPoster.js, the same code
// the web's page runs):
//   { action: 'record', artist }        -> { ok, record, eligible, name, archive, shows, noSetlist }
//   { action: 'image', kind, artist }   -> image/png
//   { action: 'share', artist }         -> { ok, code, url }
//
// One show's recap (5.60.73, lib/showRecapCard.js), from the caller's own
// stored shows; drawn, never stored, and there is no share link for it:
//   { action: 'image', kind, showId }   -> image/png
//
// `eligible` is MIN_SHOWS_WITH_SETLIST shows with a setlist; image and
// share with `artist` refuse a band that isn't (400 not_eligible).

const { withAppCheck } = require('./lib/appCheck');
const { withCors } = require('./lib/cors');
const heard = require('./lib/heardRecord');
const { render } = require('./lib/posterImage');
const { verifyUser, getDb, isAnonymous } = require('./lib/firebaseAdmin');
const { openPosterStore, storeRecord, storeRecap, posterPath } = require('./lib/myPosters');
const { withBuddy, firestoreBuddyLookup, recapSvg } = require('./lib/yearRecapCard');
const { showRecapSvg } = require('./lib/showRecapCard');
const { showRecap } = require('../../lib/songFacts');
const { SITE_URL } = require('./lib/publicPageHtml');
const { takeDailyQuota } = require('./lib/rateLimit');
const { userShows } = require('./lib/normalizeShowServer');
const { buildMyPoster, MIN_SHOWS_WITH_SETLIST } = require('../../lib/myPoster');

const CORS = {
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const IMAGE_KINDS = new Set(['feed', 'story']);
// Per user per UTC day (5.59.12, #398 follow-ups). Drawing is CPU on every
// call; a share is stored for good. Far above real use: a poster screen
// draws two images, and sharing is one tap.
const DAILY_LIMITS = { image: 100, share: 20, record: 300 };

// The poster drawing never fetches anything: posterSvg / recapSvg emit
// text and shapes only (no <image>, no href, no url()), and resvg runs
// without a resource resolver, so there is no URL to abuse
// (tests/public-pages/heard.test.js, yearRecapCard.test.js).
// Every song a long-time fan has heard, as JSON, is well under this.
const MAX_BODY = 512 * 1024;

const reply = (statusCode, body) => ({
  statusCode,
  headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  body: JSON.stringify(body),
});

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: CORS, body: '' };
  if (event.httpMethod !== 'POST') return reply(405, { ok: false, error: 'method_not_allowed' });

  try {
    const decoded = await verifyUser(event);
    if (!decoded) return reply(401, { ok: false, error: 'sign_in' });
    if ((event.body || '').length > MAX_BODY) return reply(413, { ok: false, error: 'too_large' });
    let body;
    try { body = JSON.parse(event.body || '{}'); } catch { return reply(400, { ok: false, error: 'bad_request' }); }

    // One counter per user per action; a refused request writes nothing.
    if (!DAILY_LIMITS[body && body.action]) return reply(400, { ok: false, error: 'bad_request' });
    // A share is a public page (/p/<code>): guests can make the image but
    // not publish it (5.60.13).
    if (body.action === 'share' && isAnonymous(decoded)) return reply(403, { ok: false, error: 'account_required', code: 'account_required' });
    let quota = { allowed: true };
    try {
      quota = await takeDailyQuota(getDb(), `poster_${body.action}_${decoded.uid}`, DAILY_LIMITS[body.action], { uid: decoded.uid });
    } catch (err) {
      // A counter that can't be read never stops a poster.
      console.error('my-poster limit check failed, allowing:', err && err.message);
    }
    if (!quota.allowed) {
      const limited = reply(429, { ok: false, error: 'rate_limited' });
      return { ...limited, headers: { ...limited.headers, 'Retry-After': '3600' } };
    }

    if (body && body.recap) return await handleRecap(event, body, decoded);
    if (typeof body.showId === 'string' && body.showId) return await handleShow(body, decoded);

    let record;
    if (typeof body.artist === 'string' && body.artist.trim()) {
      const mine = buildMyPoster(await userShows(getDb(), decoded.uid), body.artist.trim().slice(0, 200));
      const eligible = !!mine.record && mine.record.showsWithSetlist >= MIN_SHOWS_WITH_SETLIST;
      if (body.action === 'record') {
        return reply(200, {
          ok: true,
          record: mine.record,
          eligible,
          name: mine.name,
          archive: mine.archive ? { slug: mine.archive.slug, name: mine.archive.name } : null,
          shows: mine.shows.length,
          noSetlist: mine.noSetlist.map((s) => ({ id: s.id, date: s.date || '', venue: s.venue || '', city: s.city || '' })),
        });
      }
      if (!eligible) return reply(400, { ok: false, error: 'not_eligible' });
      record = mine.record;
    } else {
      if (body.action === 'record') return reply(400, { ok: false, error: 'bad_request' });
      record = heard.cleanPersonalRecord(body && body.record);
    }
    if (!record) return reply(400, { ok: false, error: 'bad_request' });

    if (body.action === 'image') {
      if (!IMAGE_KINDS.has(body.kind)) return reply(400, { ok: false, error: 'bad_request' });
      const png = render(heard.posterSvg(heard.personalData(record), record, body.kind));
      return {
        statusCode: 200,
        headers: { ...CORS, 'Content-Type': 'image/png', 'Cache-Control': 'no-store' },
        body: png.toString('base64'),
        isBase64Encoded: true,
      };
    }

    if (body.action === 'share') {
      const code = await storeRecord(openPosterStore(event), record);
      return reply(200, { ok: true, code, url: `${SITE_URL}${posterPath(code)}` });
    }

    return reply(400, { ok: false, error: 'bad_request' });
  } catch (err) {
    console.error('my-poster error:', err);
    return reply(500, { ok: false, error: 'server_error' });
  }
};

async function handleShow(body, decoded) {
  if (body.action !== 'image' || !IMAGE_KINDS.has(body.kind)) return reply(400, { ok: false, error: 'bad_request' });
  const shows = await userShows(getDb(), decoded.uid);
  const show = shows.find((s) => s.id === body.showId);
  if (!show) return reply(404, { ok: false, error: 'not_found' });
  const png = render(showRecapSvg(show, showRecap(show, shows), body.kind));
  return {
    statusCode: 200,
    headers: { ...CORS, 'Content-Type': 'image/png', 'Cache-Control': 'no-store' },
    body: png.toString('base64'),
    isBase64Encoded: true,
  };
}

async function handleRecap(event, body, decoded) {
  let lookup = null;
  if (body.buddyUid) {
    try { lookup = firestoreBuddyLookup(getDb()); } catch { lookup = null; }
  }
  let recap;
  try {
    recap = await withBuddy(body.recap, { uid: decoded.uid, buddyUid: body.buddyUid, buddyShows: body.buddyShows }, lookup);
  } catch (err) {
    // A failed buddy lookup leaves the buddy off; it never fails the card.
    console.error('my-poster recap buddy lookup failed:', err);
    recap = await withBuddy(body.recap, {}, null);
  }
  if (!recap) return reply(400, { ok: false, error: 'bad_request' });

  if (body.action === 'image') {
    if (!IMAGE_KINDS.has(body.kind)) return reply(400, { ok: false, error: 'bad_request' });
    const png = render(recapSvg(recap, body.kind));
    return {
      statusCode: 200,
      headers: { ...CORS, 'Content-Type': 'image/png', 'Cache-Control': 'no-store' },
      body: png.toString('base64'),
      isBase64Encoded: true,
    };
  }
  if (body.action === 'share') {
    const code = await storeRecap(openPosterStore(event), recap);
    return reply(200, { ok: true, code, url: `${SITE_URL}${posterPath(code)}` });
  }
  return reply(400, { ok: false, error: 'bad_request' });
}

// CORS allowlist on every response (lib/cors.js) — no more `*` (5.59.6).
module.exports.handler = withCors(withAppCheck('my-poster', module.exports.handler));
