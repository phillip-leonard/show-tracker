'use strict';

/**
 * appCheck — Firebase App Check on the Netlify functions (5.60.65).
 *
 *   exports.handler = withCors(withAppCheck('normalize-show', handler));
 *
 * The website (lib/firebase.js, reCAPTCHA Enterprise) and the native app
 * (AppCheckSetup, App Attest) send `X-Firebase-AppCheck` on every call
 * (lib/api.js apiFetch; APIClient.swift). This checks it with the Admin SDK.
 *
 * LOG-ONLY BY DEFAULT. A missing or invalid token is logged with the
 * function and the platform, and the request goes through. Capacitor
 * builds (3.13.x) can't send a token until they're past
 * minSupportedIosVersion, so rejecting now would lock them out.
 *
 * ENFORCING is one Netlify env var, Phillip's step in the runbook, only
 * after the console metrics are clean:
 *   APP_CHECK_ENFORCE_FUNCTIONS=true  → 401 { code: 'app_check_failed' }
 *
 * Never checked:
 *   - OPTIONS preflights
 *   - our own server-to-server calls (internalProxyHeader, lib/proxyLimit.js)
 *   - anywhere Firebase isn't configured (the unit tests call handlers
 *     directly with no credentials), unless a test double is set
 *
 * Functions that no app calls (scheduled jobs, background functions, the
 * inbound-email webhook, email-link endpoints, and the public pages and
 * images crawlers fetch) aren't wrapped at all: tests/security/appCheck.test.js
 * lists each one and fails if a new function is neither wrapped nor listed.
 */

const { getAdminAppCheck, isAppCheckConfigured } = require('./firebaseAdmin');
const { isInternalCall } = require('./proxyLimit');
const { isOldApp, noteOldApp } = require('./oldAppUse');

const HEADER = 'x-firebase-appcheck';

function header(event, name) {
  const h = (event && event.headers) || {};
  const key = Object.keys(h).find((k) => k.toLowerCase() === name);
  return key ? String(h[key] || '') : '';
}

function enforcing() {
  return String(process.env.APP_CHECK_ENFORCE_FUNCTIONS || '').toLowerCase() === 'true';
}

/**
 * Where the request seems to come from, for the log line only: never a
 * reason to trust or refuse anything. A verified token's app id says it for
 * certain, and so does the Capacitor app's Origin; without either, the
 * User-Agent guesses.
 */
function platformOf(event, appId) {
  if (appId) {
    if (appId.includes(':ios:')) return 'ios';
    if (appId.includes(':web:')) return 'web';
    if (appId.includes(':android:')) return 'android';
  }
  if (isOldApp(event)) return 'ios-capacitor';
  const ua = header(event, 'user-agent');
  if (!ua) return 'unknown';
  if (/CFNetwork/i.test(ua)) return 'ios-native';
  // Capacitor's WKWebView: an iPhone or iPad UA without Safari's token.
  if (/\b(iPhone|iPad)\b/.test(ua) && !/Safari\//.test(ua)) return 'ios-capacitor';
  if (/Mozilla\//.test(ua)) return 'web';
  return 'other';
}

/**
 * checkAppCheck(event, name) → { ok, status, platform }
 *   status: 'verified' | 'missing' | 'invalid' | 'skipped'
 *   ok:     false only when enforcing and the token is missing or invalid
 */
async function checkAppCheck(event, name) {
  if (!event || event.httpMethod === 'OPTIONS') return { ok: true, status: 'skipped' };
  if (isInternalCall(event)) return { ok: true, status: 'skipped' };
  if (!isAppCheckConfigured()) return { ok: true, status: 'skipped' };

  const token = header(event, HEADER);
  let status = 'missing';
  let appId = null;
  let reason = '';
  if (token) {
    try {
      const result = await getAdminAppCheck().verifyToken(token);
      appId = result && result.appId;
      status = 'verified';
    } catch (e) {
      status = 'invalid';
      reason = (e && (e.code || e.message)) || 'unknown';
    }
  }
  const platform = platformOf(event, appId);
  if (status === 'verified') return { ok: true, status, platform };

  const enforce = enforcing();
  console.warn(`[app-check] ${status} fn=${name} platform=${platform}${reason ? ` reason=${reason}` : ''} ${enforce ? 'rejected' : 'allowed (log-only)'}`);
  return { ok: !enforce, status, platform };
}

const REJECTED_BODY = JSON.stringify({
  error: 'This app couldn’t be verified. Update MySetlists and try again.',
  code: 'app_check_failed',
});

/** Wraps a Lambda-style handler. Put it inside withCors so a 401 still gets CORS headers. */
function withAppCheck(name, handler) {
  if (typeof name !== 'string' || typeof handler !== 'function') {
    throw new Error('withAppCheck(name, handler)');
  }
  return async function appCheckWrapped(event, context) {
    const check = await checkAppCheck(event, name);
    if (!check.ok) {
      return {
        statusCode: 401,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        body: REJECTED_BODY,
      };
    }
    // Beside the handler, not before it: counting old app use never slows it.
    const noted = noteOldApp(event, name);
    try {
      return await handler(event, context);
    } finally {
      await noted;
    }
  };
}

module.exports = { withAppCheck, checkAppCheck, platformOf, HEADER };
