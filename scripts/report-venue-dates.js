#!/usr/bin/env node
/**
 * report-venue-dates — how much the venue dates check covers
 * (netlify/functions/lib/venueDates.js, 5.60.84). Read-only; prints counts
 * only, never whose list a venue is on. It asks Ticketmaster nothing: run it
 * after the daily job has.
 *
 *   node scripts/report-venue-dates.js                everyone's venues together
 *   node scripts/report-venue-dates.js --uid <uid>    also that person's own list, by name
 *
 * Reads FIREBASE_PRIVATE_KEY, FIREBASE_CLIENT_EMAIL and FIREBASE_PROJECT_ID
 * from .env / .env.local or the environment, as count-capacitor-guests.js does.
 *
 *   venues      distinct venues on somebody's list
 *   ok, unlisted, stale, pending   as venue-dates answers
 *   callsADay   Ticketmaster calls these add on a usual day: one for each
 *               building it lists (a venue with over 200 shows takes more),
 *               plus the monthly and weekly lookups spread out
 */

const path = require('path');
const fs = require('fs');
const { VENUE_DATES, listedVenues, statusOf } = require('../netlify/functions/lib/venueDates');

/** `bucket` and `saved` are snapshots' docs: { id, data() }. */
function report(bucket, saved, { uid = null, now = Date.now() } = {}) {
  const docs = new Map(saved.map((d) => [d.id, d.data()]));
  const byUser = new Map();
  bucket.forEach((d) => { const u = d.data().userId; if (u) byUser.set(u, [...(byUser.get(u) || []), d]); });
  const venues = new Map();
  byUser.forEach((list) => listedVenues(list).forEach(({ venue }) => venues.set(venue.id, venue)));

  const out = { venues: venues.size, ok: 0, unlisted: 0, stale: 0, pending: 0, callsADay: 0 };
  const buildings = new Set();
  let lookups = 0;
  venues.forEach((venue, id) => {
    const doc = docs.get(id);
    out[statusOf(doc, now)]++;
    if (doc?.tmVenueIds?.length) { buildings.add(doc.tmVenueIds.join(',')); lookups += 1 / 30; } else if (venue.city) lookups += 1 / 7;
  });
  out.callsADay = Math.ceil(buildings.size + lookups);
  if (uid) {
    out.mine = listedVenues(byUser.get(uid) || []).map(({ venue }) => {
      const doc = docs.get(venue.id);
      return { name: venue.name, status: statusOf(doc, now), reason: doc?.reason || null, shows: doc?.dates?.length || 0 };
    });
  }
  return out;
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

async function main() {
  loadDotEnv();
  const { initializeApp, cert } = require('firebase-admin/app');
  const { getFirestore } = require('firebase-admin/firestore');
  const { FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY } = process.env;
  if (!FIREBASE_PROJECT_ID || !FIREBASE_CLIENT_EMAIL || !FIREBASE_PRIVATE_KEY) {
    console.error('Needs FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY (.env.local).');
    process.exit(1);
  }
  initializeApp({ credential: cert({ projectId: FIREBASE_PROJECT_ID, clientEmail: FIREBASE_CLIENT_EMAIL, privateKey: FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n') }) });
  const db = getFirestore();
  const at = process.argv.indexOf('--uid');
  const [bucket, saved] = await Promise.all([db.collection('bucketListVenues').get(), db.collection(VENUE_DATES).get()]);
  console.log(JSON.stringify(report(bucket.docs, saved.docs, { uid: at > 0 ? process.argv[at + 1] : null }), null, 2));
}

if (require.main === module) {
  main().catch((err) => { console.error('report-venue-dates failed:', err.message); process.exit(1); });
}

module.exports = { report };
