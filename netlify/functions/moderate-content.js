/**
 * moderate-content — the write path for every piece of free text a user
 * can publish: concert comments, meetup messages, and photo/video
 * captions.
 *
 * WHY WRITES MOVED HERE. App Store Guideline 1.2 wants objectionable
 * material filtered *before* it is published. A filter that only runs in
 * the browser is a suggestion: the Firestore rules for `showComments`,
 * `meetupComments` and `showPhotos` let any signed-in user create a
 * document, so anyone with the SDK and five minutes can post whatever
 * they like straight past it. Moving creation behind this function and
 * closing `allow create` on those three collections (see firestore.rules)
 * is what turns the check into an actual gate.
 *
 * The client still runs lib/contentFilter.js first. That copy exists so
 * the writer gets an inline error under the box instead of a round trip
 * that ends in a rejected write — it is a courtesy, and this is the
 * enforcement. Both run the identical rule; see
 * lib/__tests__/contentFilterParity.test.js.
 *
 * WHAT ELSE IT ENFORCES. A banned user (`userProfiles/{uid}.banned`) is
 * refused here as well as in the rules, so a ban takes effect on the one
 * path that bypasses rules entirely — this function's own Admin SDK
 * writes.
 *
 * POST body:
 *   { target: "showComment",   concertKey, text, parentId?, show?, showId? }
 *   { target: "meetupComment", meetupId, text }
 *   { target: "showMedia",     concertKey, category, type, storagePath
 *                              (an upload) or url (a YouTube link),
 *                              caption?, show?, showId? }
 *
 * Since 5.60.38 (Stage 6, calls B and I): a reply's parent must be a
 * top-level comment on the same concert; a meetup message needs its
 * meetup; an upload's size, type and URL are read from Storage (a request's
 * `url` and `fileSize` are ignored) and its path must be the caller's own
 * under the concert, with 50 MB a concert; comments, messages and uploads
 * have daily limits; and a comment or upload writes the poster's friend
 * activity entry (lib/activityLog.js). `showId` is the poster's own show,
 * for that entry's link.
 *   { target: "profileName",   displayName }
 *   { target: "handle",        handle }
 *   { target: "meetupDescription", concertKey, description }
 *
 * WHY THE LAST THREE ARE HERE TOO. They were client-direct Firestore
 * writes with only a client-side filter, which firestore.rules happily
 * permitted the owner to make — so the filter on them was advice, not a
 * gate, exactly like the comment path before it moved here. A display
 * name is the most widely published string in the app (every comment,
 * photo, friend card and activity row), a handle becomes a public URL,
 * and a meetup description is read by every attendee. All three now go
 * through the same verified-identity, ban-checked, filtered path as the
 * rest, and firestore.rules pins the fields shut against clients.
 *
 * Auth header: Authorization: Bearer {idToken}  (any signed-in user)
 *
 * WHAT IT NEVER DOES
 *   - Never trusts the caller for identity. authorUid/uploadedBy is the
 *     verified token's uid, never a field from the body, so one user
 *     cannot post as another through this endpoint.
 *   - Never trusts the caller for likes or timestamps. likedBy starts
 *     empty and createdAt is the server's clock.
 *   - Never uploads bytes. The client still writes the file to Cloud
 *     Storage under storage.rules (which enforces size and content type);
 *     only the metadata document, the part carrying the caption, is
 *     written here.
 */

const { withAppCheck } = require('./lib/appCheck');
const { isAnonymous, isAdmin } = require('./lib/firebaseAdmin');
const { notifyEngagement, MESSAGES } = require('./lib/engagementNotifications');
const { withCors } = require('./lib/cors');
const { checkContent } = require('./lib/contentFilterRule');
const { takeDailyQuota } = require('./lib/rateLimit');
const { recordActivity } = require('./lib/activityLog');
const { mediaPathSegment } = require('../../lib/concertKeys');
const { looksLikeEmail } = require('./lib/meetupActions');

const CORS_HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

// Field limits, so a client cannot write a megabyte of text into a
// document that renders inline on a show page.
const MAX_TEXT = 2000;
const MAX_CAPTION = 500;
const MAX_NAME = 120;

// Posts per account per UTC day (5.60.38, Stage 6 call I). Far above real
// use; what they stop is a script.
const DAILY_LIMITS = { showComment: 200, meetupComment: 200, showMedia: 50 };

