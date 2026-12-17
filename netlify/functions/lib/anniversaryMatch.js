// netlify/functions/lib/anniversaryMatch.js
//
// Month-day matching for the daily anniversary job
// (netlify/functions/anniversary-notifications.js). Its own module so the
// rule can be tested without loading Firebase or the email senders.
//
// Show dates go through isoDate (publicPageHtml.js, the CommonJS mirror of
// toIsoDate in lib/utils.js). Ticket-scanner shows store setlist.fm's
// "23-10-2019"; sliced as YYYY-MM-DD that read as month-day "10-20" and
// year "23-1", so those shows never got a reminder.
//
// Since 5.60.71 "today" is the user's local day where a time zone is
// stored (localIsoDateIn below), and the UTC date otherwise. Before, it
// was the UTC date for everyone, and that was deliberate: no per-user
// time zone was read, and the job runs at 13:00
// UTC (netlify.toml), when the UTC date is the local date everywhere from
// UTC-11 to UTC+10: all of the Americas, Europe, Africa and most of Asia
// and Australia. UTC+11 and later (New Zealand, the Pacific) are already on
// tomorrow at that hour; with a stored zone they now get it on their own
// day. Most users have none, so moving the schedule still needs a time
// zone for everyone first.

const { isoDate } = require('./publicPageHtml');

function utcIsoDate(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

// The user's own calendar day (5.60.71). The only time zone stored for a
// user is the one on-sale alerts keep, alertSettings/{uid}.timezone; with
// none, or one Intl doesn't know, the UTC date above, which at the job's
// hour is the local date from UTC-11 to UTC+10.
function localIsoDateIn(timeZone, now = new Date()) {
  if (!timeZone || typeof timeZone !== 'string') return utcIsoDate(now);
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
    }).formatToParts(now);
    const get = (type) => parts.find((p) => p.type === type)?.value;
    const iso = `${get('year')}-${get('month')}-${get('day')}`;
    return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : utcIsoDate(now);
  } catch {
    return utcIsoDate(now);
  }
}

// Years since the show if `dateStr` falls on `todayIso`'s month and day in
// an earlier year, else null. Dates in neither stored format are skipped.
function anniversaryYearsAgo(dateStr, todayIso) {
  const iso = isoDate(dateStr);
  if (!iso || iso.slice(5) !== todayIso.slice(5)) return null;
  const yearsAgo = Number(todayIso.slice(0, 4)) - Number(iso.slice(0, 4));
  return yearsAgo > 0 ? yearsAgo : null;
}

module.exports = { utcIsoDate, localIsoDateIn, anniversaryYearsAgo };
