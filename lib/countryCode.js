// lib/countryCode.js
//
// A country as people and sources write it ("United States", "USA", "US")
// → its two-letter code, or null when it isn't one we know. CommonJS: the
// functions require it, and Node's own country names (Intl) are the list.

const EXTRA = {
  usa: 'US', 'u s a': 'US', 'u s': 'US', 'united states of america': 'US', america: 'US',
  uk: 'GB', 'u k': 'GB', england: 'GB', scotland: 'GB', wales: 'GB', 'northern ireland': 'GB', 'great britain': 'GB',
  holland: 'NL', 'the netherlands': 'NL', 'czech republic': 'CZ', turkey: 'TR', 'ivory coast': 'CI',
  'south korea': 'KR', korea: 'KR', 'republic of korea': 'KR', russia: 'RU', 'russian federation': 'RU',
  uae: 'AE', 'the bahamas': 'BS', macedonia: 'MK', 'hong kong': 'HK', macau: 'MO', 'viet nam': 'VN', myanmar: 'MM', burma: 'MM',
};

const fold = (v) => String(v == null ? '' : v)
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/&/g, ' and ').replace(/[^a-z]+/g, ' ').trim();

let names = null;
let codes = null;
function load() {
  if (names) return;
  names = new Map();
  codes = new Map();
  const intl = new Intl.DisplayNames(['en'], { type: 'region', fallback: 'none' });
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (const a of A) {
    for (const b of A) {
      const code = a + b;
      // Intl also names groupings, and retired codes (DD is Germany's too).
      if (['EU', 'EZ', 'UN', 'ZZ', 'XA', 'XB', 'QO'].includes(code)) continue;
      if (new Intl.Locale(`und-${code}`).region !== code) continue;
      const name = intl.of(code);
      if (!name || codes.has(code)) continue;
      codes.set(code, name);
      if (!names.has(fold(name))) names.set(fold(name), code);
    }
  }
  Object.entries(EXTRA).forEach(([k, v]) => names.set(k, v));
}

/** 'US', or null for blank or unknown. */
function countryCode(value) {
  load();
  const raw = String(value == null ? '' : value).trim();
  if (/^[A-Za-z]{2}$/.test(raw)) {
    const up = raw.toUpperCase() === 'UK' ? 'GB' : raw.toUpperCase();
    return codes.has(up) ? up : null;
  }
  return names.get(fold(raw)) || null;
}

/** 'United States', or null. */
function countryName(code) {
  load();
  return codes.get(String(code || '').toUpperCase()) || null;
}

module.exports = { countryCode, countryName };
