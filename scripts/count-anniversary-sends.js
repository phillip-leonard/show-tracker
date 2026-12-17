#!/usr/bin/env node
/**
 * count-anniversary-sends — how often the per-show anniversary job (before
 * 5.60.71) told someone more than once on one day, and how often a
 * festival day did it. Read-only; prints counts only, never an id, a name
 * or any text from a document.
 *
 *   node scripts/count-anniversary-sends.js            the last 30 days
 *   node scripts/count-anniversary-sends.js --days 7
 *
 * Reads FIREBASE_PRIVATE_KEY, FIREBASE_CLIENT_EMAIL and FIREBASE_PROJECT_ID
 * from .env / .env.local or the environment, as count-festival-records.js
 * does.
 *
 * Each old send left one notifications/{anniversary_…} document (type
 * 'anniversary'), dated by createdAt (UTC day). A send counts as a
 * festival day when its show has a festivalId shared by at least one other
 * show of the same user.
 *
 *   today                  sends, and users with more than one, on today's UTC date
 *   window.sends           sends in the window
 *   window.userDays        (user, day) pairs that got anything
 *   window.multiSendDays   pairs that got two or more (each pair is one
 *                          email and one push too many per extra send)
 *   window.extraSends      sends beyond the first on those days
 *   window.usersAffected   users with at least one such day
 *   window.festivalSends   sends whose show was part of a multi-show festival
 *   window.festivalLaterDaySends   of those, sends not on the festival's
 *                          earliest attended day: what 5.60.71 stops
 */

const path = require('path');
const fs = require('fs');

(function loadDotEnv() {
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
}());

const { toIsoDate } = require('../lib/showDate');

function argDays() {
  const i = process.argv.indexOf('--days');
  const n = i === -1 ? 30 : Number(process.argv[i + 1]);
  return Number.isInteger(n) && n > 0 ? n : 30;
}

function dayOf(ts) {
  const d = ts && typeof ts.toDate === 'function' ? ts.toDate() : ts instanceof Date ? ts : null;
  return d ? d.toISOString().slice(0, 10) : '';
}

async function main() {
  const { getApps, initializeApp, cert } = require('firebase-admin/app');
  const { getFirestore } = require('firebase-admin/firestore');
  if (!getApps().length) {
    const privateKey = (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n');
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const projectId = process.env.FIREBASE_PROJECT_ID;
    if (!privateKey || !clientEmail || !projectId) {
      console.error('FIREBASE_PRIVATE_KEY, FIREBASE_CLIENT_EMAIL and FIREBASE_PROJECT_ID must be set (in .env or the environment).');
      process.exit(1);
    }
    initializeApp({ credential: cert({ privateKey, clientEmail, projectId }), projectId });
  }
  const db = getFirestore();

  const days = argDays();
  const today = new Date().toISOString().slice(0, 10);
  const since = new Date(Date.now() - days * 86400000).toISOString().slice(0, 10);

  const snap = await db.collection('notifications').where('type', '==', 'anniversary').get();
  const sends = snap.docs
    .map((d) => ({ uid: d.data().uid, showId: d.data().showId, day: dayOf(d.data().createdAt) }))
    .filter((s) => s.uid && s.day && s.day >= since);

  // Each affected user's shows, once: festivalId and date per show.
  const showsByUid = new Map();
  for (const uid of new Set(sends.map((s) => s.uid))) {
    const shows = (await db.collection(`users/${uid}/shows`).get()).docs
      .map((d) => ({ id: d.id, festivalId: d.data().festivalId || null, iso: toIsoDate(d.data().date) }));
    showsByUid.set(uid, shows);
  }
  const festivalInfo = (uid, showId) => {
    const shows = showsByUid.get(uid) || [];
    const me = shows.find((s) => s.id === showId);
    if (!me || !me.festivalId) return null;
    const group = shows.filter((s) => s.festivalId === me.festivalId && s.iso);
    if (group.length < 2) return null;
    const earliest = group.map((s) => s.iso).sort()[0];
    return { later: me.iso !== earliest };
  };

  const perUserDay = new Map();
  let festivalSends = 0;
  let festivalLaterDaySends = 0;
  for (const s of sends) {
    const key = `${s.uid}|${s.day}`;
    perUserDay.set(key, (perUserDay.get(key) || 0) + 1);
    const f = festivalInfo(s.uid, s.showId);
    if (f) {
      festivalSends++;
      if (f.later) festivalLaterDaySends++;
    }
  }
  const multi = [...perUserDay.entries()].filter(([, n]) => n > 1);
  const todays = [...perUserDay.entries()].filter(([k]) => k.endsWith(`|${today}`));

  console.log(JSON.stringify({
    today: {
      date: today,
      sends: todays.reduce((n, [, c]) => n + c, 0),
      usersWithMoreThanOne: todays.filter(([, c]) => c > 1).length,
    },
    window: {
      days,
      since,
      sends: sends.length,
      userDays: perUserDay.size,
      multiSendDays: multi.length,
      extraSends: multi.reduce((n, [, c]) => n + c - 1, 0),
      usersAffected: new Set(multi.map(([k]) => k.split('|')[0])).size,
      festivalSends,
      festivalLaterDaySends,
    },
  }, null, 2));
}

main().catch((err) => { console.error(err.message); process.exit(1); });
