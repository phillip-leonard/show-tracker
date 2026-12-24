/**
 * The show map's places (5.60.78): what is placed, what is never guessed,
 * and who can read it.
 *
 *   node tests/stats/showPlaces.test.js            check
 *   node tests/stats/showPlaces.test.js --update   rewrite fixtures/show-map/map.json
 */

const { test, run } = require('../email/harness');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { createFakeDb } = require('../email/fakeFirestore');
const { computePlaces } = require('../../netlify/functions/lib/showPlaces');
const { recomputeUserStats, rebuildAllStats } = require('../../netlify/functions/lib/userStats');
const { showDataFromSetlistfm, showDataFromSetlistfmRow } = require('../../lib/showInputs');
const { mapYears, placesForYear, groupPlaces, placeLabel, optionLabel, optionFields, cityId, stateId, countryId, findPlace, venuesOf, clusterPins, boundsOf, heat } = require('../../lib/showMap');

const ROOT = path.join(__dirname, '..', '..');
const FILE = path.join(ROOT, 'fixtures', 'show-map', 'map.json');
const fixture = JSON.parse(fs.readFileSync(FILE, 'utf8'));

const views = (places) => ({
  years: mapYears(places),
  year2024: { cities: placesForYear(places, '2024').cities.map((c) => [placeLabel(c), c.shows]), counts: placesForYear(places, '2024').counts },
  groups: groupPlaces(places.cities).map((g) => ({ name: g.name, shows: g.shows, states: g.states.map((s) => ({ state: s.state, cities: s.cities.map((c) => c.name) })) })),
  options: places.unplaced.map((u) => u.options.map(optionLabel)),
});

if (process.argv.includes('--update')) {
  const places = computePlaces(fixture.shows);
  fs.writeFileSync(FILE, `${JSON.stringify({
    description: 'The show map: a user\'s shows in, userStats.places out (netlify/functions/lib/showPlaces.js), and the year and list views both apps draw from it (lib/showMap.js, Core/Stats/ShowMap.swift).',
    shows: fixture.shows, places, views: views(places),
  }, null, 2)}\n`);
  console.log('fixtures/show-map/map.json written');
  process.exit(0);
}

const show = (city, state, country, extra = {}) => ({ id: `${city}-${state}`, venue: `${city} Hall`, city, state, country, date: '2024-05-05', ...extra });
const placed = (...s) => computePlaces(s).cities.map(placeLabel);

test('the shared fixture: both apps draw these places', () => {
  const places = computePlaces(fixture.shows);
  assert.deepStrictEqual(places, fixture.places);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(views(places))), fixture.views);
});

test('cities that share a name are told apart by state and country', () => {
  assert.deepStrictEqual(placed(show('Paris', 'TX', 'United States'), show('Paris', '', 'France')).sort(), ['Paris, France', 'Paris, TX']);
  assert.deepStrictEqual(placed(show('London', 'ON', 'Canada'), show('London', '', 'United Kingdom')).sort(), ['London, ON, Canada', 'London, United Kingdom']);
  assert.deepStrictEqual(placed(show('Portland', 'OR', ''), show('Portland', 'Maine', 'USA')).sort(), ['Portland, ME', 'Portland, OR']);
  assert.deepStrictEqual(placed(show('Morrison, CO', '', '')), ['Morrison, CO'], 'a state typed into the city');
  assert.deepStrictEqual(placed(show('Perth', 'WA', 'Australia')), ['Perth, Australia'], "WA isn't Washington there");
});

test('an unclear city is listed with what it could be, never guessed', () => {
  const p = computePlaces([show('Springfield', '', 'United States'), show('Denver', '', 'United States'), show('Nowhereville', '', 'United States'), show('', '', '')]);
  assert.deepStrictEqual(p.cities, []);
  assert.deepStrictEqual(p.counts, { cities: 0, states: 0, countries: 0 });
  assert.strictEqual(p.unplacedShows, 4);
  const by = Object.fromEntries(p.unplaced.map((u) => [u.city || 'none', u]));
  assert.strictEqual(by.Springfield.reason, 'ambiguous');
  assert.ok(by.Springfield.options.length > 3);
  assert.strictEqual(by.Denver.options[0].state, 'CO', 'the biggest is offered first');
  assert.strictEqual(by.Nowhereville.reason, 'unknown');
  assert.strictEqual(by.none.reason, 'no-city');
});

