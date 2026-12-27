/**
 * App Check on the functions (5.60.65): log-only until
 * APP_CHECK_ENFORCE_FUNCTIONS=true, and on every function an app calls.
 *
 *   node tests/security/appCheck.test.js
 *
 *   - withAppCheck: verified, missing and invalid tokens; log-only lets the
 *     last two through, enforcing answers 401; internal calls, preflights and
 *     an unconfigured environment are never checked
 *   - every function is wrapped, or listed below with the reason it isn't
 *   - the web reaches functions through apiFetch / authedFetch only
 *   - no App Check debug token is committed or allowed into a Netlify build
 */

const { test, run } = require('../email/harness');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const FUNCTIONS = path.join(ROOT, 'netlify', 'functions');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const firebaseAdmin = require('../../netlify/functions/lib/firebaseAdmin');
const { withAppCheck, platformOf } = require('../../netlify/functions/lib/appCheck');
const { internalProxyHeader } = require('../../netlify/functions/lib/proxyLimit');

const fakeAppCheck = {
  async verifyToken(token) {
    if (token === 'good-ios') return { appId: '1:580565525718:ios:c873d6a88245cfa3ad1577', token: {} };
    if (token === 'good-web') return { appId: '1:580565525718:web:b9a2aa57320a007dad1577', token: {} };
    const e = new Error('invalid'); e.code = 'app-check/invalid-argument'; throw e;
  },
};

function capture(fn) {
  const lines = [];
  const warn = console.warn;
  console.warn = (...a) => lines.push(a.join(' '));
  return Promise.resolve().then(fn).finally(() => { console.warn = warn; }).then((r) => ({ r, lines }));
}

const ok = async () => ({ statusCode: 200, body: '{"ok":true}' });
const event = (headers = {}, method = 'POST') => ({ httpMethod: method, headers });

test('a verified token passes and logs nothing', async () => {
  firebaseAdmin.__setTestFirebase({ appCheck: fakeAppCheck });
  const h = withAppCheck('normalize-show', ok);
  const { r, lines } = await capture(() => h(event({ 'X-Firebase-AppCheck': 'good-ios' })));
  assert.strictEqual(r.statusCode, 200);
  assert.deepStrictEqual(lines, []);
});

test('log-only: a missing token is logged with the function and platform, and goes through', async () => {
  firebaseAdmin.__setTestFirebase({ appCheck: fakeAppCheck });
  delete process.env.APP_CHECK_ENFORCE_FUNCTIONS;
  const h = withAppCheck('friends', ok);
  const ua = 'MySetlists/4.0.108 CFNetwork/3826 Darwin/25.0.0';
  const { r, lines } = await capture(() => h(event({ 'user-agent': ua })));
  assert.strictEqual(r.statusCode, 200);
  assert.strictEqual(lines.length, 1);
  assert.match(lines[0], /\[app-check\] missing fn=friends platform=ios-native allowed \(log-only\)/);
});

test('log-only: an invalid token is logged with the reason, and goes through', async () => {
  firebaseAdmin.__setTestFirebase({ appCheck: fakeAppCheck });
  const h = withAppCheck('send-email', ok);
  const { r, lines } = await capture(() => h(event({ 'x-firebase-appcheck': 'forged' })));
  assert.strictEqual(r.statusCode, 200);
  assert.match(lines[0], /invalid fn=send-email .*reason=app-check\/invalid-argument allowed/);
});

test('enforcing: missing or invalid answers 401 app_check_failed; a good token still passes', async () => {
  firebaseAdmin.__setTestFirebase({ appCheck: fakeAppCheck });
  process.env.APP_CHECK_ENFORCE_FUNCTIONS = 'true';
  try {
    const h = withAppCheck('normalize-show', ok);
    for (const headers of [{}, { 'X-Firebase-AppCheck': 'forged' }]) {
      const { r, lines } = await capture(() => h(event(headers)));
      assert.strictEqual(r.statusCode, 401);
      assert.strictEqual(JSON.parse(r.body).code, 'app_check_failed');
      assert.strictEqual(r.headers['Cache-Control'], 'no-store');
      assert.match(lines[0], /rejected/);
    }
    const good = await h(event({ 'X-Firebase-AppCheck': 'good-web' }));
    assert.strictEqual(good.statusCode, 200);
  } finally {
    delete process.env.APP_CHECK_ENFORCE_FUNCTIONS;
  }
});