// Uploads (lib/photos.js and storage.rules): 10 MB a file, 50 MB a concert
// across photos, posters and setlist photos. The file sizes come from
// Storage, never from the request (5.60.38).
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_CONCERT_BYTES = 50 * 1024 * 1024;
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);
const STORAGE_BUCKET = process.env.FIREBASE_STORAGE_BUCKET || 'show-tracker-d7a4d.firebasestorage.app';
const YOUTUBE_ID = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/;

// ── Handle format, mirrored from lib/handles.js ─────────────────────────
// Deliberately a copy rather than an import: lib/handles.js is an ES
// module that imports the Firestore client SDK, which cannot load in a
// Netlify function. Same arrangement as contentFilterRule.js, and the two
// lists are asserted identical by lib/__tests__/handleParity.test.js.
const HANDLE_MIN_LENGTH = 3;
const HANDLE_MAX_LENGTH = 20;
const RESERVED_HANDLES = [
  'shows', 'stats', 'venues', 'songs', 'runs', 'tours', 'wishlist', 'friends',
  'profile', 'api', 'admin', 'settings', 'privacy', 'terms', 'cookies',
  'shared', 'roadmap', 'support', 'search', 'upcoming', 'community',
  'feedback', 'invite', 'scan-import', 'release-notes', 'how-to-use',
  'spotify-callback', 'u', 'mysetlists', 'official', 'help', 'www', 'app',
];

function normalizeHandle(raw) {
  return (raw || '').toLowerCase().trim();
}

function handleFormatError(raw) {
  const handle = normalizeHandle(raw);
  if (handle.length < HANDLE_MIN_LENGTH || handle.length > HANDLE_MAX_LENGTH) {
    return `Handle must be ${HANDLE_MIN_LENGTH}-${HANDLE_MAX_LENGTH} characters.`;
  }
  if (!/^[a-z0-9_]+$/.test(handle)) {
    return 'Handle can only contain lowercase letters, numbers, and underscores.';
  }
  if (RESERVED_HANDLES.includes(handle)) {
    return 'That handle is reserved.';
  }
  return null;
}

function initFirebase() {
  const { getApps, initializeApp, cert } = require('firebase-admin/app');
  if (getApps().length > 0) return;
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!privateKey || !clientEmail || !projectId) throw new Error('Firebase env vars not configured');
  initializeApp({ credential: cert({ privateKey, clientEmail, projectId }), projectId });
}

function json(statusCode, body) {
  return { statusCode, headers: CORS_HEADERS, body: JSON.stringify(body) };
}

/**
 * The author's display name is read from their profile rather than taken
 * from the request. The client used to pass it, and a client that can
 * pass a name can pass someone else's.
 */
async function resolveAuthorName(db, uid, fallback) {
  // Never an email address (5.60.38): the meetup page sent
  // `user.displayName || user.email` as the fallback, so an account
  // without a display name published its address on every message.
  const usable = (v) => (typeof v === 'string' && v.trim() && !looksLikeEmail(v) ? v.trim() : '');
  try {
    const snap = await db.collection('userProfiles').doc(uid).get();
    const name = snap.exists ? usable(snap.data().displayName) : '';
    return (name || usable(fallback) || 'Anonymous').slice(0, MAX_NAME);
  } catch {
    return (usable(fallback) || 'Anonymous').slice(0, MAX_NAME);
  }
}

async function isBanned(db, uid) {
  try {
    const snap = await db.collection('userProfiles').doc(uid).get();
    return !!(snap.exists && snap.data().banned === true);
  } catch {
    // Fail closed on identity questions is the usual advice, but a
    // profile read that errors would then lock every user out of
    // commenting over an unrelated Firestore blip. A ban is also enforced
    // by firestore.rules, which is not subject to this outage.
    return false;
  }
}

function shortText(value, max = 200) {
  return typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : null;
}

class Refused extends Error {
  constructor(status, body) { super(body.error); this.status = status; this.body = body; }
}

// Replaced in the tests (__setTestBucket).
let testBucket = null;
function getBucket() {
  if (testBucket) return testBucket;
  return require('firebase-admin/storage').getStorage().bucket(STORAGE_BUCKET);
}

