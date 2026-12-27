// lib/findStates.js
//
// "Find these for me" on the show map (5.60.86): asks find-show-states about
// the shows whose city could be several places, a few venues at a time.
// Nothing is saved here. The page shows what was found and saves it when the
// user says so. Its native twin is Core/Stats/StateFinder.swift.

import { authedFetch, apiErrorMessage } from '@/lib/api';

const GROUPS = 6; // find-show-states MAX_GROUPS
const IDS = 5;    // and MAX_IDS
const TRIES = 3;
const PROBLEM = "We couldn't look these up. Try again.";

/** The rows that can be looked up: several places, and a state would tell them apart. */
export const findable = (unplaced) => (unplaced || []).filter((u) => u.reason === 'ambiguous' && u.options.length > 0 && u.ids.length > 0);

/**
 * findStates(rows) → { found: [{ row, option, source }], problem }
 * A venue the server hadn't time for is asked again. When a request fails,
 * what was found before it is kept and `problem` says so.
 */
export async function findStates(rows, { fetchImpl = authedFetch, onProgress = () => {} } = {}) {
  const found = [];
  let queue = rows.map((row) => ({ row, tries: 0 }));
  let done = 0;
  while (queue.length) {
    const batch = queue.slice(0, GROUPS);
    queue = queue.slice(GROUPS);
    let data = null;
    let response = null;
    try {
      response = await fetchImpl('/.netlify/functions/find-show-states', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ groups: batch.map((b) => b.row.ids.slice(0, IDS)) }),
      });
      data = await response.json();
    } catch { /* the message below */ }
    if (!response?.ok || !Array.isArray(data?.results)) return { found, problem: response ? apiErrorMessage(response, data, PROBLEM) : PROBLEM };
    batch.forEach((item, i) => {
      const r = data.results[i];
      if (r?.status === 'pending' && item.tries + 1 < TRIES) { queue.push({ row: item.row, tries: item.tries + 1 }); return; }
      done += 1;
      if (r?.status === 'found' && r.option) found.push({ row: item.row, option: r.option, source: r.source });
    });
    onProgress(done, rows.length);
  }
  return { found, problem: null };
}
