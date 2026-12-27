/**
 * How to use MySetlists keeps up with the app: every page in the website's
 * sidebar and every Library page in the native app has a topic named after
 * it in its guide, or is on the allow list below with the reason.
 *
 *   node tests/guide/guideCoverage.test.js
 *
 * When this fails, add a topic whose title contains the page's name:
 * lib/howToUse.js (website) or public/native/how-to-use.json (app). An app
 * page that isn't in the App Store yet goes on APP_ALLOWED until it is
 * (docs/ios-native/BUILDS.md, "Held guide topics").
 */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { HOW_TO_USE_SECTIONS } = require('../../lib/howToUse');

const read = (file) => fs.readFileSync(path.join(__dirname, '../..', file), 'utf8');

const WEB_ALLOWED = {
  '/': 'My Shows is the home page: most topics start there',
  '/discover': 'hidden (DISCOVER_NAV_ENABLED in lib/constants.js)',
  '/admin': 'only admins see it',
  '/feedback': 'one form that says what it is for',
  '/how-to-use': 'the guide itself',
  '/release-notes': 'a list to read, nothing to do',
  'https://buymeacoffee.com/phillipd': 'a link to another site',
};
const APP_ALLOWED = {};

/** The sidebar's pages: the main list, admin, and the links around it. */
function sidebarPages(source) {
  const main = [...source.matchAll(/\bid: '[^']+', label: '([^']+)'.*?href: '([^']+)'/g)].map((m) => ({ key: m[2], name: m[1] }));
  const admin = [...source.matchAll(/navItem\('[^']+', '([^']+)', \w+, '([^']+)'/g)].map((m) => ({ key: m[1], name: m[2] }));
  const links = source.split(/<(?=(?:Link|a)\s)/).slice(1).map((chunk) => {
    const link = chunk.split(/<\/(?:Link|a)>/)[0];
    return { key: link.match(/\shref="([^"]+)"/)?.[1], name: link.match(/<span className="font-medium[^"]*">([^<]+)</)?.[1] };
  }).filter((p) => p.key && p.key !== '/'); // the logo, and navItem's own <Link href={href}>
  return [...main, ...admin, ...links];
}

/** LibraryDestination's cases with their titles. */
function libraryPages(source) {
  const cases = source.match(/enum LibraryDestination[^{]*\{\s*case ([^\n]+)/)[1].split(',').map((c) => c.trim());
  const titles = source.slice(source.indexOf('var title: String'), source.indexOf('/// One line under the title'));
  return cases.map((key) => ({ key, name: titles.match(new RegExp(`case \\.${key}: "([^"]+)"`))?.[1] }));
}

/** Pages with no topic named after them and no reason on the allow list. */
function missing(pages, topicTitles, allowed) {
  const named = (name) => topicTitles.some((t) => new RegExp(`\\b${name}\\b`, 'i').test(t));
  return pages.filter((p) => !allowed[p.key] && !named(p.name)).map((p) => p.name);
}

const web = sidebarPages(read('components/layout/Sidebar.jsx'));
const app = libraryPages(read('ios-native/Packages/Core/Sources/Core/Navigation/LibraryDestination.swift'));
const webTitles = HOW_TO_USE_SECTIONS.flatMap((s) => s.topics.map((t) => t.title));
const appTitles = JSON.parse(read('public/native/how-to-use.json')).sections.flatMap((s) => s.topics.map((t) => t.title));

let failures = 0;
function test(name, fn) {
  try { fn(); console.log(`  ✓ ${name}`); } catch (e) { failures++; console.error(`  ✗ ${name}\n    ${e.message}`); }
}

console.log('guide coverage');

test('the page lists were read from the source', () => {
  for (const [pages, known] of [[web, ['/', '/festivals', '/search', '/admin', '/feedback']], [app, ['tours', 'festivals', 'community']]]) {
    for (const key of known) assert.ok(pages.some((p) => p.key === key), `${key} wasn't found: the source changed shape, update this test`);
    for (const p of pages) assert.ok(p.name, `${p.key} has no name: the source changed shape, update this test`);
  }
});

test('every sidebar page has a topic in the website guide', () => {
  assert.deepStrictEqual(missing(web, webTitles, WEB_ALLOWED), [], 'add a topic to lib/howToUse.js, or a reason to WEB_ALLOWED');
});

test('every Library page has a topic in the app guide', () => {
  assert.deepStrictEqual(missing(app, appTitles, APP_ALLOWED), [], 'add a topic to public/native/how-to-use.json, or a reason to APP_ALLOWED');
});

test('the allow lists name only pages that still exist', () => {
  for (const [allowed, pages] of [[WEB_ALLOWED, web], [APP_ALLOWED, app]]) {
    for (const key of Object.keys(allowed)) assert.ok(pages.some((p) => p.key === key), `${key} is gone: take it off the list`);
  }
});

test('Discover is only left out while it is hidden', () => {
  assert.match(read('lib/constants.js'), /DISCOVER_NAV_ENABLED = false/, 'Discover is back: write its topic and take it off WEB_ALLOWED');
});

test('a guide without its Festivals topic is caught', () => {
  const without = (titles) => titles.filter((t) => t !== 'Festivals');
  assert.deepStrictEqual(missing(web, without(webTitles), WEB_ALLOWED), ['Festivals']);
  assert.deepStrictEqual(missing(app, without(appTitles), APP_ALLOWED), ['Festivals']);
});

if (failures) { console.error(`${failures} failed`); process.exit(1); }
