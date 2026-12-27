/**
 * lib/howToUse.js: the website's How to Use page. It is public (App Store
 * Support URL, indexed by Google), so this checks its shape, that every
 * link goes to a page that exists, that a signed-out visitor is only sent
 * to pages they can open, and that it never names what isn't live.
 *
 *   node tests/web/howToUse.test.js
 */
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const { HOW_TO_USE_SECTIONS, HOW_TO_USE_FAQS } = require('../../lib/howToUse');

const APP = path.join(__dirname, '../../app');
const text = (v) => typeof v === 'string' && v.trim().length > 0;
const unique = (list) => new Set(list).size === list.length;
let failures = 0;
function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); } catch (e) { failures++; console.error(`  ✗ ${name}\n    ${e.message}`); }
}

const topics = HOW_TO_USE_SECTIONS.flatMap((s) => s.topics);
const links = [...topics, ...HOW_TO_USE_FAQS].flatMap((t) => t.links || []);
// Pages a visitor without an account or guest mode can open.
const PUBLIC = ['/how-to-use', '/terms', '/privacy', '/cookies', '/compare', '/switch', '/artists', '/artist', '/heard', '/best-concert-tracker-apps-jam-bands'];

console.log('how to use (website)');

test('sections have unique ids, a title and topics', () => {
  assert.ok(HOW_TO_USE_SECTIONS.length >= 5);
  assert.ok(unique(HOW_TO_USE_SECTIONS.map((s) => s.id)), 'section ids are unique');
  for (const s of HOW_TO_USE_SECTIONS) {
    assert.match(s.id, /^[a-z-]+$/, `${s.id} is used as an anchor`);
    assert.ok(text(s.title) && s.topics.length > 0, s.id);
  }
  assert.ok(unique(topics.map((t) => t.title)), 'topic titles are unique');
  for (const t of topics) assert.ok(text(t.title) && text(t.body), t.title);
});

test('questions have an answer and are asked once', () => {
  assert.ok(HOW_TO_USE_FAQS.length > 0 && unique(HOW_TO_USE_FAQS.map((f) => f.q)));
  for (const f of HOW_TO_USE_FAQS) assert.ok(f.q.endsWith('?') && text(f.a), f.q);
});

test('topics stay short', () => {
  for (const t of topics) assert.ok(t.body.length <= 340, `"${t.title}" is ${t.body.length} characters`);
});

test('every internal link goes to a page that exists', () => {
  for (const l of links.filter((x) => x.href.startsWith('/'))) {
    const route = l.href.split(/[?#]/)[0].replace(/\/$/, '');
    const served = ['/artists', '/artist', '/heard'].some((p) => route === p || route.startsWith(`${p}/`)); // built by a function
    assert.ok(served || ['page.jsx', 'page.js'].some((f) => fs.existsSync(path.join(APP, route, f))), `${l.href} has no page`);
  }
});

test('a signed-out visitor is only sent to pages they can open', () => {
  for (const l of links.filter((x) => x.href.startsWith('/') && !x.app)) {
    assert.ok(l.href === '/' || PUBLIC.some((p) => l.href.startsWith(p)), `${l.href} needs app: true, or isn't public`);
  }
});

test('nothing hidden, internal or dated is mentioned', () => {
  const all = [...topics.map((t) => `${t.title} ${t.body}`), ...HOW_TO_USE_FAQS.map((f) => `${f.q} ${f.a}`)].join('\n');
  for (const [pattern, why] of [
    [/\bdiscover\b/i, 'Discover is hidden'],
    [/\badmin\b/i, 'admin tools'],
    [/\b\d+\.\d+\.\d+\b/, 'a version number'],
    [/\b[\d,]+\+? (users|members|people use)\b/i, 'a user count'],
    [/\b(firestore|firebase|netlify)\b/i, 'an internal name'],
    [/\b(rate|rating) (a |the |each |your )?songs?\b/i, 'song ratings, left out of the website guide on purpose'],
    [/\bcoming soon\b/i, 'something that is not live'],
  ]) assert.doesNotMatch(all, pattern, why);
});

if (failures) { console.error(`${failures} failed`); process.exit(1); }
