/**
 * venueLookup — one venue's address, place on the map and visiting details
 * from Ticketmaster (5.60.77). Server only; netlify/functions/venue-info.js
 * keeps the answer.
 *
 * Only a venue in the same city (and state and country, where both are
 * known) with the same name counts. Ticketmaster lists rooms and parking
 * lots as venues of their own, so a name that merely contains this one is
 * taken only when it's the single one in town. Anything else is null, never
 * the nearest guess.
 *
 * Resolves { venue } (null for "Ticketmaster doesn't list it"), or null when
 * Ticketmaster couldn't be asked.
 */

const { httpsGetJson } = require('./ticketmasterEvents');
const { normalizeCity } = require('./onsaleAlerts');
const { countryCode } = require('../../../lib/countryCode');

const MAX_TEXT = 1200;

/** Plain text: tags out, entities back, blank lines kept to one. */
function plain(value, max = MAX_TEXT) {
  if (typeof value !== 'string') return null;
  const text = value
    .replace(/<\s*(br|\/p|\/li|\/div)\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!text) return null;
  return text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, '')}…` : text;
}

const nameKey = (v) => String(v || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/&/g, ' and ').replace(/theatre/g, 'theater')
  .replace(/[^a-z0-9]+/g, ' ').replace(/^the /, '').trim();

const coordinate = (v, limit) => {
  const n = Number.parseFloat(v);
  return Number.isFinite(n) && n !== 0 && Math.abs(n) <= limit ? n : null;
};

const webUrl = (v) => (typeof v === 'string' && /^https?:\/\//i.test(v) ? v : null);

function pickVenue(rows, { name, city, state, country }) {
  const wanted = nameKey(name);
  const cc = countryCode(country);
  const here = (rows || []).filter((v) => {
    if (!v || normalizeCity(v.city?.name) !== normalizeCity(city)) return false;
    const st = String(v.state?.stateCode || '').toUpperCase();
    const stName = String(v.state?.name || '').toUpperCase();
    const asked = String(state || '').trim().toUpperCase();
    if (asked && st && asked !== st && asked !== stName) return false;
    return !(cc && v.country?.countryCode && v.country.countryCode !== cc);
  });
  // Several records can share a name; the one with a street address is the
  // building, and the busiest of those is the one in use.
  const best = (list) => [...list].sort((a, b) => (
    (b.address?.line1 ? 1 : 0) - (a.address?.line1 ? 1 : 0)
    || (b.upcomingEvents?._total || 0) - (a.upcomingEvents?._total || 0)))[0] || null;
  const states = (list) => new Set(list.map((v) => `${v.state?.stateCode || ''}|${v.country?.countryCode || ''}`)).size;
  const same = here.filter((v) => nameKey(v.name) === wanted);
  if (same.length) return states(same) === 1 ? best(same) : null;
  const near = wanted.length < 5 ? [] : here.filter((v) => {
    const k = nameKey(v.name);
    return k.length >= 5 && !/\b(parking|lot|garage|vip|lounge|suites?|club)\b/.test(k)
      && (` ${k} `.includes(` ${wanted} `) || ` ${wanted} `.includes(` ${k} `));
  });
  return near.length === 1 ? near[0] : null;
}

function mapVenue(v) {
  const lat = coordinate(v.location?.latitude, 90);
  const lng = coordinate(v.location?.longitude, 180);
  const box = v.boxOfficeInfo || {};
  return {
    name: plain(v.name, 200),
    address: [v.address?.line1, v.address?.line2].map((l) => plain(l, 200)).filter(Boolean).join(', ') || null,
    city: plain(v.city?.name, 120),
    state: plain(v.state?.stateCode, 20),
    postalCode: plain(v.postalCode, 20),
    country: plain(v.country?.countryCode, 2),
    lat: lat != null && lng != null ? lat : null,
    lng: lat != null && lng != null ? lng : null,
    boxOfficePhone: plain(box.phoneNumberDetail, 300),
    boxOfficeHours: plain(box.openHoursDetail),
    willCall: plain(box.willCallDetail),
    parking: plain(v.parkingDetail),
    accessibility: plain(v.accessibleSeatingDetail),
    rules: plain(v.generalInfo?.generalRule),
    ageRule: plain(v.generalInfo?.childRule),
    url: webUrl(v.url),
  };
}

async function lookupVenue({ name, city, state, country }, { apiKey, get = httpsGetJson } = {}) {
  if (!apiKey) return null;
  try {
    const params = new URLSearchParams({ keyword: name, apikey: apiKey, size: '50' });
    const cc = countryCode(country);
    if (cc) params.set('countryCode', cc);
    const { statusCode, body } = await get(`https://app.ticketmaster.com/discovery/v2/venues.json?${params}`);
    if (statusCode !== 200) throw new Error(`venues ${statusCode}`);
    const found = pickVenue(body?._embedded?.venues, { name, city, state, country });
    return { venue: found ? mapVenue(found) : null };
  } catch (err) {
    console.warn('[venue-info] lookup failed for', name, err.message);
    return null;
  }
}

module.exports = { lookupVenue, pickVenue, mapVenue, plain, nameKey };
