#!/usr/bin/env node
/**
 * purge-guests — the one-time cleanup of guest accounts already past the
 * window, with the same rules and the same purge as the daily job
 * (netlify/functions/lib/guestPurge.js; 5.60.66).
 *
 *   node scripts/purge-guests.js                 dry run: counts, and the list
 *                                                it would delete (uid, created,
 *                                                last active); deletes nothing
 *   node scripts/purge-guests.js --apply         delete them
 *   node scripts/purge-guests.js --limit 500     accounts this run (default 200)
 *   node scripts/purge-guests.js --days 45       a longer window (never shorter
 *                                                than 30 without changing the code)
 *
 * A guest is an anonymous account with nothing linked, inactive for 30 days
 * (Auth's last refresh, sign-in or creation). Each account is read again
 * right before it goes, and disabled before the purge, so one that links a
 * credential meanwhile is skipped. Accounts with Google, Apple or a password
 * are never selected.
 *
 * Reads FIREBASE_PRIVATE_KEY, FIREBASE_CLIENT_EMAIL, FIREBASE_PROJECT_ID and
 * FIREBASE_STORAGE_BUCKET from .env / .env.local or the environment.
 */

const path = require('path');
const fs = require('fs');
const { purgeGuests, summaryLine, lastActiveMs, WINDOW_DAYS, DEFAULT_CAP } = require('../netlify/functions/lib/guestPurge');

function parseArgs(argv) {
  const args = { apply: false, limit: DEFAULT_CAP, days: WINDOW_DAYS };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--apply') args.apply = true;
    else if (a === '--limit') args.limit = parseInt(argv[++i], 10);
    else if (a === '--days') args.days = parseInt(argv[++i], 10);
    else if (a === '--help' || a === '-h') args.help = true;
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (!Number.isFinite(args.limit) || args.limit < 1) throw new Error('--limit must be a positive number');
  if (!Number.isFinite(args.days) || args.days < WINDOW_DAYS) throw new Error(`--days must be at least ${WINDOW_DAYS}`);
  return args;
}

function loadDotEnv() {
  for (const name of ['.env', '.env.local']) {
    const file = path.join(__dirname, '..', name);
    if (!fs.existsSync(file)) continue;
    for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
      const m = raw.trim().match(/^([A-Z_][A-Z0-9_]*)=(.*)$/);
      if (!m) continue;
      let value = m[2].trim();
      if (/^(["']).*\1$/.test(value)) value = value.slice(1, -1);
      if (process.env[m[1]] === undefined) process.env[m[1]] = value;
    }
  }
}

const day = (msValue) => (msValue ? new Date(msValue).toISOString().slice(0, 10) : 'unknown');

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(fs.readFileSync(__filename, 'utf8').split('*/')[0]);
    return;
  }
  loadDotEnv();
  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
  if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
    console.error('Needs FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY (.env.local).');
    process.exit(1);
  }
  const { initializeApp, cert } = require('firebase-admin/app');
  const bucketName = process.env.FIREBASE_STORAGE_BUCKET || 'show-tracker-d7a4d.firebasestorage.app';
  initializeApp({
    credential: cert({ projectId: FIREBASE_PROJECT_ID, clientEmail: FIREBASE_CLIENT_EMAIL, privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') }),
    storageBucket: bucketName,
  });
  const { getFirestore } = require('firebase-admin/firestore');
  const { getAuth } = require('firebase-admin/auth');
  const { getStorage } = require('firebase-admin/storage');
  const db = getFirestore();
  const auth = getAuth();

  console.log(`${args.apply ? 'APPLY' : 'Dry run'}: guests inactive ${args.days}+ days, at most ${args.limit} this run.\n`);
  const report = await purgeGuests(
    { db, auth, bucket: getStorage().bucket(), log: (line) => console.log(line) },
    { apply: args.apply, cap: args.limit, windowDays: args.days },
  );

  if (report.uids.length) {
    console.log(`${args.apply ? 'Deleted' : 'Would delete'}:`);
    console.log('  uid                            created     last active');
    for (const uid of report.uids) {
      const u = await auth.getUser(uid).catch(() => null);
      console.log(`  ${uid.padEnd(30)} ${u ? day(new Date(u.metadata.creationTime).getTime()) : '(deleted)'.padEnd(10)}  ${u ? day(lastActiveMs(u)) : ''}`);
    }
    console.log('');
  }
  console.log(summaryLine(report));
  if (args.apply && report.deleted) {
    const { FieldValue } = require('firebase-admin/firestore');
    await db.collection('adminAuditLog').add({
      action: 'guest_purge', deleted: report.deleted, failed: report.failed, skipped: report.skipped,
      windowDays: report.windowDays, targetUids: report.uids, performedBy: 'scripts/purge-guests.js',
      performedAt: FieldValue.serverTimestamp(),
    });
  }
  if (!args.apply && report.wouldDelete) console.log('\nNothing was deleted. Run again with --apply to delete these.');
  if (report.found > report.selected) console.log(`\n${report.found - report.selected} more are due; run again (or raise --limit).`);
}

if (require.main === module) {
  main().catch((err) => { console.error('purge-guests failed:', err.message); process.exit(1); });
}

module.exports = { parseArgs };
