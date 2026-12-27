'use strict';

/**
 * oldAppUse — is anyone still on the Capacitor app? (5.60.91)
 *
 * The 3.x app sends no version, but every request it makes carries
 * `Origin: capacitor://localhost` (lib/cors.js), which neither the website
 * nor the native app (URLSession, no Origin) sends. So the server can count
 * builds that are already on people's phones, with no app update.
 *
 *   oldAppUse/{uid}   { uid, lastSeenAt }  a signed-in account's latest use
 *   oldAppUse/_any    { lastSeenAt }       the latest request of all, with
 *                     no user: guests, and people who only browse (most
 *                     screens read Firestore directly or call without a token)
 *
 * Called by withAppCheck (lib/appCheck.js), beside the handler. It never
 * fails or holds up a request: errors are swallowed, it gives up after
 * MAX_WAIT_MS, and each server instance writes an account once a day and
 * `_any` once an hour. Server-only (firestore.rules); read by
 * admin-old-app-use; an account's goes with it (lib/userDataPurge.js).
 *
 * An Origin can be forged by a script, so this is for counting only: never
 * a reason to trust or refuse anything.
 */

const { requestOrigin } = require('./cors');
const { getDb, verifyUser, isAnonymous } = require('./firebaseAdmin');

const OLD_APP_ORIGIN = 'capacitor://localhost';
const ANY = '_any';
const MAX_WAIT_MS = 1500;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Deleting an account must not leave (or bring back) a record of it.
const NEVER = new Set(['delete-account', 'delete-user']);

const written = new Map(); // document id → when this instance last wrote it

const isOldApp = (event) => requestOrigin(event) === OLD_APP_ORIGIN;

async function write(db, id, data, now, every) {
  if (now - (written.get(id) || 0) < every) return;
  await db.collection('oldAppUse').doc(id).set({ ...data, lastSeenAt: new Date(now) }, { merge: true });
  written.set(id, now);
}

async function record(event, now) {
  const db = getDb();
  await Promise.all([
    write(db, ANY, {}, now, HOUR),
    verifyUser(event).then((decoded) => (decoded && !isAnonymous(decoded)
      ? write(db, decoded.uid, { uid: decoded.uid }, now, DAY)
      : undefined)),
  ]);
}

/** Notes the request if the old app made it. Never throws. */
async function noteOldApp(event, name, { now = Date.now() } = {}) {
  if (!event || event.httpMethod === 'OPTIONS' || NEVER.has(name) || !isOldApp(event)) return;
  let timer;
  try {
    await Promise.race([
      record(event, now),
      new Promise((resolve) => { timer = setTimeout(resolve, MAX_WAIT_MS); }),
    ]);
  } catch (e) {
    console.warn('[old-app] not noted:', e && e.message);
  } finally {
    clearTimeout(timer);
  }
}

const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : t instanceof Date ? t.getTime() : null);

/** What Admin → App versions shows. `you` is the admin asking. */
async function readOldAppUse(db, you, { now = Date.now() } = {}) {
  const [snap, any] = await Promise.all([
    db.collection('oldAppUse').where('lastSeenAt', '>=', new Date(now - 30 * DAY)).get(),
    db.collection('oldAppUse').doc(ANY).get(),
  ]);
  const accounts = snap.docs.filter((d) => d.id !== ANY).map((d) => ({ uid: d.id, at: ms(d.data().lastSeenAt) }));
  const within = (days) => {
    const list = accounts.filter((a) => a.at >= now - days * DAY);
    return { accounts: list.length, includesYou: list.some((a) => a.uid === you) };
  };
  return { last7: within(7), last30: within(30), lastRequestAt: any.exists ? ms(any.data().lastSeenAt) : null };
}

module.exports = { noteOldApp, readOldAppUse, isOldApp, OLD_APP_ORIGIN, __reset: () => written.clear() };
