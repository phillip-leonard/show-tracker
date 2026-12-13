/**
 * Where the website starts App Check, and with which reCAPTCHA
 * (lib/appCheckClient.js, 5.60.65; reCAPTCHA v3 since 5.60.69).
 *
 *   node --experimental-loader ./lib/__tests__/alias-loader.mjs lib/__tests__/appCheckPlan.test.js
 */

import assert from 'assert';
import { appCheckPlan, recaptchaChoice } from '@/lib/appCheckClient';

const base = { isBrowser: true, isNative: false, siteKey: 'site-key', hostname: 'mysetlists.net', hosts: [], debugToken: '', presetDebugToken: undefined };
const plan = (over) => appCheckPlan({ ...base, ...over });

let failed = 0;
const cases = [
  ['production starts it', plan({}), { enabled: true, debugToken: null }],
  ['www too', plan({ hostname: 'www.mysetlists.net' }), { enabled: true, debugToken: null }],
  ['not on the server', plan({ isBrowser: false }), { enabled: false, debugToken: null }],
  ['not in the Capacitor app', plan({ isNative: true }), { enabled: false, debugToken: null }],
  ['not without a site key', plan({ siteKey: '' }), { enabled: false, debugToken: null }],
  ['not on a deploy preview', plan({ hostname: 'deploy-preview-12--setlisttracker.netlify.app' }), { enabled: false, debugToken: null }],
  ['a preview with a debug token set on the page (Playwright)', plan({ hostname: 'deploy-preview-12--setlisttracker.netlify.app', presetDebugToken: 'x' }), { enabled: true, debugToken: null }],
  ['localhost needs a debug token', plan({ hostname: 'localhost' }), { enabled: false, debugToken: null }],
  ['localhost with one', plan({ hostname: 'localhost', debugToken: 'dbg' }), { enabled: true, debugToken: 'dbg' }],
  ['the debug token is ignored off localhost', plan({ debugToken: 'dbg' }), { enabled: true, debugToken: null }],
  ['reCAPTCHA v3 key alone', recaptchaChoice({ v3Key: 'v3-key' }), { kind: 'v3', siteKey: 'v3-key' }],
  ['Enterprise key alone', recaptchaChoice({ enterpriseKey: 'ent-key' }), { kind: 'enterprise', siteKey: 'ent-key' }],
  ['Enterprise wins when both are set', recaptchaChoice({ enterpriseKey: 'ent-key', v3Key: 'v3-key' }), { kind: 'enterprise', siteKey: 'ent-key' }],
  ['a blank Enterprise key falls through to v3', recaptchaChoice({ enterpriseKey: '  ', v3Key: 'v3-key' }), { kind: 'v3', siteKey: 'v3-key' }],
  ['neither key: no App Check', recaptchaChoice({ enterpriseKey: undefined, v3Key: '' }), null],
  ['NEXT_PUBLIC_APPCHECK_HOSTS overrides the list', plan({ hostname: 'staging.mysetlists.net', hosts: ['staging.mysetlists.net'] }), { enabled: true, debugToken: null }],
];
for (const [name, got, want] of cases) {
  try {
    assert.deepStrictEqual(got, want);
    console.log(`  ✓ ${name}`);
  } catch (e) {
    failed++;
    console.log(`  ✗ ${name}\n    ${e.message}`);
  }
}
console.log(`\nappCheckPlan: ${cases.length - failed} passed, ${failed} failed`);
if (failed) process.exit(1);