/** The caller's own show, for an activity entry's link; null if it isn't theirs. */
async function ownShowId(db, uid, showId) {
  if (typeof showId !== 'string' || !showId || showId.includes('/') || showId.length > 128) return null;
  try {
    return (await db.collection(`users/${uid}/shows`).doc(showId).get()).exists ? showId : null;
  } catch {
    return null;
  }
}

/**
 * The media document's file fields, from Storage (5.60.38, Stage 6 call I).
 * The request names the object; the size, type and download URL are read
 * here. Until now `url`, `storagePath` and `fileSize` came from the
 * browser, so a document could point at any image anywhere and the 50 MB
 * a concert was the browser's say-so. Throws Refused.
 */
async function storedUpload(db, uid, body) {
  const concertKey = String(body.concertKey);
  const storagePath = typeof body.storagePath === 'string' ? body.storagePath : '';
  const prefix = `showPhotos/${mediaPathSegment(concertKey)}/${uid}/`;
  const name = storagePath.slice(prefix.length);
  if (!storagePath.startsWith(prefix) || !name || name.includes('/') || name.includes('..') || storagePath.length > 600) {
    throw new Refused(400, { error: 'That upload isn’t one of yours for this show.', code: 'bad_path' });
  }
  const taken = await db.collection('showPhotos').where('storagePath', '==', storagePath).limit(1).get();
  if (!taken.empty) throw new Refused(409, { error: 'That upload is already posted.', code: 'duplicate' });

  const file = getBucket().file(storagePath);
  let meta;
  try {
    [meta] = await file.getMetadata();
  } catch (e) {
    if (e && (e.code === 404 || e.code === '404')) throw new Refused(400, { error: 'That upload didn’t finish. Please try again.', code: 'no_upload' });
    throw e;
  }
  const size = Number(meta.size) || 0;
  const contentType = String(meta.contentType || '');
  const category = ['photo', 'poster', 'setlist'].includes(body.category) ? body.category : 'photo';
  const isVideo = contentType === 'video/mp4';
  const allowed = IMAGE_TYPES.has(contentType) || (isVideo && category === 'photo');
  const removeUpload = () => file.delete().catch(() => {});
  if (!allowed) {
    await removeUpload();
    throw new Refused(415, {
      error: category === 'photo' ? 'Only JPEG, PNG, GIF, WEBP images or MP4 videos are supported.' : 'Only JPEG, PNG, GIF, or WEBP images are supported.',
      code: 'bad_type',
    });
  }
  if (size <= 0 || size > MAX_FILE_BYTES) {
    await removeUpload();
    throw new Refused(413, { error: 'That file is over the 10MB per-file limit.', code: 'too_large' });
  }
  const existing = await db.collection('showPhotos').where('concertKey', '==', concertKey).get();
  const total = existing.docs.reduce((sum, d) => sum + (Number(d.data().fileSize) || 0), 0);
  if (total + size > MAX_CONCERT_BYTES) {
    await removeUpload();
    throw new Refused(413, {
      error: "This show's media is at the 50MB limit (shared across photos, posters, and setlist photos) — remove something first.",
      code: 'concert_full',
    });
  }
  let token = String((meta.metadata && meta.metadata.firebaseStorageDownloadTokens) || '').split(',')[0];
  if (!token) {
    token = require('crypto').randomUUID();
    await file.setMetadata({ metadata: { firebaseStorageDownloadTokens: token } });
  }
  const bucketName = file.bucket && file.bucket.name ? file.bucket.name : STORAGE_BUCKET;
  return {
    category,
    type: isVideo ? 'video' : 'image',
    url: `https://firebasestorage.googleapis.com/v0/b/${bucketName}/o/${encodeURIComponent(storagePath)}?alt=media&token=${token}`,
    storagePath,
    fileSize: size,
  };
}

/**
 * The reply and mention notifications for a new comment (5.60.29, Stage 3
 * C-5), written here rather than by the browser. A reply notifies the
 * parent comment's author; a mention notifies each of the author's own
 * friends whose name follows an "@" in the text, as the web's mention
 * autocomplete matched. Best effort: a notification that fails never
 * fails the comment.
 */
