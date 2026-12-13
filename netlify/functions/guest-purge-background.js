// netlify/functions/guest-purge-background.js
//
// The daily guest purge (5.60.66): deletes guest accounts (anonymous, nothing
// linked) inactive for 30 days, with everything they made, through the same
// purge as account deletion (lib/guestPurge.js, lib/userDataPurge.js).
//
//   GUEST_PURGE_APPLY=true   delete; anything else is a dry run that logs
//                            what it would delete (the default)
//   GUEST_PURGE_CAP=<n>      accounts a run, 200 by default
//
// Started only by guest-purge.js's one-shot nonce (lib/jobTrigger.js).
// Logs one line of counts per run, plus the uids it deleted (or would).

const { getDb, getAdminAuth } = require('./lib/firebaseAdmin');
const { claimJobTrigger } = require('./lib/jobTrigger');
const { purgeGuests, summaryLine, DEFAULT_CAP } = require('./lib/guestPurge');

// Background functions get 15 minutes; stop starting new accounts at 12.
const BUDGET_MS = 12 * 60 * 1000;

function capFromEnv() {
  const n = parseInt(process.env.GUEST_PURGE_CAP || '', 10);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 1000) : DEFAULT_CAP;
}

exports.handler = async function (event) {
  const db = getDb();
  const trigger = await claimJobTrigger(db, event, 'guest-purge');
  if (!trigger) {
    console.warn('[guest-purge] refused: no valid trigger');
    return { statusCode: 403, body: '' };
  }
  const apply = String(process.env.GUEST_PURGE_APPLY || '').toLowerCase() === 'true';
  let bucket = null;
  try {
    bucket = require('firebase-admin/storage').getStorage().bucket();
  } catch (e) {
    console.warn('[guest-purge] Storage unavailable; guests have no files, continuing:', e.message);
  }
  try {
    const report = await purgeGuests(
      { db, auth: getAdminAuth(), bucket },
      { apply, cap: capFromEnv(), budgetMs: BUDGET_MS },
    );
    console.log(summaryLine(report));
    if (report.uids.length) console.log(`[guest-purge] ${apply ? 'deleted' : 'would delete'}: ${report.uids.join(',')}`);
    if (apply && report.deleted) {
      const { FieldValue } = require('firebase-admin/firestore');
      await db.collection('adminAuditLog').add({
        action: 'guest_purge',
        deleted: report.deleted,
        failed: report.failed,
        skipped: report.skipped,
        windowDays: report.windowDays,
        targetUids: report.uids,
        performedBy: 'guest-purge-background',
        performedAt: FieldValue.serverTimestamp(),
      });
    }
    return { statusCode: 200, body: '' };
  } catch (error) {
    console.error('[guest-purge] failed:', error && error.message);
    return { statusCode: 500, body: '' };
  }
};
