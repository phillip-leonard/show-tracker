/**
 * Firebase App Check on the website (5.60.65).
 *
 * reCAPTCHA v3 or reCAPTCHA Enterprise (5.60.69), with automatic refresh.
 * Which one depends on the site key that is set (recaptchaChoice):
 *   - NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY: reCAPTCHA Enterprise, a key
 *     from the Google Cloud console, registered in Firebase App Check as
 *     "reCAPTCHA Enterprise". It wins when both are set.
 *   - NEXT_PUBLIC_RECAPTCHA_V3_SITE_KEY: reCAPTCHA v3, a score-based key from
 *     google.com/recaptcha/admin (a personal Google account can make one; the
 *     Cloud console's Enterprise page can ask for an organization), registered
 *     in Firebase App Check as "reCAPTCHA" with the key's secret. The secret
 *     goes only into the Firebase console, never into Netlify or the repo.
 * The provider has to match what the Firebase console has for the web app,
 * so set one of the two. Once App Check is on,
 * Firebase attaches its token to Firestore, Auth and Storage requests by
 * itself, and lib/api.js apiFetch() sends it to our functions as
 * `X-Firebase-AppCheck` (checked, log-only, by netlify/functions/lib/appCheck.js).
 *
 * WHERE IT RUNS (appCheckPlan):
 *   - in a browser on mysetlists.net / www.mysetlists.net (the hosts the
 *     reCAPTCHA key allows; NEXT_PUBLIC_APPCHECK_HOSTS overrides the list)
 *   - not in the Capacitor app: reCAPTCHA can't run from capacitor://localhost,
 *     and 3.13.x builds are retired by minSupportedIosVersion rather than updated
 *   - not on deploy previews: their netlify.app host isn't on the key, and
 *     allowing all of netlify.app would let any Netlify site mint our tokens.
 *     Previews run without tokens, which is fine until Firestore enforcement
 *   - on localhost only with a debug token, NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN,
 *     which belongs in .env.local and never in Netlify (next.config.js fails
 *     a Netlify build that has one: it would be public in the bundle)
 *   - anywhere a debug token was set on the page before the app loaded
 *     (`self.FIREBASE_APPCHECK_DEBUG_TOKEN`, how Playwright runs: from a
 *     GitHub secret, through addInitScript). The SDK reads it itself; a token
 *     is only useful if it's registered in the Firebase console.
 *
 * No site key (neither variable) means no App Check:
 * the site keeps working exactly as before.
 */

import { initializeAppCheck, ReCaptchaEnterpriseProvider, ReCaptchaV3Provider, getToken } from 'firebase/app-check';

const DEFAULT_HOSTS = ['mysetlists.net', 'www.mysetlists.net'];
const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

/** Pure: which reCAPTCHA provider and site key, or null when neither key is set. Enterprise wins. */
export function recaptchaChoice({ enterpriseKey, v3Key }) {
  const enterprise = (enterpriseKey || '').trim();
  if (enterprise) return { kind: 'enterprise', siteKey: enterprise };
  const v3 = (v3Key || '').trim();
  if (v3) return { kind: 'v3', siteKey: v3 };
  return null;
}

/** Pure: whether App Check starts, and with which debug token if any. */
export function appCheckPlan({ isBrowser, isNative, siteKey, hostname, hosts, debugToken, presetDebugToken }) {
  if (!isBrowser || isNative || !siteKey) return { enabled: false, debugToken: null };
  if (presetDebugToken) return { enabled: true, debugToken: null };
  if (LOCAL_HOSTS.includes(hostname)) {
    return debugToken ? { enabled: true, debugToken } : { enabled: false, debugToken: null };
  }
  const allowed = hosts && hosts.length ? hosts : DEFAULT_HOSTS;
  return { enabled: allowed.includes(hostname), debugToken: null };
}

function isCapacitorNative() {
  try {
    const { Capacitor } = require('@capacitor/core');
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/** Starts App Check for `app`, or returns null where it doesn't run. Call before Auth and Firestore. */
export function initAppCheck(app) {
  const isBrowser = typeof window !== 'undefined';
  // Each variable is named in full so Next.js inlines it into the bundle.
  const choice = recaptchaChoice({
    enterpriseKey: process.env.NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY,
    v3Key: process.env.NEXT_PUBLIC_RECAPTCHA_V3_SITE_KEY,
  });
  const plan = appCheckPlan({
    isBrowser,
    isNative: isBrowser && isCapacitorNative(),
    siteKey: choice ? choice.siteKey : '',
    hostname: isBrowser ? window.location.hostname : '',
    hosts: (process.env.NEXT_PUBLIC_APPCHECK_HOSTS || '').split(',').map((h) => h.trim()).filter(Boolean),
    debugToken: process.env.NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN || '',
    presetDebugToken: isBrowser ? self.FIREBASE_APPCHECK_DEBUG_TOKEN : undefined,
  });
  if (!plan.enabled) return null;
  if (plan.debugToken) self.FIREBASE_APPCHECK_DEBUG_TOKEN = plan.debugToken;
  try {
    return initializeAppCheck(app, {
      provider: choice.kind === 'enterprise'
        ? new ReCaptchaEnterpriseProvider(choice.siteKey)
        : new ReCaptchaV3Provider(choice.siteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (error) {
    console.warn('App Check did not start', error);
    return null;
  }
}

const TOKEN_WAIT_MS = 3000;

/**
 * `{ 'X-Firebase-AppCheck': token }`, or `{}` when there's no App Check or
 * no token within three seconds. Never throws: the functions only log a
 * missing token, so a call must never fail or stall because of it.
 */
export async function appCheckHeaders(appCheck) {
  if (!appCheck) return {};
  try {
    const result = await Promise.race([
      getToken(appCheck, false),
      new Promise((resolve) => setTimeout(() => resolve(null), TOKEN_WAIT_MS)),
    ]);
    return result && result.token ? { 'X-Firebase-AppCheck': result.token } : {};
  } catch {
    return {};
  }
}
