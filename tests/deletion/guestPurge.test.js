#!/usr/bin/env node
'use strict';

/**
 * A guest past the window is fully cleaned up by the daily purge, against
 * the Firestore emulator (5.60.66): their shows, upcoming shows, follows
 * (the profile), push token and alert settings go, their feedback stays with
 * the link removed, the Auth user is deleted, and nobody else is touched.
 *
 *   npm run test:deletion   (starts the emulator)
 */

const assert = require('assert');
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');
const { purgeGuests } = require(path.join(ROOT, 'netlify/functions/lib/guestPurge.js'));
const { TOMBSTONE_UID } = require(path.join(ROOT, 'netlify/functions/lib/userDataPurge.js'));

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  console.error('FIRESTORE_EMULATOR_HOST is not set. Run this through `npm run test:deletion`.');
  process.exit(1);
}

const { initializeApp, getApps } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
if (!getApps().length) initializeApp({ projectId: process.env.GCLOUD_PROJECT || 'demo-deletion' });
const db = getFirestore();

const GUEST = 'uid_stale_guest';
const ACCOUNT = 'uid_real_account';
const DAY = 24 * 60 * 60 * 1000;
const old = new Date(Date.now() - 45 * DAY).toUTCString();

function fakeAuth() {
  const users = new Map([
    [GUEST, { uid: GUEST, disabled: false, providerData: [], metadata: { creationTime: old, lastSignInTime: old, lastRefreshTime: old } }],
    [ACCOUNT, { uid: ACCOUNT, disabled: false, providerData: [{ providerId: 'apple.com' }], metadata: { creationTime: old, lastSignInTime: old, lastRefreshTime: old } }],
  ]);
  return {
    users,
    async listUsers() { return { users: [...users.values()] }; },
    async getUser(uid) {
      if (!users.has(uid)) { const e = new Error('There is no user record'); e.code = 'auth/user-not-found'; throw e; }
      return users.get(uid);
    },
    async updateUser(uid, patch) { users.set(uid, { ...users.get(uid), ...patch }); },
    async deleteUser(uid) { users.delete(uid); },
  };
}

async function seed(uid) {
  await db.doc(`users/${uid}/shows/s1`).set({ artist: 'Phish', date: '2026-07-04' });
  await db.doc(`users/${uid}/upcomingShows/u1`).set({ artist: 'Goose' });
  await db.doc(`userProfiles/${uid}`).set({ favoriteArtists: ['Phish', 'Goose'] });
  await db.doc(`pushTokens/token_${uid}`).set({ userId: uid, platform: 'ios' });
  await db.doc(`alertSettings/${uid}`).set({ uid, alertRadiusMiles: 50 });
  await db.doc(`wishlists/${uid}_phish`).set({ userId: uid });
  await db.doc(`feedback/fb_${uid}`).set({ submitterUid: uid, message: 'Love the setlists', category: 'praise' });
}

(async () => {
  await seed(GUEST);
  await seed(ACCOUNT);
  const auth = fakeAuth();

  const dry = await purgeGuests({ db, auth, bucket: null, log: () => {} }, { apply: false });
  assert.strictEqual(dry.wouldDelete, 1);
  assert.ok((await db.doc(`users/${GUEST}/shows/s1`).get()).exists, 'a dry run deletes nothing');

  const run = await purgeGuests({ db, auth, bucket: null, log: (l) => console.log(l) }, { apply: true });
  assert.deepStrictEqual(run.uids, [GUEST]);
  assert.strictEqual(run.deleted, 1);
  assert.strictEqual(run.failed, 0);

  const gone = [
    `users/${GUEST}/shows/s1`, `users/${GUEST}/upcomingShows/u1`, `userProfiles/${GUEST}`,
    `pushTokens/token_${GUEST}`, `alertSettings/${GUEST}`, `wishlists/${GUEST}_phish`,
  ];
  for (const p of gone) assert.ok(!(await db.doc(p).get()).exists, `${p} should be gone`);
  assert.ok(!auth.users.has(GUEST), 'the Auth user is deleted');

  const fb = (await db.doc(`feedback/fb_${GUEST}`).get()).data();
  assert.ok(fb, 'the guest\'s feedback is kept');
  assert.strictEqual(fb.submitterUid, TOMBSTONE_UID, 'without the link to the guest');
  assert.strictEqual(fb.message, 'Love the setlists');

  for (const p of [`users/${ACCOUNT}/shows/s1`, `userProfiles/${ACCOUNT}`, `pushTokens/token_${ACCOUNT}`]) {
    assert.ok((await db.doc(p).get()).exists, `${p} (a real account) is untouched`);
  }
  assert.strictEqual((await db.doc(`feedback/fb_${ACCOUNT}`).get()).data().submitterUid, ACCOUNT);
  assert.ok(auth.users.has(ACCOUNT));

  console.log('\nguest purge (emulator): all checks passed.');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