test('enforcing never touches preflights or our own server-to-server calls', async () => {
  firebaseAdmin.__setTestFirebase({ appCheck: fakeAppCheck });
  process.env.APP_CHECK_ENFORCE_FUNCTIONS = 'true';
  process.env.UNSUBSCRIBE_SECRET = process.env.UNSUBSCRIBE_SECRET || 'test-secret';
  try {
    const h = withAppCheck('band-setlist', ok);
    assert.strictEqual((await h(event({}, 'OPTIONS'))).statusCode, 200);
    assert.strictEqual((await h(event({ ...internalProxyHeader() }, 'GET'))).statusCode, 200);
  } finally {
    delete process.env.APP_CHECK_ENFORCE_FUNCTIONS;
  }
});

test('without Firebase credentials (the unit tests) nothing is checked or logged', async () => {
  firebaseAdmin.__setTestFirebase({});
  process.env.APP_CHECK_ENFORCE_FUNCTIONS = 'true';
  const saved = process.env.FIREBASE_PRIVATE_KEY;
  delete process.env.FIREBASE_PRIVATE_KEY;
  try {
    const { r, lines } = await capture(() => withAppCheck('friends', ok)(event({})));
    assert.strictEqual(r.statusCode, 200);
    assert.deepStrictEqual(lines, []);
  } finally {
    delete process.env.APP_CHECK_ENFORCE_FUNCTIONS;
    if (saved) process.env.FIREBASE_PRIVATE_KEY = saved;
  }
});

