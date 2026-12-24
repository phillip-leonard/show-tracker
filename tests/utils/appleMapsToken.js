// @ts-check
'use strict';

const SITE = 'mysetlists.net';

/** The payload of a JWT, unverified, or null when it can't be read. */
function payloadOf(token) {
  try {
    const payload = JSON.parse(Buffer.from(String(token).trim().split('.')[1], 'base64url').toString('utf8'));
    return payload && typeof payload === 'object' ? payload : null;
  } catch {
    return null;
  }
}

/** "https://mysetlists.net:443/" and "mysetlists.net" name the same host. */
const hostOf = (origin) => origin.trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[:/].*$/, '');

/**
 * Why Apple would refuse this MapKit JS token on the live site, or null when
 * it wouldn't. No token is fine: the map is then OpenStreetMap's. The token
 * itself is never in the answer, which goes to the build log.
 */
function appleMapsTokenProblem(token, { site = SITE, now = Date.now() } = {}) {
  if (!token || !String(token).trim()) return null;
  const payload = payloadOf(token);
  if (!payload) return "isn't a token that can be read";
  if (payload.exp !== undefined && !(Number(payload.exp) * 1000 > now)) return 'has expired';
  // No origin: the token works on any domain.
  if (payload.origin === undefined) return null;
  const hosts = (Array.isArray(payload.origin) ? payload.origin : String(payload.origin).split(',')).map((o) => hostOf(String(o)));
  if (hosts.includes(site)) return null;
  return `is for "${hosts.join(', ')}", not ${site}, so Apple would refuse it there`;
}

module.exports = { appleMapsTokenProblem };