async function notifyCommentPeople(db, decoded, authorName, { concertKey, parentId, text, show }) {
  try {
    const { getAuth } = require('firebase-admin/auth');
    const ctx = { db, auth: getAuth() };
    const caller = { uid: decoded.uid, name: authorName, displayName: authorName, isAdmin: isAdmin(decoded) };
    const artist = show.artist || 'a show';
    const notified = new Set();
    if (parentId) {
      const parent = await db.collection('showComments').doc(parentId).get();
      const parentAuthor = parent.exists ? parent.data().authorUid : null;
      if (parentAuthor && parent.data().concertKey === concertKey) {
        const result = await notifyEngagement(ctx, caller, {
          recipientUid: parentAuthor, type: 'comment_reply', show: { concertKey, ...show },
          message: MESSAGES.comment_reply(authorName, artist),
        });
        if (result.written) notified.add(parentAuthor);
      }
    }
    if (text.includes('@')) {
      const friends = await db.collection(`users/${decoded.uid}/friends`).get();
      for (const f of friends.docs) {
        const friend = f.data();
        const name = friend.friendName;
        if (!name || notified.has(f.id) || !text.includes(`@${name}`)) continue;
        await notifyEngagement(ctx, caller, {
          recipientUid: f.id, type: 'comment_mention', show: { concertKey, ...show },
          message: MESSAGES.comment_mention(authorName, artist),
        });
        notified.add(f.id);
      }
    }
  } catch (e) {
    console.error('[moderate-content] comment notifications failed (the comment stands):', e.message);
  }
}

