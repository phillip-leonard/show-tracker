// netlify/functions/morning-after.js
//
// Hourly scheduled function (netlify.toml): one push the morning after a
// show (5.60.73). What it sends, to whom and when are lib/morningAfter.js
// and lib/morningAfterAlerts.js; this file only connects them to Firestore,
// Resend, FCM and the setlist sources.
//
// OFF UNTIL MORNING_AFTER_ENABLED=true in Netlify. Without it a run plans
// everything and logs the counts, and writes and sends nothing.

const { getDb } = require('./lib/firebaseAdmin');
const { sendNotificationEmail } = require('./lib/outgoingEmail');
const { loadPushTokens, fcmMessage } = require('./lib/pushDelivery');
const { setlistDeps } = require('./lib/setlistOpsHandler');
const { runMorningAfter } = require('./lib/morningAfterAlerts');

exports.handler = async function () {
  const db = getDb();
  const live = process.env.MORNING_AFTER_ENABLED === 'true';
  const [profileSnap, zoneSnap] = await Promise.all([
    db.collection('userProfiles').get(),
    db.collection('alertSettings').get(),
  ]);
  const profiles = new Map(profileSnap.docs.map((d) => [d.id, d.data()]));
  const timeZones = new Map();
  zoneSnap.docs.forEach((d) => {
    const tz = d.data()?.timezone;
    if (typeof tz === 'string' && tz) timeZones.set(d.id, tz);
  });

  const totals = await runMorningAfter({
    db,
    profiles,
    timeZones,
    loadTokens: (forUsers) => loadPushTokens(db, forUsers),
    deps: setlistDeps(),
    createdAt: require('firebase-admin/firestore').FieldValue.serverTimestamp(),
    sendEmail: (msg) => sendNotificationEmail({ db, ...msg }),
    sendPush: (token, msg) => require('firebase-admin/messaging').getMessaging().send(fcmMessage(token, msg)),
    live,
  });
  console.log(`[morning-after] ${live ? 'run finished' : 'dry run (MORNING_AFTER_ENABLED is not true)'}`, JSON.stringify(totals));
  return { statusCode: 200, body: JSON.stringify({ live, ...totals }) };
};
