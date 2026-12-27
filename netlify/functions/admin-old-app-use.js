/**
 * admin-old-app-use — how many people still use the Capacitor (3.x) app,
 * for Admin → Tools → App versions (5.60.91). Read-only.
 *
 * GET → {
 *   last7, last30: { accounts, includesYou }   signed-in accounts seen
 *   lastRequestAt: ms | null                   any request, signed in or not
 * }
 * Counts only: no names or ids. How it's recorded: lib/oldAppUse.js.
 *
 * Auth header: Authorization: Bearer {idToken}   401 without, 403 unless isAdmin.
 */

const { withAppCheck } = require('./lib/appCheck');
const { withCors } = require('./lib/cors');
const { getDb } = require('./lib/firebaseAdmin');
const { requireAdmin } = require('./lib/requestAuth');
const { readOldAppUse } = require('./lib/oldAppUse');

const HEADERS = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Cache-Control': 'no-store',
};
const reply = (statusCode, body) => ({ statusCode, headers: HEADERS, body: JSON.stringify(body) });

async function handler(event) {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers: HEADERS, body: '' };
  if (event.httpMethod !== 'GET') return reply(405, { error: 'Method not allowed' });
  const admin = await requireAdmin(event, HEADERS);
  if (admin.response) return admin.response;
  try {
    return reply(200, await readOldAppUse(getDb(), admin.uid));
  } catch (e) {
    console.error('[admin-old-app-use]', e.message);
    return reply(500, { error: 'Couldn’t count old app use. Try again in a moment.' });
  }
}

exports.handler = withCors(withAppCheck('admin-old-app-use', handler));
