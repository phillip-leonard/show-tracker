/**
 * Controls that did nothing when pressed (5.60.87). Each was wired to an
 * empty handler, to a modal its page didn't render, or to a query parameter
 * its page didn't read, none of which a build or lint catches.
 *
 * Run with:
 *   node --experimental-loader ./lib/__tests__/alias-loader.mjs lib/__tests__/deadControls.test.js
 */

import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { artistShowsHref } from '../showRouting.js';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');

function sources(dir, out = []) {
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) sources(file, out);
    else if (/\.jsx?$/.test(entry.name)) out.push(file);
  }
  return out;
}
const FILES = [...sources('app'), ...sources('components')];

let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failed++;
    console.log(`  ✗ ${name}\n    ${e.message}`);
  }
}

test('no control has an empty handler', () => {
  const empty = /\bon[A-Z]\w*=\{\s*\(\)\s*=>\s*\{\s*\}\s*\}/;
  const allowed = [
    'app/profile/page.jsx', // onProfileUpdate: a callback after saving, not a control
    'components/AdminView.jsx', // the admin's read-only view of a user's show
  ].map((f) => path.normalize(f));
  assert.deepStrictEqual(FILES.filter((f) => empty.test(strip(read(f))) && !allowed.includes(f)), []);
});

test('"Add friend" reaches FriendsView, which opens Find Friends', () => {
  assert.match(read('app/friends/page.jsx'), /findFriendsPress=\{findFriendsPress\}/);
  assert.match(read('components/FriendsView.jsx'), /if \(!findFriendsPress\) return;\s*setActiveTab\('find'\)/);
});

test('a friend card offers Remove, confirmed before removeFriend runs', () => {
  const view = read('components/FriendsView.jsx');
  assert.match(view, /onRemove=\{\(\) => setRemoveConfirm\(/);
  assert.match(view, /await onRemoveFriend\(removeConfirm\.uid\)/);
  assert.match(read('context/AppContext.jsx'), /callFriends\('remove', \{ friendUid \}\)/);
  assert.doesNotMatch(read('components/friends/FriendCard.jsx'), /Message/);
});

test('the tagFriendsShow picker is rendered once, by the app shell', () => {
  const renders = FILES.filter((f) => /show=\{tagFriendsShow\}/.test(read(f)));
  assert.deepStrictEqual(renders, [path.join('app', 'AppProviderWrapper.jsx')]);
});

test('nothing links to /stats?artist=, which Stats does not read', () => {
  assert.deepStrictEqual(FILES.filter((f) => /\/stats\/?\?artist=/.test(read(f))), []);
});

test('the artist link is the /shows/ filter, name encoded', () => {
  assert.strictEqual(artistShowsHref('Simon & Garfunkel'), '/shows/?artist=Simon%20%26%20Garfunkel');
  assert.match(read('components/shows/ShowDetailView.jsx'), /href=\{artistShowsHref\(show\.artist\)\}/);
});

test('My Shows reads ?artist= when it arrives without a remount', () => {
  assert.match(read('app/shows/page.jsx'), /\}, \[artistParam, venueParam, yearParam\]\);/);
});

if (failed) process.exit(1);
