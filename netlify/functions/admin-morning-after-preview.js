/**
 * admin-morning-after-preview — the morning-after push and email, for an
 * admin to look at and send to themselves (5.60.73). Admin → Emails →
 * "Morning after a show" (components/admin/MorningAfterCard.jsx).
 * The request, the answer and who may call it: lib/adminAlertPreview.js.
 *
 * sample: 'confirmed' | 'unconfirmed' | 'no_setlist' | 'several'
 *
 * Built from the caller's latest shows (and their next upcoming show for
 * 'unconfirmed') as if they were last night, so a test push opens a real
 * screen; sample data where they have none. Nothing is recorded.
 */

const { withAppCheck } = require('./lib/appCheck');
const { adminAlertPreview } = require('./lib/adminAlertPreview');
const { morningAfterEmail, morningAfterPush } = require('./lib/morningAfterAlerts');
const { morningAfterMessage } = require('../../lib/morningAfter');
const { newForYou } = require('../../lib/songFacts');
const { compareShowDates, toIsoDate } = require('../../lib/showDate');

const SAMPLES = ['confirmed', 'unconfirmed', 'no_setlist', 'several'];
const SAMPLE_SHOWS = [
  { id: 'sample-goose', artist: 'Goose', venue: 'Red Rocks', city: 'Morrison, CO', date: '2026-06-16', setlist: ['Arcadia', 'Hot Tea', 'Tumble', 'Madhuvan', 'Hungersite', 'Rockdale'].map((name) => ({ name })) },
  { id: 'sample-phish', artist: 'Phish', venue: 'Madison Square Garden', city: 'New York, NY', date: '2026-06-16', setlist: [{ name: 'Tweezer' }] },
];

let testSend = null;
/** Tests: replaces FCM's send(message). */
function __setTestSend(fn) { testSend = fn; }

async function build(db, uid, sample) {
  const read = async (name) => (await db.collection(`users/${uid}/${name}`).get()).docs.map((d) => ({ ...d.data(), id: d.id }));
  const own = (await read(sample === 'unconfirmed' ? 'upcomingShows' : 'shows')).filter((s) => s.artist && toIsoDate(s.date));
  own.sort((a, b) => compareShowDates(b.date, a.date));
  const withSetlist = own.filter((s) => (s.setlist || []).length);
  const from = sample === 'confirmed' || sample === 'several' ? withSetlist : own;
  const need = sample === 'several' ? 2 : 1;
  const mine = from.length >= need;
  const shows = (mine ? from : SAMPLE_SHOWS).slice(0, need);
  const counts = newForYou(mine ? own : SAMPLE_SHOWS);
  const setlistIn = sample !== 'no_setlist';
  const entries = shows.map((show) => ({ show: { ...show, festivalId: null }, setlistIn, newForYou: counts[show.id] || null }));
  const message = morningAfterMessage(sample === 'unconfirmed' ? { unconfirmed: entries } : { confirmed: entries });
  return {
    email: morningAfterEmail(message, shows),
    push: morningAfterPush(message),
    source: mine ? 'your_shows' : 'sample',
    items: shows.map((s) => ({ type: 'show', artist: s.artist, venue: s.venue, date: s.date })),
  };
}

exports.handler = adminAlertPreview({
  name: 'admin-morning-after-preview', type: 'morning_after', samples: SAMPLES, testSend: () => testSend, build,
});

exports.__setTestSend = __setTestSend;

// App Check, log-only until APP_CHECK_ENFORCE_FUNCTIONS (lib/appCheck.js, 5.60.65).
exports.handler = withAppCheck('admin-morning-after-preview', exports.handler);
