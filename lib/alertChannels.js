// lib/alertChannels.js
//
// Push and email, switched separately, for the alerts the daily jobs send
// (notificationPrefs.followedBands, .venueBucketList and, since 5.49.2,
// .anniversaries). The jobs read them in
// netlify/functions/lib/pushDelivery.js's prefFor;
// lib/__tests__/alertChannels.test.js keeps the two in step.
//
// Before 5.49.0 an alert had one `method` ('both' | 'push' | 'email'). A
// profile still carrying only that reads the same here, and every save
// writes `method` too, so an app or server from before then reads the
// new booleans the way they were meant ('none' sends neither).

// Alerts whose email is off until the user turns it on (5.60.73): the
// morning after a show, a push the same day is enough.
export const EMAIL_OFF_BY_DEFAULT = new Set(['morningAfter']);

/** { push, email } for one alert's prefs. Both default on, email off for EMAIL_OFF_BY_DEFAULT. */
export function alertChannels(pref, key) {
  const method = pref?.method || (EMAIL_OFF_BY_DEFAULT.has(key) ? 'push' : 'both');
  return {
    push: typeof pref?.push === 'boolean' ? pref.push : method === 'both' || method === 'push',
    email: typeof pref?.email === 'boolean' ? pref.email : method === 'both' || method === 'email',
  };
}

/** The prefs with one channel changed, `method` kept in step. */
export function withChannel(pref, channel, on, key) {
  const next = { ...alertChannels(pref, key), [channel]: !!on };
  const method = next.push && next.email ? 'both' : next.push ? 'push' : next.email ? 'email' : 'none';
  return { ...pref, push: next.push, email: next.email, method };
}