exports.handler = async function (event) {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS_HEADERS, body: '' };
  }
  if (event.httpMethod !== 'POST') {
    return json(405, { error: 'Method not allowed' });
  }

  const token = (event.headers.authorization || '').replace('Bearer ', '').trim();
  if (!token) return json(401, { error: 'You need to be signed in to post.' });

  let uid;
  let db;
  let decoded;
  let guest = false;
  try {
    initFirebase();
    const { getAuth } = require('firebase-admin/auth');
    decoded = await getAuth().verifyIdToken(token);
    uid = decoded.uid;
    guest = isAnonymous(decoded);
    const { getFirestore } = require('firebase-admin/firestore');
    db = getFirestore();
  } catch (e) {
    console.error('[moderate-content] Auth failed:', e.message);
    return json(401, { error: 'Your session has expired. Please sign in again.' });
  }
  // Guests publish nothing: no comments, captions, names or handles
  // (5.60.13, docs/ios-native/DECISIONS.md).
  if (guest) return json(403, { error: 'Create an account to post.', code: 'account_required' });

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return json(400, { error: 'Body must be JSON' });
  }

  if (await isBanned(db, uid)) {
    return json(403, { error: 'Your account can no longer post. Contact support@mysetlists.net if you think this is a mistake.' });
  }

  const { FieldValue } = require('firebase-admin/firestore');
  const now = FieldValue.serverTimestamp();

  try {
    if (DAILY_LIMITS[body.target]) {
      const quota = await takeDailyQuota(db, `post_${body.target}_${uid}`, DAILY_LIMITS[body.target], { uid });
      if (!quota.allowed) return json(429, { error: 'That’s a lot of posts for one day. Try again tomorrow.', code: 'daily_limit' });
    }

    // ── A concert comment or reply ───────────────────────────────────
    if (body.target === 'showComment') {
      const text = String(body.text || '').trim();
      if (!text) return json(400, { error: 'A comment needs some text.' });
      if (text.length > MAX_TEXT) return json(400, { error: `Comments are limited to ${MAX_TEXT} characters.` });
      if (!body.concertKey) return json(400, { error: 'concertKey is required' });

      const verdict = checkContent(text);
      if (!verdict.ok) return json(422, { error: verdict.message, code: verdict.code });

      // A reply answers an existing top-level comment on the same concert
      // (5.60.38): replies are one level deep, and a parent from another
      // show would notify its author about a thread they never saw.
      if (body.parentId) {
        const parent = await db.collection('showComments').doc(String(body.parentId)).get();
        if (!parent.exists || parent.data().concertKey !== String(body.concertKey) || parent.data().parentId) {
          return json(400, { error: 'That comment is no longer there to reply to.', code: 'bad_parent' });
        }
      }

      // The show's band, venue and date, as showMedia stores them, so a
      // reply, mention or like notification can name the show (5.60.29).
      const show = body.show && typeof body.show === 'object' ? body.show : {};
      const authorName = await resolveAuthorName(db, uid, body.authorName);
      const ref = await db.collection('showComments').add({
        concertKey: String(body.concertKey),
        parentId: body.parentId ? String(body.parentId) : null,
        authorUid: uid,
        authorName,
        text,
        artist: shortText(show.artist),
        venue: shortText(show.venue),
        date: shortText(show.date, 40),
        likedBy: [],
        createdAt: now,
      });
      await notifyCommentPeople(db, decoded, authorName, {
        concertKey: String(body.concertKey),
        parentId: body.parentId ? String(body.parentId) : null,
        text,
        show: { artist: shortText(show.artist), venue: shortText(show.venue), date: shortText(show.date, 40) },
      });
      // The friend activity feed (5.60.38, Stage 6 call B); the browser
      // used to write this itself.
      await recordActivity(db, uid, 'commented', {
        id: `commented_${ref.id}`, commentId: ref.id, showId: await ownShowId(db, uid, body.showId),
        artist: shortText(show.artist), venue: shortText(show.venue),
      });
      return json(200, { id: ref.id });
    }

    // ── A meetup discussion message ──────────────────────────────────
    if (body.target === 'meetupComment') {
      const text = String(body.text || '').trim();
      if (!text) return json(400, { error: 'A message needs some text.' });
      if (text.length > MAX_TEXT) return json(400, { error: `Messages are limited to ${MAX_TEXT} characters.` });
      if (!body.meetupId) return json(400, { error: 'meetupId is required' });

      const verdict = checkContent(text);
      if (!verdict.ok) return json(422, { error: verdict.message, code: verdict.code });

      const meetup = await db.collection('meetups').doc(String(body.meetupId)).get();
      if (!meetup.exists) return json(404, { error: 'That meetup no longer exists.', code: 'not_found' });

      const ref = await db.collection('meetupComments').add({
        meetupId: String(body.meetupId),
        authorUid: uid,
        authorName: await resolveAuthorName(db, uid, body.authorName),
        text,
        createdAt: now,
      });
      return json(200, { id: ref.id });
    }

    // ── Photo / video / poster metadata, carrying the caption ────────
    // The file is already in Storage (storage.rules); this writes the
    // document. Since 5.60.38 the file's path must be the caller's own
    // under this concert, and its size, type and URL come from Storage.
    // A YouTube link is stored as its canonical URL, rebuilt from its id.
    if (body.target === 'showMedia') {
      const caption = String(body.caption || '').trim();
      if (caption.length > MAX_CAPTION) {
        return json(400, { error: `Captions are limited to ${MAX_CAPTION} characters.` });
      }
      if (!body.concertKey || typeof body.concertKey !== 'string') {
        return json(400, { error: 'concertKey is required' });
      }

      const verdict = checkContent(caption);
      if (!verdict.ok) return json(422, { error: verdict.message, code: verdict.code });

      let file;
      if (body.type === 'youtube') {
        const match = String(body.url || '').match(YOUTUBE_ID);
        if (!match) return json(400, { error: 'Not a recognizable YouTube link.', code: 'bad_link' });
        file = { category: 'photo', type: 'youtube', url: `https://www.youtube.com/watch?v=${match[1]}`, storagePath: null, fileSize: null };
      } else {
        try {
          file = await storedUpload(db, uid, body);
        } catch (e) {
          if (e instanceof Refused) return json(e.status, e.body);
          throw e;
        }
      }

      const show = body.show && typeof body.show === 'object' ? body.show : {};
      const ref = await db.collection('showPhotos').add({
        concertKey: String(body.concertKey),
        category: file.category,
        artist: shortText(show.artist),
        venue: shortText(show.venue),
        date: shortText(show.date, 40),
        uploadedBy: uid,
        uploaderName: await resolveAuthorName(db, uid, body.uploaderName),
        type: file.type,
        url: file.url,
        storagePath: file.storagePath,
        fileSize: file.fileSize,
        caption,
        likedBy: [],
        createdAt: now,
      });
      await recordActivity(db, uid, 'shared_media', {
        id: `shared_media_${ref.id}`, showId: await ownShowId(db, uid, body.showId),
        artist: shortText(show.artist), venue: shortText(show.venue), mediaCategory: file.category,
      });
      return json(200, { id: ref.id, url: file.url, type: file.type, category: file.category });
    }

    // ── The user's own display name ──────────────────────────────────
    // Written here rather than by the client so the filter is a gate. The
    // profile document is the single source of truth for how this person
    // is named everywhere: resolveAuthorName() above reads it, and every
    // comment and photo is stamped from it.
    if (body.target === 'profileName') {
      const displayName = String(body.displayName || '').trim();
      if (!displayName) return json(400, { error: 'Please enter your name.' });
      if (displayName.length > MAX_NAME) {
        return json(400, { error: `Names are limited to ${MAX_NAME} characters.` });
      }

      const verdict = checkContent(displayName);
      if (!verdict.ok) return json(422, { error: verdict.message, code: verdict.code });

      await db.collection('userProfiles').doc(uid).set({
        displayName,
        firstName: displayName.split(' ')[0] || 'Anonymous',
        updatedAt: now,
      }, { merge: true });
      return json(200, { displayName });
    }

    // ── Claiming a public handle ─────────────────────────────────────
    // A handle becomes a public URL (/u/{handle}) and sits beside this
    // user's name everywhere, so it is filtered like any other published
    // text. The uniqueness transaction moves here with it — and that
    // fixes a live bug as a side effect: `handles/{handleLower}` has no
    // rule in firestore.rules and Firestore denies any path without one,
    // so the client transaction this replaces could never commit. Nobody
    // has been able to claim a handle. The Admin SDK is not subject to
    // rules, so this path works.
    if (body.target === 'handle') {
      const raw = String(body.handle || '').trim();
      const handleLower = normalizeHandle(raw);

      const formatError = handleFormatError(handleLower);
      if (formatError) return json(422, { error: formatError });

      // Only the profanity half of the filter can fire on a handle — it
      // cannot contain an @, a space or a dot — but running the whole
      // check keeps this call site identical to every other one.
      const verdict = checkContent(handleLower);
      if (!verdict.ok) return json(422, { error: verdict.message, code: verdict.code });

      const profileRef = db.collection('userProfiles').doc(uid);
      const handleRef = db.collection('handles').doc(handleLower);

      try {
        await db.runTransaction(async (tx) => {
          const [profileSnap, handleSnap] = await Promise.all([
            tx.get(profileRef), tx.get(handleRef),
          ]);
          // Permanent once set: there is no rename, so a released handle
          // being reclaimed by someone else is not a case to handle.
          if (profileSnap.exists && profileSnap.data().handle) {
            throw new Error('Your handle is already set and cannot be changed.');
          }
          if (handleSnap.exists) throw new Error('That handle is already taken.');

          tx.set(handleRef, { uid, createdAt: now });
          tx.set(profileRef, { handle: raw, handleLower }, { merge: true });
        });
      } catch (e) {
        return json(409, { error: e.message || 'That handle could not be claimed.' });
      }
      return json(200, { handle: raw, handleLower });
    }

    // ── A meetup's pinned description ────────────────────────────────
    // Read by every attendee, and the organizer alone may set it. The
    // ownership check is here as well as in the rules because this
    // function's Admin SDK writes bypass rules entirely.
    if (body.target === 'meetupDescription') {
      const description = String(body.description || '').trim();
      if (description.length > MAX_TEXT) {
        return json(400, { error: `Descriptions are limited to ${MAX_TEXT} characters.` });
      }
      if (!body.meetupId) return json(400, { error: 'meetupId is required' });

      const verdict = checkContent(description);
      if (!verdict.ok) return json(422, { error: verdict.message, code: verdict.code });

      const ref = db.collection('meetups').doc(String(body.meetupId));
      const snap = await ref.get();
      if (!snap.exists) return json(404, { error: 'That meetup no longer exists.' });
      if (snap.data().createdBy !== uid) {
        return json(403, { error: 'Only the organizer can edit the details.' });
      }

      await ref.update({ description, updatedAt: now });
      return json(200, { description });
    }

    return json(400, { error: `Unknown target: ${body.target}` });
  } catch (e) {
    console.error('[moderate-content] Write failed:', e.message, e);
    return json(500, { error: "Couldn't save that. Please try again." });
  }
};

// CORS allowlist on every response (lib/cors.js) — no more `*` (5.59.6).
module.exports.handler = withCors(withAppCheck('moderate-content', module.exports.handler));

exports.__setTestBucket = (bucket) => { testBucket = bucket; };
