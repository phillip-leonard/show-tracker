// The offline service worker must never answer API calls from its cache.
// Regression: GET /.netlify/functions/admin-list-unsubscribes was cached
// cache-first, so Admin -> Unsubscribes kept showing the first response.
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const source = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'service-worker.js'), 'utf8');
const listeners = {};
const self = {
  location: new URL('https://mysetlists.net/'),
  addEventListener: (type, fn) => { listeners[type] = fn; },
  skipWaiting() {}, clients: { claim() {} },
};
const caches = { match: () => Promise.resolve(undefined), open: () => Promise.resolve({ put() {} }) };
vm.runInNewContext(source, { self, caches, fetch: () => Promise.resolve({ status: 200, type: 'basic', clone() { return this; } }), URL });

function handled(url, { method = 'GET', mode = 'cors', headers = {} } = {}) {
  let responded = false;
  listeners.fetch({
    request: { url, method, mode, headers: new Map(Object.entries(headers)) },
    respondWith: () => { responded = true; },
  });
  return responded;
}

let failures = 0;
function check(name, fn) {
  try { fn(); console.log(`  ok  ${name}`); } catch (e) { failures++; console.error(`  FAIL ${name}\n       ${e.message}`); }
}

check('function GETs go to the network', () => {
  assert.strictEqual(handled('https://mysetlists.net/.netlify/functions/admin-list-unsubscribes'), false);
});
check('/api/ GETs go to the network', () => {
  assert.strictEqual(handled('https://mysetlists.net/api/unsubscribe?token=x'), false);
});
check('requests with an Authorization header go to the network', () => {
  assert.strictEqual(handled('https://mysetlists.net/data.json', { headers: { Authorization: 'Bearer t' } }), false);
});
check('static assets are still served by the worker', () => {
  assert.strictEqual(handled('https://mysetlists.net/icon-192.png'), true);
});
check('page navigations are still served by the worker', () => {
  assert.strictEqual(handled('https://mysetlists.net/profile/', { mode: 'navigate' }), true);
});

if (failures) { console.error(`${failures} service worker check(s) failed`); process.exit(1); }
console.log('service worker checks passed');
