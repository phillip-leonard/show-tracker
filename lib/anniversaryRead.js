/**
 * anniversaryRead — which unread notifications opening a show clears
 * (5.60.57). An anniversary reminder's id is fixed,
 * anniversary_{uid}_{showId}_{year} (netlify/functions/lib/anniversaryAlerts.js),
 * so opening the show, however you got there (the email's button, the push,
 * the inbox or the list), marks that show's reminders read and the badge
 * drops. Before, only a push tap marked one read, and not when the tap
 * launched the app, since nobody was signed in yet at that moment.
 *
 * CommonJS, no imports: the web (context/AppContext.jsx) requires it, and
 * the native app's NotificationRules.anniversaryIds follows the same rule
 * (fixtures/notifications/anniversary-read.json pins both).
 */

function isAnniversaryOfShow(id, uid, showId) {
  if (typeof id !== 'string' || !uid || !showId) return false;
  const prefix = `anniversary_${uid}_${showId}_`;
  return id.startsWith(prefix) && /^\d{4}$/.test(id.slice(prefix.length));
}

/** The ids among `unreadIds` that opening `showId` marks read. */
function anniversaryIdsForShow(unreadIds, uid, showId) {
  return (unreadIds || []).filter((id) => isAnniversaryOfShow(id, uid, showId));
}

module.exports = { isAnniversaryOfShow, anniversaryIdsForShow };