test('picking an option places the show', () => {
  const s = show('Springfield', '', '');
  const option = computePlaces([s]).unplaced[0].options.find((o) => o.state === 'IL');
  assert.deepStrictEqual(optionFields(option), { state: 'IL', country: 'United States' });
  assert.deepStrictEqual(placed({ ...s, ...optionFields(option) }), ['Springfield, IL']);
});

test("a missing state comes from the user's own shows at that venue, unless they disagree", () => {
  const at = (id, state) => show('Portland', state, 'United States', { id, venue: 'State Theatre' });
  assert.strictEqual(computePlaces([at('1', 'ME'), at('2', '')]).cities[0].shows, 2);
  assert.strictEqual(computePlaces([at('1', 'ME'), at('2', ''), at('3', 'OR')]).unplacedShows, 1);
});

test('accents, "St." and small venue towns are found', () => {
  assert.deepStrictEqual(placed(show('Zürich', '', 'Switzerland'), show('Zurich', '', 'Switzerland')), ['Zürich, Switzerland']);
  assert.deepStrictEqual(placed(show('Saint Louis', 'MO', 'US')), ['Saint Louis, MO']);
  const bethel = computePlaces([show('Bethel', 'NY', 'US')]).cities[0];
  assert.ok(bethel.lng < -74.5, 'the Bethel with Bethel Woods, not the one near Connecticut');
  for (const [c, s] of [['Morrison', 'CO'], ['George', 'WA'], ['Rothbury', 'MI'], ['Holmdel', 'NJ'], ['Darien Center', 'NY'], ['East Troy', 'WI']]) {
    assert.deepStrictEqual(placed(show(c, s, 'United States')), [`${c}, ${s}`]);
  }
});

test('shows from setlist.fm keep a US or Canadian state, and no other region code', () => {
  const sl = (stateCode, country) => ({ venue: { city: { name: 'X', stateCode, country } } });
  assert.strictEqual(showDataFromSetlistfm(sl('OR', { code: 'US', name: 'United States' })).state, 'OR');
  assert.strictEqual(showDataFromSetlistfm(sl('ON', { name: 'Canada' })).state, 'ON');
  assert.strictEqual(showDataFromSetlistfm(sl('ENG', { code: 'GB', name: 'United Kingdom' })).state, undefined);
  assert.strictEqual(showDataFromSetlistfm(sl('07', { name: 'Netherlands' })).state, undefined);
  assert.strictEqual(showDataFromSetlistfmRow({ state: 'CO', country: 'United States' }).state, 'CO');
  assert.strictEqual(showDataFromSetlistfmRow({ state: 'Colorado', country: 'United States' }).state, undefined, 'a cached row from before');
});

test('any country, state or city can be picked, and holds every show there', () => {
  const { cities } = computePlaces(fixture.shows);
  const ny = cities.find((c) => c.name === 'New York');
  assert.deepStrictEqual(findPlace(cities, cityId(ny)).ids.sort(), ['3', '4', '5']);
  const co = findPlace(cities, stateId('US', 'CO'));
  assert.deepStrictEqual([co.label, co.shows, co.ids.sort()], ['CO', 2, ['1', '2']]);
  const us = findPlace(cities, countryId('US'));
  assert.strictEqual(us.label, 'United States');
  assert.strictEqual(us.ids.length, us.shows);
  assert.ok(us.cities.every((c) => c.country === 'US'));
  assert.strictEqual(findPlace(cities, 'state|US|ZZ'), null);
  assert.strictEqual(findPlace(cities, null), null);
  assert.strictEqual(findPlace(placesForYear({ cities }, '2019').cities, cityId(ny)), null, 'nothing there that year');
});

