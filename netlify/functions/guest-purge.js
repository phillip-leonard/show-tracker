// netlify/functions/guest-purge.js
//
// Scheduled daily (netlify.toml, 5.60.66). Starts guest-purge-background.js,
// which deletes guest accounts inactive for 30 days (lib/guestPurge.js): a
// scheduled function gets 30 seconds, and a run can purge up to 200 accounts.
// The background function only runs for the one-shot nonce written here
// (lib/jobTrigger.js). "Run now" on this function in the Netlify UI is the
// manual trigger. Dry run unless GUEST_PURGE_APPLY=true.

const { getDb } = require('./lib/firebaseAdmin');
const { startBackgroundJob } = require('./lib/jobTrigger');

exports.handler = async function () {
  try {
    const status = await startBackgroundJob(getDb(), 'guest-purge', 'guest-purge-background');
    console.log(`[guest-purge] background run requested: HTTP ${status}`);
    return { statusCode: 200, body: '' };
  } catch (error) {
    console.error('[guest-purge] could not start:', error && error.message);
    return { statusCode: 500, body: '' };
  }
};
