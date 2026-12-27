/**
 * "Find these for me" on the show map (lib/findStates.js, 5.60.86).
 *   node --experimental-loader ./lib/__tests__/alias-loader.mjs lib/__tests__/findStates.test.js
 */
import assert from 'assert';
import { findable, findStates } from '@/lib/findStates';

const CA = { state: 'CA', country: 'US', countryName: 'United States' };
const row = (n, extra = {}) => ({ venue: `V${n}`, city: 'Oakland', reason: 'ambiguous', options: [CA], ids: [`${n}a`], ...extra });
const answer = (body, status = 200) => ({ ok: status === 200, status, json: async () => body });
const found = { status: 'found', option: CA, source: 'setlistfm' };

// Only the rows a state would settle.
assert.deepStrictEqual(findable([row(1), row(2, { reason: 'unknown' }), row(3, { options: [] }), row(4, { reason: 'no-city' })]).map((r) => r.venue), ['V1']);
assert.deepStrictEqual(findable(undefined), []);

// Six venues at a time, five shows each; a pending one is asked again, three times at most.
{
  const sent = [];
  const steps = [];
  const r = await findStates([row(1, { ids: ['1', '2', '3', '4', '5', '6'] }), ...[2, 3, 4, 5, 6, 7].map((n) => row(n))], {
    fetchImpl: async (_, init) => {
      const { groups } = JSON.parse(init.body);
      sent.push(groups);
      return answer({ results: groups.map((g) => (g[0] === '7a' ? { status: 'pending' } : g[0] === '2a' ? { status: 'unclear' } : found)) });
    },
    onProgress: (n) => steps.push(n),
  });
  assert.strictEqual(sent[0].length, 6);
  assert.strictEqual(sent[0][0].length, 5);
  assert.strictEqual(sent.length, 4);
  assert.deepStrictEqual(r.found.map((f) => f.row.venue), ['V1', 'V3', 'V4', 'V5', 'V6']);
  assert.strictEqual(r.problem, null);
  assert.strictEqual(steps.at(-1), 7);
}

// A failure keeps what was already found, and says so.
{
  let n = 0;
  const r = await findStates([1, 2, 3, 4, 5, 6, 7].map((i) => row(i)), {
    fetchImpl: async (_, init) => { if (n++) throw new Error('offline'); return answer({ results: JSON.parse(init.body).groups.map(() => found) }); },
  });
  assert.strictEqual(r.found.length, 6);
  assert.ok(r.problem);
  const limited = await findStates([row(1)], { fetchImpl: async () => answer({ error: 'That’s all we can look up today. Try again tomorrow.' }, 429) });
  assert.match(limited.problem, /tomorrow/);
}
console.log('findStates: ok');
