// lib/savedSearches.js
//
// Saved searches and recent search history for the Advanced Search page.
//
// Saved searches live in Firestore since 5.60.50, shared with the native
// app: users/{uid}/savedSearches/{id}, { name, filters, savedAt }, shaped
// by lib/savedSearchDoc.js (one document per name, 20 at most). Each
// browser copies its old localStorage list there once
// (migrateLocalSavedSearches), then drops it.
//
// Recent searches stay in localStorage, per device: a list of what was run
// here, not something to carry around.

import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { savedSearchDoc, savedSearchId, sortSaved, overflowIds } from '@/lib/savedSearchDoc';

const MAX_HISTORY = 8;

function legacySavedKey(uid) { return `advSearch:${uid}:saved`; }
function historyKey(uid) { return `advSearch:${uid}:history`; }

function readJSON(key, fallback) {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(key, value) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // localStorage unavailable (private browsing, quota) — silently no-op
  }
}

function savedRef(uid, name) {
  return doc(db, 'users', uid, 'savedSearches', savedSearchId(name));
}

// ── Saved searches (Firestore) ────────────────────────────────────────────

/**
 * Calls onChange with the saved searches, newest first, and again on every
 * change (this device's writes show at once). onChange's second argument
 * says whether the list came from the server rather than the cache.
 * Returns the unsubscribe function.
 */
export function subscribeSavedSearches(uid, onChange, onError) {
  if (!uid) { onChange([], true); return () => {}; }
  return onSnapshot(
    collection(db, 'users', uid, 'savedSearches'),
    { includeMetadataChanges: true },
    (snap) => {
      const list = snap.docs
        .map((d) => d.data())
        .filter((s) => typeof s?.name === 'string' && s.name);
      onChange(sortSaved(list), !snap.metadata.fromCache);
    },
    (err) => {
      console.error('[savedSearches] Listener failed:', err.code || err.message, err);
      onError?.(err);
    }
  );
}

/**
 * Saves (or replaces, by name) a search, then deletes any past the newest
 * 20. `current` is the list the page shows. Throws when the name can't be
 * saved or Firestore refuses the write.
 */
export async function addSavedSearch(uid, { name, filters }, current = []) {
  const data = savedSearchDoc({ name, filters, savedAt: Date.now() });
  if (!data) throw new Error('invalid-name');
  await setDoc(savedRef(uid, data.name), data);
  const next = [data, ...current.filter((s) => s.name !== data.name)];
  await Promise.all(overflowIds(next).map((id) => deleteDoc(doc(db, 'users', uid, 'savedSearches', id))));
  return data;
}

export async function deleteSavedSearch(uid, name) {
  await deleteDoc(savedRef(uid, name));
}

const migrated = new Set();

/**
 * Copies this browser's pre-5.60.50 localStorage list into Firestore once:
 * each search the account doesn't already have by name, with its own
 * savedAt, then the overflow past 20 is removed and the local list
 * dropped. `remote` is the server's list. A failure leaves the local list
 * for the next load; the writes are idempotent.
 */
export async function migrateLocalSavedSearches(uid, remote) {
  if (!uid || migrated.has(uid)) return false;
  const local = readJSON(legacySavedKey(uid), null);
  if (!Array.isArray(local)) return false;
  migrated.add(uid);
  try {
    const have = new Set(remote.map((s) => s.name));
    const toCopy = [];
    for (const item of local) {
      const data = savedSearchDoc({ name: item?.name, filters: item?.filters, savedAt: Number(item?.savedAt) });
      if (data && !have.has(data.name)) { toCopy.push(data); have.add(data.name); }
    }
    await Promise.all(toCopy.map((data) => setDoc(savedRef(uid, data.name), data)));
    const all = [...remote, ...toCopy];
    await Promise.all(overflowIds(all).map((id) => deleteDoc(doc(db, 'users', uid, 'savedSearches', id))));
    window.localStorage.removeItem(legacySavedKey(uid));
    return toCopy.length > 0;
  } catch (err) {
    migrated.delete(uid);
    console.error('[savedSearches] Copying local saved searches failed:', err.code || err.message, err);
    return false;
  }
}

// ── Recent searches (this device) ─────────────────────────────────────────

export function getSearchHistory(uid) {
  return readJSON(historyKey(uid), []);
}

export function pushSearchHistory(uid, summary) {
  if (!summary) return getSearchHistory(uid);
  const existing = getSearchHistory(uid).filter(s => s.summary !== summary);
  const next = [{ summary, at: Date.now() }, ...existing].slice(0, MAX_HISTORY);
  writeJSON(historyKey(uid), next);
  return next;
}