test('platform: the token says it for certain, else the User-Agent guesses', () => {
  assert.strictEqual(platformOf(event(), '1:1:ios:x'), 'ios');
  assert.strictEqual(platformOf(event(), '1:1:web:x'), 'web');
  assert.strictEqual(platformOf(event({ 'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' })), 'ios-capacitor');
  assert.strictEqual(platformOf(event({ 'User-Agent': 'Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15' })), 'web');
  assert.strictEqual(platformOf(event({})), 'unknown');
  // An iPad's Capacitor web view says Macintosh; its Origin gives it away.
  assert.strictEqual(platformOf(event({ origin: 'capacitor://localhost', 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)' })), 'ios-capacitor');
});

// ── coverage: every function an app calls is wrapped ───────────────────

// Functions no app calls, so a token can never arrive. Each needs its reason.
const UNWRAPPED = {
  // Scheduled (netlify.toml): Netlify invokes them.
  'activity-visibility-sweep': 'scheduled',
  'anniversary-notifications': 'scheduled',
  'band-affinity': 'scheduled',
  'community-stats': 'scheduled',
  'followed-band-notifications': 'scheduled',
  'inbound-email-cleanup': 'scheduled',
  'moderation-sla-reminder': 'scheduled',
  'morning-after': 'scheduled',
  'normalize-shows-sweep': 'scheduled',
  'onsale-reminder': 'scheduled',
  'onsale-scan': 'scheduled',
  'scan-missing-setlists-scheduled': 'scheduled',
  'public-artist-snapshot': 'scheduled',
  'guest-purge': 'scheduled',
  // Background functions: started by a scheduled job or an admin function.
  'followed-band-notifications-background': 'background',
  'onsale-scan-background': 'background',
  'parse-presale-email-background': 'background',
  'admin-resync-setlists-background': 'background',
  'public-artist-snapshot-background': 'background',
  'guest-purge-background': 'background (one-shot nonce from guest-purge)',
  // Called by other services.
  'inbound-email': 'Resend inbound webhook',
  'unsubscribe': 'email links and List-Unsubscribe-Post from mail providers',
  'unfollow-band': 'one-click link in band emails',
  // HTML pages and images that crawlers and link previews fetch.
  'public-artist': 'crawler page',
  'public-artist-song': 'crawler page',
  'public-artist-songs': 'crawler page',
  'public-artists-index': 'crawler page',
  'public-heard': 'crawler page',
  'public-heard-image': 'link-preview image',
  'public-poster': 'link-preview image',
  'public-profile': 'crawler page',
  'public-shared': 'crawler page',
  'public-show': 'crawler page',
  'sitemap': 'crawlers',
};
// Wrapped inside lib/setlistOpsHandler.js.
const SETLIST_OPS = ['accept-proposal', 'propose-setlist', 'reject-proposal', 'resync-show', 'scan-missing-setlists'];

test('every function is wrapped with withAppCheck, or listed with its reason', () => {
  const names = fs.readdirSync(FUNCTIONS).filter((f) => /\.(m?js)$/.test(f));
  const problems = [];
  for (const file of names) {
    const name = file.replace(/\.m?js$/, '');
    const src = fs.readFileSync(path.join(FUNCTIONS, file), 'utf8');
    const wrapped = new RegExp(`withAppCheck\\('${name}'`).test(src);
    if (SETLIST_OPS.includes(name)) {
      if (!/setlistOpHandler\(/.test(src)) problems.push(`${name}: expected setlistOpHandler`);
    } else if (UNWRAPPED[name]) {
      if (/withAppCheck\(/.test(src)) problems.push(`${name}: listed as unwrapped but is wrapped`);
    } else if (!wrapped) {
      problems.push(`${name}: not wrapped with withAppCheck('${name}', …) and not listed in UNWRAPPED`);
    }
  }
  for (const name of Object.keys(UNWRAPPED)) {
    if (!names.some((f) => f.replace(/\.m?js$/, '') === name)) problems.push(`${name}: listed but no such function`);
  }
  assert.deepStrictEqual(problems, []);
  assert.match(read('netlify/functions/lib/setlistOpsHandler.js'), /withCors\(withAppCheck\(op,/);
});

// ── the web client ─────────────────────────────────────────────────────

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue;
      walk(rel, out);
    } else if (/\.(jsx?|mjs)$/.test(entry.name)) out.push(rel);
  }
  return out;
}

test('the web calls functions through apiFetch or authedFetch, never fetch(apiUrl(...))', () => {
  const offenders = [];
  for (const dir of ['lib', 'components', 'app', 'hooks', 'context']) {
    if (!fs.existsSync(path.join(ROOT, dir))) continue;
    for (const file of walk(dir)) {
      if (file === path.join('lib', 'api.js')) continue;
      const src = read(file);
      if (/fetch\(\s*apiUrl\(|\$\{apiUrl\(/.test(src)) offenders.push(file);
    }
  }
  assert.deepStrictEqual(offenders, []);
  const api = read('lib/api.js');
  assert.match(api, /export async function apiFetch/);
  assert.match(api, /return apiFetch\(path, \{ \.\.\.init, headers \}\)/, 'authedFetch sends the App Check token too');
});

test('App Check starts before Auth and Firestore, and debug tokens never reach a Netlify build', () => {
  const fb = read('lib/firebase.js');
  const init = fb.indexOf('initAppCheck(app)');
  assert.ok(init > 0, 'lib/firebase.js starts App Check');
  assert.ok(init < fb.indexOf('initializeAuth('), 'before Auth');
  assert.ok(init < fb.indexOf('getFirestore(app)'), 'before Firestore');
  assert.match(read('next.config.js'), /NETLIFY === 'true' && process\.env\.NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN/);
  for (const f of ['.env.example', 'netlify.toml']) {
    if (fs.existsSync(path.join(ROOT, f))) assert.doesNotMatch(read(f), /APPCHECK_DEBUG_TOKEN\s*=\s*\S/, `${f} carries no debug token`);
  }
});

run('App Check');
