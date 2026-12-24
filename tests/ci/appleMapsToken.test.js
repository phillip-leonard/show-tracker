/**
 * The Apple Maps token check in tests/utils/pre-deploy-checks.js (5.60.82).
 * The live site had a token for "mysetlist.net", without the s, and Apple
 * refused it.
 *
 *   node tests/ci/appleMapsToken.test.js
 */

const { test, run } = require('../email/harness');
const assert = require('node:assert');
const { appleMapsTokenProblem } = require('../utils/appleMapsToken');

const NOW = Date.parse('2026-12-24T12:00:00Z');
const part = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (payload) => `${part({ alg: 'ES256', typ: 'JWT' })}.${part({ iss: 'TEAM', iat: 1, ...payload })}.c2lnbmF0dXJl`;
const problem = (t) => appleMapsTokenProblem(t, { now: NOW });

test('a token for mysetlists.net passes, however the origin is written', () => {
  ['mysetlists.net', 'https://mysetlists.net', 'https://mysetlists.net/', 'example.com, mysetlists.net'].forEach((origin) => {
    assert.strictEqual(problem(token({ origin })), null, origin);
  });
  assert.strictEqual(problem(token({ origin: 'mysetlists.net', exp: NOW / 1000 + 60 })), null);
});

test('no token passes: the map is OpenStreetMap', () => {
  [undefined, '', '  '].forEach((t) => assert.strictEqual(problem(t), null));
});

test('a token for mysetlist.net fails and says which domain it has', () => {
  const t = token({ origin: 'mysetlist.net' });
  assert.match(problem(t), /"mysetlist\.net", not mysetlists\.net/);
  assert.ok(!problem(t).includes(t.split('.')[1]), 'the token is never in the message');
  assert.ok(problem(token({ origin: 'mysetlists.net.example.com' })));
  assert.ok(problem(token({ origin: '*.mysetlists.net' })), 'a wildcard is subdomains only');
});

test('an expired or unreadable token fails', () => {
  assert.match(problem(token({ origin: 'mysetlists.net', exp: NOW / 1000 - 1 })), /expired/);
  ['nonsense', 'a.b.c'].forEach((t) => assert.match(problem(t), /can be read/));
});

run();