test("a place's venues are counted by the app's one rule", () => {
  const v = venuesOf([{ venue: 'Red Rocks', city: 'Morrison' }, { venue: 'red  rocks ', city: 'morrison', state: 'CO' }, { venue: 'Ball Arena', city: 'Denver' }, { venue: '', city: 'Denver' }]);
  assert.deepStrictEqual(v.map((x) => [x.name, x.shows, x.state]), [['Red Rocks', 2, 'CO'], ['Ball Arena', 1, '']]);
});

test('pins join only while they overlap, and lose no shows', () => {
  const pins = [{ id: 'a', lat: 39.74, lng: -104.99, shows: 9 }, { id: 'b', lat: 39.65, lng: -105.19, shows: 4 }, { id: 'c', lat: 52.37, lng: 4.9, shows: 1 }];
  const far = clusterPins(pins, 3);
  assert.deepStrictEqual(far.map((c) => [c.shows, c.lat]), [[13, 39.74], [1, 52.37]]);
  assert.strictEqual(clusterPins(pins, 12).length, 3);
  assert.strictEqual(clusterPins(pins, 3, new Set(['b'])).length, 3, 'the picked one stands alone');
  assert.strictEqual(clusterPins([pins[0], { ...pins[0], id: 'd' }], 16).length, 2, 'two rooms in one building');
  assert.deepStrictEqual([heat(1, 1), heat(1, 20), heat(20, 20)], [0, 0, 1]);
});

test('the view holds every point and never closes in further than asked', () => {
  const b = boundsOf([{ lat: 40, lng: -105 }], 111);
  assert.ok(Math.abs(b.north - b.south - 1) < 0.01);
  const wide = boundsOf([{ lat: 40, lng: -105 }, { lat: 52, lng: 5 }]);
  assert.ok(wide.south < 40 && wide.north > 52 && wide.west < -105 && wide.east > 5);
});

test("places are on the user's own stats only", async () => {
  const db = createFakeDb();
  db._put('userProfiles/a', { firstName: 'A' });
  db._put('users/a/shows/1', { artist: 'Goose', venue: 'Red Rocks', city: 'Morrison', state: 'CO', country: 'United States', date: '2025-06-01' });
  await rebuildAllStats(db);
  assert.deepStrictEqual(db._get('userStats/a').places.cities[0].ids, ['1']);
  await recomputeUserStats(db, 'a');
  assert.strictEqual(db._get('userStats/a').places.counts.cities, 1);
  assert.strictEqual(db._get('publicUserStats/a').places, undefined);
  assert.ok(!JSON.stringify(db._get('communityStats/global')).includes('39.6'), 'and not in the community numbers');
});

test('1,000 shows in 1,000 cities stay well under the 1 MB document limit', () => {
  const rows = require('../../config/map-cities.json').filter((r) => r[1]).slice(0, 1000);
  const p = computePlaces(rows.map(([city, state], i) => show(city, state, '', { id: String(1700000000000 + i) })));
  assert.ok(JSON.stringify(p).length < 400 * 1024);
});

test('the map page never asks for a location, and only it loads the map', () => {
  const files = ['app/stats/map/page.jsx', 'components/stats/map/providers/osm.js', 'components/stats/map/UnplacedShows.jsx', 'components/stats/map/PlacesMap.jsx', 'components/stats/map/providers/apple.js', 'components/stats/map/providers/google.js'].map((f) => fs.readFileSync(path.join(ROOT, f), 'utf8'));
  files.forEach((f) => assert.ok(!/geolocation/i.test(f)));
  assert.ok(/ssr: false/.test(files[0]) && !/from 'leaflet'/.test(files[0]));
  assert.ok(files[1].includes('openstreetmap.org/copyright'));
  assert.ok(!/from '\.\/providers|from 'leaflet'/.test(files[3]), 'each map loads only when it is the one drawn');
  assert.ok(files[0].includes('geonames.org'));
});

test('a map that never comes ends in a message, not a spinner or an empty box (5.60.82)', () => {
  const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const page = read('app/stats/map/page.jsx');
  assert.match(page, /setTimeout\(\(\) => setLate\(true\), PLACES_MS\)/);
  assert.match(page, /if \(p === 'osm'\) setNoMap\(true\)/);
  assert.match(read('components/stats/map/providers/osm.js'), /onFail\(new Error/);
});

run();
