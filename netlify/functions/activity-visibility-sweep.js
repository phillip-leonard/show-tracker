// netlify/functions/activity-visibility-sweep.js
//
// Scheduled function (netlify.toml, hourly, 5.60.44): the safety net behind
// friends.js `shareActivity`. Anyone with "Show my activity to friends" off
// has their entries moved out of userActivity, where Capacitor 3.13.53 and
// earlier read them directly; anyone who turned it back on from a build that
// doesn't call the server gets them back (lib/activityLog.js). Logs counts
// only.

const { getDb } = require('./lib/firebaseAdmin');
const { sweepActivityVisibility } = require('./lib/activityLog');

exports.handler = async function () {
  try {
    const counts = await sweepActivityVisibility(getDb());
    console.log('[activity-visibility-sweep]', JSON.stringify(counts));
    return { statusCode: 200, body: JSON.stringify(counts) };
  } catch (e) {
    console.error('[activity-visibility-sweep] failed:', e.message);
    return { statusCode: 500, body: JSON.stringify({ error: 'sweep failed' }) };
  }
};
