/**
 * Profile photo uploads (5.60.55): one file per account at
 * profilePhotos/{uid}/avatar.jpg, written only by that account (storage.rules)
 * and removed when the account is deleted (userDataPurge.js).
 *
 *   node tests/security/profilePhoto.test.js
 */

const { test, run } = require('../email/harness');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { profilePhotoPath, PROFILE_PHOTO_MAX_BYTES } = require('../../lib/profilePhotoPath');
const { purgeUserData } = require('../../netlify/functions/lib/userDataPurge');

const ROOT = path.join(__dirname, '..', '..');

test('the path is the account’s own avatar, and nothing else', () => {
  assert.strictEqual(profilePhotoPath('abcDEF123_-'), 'profilePhotos/abcDEF123_-/avatar.jpg');
  for (const bad of ['', null, undefined, '../x', 'a/b', 'a b', 'x'.repeat(129), 42]) {
    assert.strictEqual(profilePhotoPath(bad), null, String(bad));
  }
});

test('storage.rules: owner-only write of avatar.jpg, an image under the same cap, accounts only', () => {
  const rules = fs.readFileSync(path.join(ROOT, 'storage.rules'), 'utf8');
  const block = rules.slice(rules.indexOf('match /profilePhotos/{uid}/{fileName}'));
  const body = block.slice(0, block.indexOf('\n    }\n'));
  assert.ok(body.includes('allow write: if isAccount()'), 'guests must not upload');
  assert.ok(body.includes('request.auth.uid == uid'), 'own path only');
  assert.ok(body.includes("fileName == 'avatar.jpg'"), 'one file per account');
  assert.ok(body.includes("contentType.matches('image/.*')"), 'images only');
  assert.ok(body.includes(`request.resource.size < ${PROFILE_PHOTO_MAX_BYTES / (1024 * 1024)} * 1024 * 1024`), 'same cap as lib/profilePhotoPath.js');
});

// A Firestore stand-in with nothing in it: every query is empty, every
// write succeeds. The purge then has only the avatar to remove.
function emptyDb() {
  const snapshot = { docs: [], empty: true, size: 0, forEach() {}, exists: false, data: () => undefined };
  const node = new Proxy(function () {}, {
    get(_t, prop) {
      if (prop === 'then') return undefined;
      if (prop === 'get') return async () => snapshot;
      if (prop === 'listCollections') return async () => [];
      if (prop === 'commit' || prop === 'delete' || prop === 'set' || prop === 'update') return async () => {};
      if (prop === 'runTransaction') return async (fn) => fn(node);
      if (prop === 'docs') return [];
      if (prop === 'path' || prop === 'id') return 'x';
      return node;
    },
    apply() { return node; },
  });
  return node;
}

test('deleting the account deletes its profile photo', async () => {
  const deleted = [];
  const bucket = { file: (p) => ({ delete: async () => { deleted.push(p); } }) };
  const report = await purgeUserData({ db: emptyDb(), auth: null, bucket }, 'uidA1', { deleteAuthUser: false });
  assert.ok(deleted.includes('profilePhotos/uidA1/avatar.jpg'), `deleted: ${JSON.stringify(deleted)}; errors: ${report.errors.slice(0, 3)}`);
});

test('a missing profile photo doesn’t fail the deletion', async () => {
  const bucket = { file: () => ({ delete: async () => { const e = new Error('No such object'); e.code = 404; throw e; } }) };
  const report = await purgeUserData({ db: emptyDb(), auth: null, bucket }, 'uidA1', { deleteAuthUser: false });
  assert.strictEqual(report.storage.failed, 0);
  assert.ok(!report.errors.some((e) => e.startsWith('storage ')));
});

test('the website uploads through the shared path, not a path of its own', () => {
  const src = fs.readFileSync(path.join(ROOT, 'lib', 'profilePhoto.js'), 'utf8');
  assert.ok(src.includes("from '@/lib/profilePhotoPath'"));
  assert.ok(src.includes('profilePhotoPath(uid)'));
  assert.ok(!/profilePhotos\//.test(src.replace(/^\s*\*.*$/gm, '')), 'no hard-coded path outside the comments');
});

run('profile photo');
