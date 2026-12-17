// netlify/functions/anniversary-notifications.js
//
// Daily scheduled function: for each user with shows on today's month and
// day in an earlier year (their local day, 5.60.71), one inbox entry per
// item and at most one email and one push for the whole day, respecting
// userProfiles/{uid}.notificationPrefs.anniversaries (default: enabled,
// both push and email). What it sends, the festival rule, and why nobody
// is told twice, are in lib/anniversaryAlerts.js and lib/anniversaryDigest.js;
// this file only connects them to Firestore, Resend and FCM (every
// device: lib/pushDelivery.js).
//
// No cron/scheduled-job infrastructure existed in this repo before this —
// see components/ReleaseNotesView.jsx's v5.16.0 note re: digest emails
// needing "a scheduled job that doesn't exist yet". This is that job,
// registered as a Netlify Scheduled Function via the `schedule` setting in
// netlify.toml (this repo's functions use the classic exports.handler
// style, not the v2 `export default` style that takes an inline
// `export const config = { schedule }`).
//
// Scale note: does a single collectionGroup('shows').get() across every
// user rather than an indexed per-day query, since this app is small
// (landing page copy: "14+ fans tracking their shows"). Revisit with a
// stored `monthDay` field + collectionGroup query filtered on it if the
// user base grows enough that a full daily scan gets expensive.

const { sendNotificationEmail } = require('./lib/outgoingEmail');
const { planDigests, deliverDigests, readFestivals } = require('./lib/anniversaryAlerts');
const { loadPushTokens, fcmMessage } = require('./lib/pushDelivery');

function initFirebase() {
  const { getApps, initializeApp, cert } = require('firebase-admin/app');
  if (getApps().length > 0) return;
  const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!privateKey || !clientEmail || !projectId) throw new Error('Firebase env vars not configured');
  initializeApp({ credential: cert({ privateKey, clientEmail, projectId }), projectId });
}

/** uid → time zone, from the on-sale alert settings: the only zone a user stores. */
async function loadTimeZones(db) {
  const zones = new Map();
  const snap = await db.collection('alertSettings').get();
  snap.forEach((d) => {
    const tz = d.data()?.timezone;
    if (typeof tz === 'string' && tz) zones.set(d.id, tz);
  });
  return zones;
}

/** attendance id → the joined festival, for the festivals on one user's list today. */
exports.handler = async function () {
  initFirebase();
  const { getFirestore, FieldValue } = require('firebase-admin/firestore');
  const db = getFirestore();
  const now = new Date();

  const showsSnap = await db.collectionGroup('shows').get();
  const shows = [];
  showsSnap.forEach((docSnap) => {
    // users/{uid}/shows only; other collections named "shows" aren't a user's.
    const owner = docSnap.ref.parent.parent;
    if (owner && owner.parent?.id === 'users') shows.push({ uid: owner.id, showId: docSnap.id, show: docSnap.data() });
  });

  const plans = await planDigests({
    shows,
    timeZones: await loadTimeZones(db),
    now,
    readFestivals: (uid, ids) => readFestivals(db, uid, ids),
  });
  if (plans.length === 0) {
    return { statusCode: 200, body: JSON.stringify({ users: 0 }) };
  }

  const profiles = new Map();
  await Promise.all(plans.map(async ({ uid }) => {
    const snap = await db.collection('userProfiles').doc(uid).get();
    profiles.set(uid, snap.exists ? snap.data() : {});
  }));

  const totals = await deliverDigests({
    db,
    plans,
    profiles,
    tokens: await loadPushTokens(db, profiles),
    createdAt: FieldValue.serverTimestamp(),
    now,
    // Opt-out check, signed unsubscribe footer and List-Unsubscribe headers
    // all live in lib/outgoingEmail.js, shared with every other send path.
    sendEmail: (msg) => sendNotificationEmail({ db, ...msg }),
    sendPush: (token, msg) => require('firebase-admin/messaging').getMessaging().send(fcmMessage(token, msg)),
  });
  const items = plans.reduce((n, p) => n + p.items.length, 0);
  console.log('[anniversary] run finished', JSON.stringify({ planned: plans.length, items, ...totals }));

  return { statusCode: 200, body: JSON.stringify({ planned: plans.length, items, ...totals }) };
};
