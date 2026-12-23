// netlify/functions/export-my-data.js
//
//   POST /.netlify/functions/export-my-data   Auth: Bearer {idToken}
//     { file: 'shows.csv' | 'songs.csv' | 'everything.json' }
//     -> 200, the file itself
//
// A person's own data, to keep (5.60.74, Stage 2 C-1). Accounts only; a
// guest gets 403 `account_required`. Whose data is decided by the verified
// token alone: nothing in the request names a user.
//
// One file a call, so each stays under Netlify's 6 MB answer whatever the
// account's size. 30 files per person per UTC day: ten whole exports.
// Nothing is written but that counter, and no answer is cached.
//
// What goes in, and what a setlist source allows: lib/exportData.js. The
// collections read are the person's own in lib/userDataPurge.js. Left out,
// because they are about someone else or are ours, not theirs: friends,
// requests, tags, invites, blocks, notifications, reports, push tokens,
// counters, send records, and numbers computed from what's here.

const { withAppCheck } = require('./lib/appCheck');
const { withCors } = require('./lib/cors');
const { getDb } = require('./lib/firebaseAdmin');
const { requireAccount } = require('./lib/requestAuth');
const { takeDailyQuota } = require('./lib/rateLimit');
const { joinedFestival } = require('../../lib/festivalCatalog');
const { EXPORT_FILES, exportShows, showsCsv, songsCsv, everythingJson } = require('../../lib/exportData');

const DAILY_FILES = 30;
const MAX_BYTES = 5.5 * 1024 * 1024;
const HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const reply = (statusCode, body, extra = {}) => ({ statusCode, headers: { ...HEADERS, ...extra }, body: JSON.stringify(body) });

// data() with the document's id under it, which a festival needs.
const rows = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

async function readFestivals(db, uid) {
  const mine = rows(await db.collection(`users/${uid}/festivals`).get());
  const ids = [...new Set(mine.map((f) => f.festivalId).filter(Boolean))];
  const snaps = ids.length ? await db.getAll(...ids.map((id) => db.doc(`festivals/${id}`))) : [];
  const canonical = new Map(snaps.filter((s) => s.exists).map((s) => [s.id, s.data()]));
  return mine.map((f) => joinedFestival(f.id, f, f.festivalId ? canonical.get(f.festivalId) || null : undefined, uid));
}

/** The person's own documents that only everything.json holds. */
async function readRest(db, uid) {
  const own = async (collection, field) => rows(await db.collection(collection).where(field, '==', uid).get());
  const one = async (path) => { const s = await db.doc(path).get(); return s.exists ? s.data() : null; };
  const sub = async (name) => rows(await db.collection(`users/${uid}/${name}`).get());
  const [profile, alertSettings, favoriteTours, upcoming, savedSearches, wishlists, bucketList, bucketListVenues,
    venueRatings, showComments, meetupComments, showPhotos, venuePhotos] = await Promise.all([
    one(`userProfiles/${uid}`), one(`alertSettings/${uid}`), one(`favoriteTours/${uid}`),
    sub('upcomingShows'), sub('savedSearches'),
    own('wishlists', 'userId'), own('bucketList', 'userId'), own('bucketListVenues', 'userId'),
    own('venueRatings', 'userId'), own('showComments', 'authorUid'), own('meetupComments', 'authorUid'),
    own('showPhotos', 'uploadedBy'), own('venuePhotos', 'uploadedBy'),
  ]);
  return {
    profile, alertSettings, favoriteTours, upcoming, savedSearches, wishlists, bucketList, bucketListVenues,
    venueRatings, showComments, meetupComments, showPhotos, venuePhotos,
  };
}

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: HEADERS, body: '' };
  if (event.httpMethod !== 'POST') return reply(405, { error: 'method_not_allowed' });

  const user = await requireAccount(event, HEADERS);
  if (user.response) return user.response;

  let file = null;
  try { file = JSON.parse(event.body || '{}').file; } catch { /* answered below */ }
  if (!EXPORT_FILES.includes(file)) return reply(400, { error: `file must be one of ${EXPORT_FILES.join(', ')}` });

  try {
    const db = getDb();
    const quota = await takeDailyQuota(db, `export_${user.uid}`, DAILY_FILES, { uid: user.uid });
    if (!quota.allowed) {
      return reply(429, { error: 'You’ve exported your data enough times today. Try again tomorrow.' }, { 'Retry-After': '3600' });
    }

    const [showSnap, festivals, rest] = await Promise.all([
      db.collection(`users/${user.uid}/shows`).get(),
      file === 'songs.csv' ? [] : readFestivals(db, user.uid),
      file === 'everything.json' ? readRest(db, user.uid) : null,
    ]);
    const shows = exportShows(rows(showSnap), Object.fromEntries(festivals.map((f) => [f.id, f.unavailable ? '' : f.name])));

    let body;
    if (file === 'shows.csv') body = showsCsv(shows);
    else if (file === 'songs.csv') body = songsCsv(shows);
    else body = everythingJson(shows, { ...rest, festivals, email: user.email });

    if (Buffer.byteLength(body) > MAX_BYTES) {
      console.error(`[export-my-data] ${file} is over the size limit`);
      return reply(413, { error: 'That file is too large to download here. Email support@mysetlists.net and we’ll send it.' });
    }
    return {
      statusCode: 200,
      headers: {
        ...HEADERS,
        'Content-Type': file.endsWith('.csv') ? 'text/csv; charset=utf-8' : 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="mysetlists-${file}"`,
        'X-Content-Type-Options': 'nosniff',
      },
      body,
    };
  } catch (err) {
    console.error('[export-my-data] failed:', err.message);
    return reply(500, { error: 'Couldn’t make that file. Please try again.' });
  }
};

exports.DAILY_FILES = DAILY_FILES;
exports.handler = withCors(withAppCheck('export-my-data', exports.handler));
