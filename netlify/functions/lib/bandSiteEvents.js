/**
 * bandSiteEvents — a band's upcoming dates from its own website, for the few
 * whose tour page publishes them as schema.org events (JSON-LD, the markup
 * search engines read). Only the fixed pages in config/band-tour-pages.json
 * with `events: true`; nothing here takes an address from a request, and no
 * page's layout is ever parsed.
 *
 * parseSiteEvents(html) -> [{ date, venue, city, state, country, url, status }]
 */

const https = require('https');
const { USER_AGENT } = require('./userAgent');
const config = require('../../../config/band-tour-pages.json');

const MAX_BYTES = 3 * 1024 * 1024;
const TIMEOUT_MS = 15000;

const key = (name) => String(name || '').trim().toLowerCase();
const PAGES = new Map(config.pages.map((p) => [key(p.name), p]));

/** { name, url, events? } for a band with a known tour page, or null. */
function tourPageFor(name) {
  return PAGES.get(key(name)) || null;
}

const ENTITIES = { amp: '&', quot: '"', apos: "'", nbsp: ' ', lt: '<', gt: '>' };
function text(v, max = 200) {
  if (typeof v !== 'string') return null;
  const s = v
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)))
    .replace(/&(amp|quot|apos|nbsp|lt|gt);/g, (_, n) => ENTITIES[n])
    .replace(/\s+/g, ' ').trim();
  return s ? s.slice(0, max) : null;
}

function httpsUrl(v) {
  try {
    const u = new URL(v);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return u.toString();
  } catch { return null; }
}

function* nodes(value) {
  if (Array.isArray(value)) { for (const v of value) yield* nodes(v); return; }
  if (!value || typeof value !== 'object') return;
  yield value;
  if (value['@graph']) yield* nodes(value['@graph']);
}

const isEvent = (n) => [].concat(n['@type'] || []).some((t) => t === 'Event' || t === 'MusicEvent' || t === 'Festival');

function toEvent(n) {
  // The day as the page writes it: a venue's own local day, never converted.
  const date = /^(\d{4}-\d{2}-\d{2})/.exec(String(n.startDate || ''))?.[1];
  const place = [].concat(n.location || [])[0] || {};
  const venue = text(place.name) || text(n.name);
  if (!date || !venue) return null;
  const a = place.address;
  const parts = typeof a === 'string' ? text(a)?.split(',').map((s) => s.trim()) || [] : [];
  const offer = [].concat(n.offers || [])[0] || {};
  const status = String(n.eventStatus || '');
  return {
    date,
    venue,
    city: a && typeof a === 'object' ? text(a.addressLocality, 120) : parts[0] || null,
    state: a && typeof a === 'object' ? text(a.addressRegion, 40) : null,
    country: a && typeof a === 'object' ? text(typeof a.addressCountry === 'object' ? a.addressCountry?.name : a.addressCountry, 60) : null,
    url: httpsUrl(offer.url) || httpsUrl(n.url),
    status: /Cancel/i.test(status) ? 'cancelled' : /Postponed/i.test(status) ? 'postponed' : null,
  };
}

function parseSiteEvents(html) {
  const out = [];
  for (const m of String(html || '').matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try { data = JSON.parse(m[1]); } catch { continue; }
    for (const n of nodes(data)) {
      if (!isEvent(n)) continue;
      const e = toEvent(n);
      if (e) out.push(e);
    }
  }
  return out;
}

function getHtml(url, redirects = 2) {
  const host = new URL(url).hostname.replace(/^www\./, '');
  return new Promise((resolve, reject) => {
    const req = https.get(url, { headers: { Accept: 'text/html', 'User-Agent': USER_AGENT } }, (res) => {
      if ([301, 302, 307, 308].includes(res.statusCode) && res.headers.location && redirects > 0) {
        res.resume();
        const next = new URL(res.headers.location, url);
        // Only within the band's own site.
        if (next.protocol !== 'https:' || next.hostname.replace(/^www\./, '') !== host) { reject(new Error('redirected off the site')); return; }
        getHtml(next.toString(), redirects - 1).then(resolve, reject);
        return;
      }
      if (res.statusCode !== 200) { res.resume(); reject(new Error(`site ${res.statusCode}`)); return; }
      const chunks = [];
      let size = 0;
      res.on('data', (c) => {
        size += c.length;
        if (size > MAX_BYTES) { req.destroy(new Error('page too large')); return; }
        chunks.push(c);
      });
      res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    });
    req.on('error', reject);
    req.setTimeout(TIMEOUT_MS, () => req.destroy(new Error('site timed out')));
  });
}

/** The band's dates from its own page; [] when it publishes none or can't be read. */
async function fetchSiteEvents(name, { get = getHtml } = {}) {
  const page = tourPageFor(name);
  if (!page?.events) return [];
  try {
    return parseSiteEvents(await get(page.url));
  } catch (err) {
    console.warn('[tour-dates] band site not read for', name, err.message);
    return [];
  }
}

module.exports = { tourPageFor, parseSiteEvents, fetchSiteEvents };
