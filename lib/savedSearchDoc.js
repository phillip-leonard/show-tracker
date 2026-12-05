// lib/savedSearchDoc.js
//
// A saved Advanced search as stored in Firestore (5.60.50):
//
//   users/{uid}/savedSearches/{savedSearchId(name)}
//     { name, filters, savedAt }   savedAt in milliseconds
//
// The web (lib/savedSearches.js) and the native app (SavedSearchesStore)
// both write these, so the id, the cleaned shape and the order are one
// definition, pinned by fixtures/saved-searches/ (the native app runs the
// same file in SavedSearchDocTests.swift).
//
// The id is the name's UTF-8 bytes in hex, so saving under a name that
// already exists replaces that search on every device, as the old
// localStorage list did ("same name replaces"), and any name is a valid
// document id ("/" and all).
//
// CommonJS with no imports, so the app, a function or a script can require it.

const MAX_SAVED = 20;
/** Longest name, in characters (code points). The rules allow more slack. */
const MAX_NAME = 80;

const STRING_FILTERS = [
  'artist', 'venue', 'city', 'country', 'dateFrom', 'dateTo',
  'tourKey', 'festivalKey', 'notes', 'friendUid', 'song',
];

function utf8Hex(text) {
  const bytes = new TextEncoder().encode(text);
  let out = '';
  for (const b of bytes) out += b.toString(16).padStart(2, '0');
  return out;
}

/** The document id for a name: "s_" + the name's UTF-8 bytes in hex. */
function savedSearchId(name) {
  return `s_${utf8Hex(name)}`;
}

/** The name as saved: trimmed; null when empty or longer than MAX_NAME. */
function cleanName(name) {
  if (typeof name !== 'string') return null;
  const trimmed = name.trim();
  if (!trimmed || [...trimmed].length > MAX_NAME) return null;
  return trimmed;
}

/**
 * Every filter the Advanced search knows, nothing else: strings stay as
 * typed (a field of spaces is still a filter, as on the page), anything
 * else becomes "any". minRating is a whole number from 0 to 10 (text such
 * as "7" is read as the number, as JavaScript's comparisons would).
 */
function cleanFilters(filters) {
  const f = filters && typeof filters === 'object' ? filters : {};
  const out = {};
  for (const key of STRING_FILTERS) out[key] = typeof f[key] === 'string' ? f[key] : '';
  const rating = typeof f.minRating === 'string' && f.minRating.trim() !== '' ? Number(f.minRating) : f.minRating;
  out.minRating = Number.isInteger(rating) && rating >= 0 && rating <= 10 ? rating : 0;
  return out;
}

/**
 * The document for a search, or null when it can't be saved (no name, or
 * one that's too long). savedAt defaults to now.
 */
function savedSearchDoc({ name, filters, savedAt }) {
  const clean = cleanName(name);
  if (clean === null) return null;
  const at = Number.isFinite(savedAt) ? Math.round(savedAt) : Date.now();
  return { name: clean, filters: cleanFilters(filters), savedAt: at };
}

/** Newest first; the same moment by name, as JavaScript sorts strings. */
function sortSaved(list) {
  return [...list].sort((a, b) =>
    (b.savedAt || 0) - (a.savedAt || 0) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

/** The ids past the newest MAX_SAVED: the ones to delete after a save. */
function overflowIds(list) {
  return sortSaved(list).slice(MAX_SAVED).map((s) => savedSearchId(s.name));
}

module.exports = {
  MAX_SAVED,
  MAX_NAME,
  STRING_FILTERS,
  savedSearchId,
  cleanName,
  cleanFilters,
  savedSearchDoc,
  sortSaved,
  overflowIds,
};
