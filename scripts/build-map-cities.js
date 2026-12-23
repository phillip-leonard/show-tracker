#!/usr/bin/env node
/**
 * Rebuilds config/map-cities.json, the places the show map can put a show at
 * (netlify/functions/lib/showPlaces.js). Server only. The settings page's
 * city search keeps its own, smaller public/data/cities.json.
 *
 * Source: GeoNames (https://www.geonames.org), CC BY 4.0, credited on the
 * map. Every US and Canadian place with a known population, because a lot of
 * venues are in very small towns (Red Rocks is in Morrison, Colorado,
 * population 434), and every city of 5,000 or more elsewhere. Download and
 * unzip, then:
 *
 *   node scripts/build-map-cities.js <cities5000.txt> <US.txt> <CA.txt>
 *
 * Each row is [name, region, countryCode, lat, lng], biggest first. `region`
 * is the state or province code for the US and Canada, else ''.
 */

const fs = require('fs');
const path = require('path');

const CANADA = {
  '01': 'AB', '02': 'BC', '03': 'MB', '04': 'NB', '05': 'NL', '07': 'NS', '08': 'ON',
  '09': 'PE', 10: 'QC', 11: 'SK', 12: 'YT', 13: 'NT', 14: 'NU',
};
// Venue towns GeoNames has with no population, by county code: New York has
// two Bethels, and Bethel Woods is in the Sullivan County one.
const VENUE_TOWNS = new Set(['US|NY|105|Bethel', 'US|NY|037|Darien Center', 'US|NJ|025|Holmdel']);
// Historical, abandoned and destroyed places.
const GONE = new Set(['PPLH', 'PPLQ', 'PPLW']);

const [world, us, ca] = process.argv.slice(2);
if (!world || !us || !ca) {
  console.error('usage: node scripts/build-map-cities.js <cities5000.txt> <US.txt> <CA.txt>');
  process.exit(1);
}

const rows = [];
function read(file, keep) {
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const f = line.split('\t');
    if (f[6] !== 'P' || GONE.has(f[7])) continue;
    const cc = f[8];
    const region = cc === 'US' ? f[10] : cc === 'CA' ? CANADA[f[10]] || '' : '';
    const r = { name: f[1], region, cc, county: f[11], lat: Number(f[4]), lng: Number(f[5]), pop: Number(f[14]) || 0 };
    if (keep(r)) rows.push(r);
  }
}
read(world, (r) => r.cc !== 'US' && r.cc !== 'CA');
read(us, (r) => r.pop > 0 || VENUE_TOWNS.has(`${r.cc}|${r.region}|${r.county}|${r.name}`));
read(ca, (r) => r.pop > 0);
rows.sort((a, b) => b.pop - a.pop);

// One row per name and state: the biggest. Abroad there is no state to tell
// two apart, so both stay and the map asks rather than guesses.
const seen = new Set();
const list = rows.filter((r) => {
  if (!r.region) return true;
  const k = `${r.name}|${r.region}|${r.cc}`;
  if (seen.has(k)) return false;
  seen.add(k);
  return true;
}).map((r) => [r.name, r.region, r.cc, Number(r.lat.toFixed(3)), Number(r.lng.toFixed(3))]);

const out = path.join(__dirname, '..', 'config', 'map-cities.json');
fs.writeFileSync(out, `[\n${list.map((r) => JSON.stringify(r)).join(',\n')}\n]\n`);
console.log(`${list.length} places, ${(fs.statSync(out).size / 1048576).toFixed(1)} MB`);
