# Changelog

All notable changes to mysetlists.net are documented here.

---

## [5.60.91] — 2026-12-27

Ships in **iOS 3.13.107** (Capacitor). The native app doesn't change.

**Admin: how many people still use the old iPhone app.**

- Admin → Tools → App versions shows the signed-in accounts that used the
  Capacitor (3.x) app in the last 7 and 30 days, and when anyone last used it,
  signed in or not. Counts only, no names.
- The server records it from requests the old app already makes, so it counts
  versions already on people's phones. Counting starts when this deploys.
- The record is the account and the time of its last use. It goes when the
  account is deleted.
- The App Check log names the Capacitor app correctly on an iPad.

## [5.60.90] — 2026-12-26

Ships in **iOS 3.13.106** (Capacitor) and **native 4.2.24**. Nothing changes on
the website.

**How to use MySetlists stays up to date.**

- A PR that changes what a user can see or do now updates the guide too
  (`CLAUDE.md`, and a checklist in the new PR template).
- `tests/guide/guideCoverage.test.js` fails when a sidebar page or a Library
  page in the app has no topic in its guide. The Lint workflow runs it on every
  PR.
- The app hides guide topics that need a newer version (`since` in
  `public/native/how-to-use.json`).
- A PR that changes only the app and `public/native/` counts as native only.

## [5.60.89] — 2026-12-26

Ships in **iOS 3.13.105** (Capacitor) and **native 4.2.23**.

**What's new in the native app is up to date.**

- Entries for every App Store version so far (4.0.0, 4.2.0 and 4.2.15), and one
  for the next release. The last entry was 4.0.59.
- After an update, What's new opens with everything since the version you had.
  It used to open only if the exact version you installed had an entry.
- Entries for a release that isn't out yet go in `laterReleases` in
  `public/native/whats-new.json`. Apps hide what's newer than themselves, and
  versions before 4.2.23 don't read it.

## [5.60.88] — 2026-12-26

Ships in **iOS 3.13.104** (Capacitor). No native build: the native app reads its
guide from the website, so every installed version gets the new one.

**How to use MySetlists, rewritten on the website and in the app.**

- Both guides are organized by what you want to do, with one short topic per
  task and the button names as they appear on screen.
- **Website** (`/how-to-use/`): section links at the top, questions that open
  one at a time, and a "Needs a free account" note when you're signed out. The
  text moved out of the page into `lib/howToUse.js`, checked by
  `tests/web/howToUse.test.js`.
- **App** (`public/native/how-to-use.json`): written for the version in the App
  Store. Topics that need a newer version wait until that version is out.

## [5.60.87] — 2026-12-26

Ships in **iOS 3.13.103** (Capacitor). The native app is unchanged.

**Buttons that did nothing now work.**

- **Add friend**, at the top of Friends, opens Find Friends.
- **You can remove a friend** from their card, after a confirmation. It takes
  each of you off the other's list and keeps everyone's shows.
- The **Message** button on friend cards is gone: there is no messaging.
- **Tag friends** opens on a show opened from Stats or from Shows Together. It
  used to open only on My Shows. The picker is now rendered once, by the app
  shell.
- A show's "View full artist stats" link opened Stats unfiltered. It is now
  "All your shows by this artist" and opens My Shows with that filter.
- On a phone, a show's "Add a song" row and Find Friends' "Send Request" button
  no longer run off the right edge. **Block** on a friend card is a word instead
  of an icon that could shrink to nothing.

## [5.60.86] — 2026-12-26

Ships in **iOS 3.13.102** (Capacitor). The native app gets the same button in
its own PR.

**"Find these for me" for the shows that aren't on your map.**

- Shows added from setlist.fm before 5.60.78 were saved without their state, so
  the map couldn't tell which Oakland or Portland they were in. The list under
  the map can now look them up: setlist.fm for the show it came from, or
  Ticketmaster for the venue.
- You see each place and where it came from first. Nothing is saved until you
  choose "Save".
- **Still never a guess.** setlist.fm counts only when it has the show in the
  same city, and Ticketmaster only when every venue by that exact name in a city
  of that name is in one state. The rest stay on the list to pick by hand.
- New: `find-show-states`, which only reads. Signed in, 60 requests a day each,
  and its Ticketmaster calls count in `venue-info`'s 1,000 a day.

## [5.60.85] — 2026-12-26

Ships in **iOS 3.13.101** (Capacitor). The native app is unchanged; it already
showed these times as saved.

**An upcoming show at 7:00 PM no longer says 7:00 AM.**

- An upcoming show's page dropped the "PM" from a time typed or scanned in the
  native app. It now reads AM and PM. 24-hour times from Ticketmaster still
  show as before.
- A time that could be morning or evening ("7:00"), or isn't a clock time
  ("Doors at 7"), is shown as typed instead of guessed or hidden.
- Only the display was wrong. The saved times were right and haven't changed.

## [5.60.84] — 2026-12-26

Ships in **iOS 3.13.100** (Capacitor). The native app is unchanged; its
screens for this come next. Nothing looks different on the website.

**Every upcoming concert at the venues on your bucket list, by any band** (the
server half).

- The daily followed-band job now also checks each venue on anyone's venue
  bucket list with Ticketmaster, once however many people list it, after the
  bands are done. No new scheduled function and no new alerts.
- Two bands at one venue on one day stay two shows. The rules for cancelled,
  postponed, repeated, parking and VIP listings are the tour dates list's.
- A venue is matched by its Ticketmaster id. Records that could be two
  different places are never guessed between.
- Shows Ticketmaster doesn't sell are added when a followed band's own site or
  email has them at that venue.
- New: `venue-dates` answers with the caller's own venues, guests included.
  `venueDates` is server only. At most about 400 Ticketmaster calls a day.
- `scripts/report-venue-dates.js` counts the venues and how many are covered.

## [5.60.83] — 2026-12-24

Ships in **iOS 3.13.99** (Capacitor). The native app is unchanged.

**The homepage is in Plus Jakarta Sans again.** Its stylesheet and Tailwind's
`font-sans` asked for the font by name, but `next/font/local` registers it under
generated names, so that text fell back to a system font. `app/layout.jsx` now
exposes the family as `--font-jakarta`, and both use it.
`tests/ci/brandFont.test.js` fails if a stylesheet names the font again.

## [5.60.82] — 2026-12-24

Ships in **iOS 3.13.98** (Capacitor) and **native 4.2.14**.

**The show map always ends in a map or a message.**

- The Apple Maps token on the live site was for `mysetlist.net`, so Apple
  refused it. It was replaced on 2026-12-24. `tests/utils/pre-deploy-checks.js`
  now fails a production build whose token isn't for `mysetlists.net`, has
  expired or can't be read. No token is still fine: the map is OpenStreetMap's.
- Website: "Placing your shows…" gives up after 20 seconds and offers "Try
  again". When OpenStreetMap, the last resort, can't load either, the page says
  so instead of leaving an empty box. A map that's still loading says that too.
- Native: the same for "Placing your shows". The map is asked for whenever the
  numbers arrive without one, not only if they were there when the screen
  opened (`ShowMapLoad`). A `places` that doesn't decode is reported to
  Crashlytics by field, without its contents, and the other numbers still load.

## [5.60.81] — 2026-12-23

Ships in **iOS 3.13.97** (Capacitor). The native app is unchanged: it already
asks Apple Maps when `venue-info` has no place.

**A map on every upcoming show and venue page:** the website drew one only when
Ticketmaster gave the venue's coordinates, and nothing otherwise. It now shows
the city, says so, and puts no pin on it.

- `venue-info` answers with `cityAt` (`resolvePlace`, `lib/showPlaces.js`) when
  the venue's place isn't known. Two cities of one name give none.
- `venue-info` logs when `TICKETMASTER_API_KEY` is missing. It was silent, and
  every production answer checked on 2026-12-23 was empty.

## [5.60.80] — 2026-12-23

Ships in **iOS 3.13.96** (Capacitor) and **native 4.2.13**.

**The venue on an upcoming show:** the map, address, directions, what to know
before you go, and bars and restaurants nearby, as on the venue page. Shown on
upcoming shows and on shows logged ahead of their date, until the day is over.

- An upcoming show keeps "Morrison, CO" in `city`, so `showPlace`
  (`lib/venueDetails.js`) and `ShowPlace` (native Core) split it before asking
  `venue-info` or building the venue's key. `fixtures/venues/show-places.json`
  holds the two to the same answers.
- Opening an upcoming show counts toward the 40 new `venue-info` lookups per
  person per day; an answer is kept for everyone for 30 days.
- The two map keys are scoped to "Builds" only in Netlify, and the pre-deploy
  size check leaves them out: with them, the variables came to 4.1 KB, over the
  4 KB a function can take, and deploys stopped.

## [5.60.79] — 2026-12-22

Ships in **iOS 3.13.95** (Capacitor) and **native 4.2.12**.

**A better show map** (`/stats/map/`, and Your show map in the app).

- **Every show at a place:** pick any country, state, city or venue, on the map
  or in the list, for all of its shows, and filter them by venue. A picked city
  opens into its venues.
- **Apple Maps or Google Maps** on the website, as the user picks
  (`lib/mapProvider.js`, kept on the device). Needs
  `NEXT_PUBLIC_APPLE_MAPS_TOKEN` and `NEXT_PUBLIC_GOOGLE_MAPS_KEY`
  (`.env.example`); with one, that one is used. With neither, in the Capacitor
  app, or when the picked one can't load, it's OpenStreetMap. The native app
  already used Apple Maps.
- **One set of pins on all three** (`PlacesMap.jsx`, a small file per map in
  `providers/`): numbered, and joined while they'd overlap (`clusterPins`).
- OpenStreetMap's dark tiles had almost no contrast between land and sea.
- **Venue pins:** the website asks `venue-info` for up to 10 venues when a city
  is opened, which counts toward its 40 new lookups per person per day. The
  native app asks Apple Maps. A venue neither can place stays in the list.
- Privacy policy: the website's map may be Apple's or Google's.

## [5.60.78] — 2026-12-22

Ships in **iOS 3.13.94** (Capacitor) and native 4.2.9. The native screen follows
in its own PR; until then the app opens the web page.

**A map of everywhere you've seen a show** (`/stats/map/`).

- **Server:** `userStats/{uid}.places` (`netlify/functions/lib/showPlaces.js`):
  each city with its coordinates, show count, first and last show and counts by
  year, plus the number of cities, US states and countries. Written with the
  user's other numbers, so web and native agree. Never in `publicUserStats`.
- **Nothing is guessed.** A show is placed only when its city, state and
  country are one place in `config/map-cities.json` (GeoNames, 97,000 places,
  every US and Canadian town with a known population). The rest are listed
  under the map, and picking the right one saves it on those shows.
- **Shows from setlist.fm now keep the state** (US and Canada). It was dropped
  when a show was added, which is why "Portland" could be either one. Shows
  already saved are unchanged.
- **Map:** Leaflet and OpenStreetMap tiles, loaded only on this page. The same
  places are listed under it for screen readers and when tiles don't load.
- `updateShowData` answers whether the write worked.

## [5.60.77] — 2026-12-22

Ships in **iOS 3.13.93** (Capacitor). The native screen follows in its own PR.

**Venue pages say where the venue is and what to know before you go.**

- **`venue-info`** (new function): a venue's address, coordinates, parking,
  accessible seating, rules and box office from Ticketmaster, matched by name,
  city, state and country, never by the nearest guess. Kept for everyone in
  `venueInfo` (server only) for 30 days, 7 when Ticketmaster has no such venue.
  40 lookups per person and 1,000 in all per day, so the daily followed-band
  job keeps its share of the quota.
- **Map** on the website: OpenStreetMap's own embed, loaded only when it's in
  view. Directions, bars and restaurants nearby open Google Maps. Nothing asks
  for the device's location.
- **From the venue:** a verified venue can add doors, coat check, bags, ages,
  parking, transit, food and accessibility in its dashboard. No venue website
  is read automatically: door times and coat check have no reliable source.
- **Security (`firestore.rules`, needs a deploy):** any account could create a
  venue document already marked verified and owned by itself. A new one must now
  be unverified and empty, and an owner can't change who owns the venue, its
  name or its place. The admin check is the shared `isAdmin()`.

## [5.60.76] — 2026-12-22

Ships in **iOS 3.13.92** (Capacitor) and **native 4.2.6**, which only learns the
new link. The native screen follows in its own PR.

**Tour dates for the bands you follow.** A new Tour Dates page, a section on
each followed band's screen, and a link from Profile.

- **No new Ticketmaster calls.** The daily followed-band job already fetched
  every date and kept only the ids. It now stores them in
  `bandTourDates/{hash of the band}` (server only, no rule opens it), merged by
  `netlify/functions/lib/tourDates.js` with the shows bands' own emails announce
  (`presaleIntel`) and with the tour pages that publish schema.org events.
- **Band websites:** only the fixed pages in `config/band-tour-pages.json`
  marked `events: true` are read, once a day, and only their structured data.
  Two today: Widespread Panic and Gregory Alan Isakov. Khruangbin publishes
  it too, but the site's terms forbid robots, so it is only linked to.
- One night is one date: the same day in the same city, or at the same venue,
  is listed once. A night any source calls cancelled is dropped.
- **`tour-dates`** (new function) answers with the caller's own followed bands,
  read from their profile, and the miles from their alert home city. A band not
  checked for four days shows no dates rather than old ones.
- A band followed today has no dates until the next daily run (13:30 UTC).

## [5.60.75] — 2026-12-22

Ships in **iOS 3.13.91** (Capacitor). The native screen follows in its own PR.

**Bring over a setlist.fm account.** Scan / Import has a third tab,
setlist.fm: type a username, confirm "Is this you?", watch the list being read,
review it by year, import. Every band, accounts only.

- **No setlist.fm setlist is stored** (option B). A show keeps its band, date,
  venue, city, tour, `setlistfmId` and `setlistfmUrl`. Songs come only from a
  band archive that permits it (`canStoreSetlist`: El Goose today; the Internet
  Archive through its usual review on My Shows). Phish.net isn't asked. Such a
  show carries `setlistOmitted: 'setlistfm-attended'`, and no scan, re-fetch or
  admin tool fills it in from setlist.fm or Phish.net.
- **`setlistfm-attended`** (new function): one page of the attended list per
  call, and a review of the rows against the caller's shows. Per-IP limit, 300
  pages and 40 reviews per user per day, one-hour cache with no songs in it.
- **`normalize-show`** takes a new input kind, `setlistfm-attended`.
  It writes no friend activity. `fixtures/attended-import/` is its golden case,
  shared with the native app.
- Shared rules are in `lib/attendedImport.js`; paging is the Songs I've heard
  tool's `heardImportPaging.js`.
- An early and a late show at one venue on one day count as one show, as
  everywhere in the app. The review says so.
- **The morning-after job** (5.60.73) follows the same rule: it doesn't look up
  or store a setlist.fm or Phish.net setlist for an imported show, and the
  recap card doesn't promise one.

## [5.60.74] — 2026-12-22

Ships in **iOS 3.13.90** (Capacitor).

**Export your data.** Profile has a new card that makes three files:
`shows.csv`, `songs.csv` and `everything.json`. Accounts only, 30 files a day.

- **`export-my-data`** (new function) reads the caller's own documents; the
  verified token alone decides whose. `lib/exportData.js` picks every field by
  name, so friends, push tokens and internal fields can't get in.
- **setlist.fm and phish.net shows** carry only the songs the person rated,
  noted or added, and the link to the setlist, because those sites don't let us
  hand out their setlists. The card says so.
- **Spreadsheet safety:** a cell starting with `=`, `+`, `-` or `@` gets a
  leading apostrophe. The importer now takes it off again, so "+44" comes back
  as "+44".
- `shows.csv` can be imported back: the same shows, dates and ratings into an
  empty account, nothing new into the original.
- The privacy policy's "Get a Copy of Your Data" names the new card.

## [5.60.73] — 2026-12-22

Ships in **iOS 3.13.89** (Capacitor). Server and website; the native half is a
separate PR.

**The morning after a show.** One push the day after a show, and a card on the
show for a week.

- **Who.** A user with a show dated yesterday (their own day) in their shows,
  or in their upcoming shows and not moved. One message per night, never both,
  and nothing is ever marked attended for them. Two or more shows, or a
  festival day, are one push.
- **When.** 10 am in `alertSettings.timezone`, or 17:00 UTC with none stored.
  If a setlist isn't in, it looks again at noon, 2, 4 and 5 pm and sends once:
  as soon as every setlist is in, or at 5 pm without the song facts.
- **Copy.** "Goose at Red Rocks: 6 songs new to you", "Did you make it to Goose
  last night?", "How was Goose last night?" (`lib/morningAfter.js`).
- **Never twice.** `morningAfterSends/{uid}_{localDate}`, a record per channel
  claimed in a transaction. Server-only in the rules, and in the account
  deletion map.
- **"New for you" has one definition**, `lib/songFacts.js`: the native app's
  rule, now shared, with `fixtures/song-facts/` run by both. The band pages'
  list of what isn't a song and the bust-out threshold live there too.
- **The card** has songs played, new for you, bust-outs and jam-chart versions
  where the source stores them, times seen, tagged friends, "Rate the night"
  and Share. A number that isn't known, or is zero, isn't shown.
- **The image** (`/api/my-poster` with `showId`) has band, venue, date, those
  numbers and the setlist's source. No rating, note or name.
- **Preference** "Morning after a show" (`notificationPrefs.morningAfter`):
  push on, email off. With push off, the inbox entry and the card remain.
- **Setlists for last night** are asked for by date, one call per band per
  check, and `search-setlists` caches a show from the last two days for an hour
  rather than six.
- **Admin → Emails → Morning after a show**: preview and test to yourself.
- **Off until `MORNING_AFTER_ENABLED=true`** is set in Netlify. Until then the
  hourly `morning-after` function logs what it would have sent.

## [5.60.72] — 2026-12-22

Ships in **iOS 3.13.88** (Capacitor). Website only; the native app is
unchanged and needs no new build.

**The homepage's sample shows are real.** Four things on the landing page were
wrong:

- **Phish, 10/31/94.** Set II was The Beatles' White Album, not Sgt. Pepper's.
  The hero card now says so and lists its first six songs in phish.net's order.
- **Three sample shows never happened** (Billy Strings 9/14/24, Goose 11/1/23,
  Trey Anastasio Band 3/2/25). They're replaced by Billy Strings in Asheville
  (2/17/24, the second of three nights), Goose at Radio City (6/24/22) and Trey
  Anastasio Band at the Beacon (11/29/25).
- **Ratings** are out of 10 everywhere on the page, as in the app, and the
  Phish show is 9.6 wherever it appears.
- **"Setlist data from"** lists every source that's live: setlist.fm,
  phish.net, elgoose.net and the Internet Archive. Step 01 no longer credits
  setlist.fm with "all 23 songs" of a 51-entry phish.net setlist.

Also removed `src/components/marketing/LandingPage.jsx` and its CSS, an older
copy nothing imported.

## [5.60.71] — 2026-12-16

Ships in **iOS 3.13.87** (Capacitor). Server and website; the native app is
unchanged and needs no new build.

**Anniversary reminders: one a day, and a festival once a year.** A user with
several shows on one month and day used to get an email and a push for each,
and a three-day festival reached them on three days. Now:

- **One per day.** At most one anniversary email and one push per user per
  day, covering everything on that date. Shows on the same night (a show and
  an aftershow) are each an item.
- **One per festival.** A festival with two or more of the user's shows is one
  item, once a year, on the earliest day they attended, and never on its other
  days. A festival with one show is a normal show. Nothing new is stored: the
  rule follows from the show dates, across month and year boundaries.
- **One rule.** `lib/anniversaryDigest.js` (`buildAnniversaryDigest`,
  CommonJS) builds the day's list; the email, the push and the inbox all read
  it.
- **Never twice.** `anniversarySends/{uid}_{localDate}` holds an `email` and a
  `push` record, each claimed in a transaction before sending (as the welcome
  email does) and recorded as sent, skipped or failed. A rerun or two runs at
  once send nothing more; a failed channel is retried, three attempts in all,
  without touching the other. Server-only in the rules, and in the account
  deletion map.
- **The user's own day.** `alertSettings/{uid}.timezone` where it's set (the
  only zone stored), the UTC date otherwise. The job still runs at 13:00 UTC.
- **Copy, no emoji.** Push title and email subject: "5 years ago tonight:
  Goose at Red Rocks Amphitheatre", "4 years ago: Bonnaroo 2022" ("You caught
  12 sets over 3 days."), or "3 shows on this day" ("Goose (2021), Phish (2019)
  and 1 more"; "anniversaries" when a festival is among them). The email uses
  the shared wrapper with dark mode; a festival lists its days and bands rather
  than a row per show. Unsubscribe links and List-Unsubscribe headers as before.
- **Taps.** One show opens the show, one festival the festival
  (`/festivals/?festival=`), several the Shows tab (no app has an "on this
  day" list yet).
- **The inbox** keeps one entry per item with the old id,
  `anniversary_{uid}_{showId}_{year}`; a festival's hangs on its first show, so
  the shipped native app opens and clears it with no change. It carries
  `festivalId` for a later build.
- **Admin → Emails → Anniversary email and push**: preview and a test send to
  yourself (email and, with the admin claim, push to your own devices) for one
  show, one festival, several shows, and a festival plus a show. Built from your
  own shows where you have the right ones, so a test push opens a real screen
  (`admin-anniversary-preview`).
- `scripts/count-anniversary-sends.js`: read-only counts of how often the old
  job sent more than once a day, and how often from a festival's later days.

"Relive this night" on the Shows tab is unchanged and can still offer a show
from a festival's second or third day.

---

## [5.60.70] — 2026-12-13

Ships in **iOS 3.13.86** (Capacitor). Website only; the Capacitor app doesn't
run App Check and the native app is unchanged.

**App Check on the website is reCAPTCHA Enterprise (Fraud Defense) only
again.** 5.60.69 added a reCAPTCHA v3 path, but Firebase no longer accepts
reCAPTCHA Classic registrations ("reCAPTCHA Classic is deprecated, please use
Google Cloud Fraud Defense instead"), so that path could never attest.

- `lib/appCheckClient.js` is back to `ReCaptchaEnterpriseProvider` with
  `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY`; `recaptchaChoice` and
  `NEXT_PUBLIC_RECAPTCHA_V3_SITE_KEY` are gone.
- Its notes now say how it's set up: a score-based key in the
  `show-tracker-d7a4d` Cloud project (Security → Fraud Defense), registered in
  App Check → show-tracker → Fraud Defense by its site key, never its secret;
  and that the token exchange should be checked in a real browser, since an
  automated one can be scored as a bot and get a 403.
- Production has used this setup since today: the exchange returns 200.

---

## [5.60.69] — 2026-12-13

Ships in **iOS 3.13.85** (Capacitor). Website only; the Capacitor app doesn't
run App Check and the native app is unchanged.

**App Check on the website can use reCAPTCHA v3.** The Google Cloud console's
reCAPTCHA Enterprise page can ask for an organization, which a personal Google
account doesn't have. A score-based reCAPTCHA v3 key from
google.com/recaptcha/admin works the same way for App Check.

- `lib/appCheckClient.js` reads `NEXT_PUBLIC_RECAPTCHA_V3_SITE_KEY` as well as
  `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY` (`recaptchaChoice`): with the v3
  key it starts App Check with `ReCaptchaV3Provider`, with the Enterprise key
  `ReCaptchaEnterpriseProvider` as before. Enterprise wins if both are set;
  with neither, nothing starts, as before.
- The v3 key is registered in Firebase console → App Check → Apps → web app
  → **reCAPTCHA**, with the key's secret. The secret goes only there.
- Still log-only; nothing is enforced.

---

## [5.60.68] — 2026-12-12

Ships in **iOS 3.13.84** (Capacitor). Wording only; nothing in either app
changes.

**Privacy policy: guest accounts and feedback after deletion.**

- Data Retention now says that a guest account ("Continue as guest" in the
  iPhone app) is deleted with everything in it after 30 days without use,
  as the daily purge has done since 5.60.66.
- It also says that feedback from any deleted account is kept without the
  account identifier or email address.
- "Last Updated" is now December 12, 2026.

---

## [5.60.67] — 2026-12-12

Ships in **iOS 3.13.83** (Capacitor). Admin-only; nothing in either app
changes.

**Admin → Users: Registered | Guests | All.**

- Registered by default; the choice is kept for the browser session only.
- A guest is the native app's anonymous account, decided only by Auth:
  no provider at all. `admin-list-auth-users` now returns `providers`,
  `guest`, `lastActiveAt` and `purgeDue`, from the same helpers as the
  daily purge (`lib/guestPurge.js`).
- Guest rows say "Guest", with the account's id, when it was made, when it
  was last active, and "Due for purge" once it has been inactive 30 days.
  Guests Auth has that never wrote a profile are listed too.
- The count matches the other filters: "Registered: 84 · Guests: 312".
- A Last active column, sortable; search finds a guest by id.
- The website's guest trials (no account at all) are no longer rows here;
  they stay in the Guest Trials tab.
- **Stats** counts registered accounts only and says how many guests it
  left out. Until Auth answers, every profile counts as registered.

---

## [5.60.66] — 2026-12-12

Ships in **iOS 3.13.82** (Capacitor). Nothing in either app changes; the
Capacitor number moves with the web one.

**Guest accounts nobody came back to are deleted after 30 days.** A guest
(the native app's anonymous account, nothing linked) who never signs up
used to stay forever, with their shows, follows and push tokens.

- **Daily job:** `guest-purge` (scheduled, 04:10 UTC) starts
  `guest-purge-background`, which runs `lib/guestPurge.js`: guests with only
  the anonymous provider, inactive 30 days by Auth's last refresh, sign-in
  or creation (a guest signs in only once, so the refresh time is what
  moves), and not marked `convertedFromGuest`. Each goes through
  `purgeUserData`, the account-deletion purge, then the Auth user.
- **Safety:** a dry run unless `GUEST_PURGE_APPLY=true` (not set); at most
  200 a run (`GUEST_PURGE_CAP`), the longest inactive first; each account is
  read again, disabled, and read a third time before it goes, so one that
  links Google, Apple or a password meanwhile is skipped and re-enabled; one
  log line of counts per run (found, deleted, skipped by reason, failed),
  plus an `adminAuditLog` entry when anything was deleted.
- **Backlog:** `node scripts/purge-guests.js` (dry run, lists what it would
  delete) and `--apply`, with the same helper.
- **Feedback outlives the account, without the link.** `feedback` is now a
  tombstone in `lib/userDataPurge.js`: `submitterUid` becomes `deleted-user`
  and `submitterEmail` is cleared. That applies to every deletion, not just
  guests: until now a deleted account's feedback kept its uid, and the web's
  copy its address.
- `purgeUserData(…, { guest: true })` skips the roadmap-vote scan (the rules
  refuse guests a vote, and the scan reads every roadmap item per account).

---

## [5.60.65] — 2026-12-12

Ships in **iOS 3.13.81** (Capacitor). Nothing in the Capacitor app changes
(App Check doesn't start there); the number moves with the web one. The
native app's half is native 4.0.108.

**Firebase App Check, sending tokens everywhere, enforcing nothing.** Anyone
with the public Firebase config could script guest accounts and call
Firestore and the functions as them. This is the first step to accepting
requests only from the real app and site.

- **Website:** `lib/appCheckClient.js` starts App Check with reCAPTCHA
  Enterprise (auto-refresh) in `lib/firebase.js`, before Auth and Firestore,
  on mysetlists.net only: not in the Capacitor app, not on deploy previews,
  and on localhost only with a debug token from `.env.local`. Without
  `NEXT_PUBLIC_RECAPTCHA_ENTERPRISE_SITE_KEY` nothing starts. `next.config.js`
  fails a Netlify build that has `NEXT_PUBLIC_APPCHECK_DEBUG_TOKEN`.
- **Every call to a function sends the token** (`X-Firebase-AppCheck`):
  `apiFetch()` in `lib/api.js`, which `authedFetch()` now uses too; the 76
  bare `fetch(apiUrl(…))` calls go through it.
- **The functions check it, log-only** (`netlify/functions/lib/appCheck.js`,
  `withAppCheck`): a missing or invalid token is logged with the function and
  platform, and the request goes through. `APP_CHECK_ENFORCE_FUNCTIONS=true`
  turns that into a 401 `app_check_failed`; it is off. Every function an app
  calls is wrapped; scheduled and background jobs, the inbound-email webhook,
  email-link endpoints and the crawler pages aren't, each listed with its
  reason in `tests/security/appCheck.test.js`, which fails on a new function
  that is neither.
- Nothing is enforced in the Firebase console. Capacitor 3.13.x can't send
  tokens, so enforcement waits until `minSupportedIosVersion` passes it.

---

## [5.60.64] — 2026-12-12

Ships in **iOS 3.13.80** (Capacitor). Nothing in either app changes; the
Capacitor number moves with the web one.

**The "sign in once more" email asks people to bring their friends.** A new
paragraph after the App Store link, before the thanks, in both versions:
"One last thing: shows are always better with friends. Share your invite
link from the Friends tab so they can join you on MySetlists, then tag them
in the shows you saw together." (`netlify/functions/lib/nativeSigninNoticeEmail.js`;
the exact-wording test covers it.) Nobody had been sent the email yet.

---

## [5.60.63] — 2026-12-12

Ships in **iOS 3.13.79** (Capacitor). Nothing in either app changes; the
Capacitor number moves with the web one.

**The "sign in once more" email is sent from the admin portal, not a script.**
`UNSUBSCRIBE_SECRET` is a Netlify secret: it can be written but not read
back, so the 5.60.62 script couldn't build working unsubscribe links on a
Mac. A new secret isn't an option: the same one signs every unsubscribe,
unfollow and friend-invite link already sent. The send now runs in Netlify,
where the secret is.

- Admin → Announcements has a new card: **See counts** (with the recipient
  list as a CSV), **Send Apple test to me** / **Send email test to me**, and
  **Send to N people**, which asks you to type N. A send that stops part-way
  shows **Resume**; failures show **Retry failed**.
- `netlify/functions/admin-native-signin-notice.js` (admin only): `preview`,
  `test` (to the signed-in admin, `[Test]` subject, nothing recorded) and
  `send`, which is refused unless `confirmCount` matches what it would send
  right now. Each call works for 7 seconds and the card calls again until
  nothing remains, like announcements.
- Never twice, as before, but in batches: up to 50 per `/emails/batch`
  request, one request a second. A batch is claimed in
  `oneOffEmails/nativeSigninNotice/sent/{uid}` with its Idempotency-Key and
  what's needed to rebuild the exact emails; a call that dies is re-posted
  under the same key. The address is cleared once each send settles. A lease
  stops two windows sending at once.
- The wording moved to `netlify/functions/lib/nativeSigninNoticeEmail.js`
  (nothing server-only, so the card previews both versions) and who gets it
  to `netlify/functions/lib/nativeSigninNotice.js`, unchanged except that a
  failed send is left out until you retry failures.
- `scripts/send-native-signin-notice.js` is removed.
- No mailing address in this email (decided 2026-12-12): it tells existing
  account holders how to get back into their account, so it's treated as a
  relationship message, not a commercial one. It still has the announcements
  unsubscribe link and respects opt-outs, and `MAILING_ADDRESS` isn't needed
  to send it. Every other announcement keeps the address.

---

## [5.60.62] — 2026-12-12

Ships in **iOS 3.13.78** (Capacitor). Nothing in either app changes; the
Capacitor number moves with the web one. 5.60.61 / 3.13.77 are taken by the
admin friendships table (#539).

**A one-off "sign in once more" email for Apple and email users.** The native
app keeps a Google session from the Capacitor app but not an Apple or email
one (Q-01), so those people land on the sign-in screen. This script emails
them once, through Resend, to say: sign in the same way as before, nothing
has been lost. Nothing is sent by merging this; Phillip runs it.

- `scripts/send-native-signin-notice.js`: a dry run by default (counts, and
  every recipient in `scripts/output/native-signin-notice-dryrun.csv`,
  gitignored); `--test-to=<email> --variant=apple|password` sends one sample
  and records nothing; `--apply` asks you to type the recipient count first.
- Who (`scripts/lib/nativeSigninNotice.js`): every account with `apple.com`
  or `password`, including ones also linked to Google (carry-over follows how
  the phone was signed in, not the linked providers), not only iOS users (no
  reliable signal says who used the app). Guests, disabled accounts, anyone
  opted out of announcements and anyone already sent are left out. `apple`
  variant when the account has Apple, else `password` (which keeps the
  "Forgot password?" paragraph).
- Sent from `Phillip <phillip@mysetlists.net>`, reply-to
  `ANNOUNCEMENT_REPLY_TO` (else the admin address), in the shared layout with
  dark mode, a plain-text part and the announcements unsubscribe footer.
- Never twice: each send is claimed, then recorded at
  `oneOffEmails/nativeSigninNotice/sent/{uid}` (variant, time, Resend id; no
  address). A rerun skips everyone recorded `sent`; the Resend idempotency
  key is fixed per account. One request a second, 429 and 5xx retried;
  failures are logged and listed at the end, and a rerun retries them.
- `oneOffEmails` is deny-all in `firestore.rules`, with emulator tests.
  Deploy rules from `main`.
- `firstNameOf` is now exported from `netlify/functions/lib/welcomeEmail.js`
  so the greeting uses the same name rule.
- `docs/ios-native/GATED-CLEANUPS.md`: send this before raising
  `minSupportedIosVersion` to a native version.

---

## [5.60.61] — 2026-12-12

Ships in **iOS 3.13.77** (Capacitor). Web only: the admin portal isn't in
either iOS app, so the Capacitor build changes in number alone and native is
untouched.

**Admin → Friendships.** A read-only tab listing every friend connection, one
row per pair, with tiles that say whether the friend loop is working:
friendships, pending requests, users with and without a friend (count and
share of all accounts), average friends among users with one, and the five
most connected.

- The new admin-only `admin-friendships` function (`isAdmin`, 401 without a
  token, 403 for anyone else) reads `users/*/friends`, `friendRequests` and
  `userBlocks` with the Admin SDK and returns every pair in one response,
  with each person's name and email (as the Users tab shows them) and avatar.
  Nothing is written, and no rule changes: users still can't read anyone
  else's friends list.
- `lib/adminFriendships.js` (CommonJS, shared) turns the two documents of a
  friendship into one row. Status is Friends, Pending (with the sender) or
  One-sided, for an edge only one person holds. Records that shouldn't exist
  are flagged on the row, never hidden or fixed: duplicate documents, a
  document id that isn't the friend's uid, someone listing themselves, a
  blocked pair still connected, a deleted account, more than one pending
  request, a pending request between friends. Blocked pairs aren't rows: a
  block deletes the friendship.
- Search either person by name or email, sort on every column (Since, newest
  first, by default), filter by status or "Issues", click a name for
  "Friends of…", open a person in Users, and export the current view as CSV.
- How a friendship started isn't stored anywhere, and a shows-together count
  for every pair would read every show on each load, so neither is a column.
- `scripts/count-friendships.js` prints the same counts from production,
  read-only and without ids or names.

---

## [5.60.60] — 2026-12-05

Ships in **iOS 3.13.76** (Capacitor) and **native 4.0.83**. Renumbered from 5.60.54 / 3.13.70 / 4.0.76 (opened), then 5.60.58 / 3.13.74 / 4.0.81: main passed both before it merged.

**Goose shows carry El Goose's fan score.** A Goose show page now shows the
score elgoose.net's own fans gave the show ("El Goose fans ★ 4.3/5 · 20
ratings"), linking to that show's page there. Your own rating is untouched;
this only reads.

- Songfish's v2 API has no ratings, so the new public `community-rating`
  function (`GET ?artist=&date=`) reads the score from the show's public page
  badge (`sf-rating-avg`, `sf-badge-max`, `sf-rating-count`). It asks only
  enabled sites in `songfishSites.js`, for a mapped artist: the day's show
  list for the permalink, then the page. Two requests per show per day at
  most.
- `netlify/functions/lib/communityRating.js`: input validated with
  `cacheGuard`, the cache key built on the server, every miss counted with
  `checkProxyLimit(event, 'metadata')`, only a good upstream answer cached
  (`communityRatingCache`, a day; "nobody rated it yet" counts as an answer),
  six hours at the CDN. An upstream failure answers `rating: null` and isn't
  cached, so a show page never shows an error.
- `communityRatingCache` is deny-all in `firestore.rules`.
- Website: `components/shows/CommunityRating.jsx` on the show page, for
  band-source shows. Native: `CommunityRating` in Core, cached in
  `ShowsStore`, a `CommunityRatingLink` under the rating buttons.
- Tests: `tests/setlists/communityRating.test.js` (parser against a real page,
  permalink validation, cache, limit, the function) and
  `CommunityRatingTests` (native).

---

## [5.60.59] — 2026-12-06

Ships in **iOS 3.13.75** (Capacitor) and **native 4.0.82**. Renumbered from 5.60.55 / 3.13.71 / 4.0.77, which were below main by the time it merged.

**Upload a profile picture.** The profile photo used to be only a pasted web
address. You can now pick a picture from your device on the website (Profile →
Edit → Upload a photo, also in the Capacitor app) and in the native app (Me →
Profile → Photo → Choose a photo). A link still works, and so does removing it.

- The device crops the picture to a centred square, resizes it to 512 pixels
  at most, and uploads a JPEG to `profilePhotos/{uid}/avatar.jpg`
  (`lib/profilePhotoPath.js`, CommonJS, the one definition; `lib/profilePhoto.js`
  on the web, `ProfilePhoto` in the native Core). Each upload replaces the
  last. `photoURL` is the download URL with a version, so a cached copy of the
  old picture isn't shown.
- `storage.rules`: only the account itself (not a guest) writes its own
  `avatar.jpg`, an image under 5 MB.
- Deleting the account deletes the photo (`userDataPurge.js` adds the path;
  a missing file is skipped).
- Tests: `tests/security/profilePhoto.test.js` (path, rules, deletion, in
  `test:unit`), storage cases in `tests/rules/anonymous.rules.test.js`, and
  `ProfilePhotoTests` (native: path, crop, version, a 1200×800 picture becomes
  a 512 square JPEG).

---

## [5.60.57] — 2026-12-06

Ships in **iOS 3.13.73** (Capacitor) and **native 4.0.80**. Renumbered from 5.60.53 / 3.13.69 / 4.0.75, which were below main by the time it merged.

**A richer anniversary email.** Besides the band, venue and date (now
"Friday, October 29, 2021"), the email shows what you logged that night,
each part only when there's something for it: your rating ("You rated it
★ 9/10"), your note (up to 300 characters), your three best-rated songs,
and the setlist by set with segues (`lib/setGroups.js`, at most 60 songs,
then "and N more"). The subject says "1 year ago", not "1 years ago".

**Opening a show clears its anniversary reminder.** Before, only tapping
the push marked the reminder read, and not when that tap launched the app
(nobody was signed in yet at that moment), and the email's button never did,
so the inbox badge stayed. Now opening the show, however you got there,
marks that show's anniversary reminders read: the website and the Capacitor
app (`markShowAnniversariesRead` on `/shows/?show=`) and the native show
page. The rule is one shared definition: `lib/anniversaryRead.js` and native
`NotificationLists.anniversaryIds`, both pinned by
`fixtures/notifications/anniversary-read.json`.

---

## [5.60.56] — 2026-12-06

Ships in **iOS 3.13.72** (Capacitor, `MARKETING_VERSION` 3.13.68 → 3.13.72;
the open PRs #512, #510 and #513 took 3.13.69 to 3.13.71). Native unchanged.

**Removes a stray `node_modules` link from the repository.** #509 (5.60.52)
committed a worktree's symlink to a shared `node_modules` on one Mac. In a
fresh checkout it pointed nowhere, so `npm ci` would have to replace it. The
link is gone, and `.gitignore` now also ignores a `node_modules` file or link
(`/node_modules`), which `node_modules/` alone doesn't match.

---

## [5.60.52] — 2026-12-06

Ships in **iOS 3.13.68** (Capacitor, `MARKETING_VERSION` 3.13.67 → 3.13.68;
#508 took 3.13.67). Native unchanged.

**Profile page, tidier.** The "Recent shows" list is gone from `/profile`;
your shows are on the Shows page. "My Comments" starts collapsed: a header
with the count and a chevron, opened with a tap (`aria-expanded`), so the
settings below it are no longer pushed down by every note you've written.

---

## [5.60.51] — 2026-12-06

Ships in **iOS 3.13.67** (Capacitor, `MARKETING_VERSION` 3.13.66 → 3.13.67)
and **native 4.0.73**.

**"Forgot password" always sends an email.** An address with no account got
nothing, while the screen said "check your email", so someone who typed a
different address from the one on their account (an Apple sign-in keeps the
account under a `privaterelay.appleid.com` address) waited for an email that
never came. `send-password-reset` now sends that address a short note: no
account uses it, try the address you signed up with, or sign in with Apple
or Google. The response and the screen are the same for every address, so
nothing about who has an account leaks; a disabled account still gets
nothing. The web and native confirmation screens now say an email was sent.

Each request now records its outcome in `passwordResetLog` (outcome and time,
no address or uid; rules deny every client): link sent, provider note sent,
no-account note sent, disabled account, send failed or lookup failed. Until
now a failure showed only in a function log line, and a lookup that threw
was indistinguishable from a sent link.

---

## [5.60.50] — 2026-12-05

Ships in **iOS 3.13.66** (Capacitor, `MARKETING_VERSION` 3.13.65 → 3.13.66)
and **native 4.0.63**.

**Saved searches follow your account.** Saved Advanced searches used to live
in each browser's localStorage and, on the native app, in each phone's
UserDefaults, so a search saved on the website wasn't in the app. They're now
in Firestore, shared by the website, the Capacitor app and the native app.

- New `users/{uid}/savedSearches/{id}`: `{ name, filters, savedAt }`, one
  document per name (the id is the name's UTF-8 bytes in hex, so the same name
  replaces, as before), 20 at most. `lib/savedSearchDoc.js` (CommonJS) is the
  one definition of the id, the cleaned shape and the order;
  `fixtures/saved-searches/docs.json` pins it for both apps
  (`lib/__tests__/savedSearchDocFixtures.test.js`, native `SavedSearchDocTests`).
- Rules: owner-only, guests included (their own data, nobody else sees it),
  and the document must be the Advanced search's filters and nothing else.
  `tests/rules/savedSearches.rules.test.js` joins `npm run test:rules`.
- Web: `lib/savedSearches.js` reads and writes Firestore; `hooks/useSavedSearches.js`
  keeps a live list for Advanced search and the Shows page's saved-search
  toggles. Each browser copies its old localStorage list across once (searches
  the account doesn't already have by name, each with its own date), then
  removes it. Names are capped at 80 characters.
- Native: `SavedSearchesStore` does the same, copying the phone's old list once.
- Recent searches stay on each device.
- Account deletion removes `savedSearches` with the rest of `users/{uid}`.

## [5.60.49] — 2026-12-05

Ships in **iOS 3.13.65** (Capacitor, `MARKETING_VERSION` 3.13.64 → 3.13.65)
and **native 4.0.62**. The website's Advanced search behaves exactly as before;
the native app's now matches it.

**Advanced search: one contract for the web and the native app.** The native
Search tab's advanced search had six small differences from the web's
(trimming, how dates compared, where an unreadable date sorted, Unicode
matching, the order of the suggestion lists). Both now run the same cases.

- New `fixtures/advanced-search/search.json`: shows, 22 searches and the
  Artist/Venue/City suggestions, each with what the web finds, why
  (`matchedFields`) and in what order. `lib/__tests__/advancedSearchFixtures.test.js`
  checks the web against it (`UPDATE_FIXTURES=1` regenerates); the native
  `ShowSearchFixtureTests` checks the app against the same file.
- `lib/advancedSearch.js` gains `sortResults` and `searchOptions`, moved
  unchanged out of `AdvancedSearchView.jsx` so the cases can reach them.
- `lib/__tests__/advancedSearch.test.js` was never in `test:unit`; it and the
  new fixture test now run in CI.
- Native: the Advanced search screen takes the Setlist-First look (show cards
  with a "matched your notes" hint, mono counts), lists nothing until a filter
  is set (as the web does), and opens on your saved and recent searches.

---

## [5.60.48] — 2026-12-04

Ships in **iOS 3.13.64** (Capacitor, `MARKETING_VERSION` 3.13.63 → 3.13.64).
Native unchanged: the Capacitor app doesn't register the service worker.

**Fix: Admin → Unsubscribes showed a stale list.** `public/service-worker.js`
served every same-origin GET that wasn't a page load cache-first, our own API
included, despite its comment saying "network-first for API". The first
`GET /.netlify/functions/admin-list-unsubscribes` response after a deploy was
kept and shown on every later visit, so new unsubscribes never appeared until
the next deploy renamed the cache. Unsubscribes themselves were being saved.

- Same-origin `/.netlify/functions/*` and `/api/*` requests, and any request
  carrying an `Authorization` header, now always go to the network.
- Page loads stay network-first and static assets stay cache-first.
- New `tests/ci/serviceWorker.test.js` (in `test:unit`) checks all three.

---

## [5.60.47] — 2026-12-02

Ships in **iOS 3.13.63** (Capacitor, `MARKETING_VERSION` 3.13.62 → 3.13.63).
Native unchanged. Nothing changes in the app; the version moves because every
PR bumps it.

**Email.** New wording for the Dec 2 "recap is ready" email
(`netlify/functions/lib/yearRecapEmail.js`, template `ready`), in both the HTML
and the plain-text part:

- "Your year in numbers: bands, most-heard songs and, if you caught one, your
  rarest catch."
- "Got shows left in December? Add them and the setlists will update once
  they're published. You will receive a final email on January 2, 2027 with
  your updated shows."
- "Hope it was a great year of live music!"
- Signed "Phillip," / "Founder, MySetlists".
- The preheader (the inbox preview line) matches: "Your bands, most-heard
  songs and, if you caught one, your rarest catch."

Subject, button, sender, unsubscribe, audience and the send-once
rule are unchanged. The Jan 2 `final` email is unchanged.

---

## [5.60.46] — 2026-12-02

Ships in **iOS 3.13.62** (Capacitor, `MARKETING_VERSION` 3.13.61 → 3.13.62).
Native unchanged.

**Fix: deleting a second show.** After one successful delete from My Shows or
Stats, the next show's Delete dialog opened stuck on a disabled "Deleting…",
with Cancel disabled too, until the page reloaded. Those pages keep
`DeleteShowModal` mounted between deletes, and its `isDeleting` state was
cleared only when a delete failed. The dialog's body is now its own component,
mounted only while open and keyed by the show, so nothing carries over from one
delete to the next. Deleting from a show's detail page was not affected.
Nothing was ever deleted by mistake; the stuck dialog sent no request.

**Test.** `e2e/smoke/delete-show.smoke.spec.js` deletes two shows in a row in
guest mode (no account, nothing written to Firestore). It fails against 5.60.45
at the second dialog and passes with the fix.

---

## [5.60.45] — 2026-12-01

Ships in **iOS 3.13.61** (Capacitor, `MARKETING_VERSION` 3.13.60 → 3.13.61).
Native unchanged.

**Email.** The Dec 2 "recap is ready" email (`netlify/functions/lib/yearRecapEmail.js`,
template `ready`) is a short note from Phillip: subject "Your 2026 in music",
a preheader, the new body and a "See your 2026" button to
`/year-in-review/?year=2026`. It now has dark mode and a plain-text part. The
plain-text part carries its own signed unsubscribe link (`buildEmail`'s new
`text`, `unsubscribeFooterText`). The preheader, dark mode and text are stored
on the announcement, so Resume sends the same email. It promises only what every
recap has: "songs heard" (distinct songs, as the recap counts them, so no
"total"), and the rarest catch only "if you caught one", because rarity comes
from four bands' archives. The Jan 2 `final` email is unchanged. Who gets it,
the send-once rule and `YEAR_RECAP_EMAILS_ENABLED` are unchanged. Nothing sends
on deploy.

**Website.** Your own Year in Review (`components/yearInReview/YearRecapView.jsx`)
has the share page's layout (`/p/<code>/`), in its order: eyebrow and year picker,
"Your <year> in live music", summary line with "Updated through", Shows /
Bands / Venues / Songs heard, the recap card with Download and Share and the
share link, Top bands, Top songs, Rare ones (hidden when empty), Highlights.
What only you see comes after the highlights: show buddy, shows with no setlist,
"Missing a show? Add it" and the public/private switch for your review link.
The share page's data-source note comes last. There's no "Make your own" and
no "Report this page". The words and numbers come from the new
`lib/yearRecapDisplay.js` (CommonJS, shared), built from the same payload the
share page stores. `tests/public-pages/yearRecapParity.test.js` renders both
for a hand-counted account and fails if they differ. From the Dec 2 launch,
every year uses the new layout, not only 2026 (`usesRecapLayout`). Before
launch nothing changes, and the admin `?recap=preview` still works. The
public `/p/` page itself is unchanged. It is a snapshot taken when you share,
so it matches your page at that moment.

**iOS.** The Capacitor app gets the new page in this build. Until then it
shows the 5.60.x recap layout.

---

## [5.60.44] — 2026-11-30

Ships in **iOS 3.13.60** (Capacitor, `MARKETING_VERSION` 3.13.59 → 3.13.60)
and **native 4.0.59**. Fixes from the first
TestFlight round of the Stage 6 work.

**Website.** The activity toggle on the profile calls the server (above).
Achievements are gone from the profile page (decision
2026-11-30). The tiles were worked out in the page, so nothing on the server
changes; Year in Review's own Achievements list stays.

**Server (production).** "Show my activity to friends" off now takes that
person's past entries out of `userActivity` (to `userActivityHidden`, which
no app can read) and on brings them back. The old Capacitor app reads
`userActivity` directly and never checked the setting, which is how a friend
still saw activity. The web and native toggles call `friends.js`
`shareActivity`; the new hourly `activity-visibility-sweep` catches a toggle
made from an old build. Tests pin it for every kind of entry, every page and
direct reads.

**Native app.** Friend activity no longer shows an old copy after a friend
turns sharing off: the Friends tab reads it again when the app comes back to
the foreground, on pull to refresh, and on appear after 10 seconds (it was a
minute, and never while the tab stayed open). Tapping a friend's comment in
Activity opens your own show of that night at its comments, when you logged
it. Long-press your own comment to delete it (with the confirmation) or copy
it. "Take photo" and "Record video" next to the library when adding photos,
where the device has a camera. Achievements are gone from Me.

---

## [5.60.43] — 2026-11-20

Ships in **iOS 3.13.59** (Capacitor, `MARKETING_VERSION` 3.13.58 → 3.13.59).
Native unchanged (4.0.58). Internal TestFlight prep for the native app.

**`scripts/count-capacitor-guests.js`** (new, read-only, counts only): the
guest sessions that never became an account but added shows in the iOS app.
Their shows live only in the Capacitor app's storage, so they'd be lost when
the native app replaces it (Q-02). `tests/native/countCapacitorGuests.test.js`
covers the counting.

**`docs/ios-native/TESTFLIGHT.md`**: the internal TestFlight round and the
cutover checklist, with the decisions still open before cutover.

---

## [5.60.42] — 2026-11-20

Ships in **iOS 3.13.58** (Capacitor, `MARKETING_VERSION` 3.13.57 → 3.13.58)
and **native 4.0.56** (4.0.55 was the sign-out fix, #486).
Stage 6, Part 11: profile and help in the native app.

**The native app's own How to Use and What's New.** Two new files the
website serves, `public/native/how-to-use.json` (a guide written for the
native app, F-7) and `public/native/whats-new.json` (a short list per native
release, plus an optional one-off announcement in place of the web's popups,
call H). The app reads mysetlists.net first, so they can change without a
release, and falls back to the copy bundled at build time. Nothing on the
website links to them; the web's own How to Use and Release Notes pages are
unchanged.

**Native app.** Achievements from the server's counts, every note you've
written (Your notes), a preview of your public profile, Send feedback
(email-free; an account's idea goes on the roadmap as a draft, in one batch
with its feedback), the roadmap with voting (the roadmap notice now opens it),
How to Use and What's New, links to the Release Notes and Community
Guidelines, the guest "keep your shows" banner, and haptics on a rating, an
added show and a follow (F-8).

---

## [5.60.41] — 2026-11-20

Ships in **iOS 3.13.57** (Capacitor, `MARKETING_VERSION` 3.13.56 → 3.13.57).
Native unchanged. Stage 6, Part 2c: the Year in Review extras and the poster
record move to the server, so the native app shows the same answers as the
web (`docs/ios-native/STAGE6-AUDIT.md` §7, §8, calls D and G).

**`year-recap`.** A new `netlify/functions/year-recap.js` (accounts only,
300 a day): `{ year }` → `{ recap, rarity: { rarest, bustOuts }, buddy }`.
The recap is the stored one (or computed from your shows); the rarest catch
and the bust-outs come from the band archives read in-process from the
band-page snapshot; the show buddy comes from your accepted tags and your
friends, leaving out anyone you've blocked. Neither the rarity nor the buddy
goes on the review document, because a public review is readable by anyone.
**The web's Year in Review switches to it** for a signed-in account, and no
longer reads its sent tags in the browser (`lib/yearRecapData.js` is gone).
A guest's rarity is still worked out in the browser from their own shows.

**`my-poster` builds the record.** `{ action: 'record', artist }` →
`{ record, eligible, name, archive, shows, noSetlist }`, from your stored
shows with `lib/myPoster.js`, the code the web's poster page runs; `image`
and `share` take `artist` in place of `record` (and refuse a band without
two shows with a setlist). The old `record` body still works.

**Shared code.** `lib/myPoster.js` and `lib/yearRecapRarity.js` become
CommonJS, and the band lookups move to a new `lib/publicBands.js`
(`lib/bandScreens.js` and `lib/heardLinks.js` re-export them), so the server
and the browser run one copy. Tests: `tests/security/yearRecapPoster.test.js`.

---

## [5.60.40] — 2026-11-20

Ships in **iOS 3.13.56** (Capacitor, `MARKETING_VERSION` 3.13.55 → 3.13.56)
and **native 4.0.52**. Stage 6, Part 8: the show extras come to the native
app. The website's only change is a test.

**One definition of the anniversary dates.** A new shared fixture,
`fixtures/anniversaries/cases.json`, pins "Relive this night"
(`lib/reliveThisNight.js` `pickReliveShow`) and the upcoming anniversaries
list (`lib/anniversaries.js` `buildUpcomingAnniversaries`): the newest
earlier year on today's month and day, a legacy DD-MM-YYYY date read rather
than sliced, a Feb 29 show only on Feb 29, soonest first with ties in list
order. `lib/__tests__/anniversaryFixtures.test.js` checks the web against
it; the native app's `AnniversaryTests` read the same file.

**Native (4.0.52):**
- play counts on the setlist ("Seen 3×", counted as the song page counts
  them), with a show/hide toggle that's remembered;
- "Relive this night's magic" at the top of your shows, once a day, until
  dismissed;
- the Internet Archive backfill card: shows by the Archive's bands with no
  setlist, looked up one at a time and saved only after review, only while
  still empty (`accept-proposal` `onlyIfEmpty`);
- upcoming anniversaries in Notifications.

---

## [5.60.39] — 2026-11-20

Ships in **iOS 3.13.55** (Capacitor, `MARKETING_VERSION` 3.13.54 → 3.13.55).
Native unchanged. Stage 6, Part 2b: the CSV and Excel import gets a server
function, so the native app can import a spreadsheet with the web's own
code instead of a Swift copy (`docs/ios-native/STAGE6-AUDIT.md` §5, DECISIONS
"Stage 6", call C, F-10).

**`import-sheet`.** A new `netlify/functions/import-sheet.js`, accounts
only, stateless (the app keeps the table and sends it back):
- `parse` reads a `.csv`, `.txt`, `.xlsx` or `.xls` file of at most 2 MB
  (the first sheet), keeps at most 2,000 rows, 30 columns and 500
  characters a cell (and says when it cut something), and finds the columns
  and the date order;
- `plan` turns the rows into shows, splitting a bill when asked, with
  duplicates checked against the caller's stored shows on the server;
- `match` finds one show's setlist (the band's own source, the Internet
  Archive, then setlist.fm, as the web's import does) and returns the
  `csv-row` input to commit through `normalize-show`, or why the show can't
  be saved.
Each action has a daily count per account, and `match` counts toward the
network's setlist.fm proxy limit, as the web's lookups do.

**One copy of the import code.** `lib/importSheet.js` and
`lib/importMatch.js` become CommonJS, and the CSV parser moves to a new
`lib/sheetFile.js` (with the Excel reading and the caps), so the browser and
the function run the same code. `importMatch`'s two network reads come from
its context: over HTTP from the browser (the web's import now passes
`apiUrl`, so the Capacitor app keeps reaching mysetlists.net), in-process on
the server. The web's import behaves as before, including reading a whole
sheet with no row cap. Tests: `tests/security/importSheet.test.js`.

**SheetJS 0.20.3.** `xlsx` moves from npm's 0.18.5, which has published
advisories (prototype pollution, a ReDoS) fixed only in SheetJS's own
builds, to 0.20.3 pinned by URL from SheetJS's CDN. The web's import, the
admin bulk import and the function all use it; their calls are unchanged.

---

## [5.60.38] — 2026-11-19

Ships in **iOS 3.13.54** (Capacitor, `MARKETING_VERSION` 3.13.53 → 3.13.54)
and **native 4.0.47**. Stage 6, Part 2a: the social writes and reads other
people see move to the server, and four live holes close
(`docs/ios-native/STAGE6-AUDIT.md`, DECISIONS "Stage 6", calls A, B, I, J).

**Likes go through the server.** `engagement-notify` takes `liked: true |
false` on a comment or photo and writes `likedBy` itself, then notifies the
owner of a like, once. The browser used to write its own uid into someone
else's document. The old shape (the like already stored, notify only) still
answers for iOS 3.13.53 and earlier.

**Meetups go through the server.** A new `netlify/functions/meetups.js`
(`join` from your own bucket list item, or by meetup id; `leave`) builds the
meetup from the stored bucket list item, takes every name from a profile and
notifies the organizer. Until now the browser wrote the shared document, and
an account without a display name wrote its **email address** as its name on
a document every account can read. `firestore.rules` now lets a joiner
change only their own entry in `attendeeNames` (one write could rename every
attendee); old builds already satisfy it, so it isn't gated. A post's author
name is never an email either. `scripts/cleanup-meetup-names.js` counts and
replaces any stored ones (dry run unless `--apply`): the dry run against
production found **0 meetups and 0 meetup messages**, so none was ever
stored. Meetup messages need their meetup to exist.

**The activity feed goes through the server.** `friends.js` `activity`
returns your mutual friends' entries (blocks either way and friends who
turned "Show my activity to friends" off left out), and the server writes
every entry: `normalize-show` (one show added), `moderate-content` (a
comment, an upload) and `friends.js` `rated` (from the stored show)
(`netlify/functions/lib/activityLog.js`). The rule let any account read
anyone's activity; the web now reads only through the function, and native
users' shows reach their friends. Old builds' copies of an entry are merged.

**Uploads are checked against Storage.** `moderate-content` `showMedia`
reads the file's size and type from Storage and builds its URL itself: the
path must be the caller's own under the concert, 10 MB a file, 50 MB a
concert (until now the browser's say-so), JPEG, PNG, GIF, WebP or MP4. A
request's `url` and `fileSize` are ignored, so a post can no longer point at
any image anywhere. A YouTube link is stored as its canonical URL. Replies
must answer a top-level comment on the same concert. Comments, messages and
uploads have daily limits (200, 200, 50). An admin's delete removes a photo's
file too, and a meetup's pinned details can be reported (`meetup`; "delete"
clears them and keeps the meetup).

**One set of concert keys.** `lib/concertKeys.js` (CommonJS) is the meetup
id, the Storage folder and the comment-view id, pinned by
`fixtures/concert-keys/` for the web and native.

Three rule tightenings wait for `minSupportedIosVersion` to reach 3.13.54
(`docs/ios-native/GATED-CLEANUPS.md`): likes, meetups and activity only
through the server. `tests/security/socialServer.test.js`,
`tests/shows/normalizeShow.test.js`, `tests/rules/moderation.rules.test.js`,
`lib/__tests__/concertKeysFixtures.test.js`.

Native (4.0.47): `ConcertKeys` (Core), the Swift copy of the keys, run
against `fixtures/concert-keys/` (`ConcertKeysTests`). No screen changes.

---

## [5.60.37] — 2026-11-19

Ships in **iOS 3.13.53** (Capacitor, `MARKETING_VERSION` 3.13.52 → 3.13.53)
and **native 4.0.43**. Two fixes from Stage 4 TestFlight.

**A tour's nights come a page at a time.** `get-tour-shows` takes an
optional `page=N` and answers for one setlist.fm page (20 rows): that tour's
nights from the page, plus `page`, `pages`, `seen` of `upstreamTotal` for a
progress line, and `complete`. Each page is cached for 12 hours on its own
(`tourshowsp_` in `setlistCache`), and the page that completes a tour also
writes the whole-tour entry when every earlier page is still cached, so the
next open (the web's one-shot request included) is a single cached answer.
Page 1 returns the whole tour at once when that entry is fresh. Without
`page` nothing changes; the web still asks for the whole tour.
`tests/setlists/tourShowsPaging.test.js`.

Native (4.0.43):

- **Add shows from a tour lists nights as they arrive**, with "Loading 20 of
  149 nights…" under them while later pages come in, instead of a blank
  wait for the whole walk. Pages go one after another, half a second apart
  (setlist.fm allows about two requests a second); a busy answer is tried
  once more, and if a later page still fails the nights already listed stay
  with "Load the rest of the tour". From a tour's own page the sheet now
  goes straight to that tour's nights instead of fetching the band's tour
  list first; the list is only fetched if setlist.fm has no nights under
  that exact name, or when you go back to it.
- **Advanced search shows results first.** A count ("12 shows") and the
  matching shows fill the screen (all your shows when no filter is set).
  "Filters" opens every filter in a sheet whose button shows the live count;
  each active filter is a chip above the results that removes it, with
  "Clear all"; the date presets sit in the chip row when nothing is set.
  Saved and recent searches are in the toolbar's bookmark menu, as is Save
  search, and stay on the Search tab as before. The count line everywhere in
  Search reads "12 shows" (was "12 shows found").

## [5.60.36] — 2026-11-19

Ships in **iOS 3.13.52** (Capacitor, `MARKETING_VERSION` 3.13.51 → 3.13.52).
Native unchanged. Stage 5, Part 2: the festival server work
(`docs/ios-native/STAGE5-AUDIT.md`).

**Festivals are created, joined, left and edited on the server.** New
`festivals` function (accounts only): `create` writes the shared festival
and your attendance record in one batch (the app sends the record's id, so
a retry can't make a second festival), `join` adds your record to an
existing festival, `leave` detaches every show of yours from it (found on
the server, not only the ones this device has loaded) and removes your
record, and `update` is the creator's (or admin's) edit of the name, dates
and location. The shared festival is never deleted, the creator's
included. The web uses it for all four; notes and a typed lineup are still
saved straight to your own record. The rules still let iOS 3.13.51 and
earlier write festivals themselves (`docs/ios-native/GATED-CLEANUPS.md`).

**Your picks come with the lineup.** `festival-lineup` now also answers the
lineup ranked for you (recommended, bands you love, everyone else, with each
recommendation's reason), from your shows, followed bands and "not
interested" list, with the same `lib/recommendations.js` the web runs. With
no shared lineup it ranks the one you typed. For the native app; the web
still ranks in the browser.

**A festival's tiles count the way Stats does.** Artists are counted by band
("Goose" and "goose" are one, shown with the first spelling), the average
rating only counts ratings from 1 to 10, and days go by the show's date even
in the old day-month-year form. `lib/festivalDates.js`,
`lib/festivalGrouping.js` and `lib/festivalCatalog.js` are CommonJS, and
`fixtures/festivals/` pins them for the native app.

Also: the unused song count in the web's summary stats is gone (no screen
showed it), and `scripts/count-festival-records.js` counts what the
festival rules tightening has to allow for (read-only, counts only).

---

## [5.60.35] — 2026-11-19

Ships in **iOS 3.13.51** (Capacitor, `MARKETING_VERSION` 3.13.50 → 3.13.51)
and **native 4.0.39**.

**Bucket List → Share with friends lists the city.** The shared text has one
line per show with its band, date, venue and city ("- Goose — Sun, Jun 14,
2026 @ Red Rocks, Morrison"), and no links: the same text in the native app.
It's still plain text through the share sheet or the clipboard; a public
`/shared` bucket-list page is on the post-launch list.

**A bucket-list show's missing venue, from Ticketmaster.** New
`find-bucket-venue` (accounts only, 20 lookups a day each): given a band, a
day and, when there is one, a city, it finds the band's Ticketmaster event
that day (matched by attraction id, as the followed-band job is) and answers
the venue, city, state and coordinates. With no city it answers only when the
band plays one venue that day. The native app asks it from "Add to Calendar"
when a show has no venue, saves the venue to the show (and the city, state
and ticket link where the show had none), and uses the coordinates for the
event's map location.

---

## [5.60.34] — 2026-11-18

Ships in **iOS 3.13.50** (Capacitor, `MARKETING_VERSION` 3.13.49 → 3.13.50).
Native unchanged (the native wishlist that guests can now carry over shipped
in 4.0.37).

**A guest's lists survive signing in to an existing account.** When a native
guest signs in with a credential that already has an account,
`adopt-guest-shows` moves their shows, upcoming shows and followed bands into
it and then deletes the guest. Their other lists were deleted with it. Now the
commit also moves:
- **song wishlists** (`wishlists`): a band's starred songs join the account's
  wishlist for the same band;
- **favorite tours** (`favoriteTours`): the guest's tours join the account's;
- **bucket list shows and venues** (`bucketList`, `bucketListVenues`): items
  the account doesn't already have.

On a clash the account's entry wins. The preview and the commit's answer
count each (`wishlistSongs`, `favoriteTours`, `bucketListShows`,
`bucketListVenues`), alongside the existing counts. A retried commit finds
nothing new to move.

---

## [5.60.33] — 2026-11-18

Ships in **iOS 3.13.49** (Capacitor, `MARKETING_VERSION` 3.13.48 → 3.13.49).
Native unchanged.

**"About <band>" shows the right band's Discogs data.** `enrich-artist` used
to search Discogs by name and take the first exact title, so "Goose" was the
Belgian electro band Goose: its members (Tom Coghe, Dave Martijn, Bert
Libeert, Mickael Karkousse) were mixed into the American Goose's list and its
profile shown when Wikipedia had none. Eggy was an Australian garage-rock
band the same way. Now the Discogs side is the artist MusicBrainz itself
links to (its `discogs` url-rel: "Goose (6)", id 1198062):
- MusicBrainz found the artist and links to Discogs: that artist, no search;
- MusicBrainz found the artist but has no Discogs link: no Discogs at all,
  rather than a name-matched guess;
- MusicBrainz has no such artist: the name search, as before;
- MusicBrainz didn't answer (it allows about a request a second and answers
  503 past that): one retry after a second, then "not found", which isn't
  cached. Before, this fell back to the name search and cached the guess for
  a week.

MusicBrainz is now asked before Discogs instead of at the same time, so a
cache miss takes one more round trip.

**One User-Agent for every outside source.** Every function that fetches from
an outside data source (Wikipedia, MusicBrainz, Discogs, archive.org,
Relisten, setlist.fm, the Songfish archives, phish.net, Ticketmaster) now
sends `MySetlists/<version> ( https://mysetlists.net; support@mysetlists.net )`
from `netlify/functions/lib/userAgent.js`, the version read from
`package.json`: the form MusicBrainz's rate-limit rules ask for. It replaces
`ShowTrackerApp/1.0`, `MySetlistsApp/1.0` and stale `MySetlists/5.33`-style
strings in 18 files; `resolve-artist` (Ticketmaster) sent none.
`get-entity-info` calls only Wikipedia, not MusicBrainz. Calls to our own
site (`run-tests`, `admin-resync-setlists`) keep their own agents, and vendor
APIs that know us by key (Anthropic, Resend, Spotify) are unchanged.
`tests/metadata/userAgent.test.js` fails if a function hard-codes another. Discogs' numbering of shared names is
dropped from members ("Chris Enright (2)" is "Chris Enright"), and a member
both sources list shows once however the dash or accent is written
("Kenny‐Smith" and "Kenny-Smith"). The cache key is now `enrich_v2_…`, so
answers cached with the wrong Discogs act aren't served; the old
`artistEnrichCache` documents expire on their own and are never read again.
The web's About panel and the native band page (Stage 4, 4-5) both read
this function. `tests/metadata/enrichArtist.test.js`, in `npm run test:unit`.

---

## [5.60.32] — 2026-11-18

Ships in **iOS 3.13.48** (Capacitor, `MARKETING_VERSION` 3.13.47 → 3.13.48)
and **native 4.0.29** (4.0.28 is the Stage 4 audit, #455). Stage 4,
PR 4-2: the server work the native library screens need
(`docs/ios-native/STAGE4-AUDIT.md` §1, DECISIONS "Stage 4").

**Per-year stats on the server.** `userStats/{uid}` gains `years`: for each
year with a dated show, that year's numbers by the same definitions as all
time (counts, first and last show, average rating, top 10 bands, venues and
songs) plus `showsByMonth`, twelve counts for the heatmap. Computed by
`lib/stats` (`computeUserStats`), so every recompute writes it; additive,
so `STATS_VERSION` stays 2. The native year picker reads it (Stage 4, 4-8).

**The welcome email from the server's add paths.** `normalize-show` sends
it when a commit writes an account's first show, and `adopt-guest-shows`
when it moves shows into an account that had none
(`welcomeEmailAfterAdd`, `netlify/functions/lib/welcomeEmail.js`). Native
users never got it before: only the web asked. The web keeps its own call
(Stage 4 call D); the send is claimed in a transaction, so one email goes.
Skipped without the Resend key or unsubscribe secret, so a missing secret
never uses up an account's attempts. A guest's still waits for
`account-linked`.

**"Where to stream this show" from the server.** `archival-audio-lookup`
answers `streaming` with every 200, the same list the web's
`StreamingLinks` draws (`lib/streamingPlatforms.js`, now CommonJS), built
on each call and never cached (Stage 4 call A). The native app shows it
without a Swift copy.

**"Listen to this night" always sends an ISO date.** The function refuses
`DD-MM-YYYY` with a 400, which read as "no recording". The web sent the
stored date as is; stored dates are ISO since 5.60.12, but an old iOS build
can still write the legacy shape until the nightly sweep fixes it, so
`useArchivalAudio` now converts with `toIsoDate`. Checked against
production: Grateful Dead 1977-05-08 finds its recordings; the same day as
`08-05-1977` is refused.

**"Hours of live music" is gone** from Stats (F-3): it was shows × 2, a
guess shown as a number. Stats shows the same three tiles as the native
app: shows, songs heard, artists (two columns on a phone, so a four-digit
song count fits). The landing page no longer promises it.

**Artist slugs trim first.** `artistSlugFromName` (`lib/artistSlug.js`)
turned spaces into hyphens before trimming, so " Phish " was `-phish-`: its
own band page, song keys and runs. It now trims first, as Stats' `bandKey`
always did, and so does the native port (`BandFollows.slug`), which now
tests against the shared fixture row for row. Production had no padded
artist names (shows, upcoming shows, followed bands, favorite tours,
wishlists, bucket list: 0 each), so nothing needed cleaning up.
`lib/wishlist.js` `artistKeyFor` keeps its rule, since it names stored
wishlist documents.

**Shared fixtures for the library screens** (`fixtures/README.md`):
- `song-index/`: `lib/songIndex.js`, now CommonJS with `today` passed in,
  pins the song page's times seen, first and last, current and longest gap
  and performances, and its keys (`artistSlugFromName`, song slugs). These
  are not Stats' `bandKey` (Stage 4 call C), though both now trim.
- `runs/`: `buildRunIndex`, `buildTourIndex`, `newSongsOnTour` and the
  `venuesFuzzyMatch` venue pairs they rely on.
- `user-count/`: `shouldShowUserCount`, never below 1,000 users.
- `user-stats/`: every case now carries `years`; `years.json` is new.

All run in `lib/__tests__/libraryFixtures.test.js` and
`statsFixtures.test.js`; the native PRs add the Swift side.

## [5.60.31] — 2026-11-18

Ships in **iOS 3.13.47** (Capacitor, `MARKETING_VERSION` 3.13.46 → 3.13.47).
Native unchanged.

**Ticket lookups removed.** The per-band Ticketmaster and SeatGeek date
lookups are gone, with the two functions behind them. Every call to them
failed in production the week before (22 of 22), so the panel only ever
showed its empty state.

- **Functions:** `ticketmaster-events` and `seatgeek-events` are deleted,
  with `netlify/functions/lib/ticketCacheStore.js`.
- **App:** the "Upcoming Shows" panel is gone from a band's row in My Shows
  and from the show page (`components/UpcomingShows.jsx`). "Add an upcoming
  show" opens straight on the form; its date search is gone
  (`lib/ticketEvents.js`). A show saved from the search earlier keeps its
  source and ticket link.
- **Unused helpers:** `mergeTicketEvents`, `formatTicketDate` (`lib/utils.js`)
  and `TICKET_CACHE_TTL` (`lib/constants.js`).
- **Not changed:** on-sale alerts (`onsale-scan`, `onsale-reminder`),
  followed-band tour alerts and festival lineups still ask Ticketmaster from
  the server (`lib/ticketmasterEvents.js`). `ticketCache` keeps its
  read-only rule for older app builds; nothing writes it now.
- **Config:** `SEATGEEK_CLIENT_ID` and `SEATGEEK_AFFILIATE_ID` are no longer
  read and can be deleted from Netlify.

## [5.60.30] — 2026-11-16

Ships in **iOS 3.13.46** (Capacitor, `MARKETING_VERSION` 3.13.45 → 3.13.46)
and **native 4.0.24** (4.0.23 went to the inbox, #449). Stage 3,
Part 5 (`docs/ios-native/STAGE3-AUDIT.md` §5, DECISIONS "Stage 3", C-7 and
C-8).

**A test push for admins.** The new `send-test-push` function sends a test
push to the caller's own devices, with a mysetlists.net link to open, so
push delivery and where a tap lands can be checked on a real iPhone.

- **Who can use it:** only an account with the `admin` custom claim
  (`hasAdminClaim`, the claim without `isAdmin`'s allowlisted-address
  fallback).
- **What it sends:** a fixed test message, only to the caller's own
  `pushTokens`, in the same shape the alert jobs send.
- **Limits:** 100 a day. A token FCM reports dead is deleted.

**Native push.** The native app registers for push as the Capacitor app does:

- **Registration:** with APNs at launch. Then, for whoever is signed in
  (guests too) once notifications are allowed, it writes
  `pushTokens/{fcmToken}` on every launch and on rotation. A tester who
  allowed push in the Capacitor app is registered without being asked again.
- **Asking:** permission is asked only while `iosPushOfferEnabled` is on (off
  today), from Me → Turn on push notifications.
- **Banners and taps:** banners show in the foreground too. A tap opens the
  push's link through the same routing as links, and marks the notification
  it's about read.
- **Sign-out:** deletes this device's token document and, new, the FCM token
  itself, so the next account on the phone starts fresh.
- **The token APIs:** `PushToken` is the one file that calls Messaging's
  deprecated token APIs (C-8).

## [5.60.29] — 2026-11-16

Ships in **iOS 3.13.45** (Capacitor, `MARKETING_VERSION` 3.13.44 → 3.13.45).
Native unchanged. Stage 3, Part 3a (`docs/ios-native/STAGE3-AUDIT.md`,
DECISIONS "Stage 3", C-2, C-3 and C-5).

**Engagement notifications come from the server (a security fix).** Until
now the browser wrote "X replied to your comment", "X liked your photo" and
the rest straight into the other person's inbox, and the rules let any
account write any notification to anyone, so a notification could be faked.

- **Replies and mentions:** `moderate-content` writes them when it creates
  the comment. A mention reaches only the author's own friends named as
  "@Name", as before.
- **Likes and meetup joins:** the new `engagement-notify` function writes
  them only if the like or the join is in the stored document. Liking,
  unliking and liking again notifies once.
- **What the server decides:** who it's for, who it's from and the message.
  Nothing is sent to yourself, across a block, or to someone who turned
  engagement notifications off. The opt-in immediate email goes out as
  before.
- **Comments now store the show's band, venue and date** (as photos already
  did), so a notification can name the show.
- **Old builds:** refusing client-written notifications waits for iOS
  3.13.44 and earlier to retire (GATED-CLEANUPS, "Notifications only from
  the server").

**Tags and suggestion answers go through the server.** `friends.js` gains
`tag`, `respondTag`, `revokeTag`, `refreshUpcomingTags` and
`respondSuggestion` (in `netlify/functions/lib/showSocialActions.js`), and
the web uses them.

- **Tagging:** a tag carries the tagger's show as stored, never the copy the
  browser sent, and goes only to mutual friends with no block either way. A
  friend who already has a pending tag for that show isn't tagged twice.
  Tagging someone without an account (an email tag) goes through `tag` too.
- **Answering:** declining, and accepting a tag on an upcoming show (it's
  added to your upcoming shows, or credits the one already there), are
  server actions. Accepting a past show's tag is still `normalize-show`.
- **Taking back:** untagging a friend, or deleting an upcoming show, revokes
  the pending tags on the server. Editing an upcoming show updates the tags
  nobody has answered.
- **"Were you there together?":** the answer, the overall status and the
  one-time nudge email are the server's, in a transaction on the shared
  document.
- **Old builds:** refusing the old client writes waits for iOS 3.13.44 and
  earlier (GATED-CLEANUPS, "Tags and suggestion answers only through the
  server").

`lib/upcomingShows.js` is now CommonJS, so the server accepts upcoming tags
with the same rules as the app.

## [5.60.28] — 2026-11-16

Ships in **iOS 3.13.44** (Capacitor, `MARKETING_VERSION` 3.13.43 → 3.13.44).
Native unchanged. Stage 3, Part 2a (`docs/ios-native/STAGE3-AUDIT.md`,
DECISIONS "Stage 3").

**Resending an invite works again.** Since 5.59.7 the `invites` rule refuses
client updates, so the resend's `lastSentAt` update failed before the email
went out, and every resend did nothing. Invites are now written, emailed and
resent by the server.

**Friend requests and invites go through the server.** `friends.js` gains
`request`, `decline`, `cancel`, `invite`, `resendInvite` and `cancelInvite`,
and the web uses them, so no app writes a friend request or an invite itself.

- **Requests:** `request` checks for an existing friendship and a request
  either way; if the other person had already asked, it accepts theirs. It is
  limited to 100 a day per sender.
- **Blocks:** across a block, `request` answers as if the request were sent
  and writes nothing, so a block isn't revealed. Until now someone you had
  blocked could still send you a request: the browser can't read the other
  side's block list.
- **Invite emails:** sent with send-email's checks: the same template, the
  signed referral link, the hourly and daily limits, opt-out and once a day
  per address. Those checks moved into `lib/notificationDelivery.js`, which
  both functions use.

**Find a friend by handle.** `lookupByHandle`: an exact, claimed handle (with
or without the @, any case) returns the account's id and name. It shares
`lookupByEmail`'s daily limit and never returns an address. The native app
uses it; the web's search is unchanged.

The rules still allow the old client writes for iOS 3.13.43 and earlier, and
GATED-CLEANUPS lists closing them.

## [5.60.27] — 2026-11-16

Ships in **iOS 3.13.43** (Capacitor, `MARKETING_VERSION` 3.13.42 → 3.13.43)
and **native 4.0.16** (4.0.15 → 4.0.16). Stage 2 server PR
(`docs/ios-native/STAGE2-AUDIT.md`, DECISIONS "Stage 2").

**Your stats: top 10 bands, venues and songs.** `userStats/{uid}` gains
`topSongs`: the songs you've seen at the most shows (a reprise is one show),
per band, so two bands' "Intro" stay apart. `topBands` and `topVenues` go
from 5 to 10. Same definitions as before (`lib/stats`), all time. The fields
are additive, so `STATS_VERSION` stays 2 and nothing older reads them. The
6-hourly rebuild writes them for everyone; `scripts/recompute-user-stats.js`
does it now (dry run, then `--apply`). The web Stats page is unchanged:
switching it to these lists is a follow-up.

**Blocking happens on the server.** `friends.js` has `block` and `unblock`
actions. A block adds the person to your list and ends everything between
you on the server: the friendship on both sides, friend requests and show
tags either way, and them on your upcoming shows' "who's going" lists. It
records the block for the moderation queue without telling them. The web
calls it; until now the browser deleted the other person's side of the
friendship itself, the last place the app wrote another user's documents.
`notify-block` stays for iOS 3.13.42 and earlier, and the rules stay as they
are until those builds are retired (`docs/ios-native/GATED-CLEANUPS.md`).

**Fixtures for the native app:** `fixtures/user-stats/` (shows in, `userStats`
out), `fixtures/stats-keys/` (the band, song and venue keys) and
`fixtures/recap-launch/` (when Stats promotes the year's recap), with their
JS tests. The native `UserStats` model decodes `topSongs`.

## [5.60.26] — 2026-11-16

Ships in **iOS 3.13.42** (Capacitor, `MARKETING_VERSION` 3.13.41 → 3.13.42)
and **native 4.0.13** (4.0.12 → 4.0.13). Nothing changes in the web or
Capacitor apps.

**Smoke Tests pass for a native-only pull request.** The required Smoke
Tests check tests a PR's Netlify deploy preview, and Netlify cancels the
build when nothing outside `ios-native/` changed (`scripts/netlify-ignore.sh`),
so a native-only PR (CLAUDE.md) timed out waiting for a preview that was
never built. The job now passes with a notice when both hold: the
preview for the commit ended "canceled" (Netlify's commit status; its
check runs are "neutral" either way) and every file the PR changes is
under `ios-native/`. Every other PR, including a website change whose
deploy was cancelled, is tested as before.

**Native: the Terms gate never blocks an offline launch after acceptance.**
The phone remembers, per account, the terms version it has seen accepted
(`TermsAcceptanceRecord`), and the gate counts it. "I agree" offline lets
the person in at once and queues the profile write; if a later server read
still lacks it, it is written again.

## [5.60.25] — 2026-11-15

Ships in **iOS 3.13.41** (Capacitor, `MARKETING_VERSION` 3.13.40 → 3.13.41)
and **native 4.0.9** (4.0.8 → 4.0.9). Nothing changes in the web or
Capacitor apps.

**Native app Stage 1, Part 3a: the show page and its field edits.**

- **The show page**, laid out as in the Stage 1 mockup: "SAT, NOV 8, 2026 ·
  FALL TOUR", the band, venue and city, and the festival it was part of
  (read from the attendance record and the shared festival, name only).
  Then your ratings and note, the setlist by set and encore, the source's
  notes (`setlistNotes`) and its credit.
- **Setlist, read-only in 3a:** grouped by `SetGroups`, the Swift copy of
  `lib/setGroups.js`, checked against `fixtures/setlist-grouping/groups.json`.
  Songs are numbered through the show. Each song shows its segue mark ('>'
  or the band source's own '->'), a cover's original artist, footnote, jam
  chart, debut, and your song rating and comment. Notices for a setlist
  waiting for review and for an Archive setlist to check. Rating songs and
  editing the setlist come in 3b.
- **Credit:** "Source: <band> setlist on setlist.fm" (setlist.fm's terms),
  "Setlist via <band source>", or the Internet Archive's tape line. Each is
  linked, and the "Now sourced from the Internet Archive" line appears when
  the credit changed. The model now reads `setlistSourceChange`, and
  `populatedFrom` is a known ignored field (audit §5).
- **Field edits, one field each:** show rating, venue rating (1–10, "No
  rating" clears) and your note (`comment`). Each is one `updateData` of
  that field only; a cleared value is removed, never written as 0 or ""
  (S-8). The rule is the new `lib/showFieldEdits.js` (CommonJS), with
  golden cases in `fixtures/show-edits/fields.json`, run by
  `lib/__tests__/showEditFixtures.test.js` and the Swift `ShowFieldEditTests`.
  Offline, Firestore queues the write; the page shows it at once. After any
  change, `recompute-my-stats` runs 3 s later, as on the web.
- **Re-sync button:** shown when `setlist-source` offers one, with its label
  ("Re-fetch from El Goose", "Get setlist from Phish.net"). The answer is
  cached per band for the session (`SetlistSourceCache`, using a new GET in
  `APIClient`). Tapping it says it starts working in the next build (3b).
- **Delete show**, from the ••• menu, with a confirmation that names the
  show. It deletes the document and recomputes stats. The native app never
  rewrites the legacy profile counters. **Share** (accounts only) shares
  `https://mysetlists.net/shows/?show=<id>`.
- **Waiting to sync:** a show still in this device's outbox opens
  read-only, with a "Waiting to sync" notice. The outbox file is
  `Application Support/outbox-<uid>.json` (`ShowOutbox`, `QueuedShow`).
  3a reads it; Part 4 writes and sends it.
- **Search tab:** "Search is coming soon. Use the search field on Shows for now."

## [5.60.24] — 2026-11-15

Ships in **iOS 3.13.40** (Capacitor, `MARKETING_VERSION` 3.13.39 → 3.13.40)
and **native 4.0.8** (4.0.7 → 4.0.8). Nothing changes in the web or
Capacitor apps.

**Native app Stage 1, Part 2: the Shows tab (read).**

- **Past | Upcoming**, each with its count ("Past · 214"). Past is every
  document in `users/{uid}/shows`, grouped by year, newest first, with ties
  in document-id order. That's the same count and order as the web's My
  Shows. Upcoming is `users/{uid}/upcomingShows`, grouped by year, soonest
  first, then band (`Core/Shows/ShowList`). A show in `shows` dated after today stays in Past
  with an "Upcoming" mark (production has none), so the count still matches.
- **Rows**, laid out as in the Stage 1 mockups: a month/day block, band,
  venue and city, then the rating ("★ 8/10" or "Not rated") and the setlist
  status: "Setlist · N songs", "Proposal waiting" (a pending Internet
  Archive proposal) or "No setlist yet". Year headers carry their show
  count. Dates are read as calendar days.
- **Search** matches band, venue, city and song titles, ignoring case and
  accents. **Filters:** year, band and venue (a menu, with removable chips).
  The **counts** above the list: shows from the list itself; bands, venues
  and average rating from `userStats/{uid}`, the server's numbers. With a
  filter on: "N of M shows".
- **Empty states** for a signed-in account, a guest (with "Create your
  account") and no results, each with + ("Add a show": a placeholder until
  Part 4). Pull to refresh reads both lists from the server.
- **Live and offline:** snapshot listeners on both collections and on
  `userStats` (`Core/Shows/ShowsStore`). With offline persistence on, a
  launch shows the cached shows at once, with no spinner. Offline, a note
  says so after 3 seconds. Loading always ends: a 10 s deadline on the first
  snapshot, then one read with 15 s (`Core/Shows/LiveLoad`, the rule in
  `lib/liveShows.js`).
- **Deep links:** `/shows/?show=<id>` and a row open the show's header (a
  placeholder until Part 3a), or "Show not found". `/shows/?upcoming=<id>`
  opens the upcoming show.
- `UpcomingShow` takes its id from the snapshot (`decodeUpcomingShow`).
- **Tests:** `ShowListTests` (order and ties, unreadable dates, years,
  search including songs and accents, filters, options, setlist status) and
  `LiveLoadTests` (in time, deadline then read once, failing listener, a
  read that never answers still ends loading, stop, `withDeadline`). Tried
  in the simulator against the local Auth and Firestore emulators, offline
  included (ios-native/README.md says how).

---

## [5.60.23] — 2026-11-15

Ships in **iOS 3.13.39** (Capacitor, `MARKETING_VERSION` 3.13.38 → 3.13.39).
No native change.

**Sets past Set IV play in order, before the encores.**

- A show with a fifth set or more (Set V–Set IX, Roman or Arabic: "Set 5",
  "Set 9") listed those sets **after** the encores, on the show page, in
  the setlist editor's set picker and on the public show page. Only
  Set I–IV and Encore–Encore III were known. Production has shows with up to
  eight sets.
- The order is now sets by number, then encores by number ("Encore 2" too),
  then any other label where it was. A legacy `setBreak` past "Set 6" now
  reads as a Roman set too ("Set 7" → Set VII).
- One rule for both places: `groupSongsBySet` and `setBreakToLabel` moved
  into `lib/setGroups.js` (CommonJS). `lib/setlistGrouping.js` re-exports
  them, and `netlify/functions/public-show.js` requires it instead of
  keeping its own copy.
- `fixtures/setlist-grouping/` now pins the corrected order, with new cases
  for a nine-set show, Arabic numbers and other labels.
  `lib/__tests__/setGroups.test.js` covers reading the labels.

---

## [5.60.22] — 2026-11-15

Ships in **iOS 3.13.38** (Capacitor, `MARKETING_VERSION` 3.13.37 → 3.13.38)
and **native 4.0.7** (4.0.6 → 4.0.7). No change anyone can see in the web
or Capacitor apps.

**Native app Stage 1, second PR: `setlist-source` and the shared fixtures.**

- **`setlist-source` (new function):** `GET
  /.netlify/functions/setlist-source?artist=&mbid=&setlistSource=`. It says
  whether a band has its own setlist source, the source's name and link, and
  the re-sync control the show page should offer: whether, which call
  (`resync-show`, or `propose-setlist` then `accept-proposal` for the
  Internet Archive), the button, its busy label and the hint. With the
  show's `setlistSource` it also credits where the current setlist came
  from. It's `lib/setlistSources.js resolveSource`, unchanged, through
  `lib/setlistSourceAnswer.js`: no second band list. Public (guests and
  anyone), read-only, no quota, cached for an hour. The wording is the web
  show page's, and a test fails if the two drift.
  `tests/setlists/setlistSource.test.js`.
- **Golden fixtures for setlist edits and set grouping:**
  `fixtures/setlist-edits/` (rate, comment, rate all unrated, add, delete,
  restore, reorder) and `fixtures/setlist-grouping/` (sets and encores,
  legacy `setBreak`, the set picker, moving a song between sets, up and
  down). Every case lists the ratings and comments that must survive, and
  the test checks them separately. Run by
  `lib/__tests__/setlistFixtures.test.js` now and by the Swift port in
  Part 3b.
- **Golden fixtures for the upcoming-show document:**
  `fixtures/upcoming-shows/` (the new document, an edit's payload, the
  form's validation messages and the duplicate rule). To make them test the
  code the web writes with, `newUpcomingRecord`, `upcomingUpdate` and
  `findDuplicateUpcoming` moved from AppContext into `lib/upcomingShows.js`;
  the documents written are the same. `lib/__tests__/upcomingFixtures.test.js`.
- **Native:** `SetlistAndUpcomingFixtureTests` checks today's `Song` and
  `UpcomingShow` models decode every new fixture. No app change.

---

## [5.60.21] — 2026-11-15

Ships in **iOS 3.13.37** (Capacitor, `MARKETING_VERSION` 3.13.36 → 3.13.37)
and **native 4.0.6** (4.0.5 → 4.0.6). Nothing changes in the web or
Capacitor apps.

**Native app Stage 1, first PR: the Q-01 answer and "Welcome back".**

- **Q-01 answered** (`docs/ios-native/Q01-SIGNIN-CARRYOVER.md`, DECISIONS
  "Spikes"): a Google session carries over when the native app is installed
  over the Capacitor app; Apple and email don't. Apple was expected to carry
  over, but the Capacitor app signs Apple users in with
  `skipNativeAuth: true`, so the native SDK never held that session.
  **Decision:** Apple and email users sign in again, with no token bridge.
- **"Welcome back" on the sign-in screen (native):** after an update from the
  Capacitor app, until an account signs in on that install, the screen says
  "Welcome back. Sign in to see your shows. Everything you logged is still
  there." "Forgot your password?" is now on the sign-in screen itself, not
  only inside the email sheet. A carried-over Google session, or any later
  sign-out, gets the ordinary screen (`Core/Session/WelcomeBack.swift`,
  `WelcomeBackTests`).
- **Stage 1 audit** (`docs/ios-native/STAGE1-AUDIT.md`): the web's Shows
  list, show page and add flows, what the native app does with each, the
  offline queue, the gaps, and the PR order. The approved calls are in
  DECISIONS ("Stage 1"): upcoming shows written directly, song ratings on
  the show screen, no web links inside it, a new `setlist-source` function,
  the setlist-edit and set-grouping rules ported with shared fixtures, and a
  file-backed queue for offline adds that the sign-out warning counts.

---

## [5.60.20] — 2026-11-15

Ships in **iOS 3.13.36** (Capacitor, `MARKETING_VERSION` 3.13.35 → 3.13.36)
and **native 4.0.5** (4.0.4 → 4.0.5). Nothing changes in the web or
Capacitor apps.

**Native app Part 7 (prep): the Q-01 and Q-07 spikes.**

- **First-launch auth report (native):** once per install, on its first
  launch, the native app records which auth state Firebase restored. It
  records whether a uid was there (never the uid), the providers, guest or
  not, what the keychain held (or its error code), and whether the app was
  installed over the Capacitor app (`Core/Session/FirstLaunchAuth`,
  `Core/Auth/FirstLaunchAuthRecorder`). No personal data. Read it in Me (tap
  the version five times → First-launch sign-in, in every build), in
  Crashlytics (non-fatal domain `FirstLaunchAuthState`) or in the system log
  (`com.mysetlists.app`, `Q01`). Unit tests cover what it records, what it
  never records, and that it's kept once.
- **Q-01 test steps:** `docs/ios-native/Q01-SIGNIN-CARRYOVER.md`. Sign in on
  the Capacitor app, install the native TestFlight build over it, launch,
  and record the result, for Google, Apple and email. It also gives the
  expected results: Google and Apple carry over; email doesn't, because the
  Capacitor app signs email users in with the web SDK.
- **Q-07 answer:** `docs/ios-native/Q07-BUILD-NUMBERS.md`. Build numbers
  can't collide, because the version-and-build pair is what must be unique
  and the two apps never share a version (native 4.0.x, Capacitor 3.13.x).

---

## [5.60.19] — 2026-11-15

Ships in **iOS 3.13.35** (Capacitor, `MARKETING_VERSION` 3.13.34 → 3.13.35)
and **native 4.0.4** (4.0.3 → 4.0.4). Nothing changes in the web or
Capacitor apps. These follow-ups to Part 6 were pushed to #426 after it
merged, so they ship here.

- **Unsynced changes are never lost without asking (native).** Before an
  account signs out, Me checks for writes the server hasn't acknowledged
  (Firestore's `waitForPendingWrites` not finishing within 0.75 s, which
  covers every document). If there are any, it warns "You have changes that
  haven't synced yet. Signing out now will lose them." with "Stay signed in"
  (the default) or "Sign out anyway". Guests keep their own warning, since a
  guest loses everything on sign-out. Covered by `SignOutPromptTests`
  (CoreTests) and `signOutWarnsAboutUnsyncedChanges` (MySetlistsTests,
  against the real SDK).
- **The referral claim in `apple-app-site-association` is checked by Apple's
  rules.** `deepLinks.test.js` applies Apple's documented component matching
  to the file. `/?ref=…` opens the app; the plain homepage `/`, `/` with any
  other query, and every unclaimed page (`/artist/*`, `/reset/*`, `/u/*`,
  `/privacy`, …) stay in Safari. The file itself is unchanged.

---

## [5.60.18] — 2026-11-15

Ships in **iOS 3.13.34** (Capacitor, `MARKETING_VERSION` 3.13.33 → 3.13.34)
and **native 4.0.3** (4.0.2 → 4.0.3). The web and the Capacitor app change
in one way: referral links open the app (below).

**Native app Part 6: the app shell, the design system and deep links.**

- **Tabs:** Shows · Friends · Stats · Me, plus the system Search tab, each
  its own NavigationStack (a sidebar on a wide iPad window). Each tab shows a
  placeholder for now. Shows has the Shows/Upcoming segment and a + that
  does nothing yet. Friends asks a guest to create an account.
- **Me:** who is signed in, "Create your account" for a guest, sign out,
  delete account, the legal links and the version. In Debug builds, a hidden
  Developer screen (tap the version five times) tests Crashlytics with a
  test error and a test crash.
- **Sign-out clears Firestore's offline cache.** `Core/Database` terminates
  the instance, clears its files (`clearPersistence`) and starts a fresh one
  with the launch settings, in the same process. Every read waits for a
  reset in flight (`Database.ready()`). Sign-out first waits up to 4 s for
  writes still on their way. A hosted test checks it against the real SDK.
- **Design tokens:** the web's colors in an asset catalog, spacing, radii
  and the type scale in Plus Jakarta Sans. A new shared table,
  `fixtures/design/tokens.json`, is checked against `app/globals.css`
  (`lib/__tests__/designTokens.test.js`) and against the catalog
  (DesignSystemTests). Screens use the web's `#2A2A4E` background and
  `#1F1F3A` rows; bars and the tab bar are the system's (Liquid Glass on
  iOS 26).
- **Deep links:** `lib/deepLinks.js` ported to Swift (`Core/DeepLink`).
  Both run a new shared table, `fixtures/deep-links/links.json` (49 links,
  and the route list from `lib/navRoutes.js`), from `deepLinks.test.js` and
  CoreTests. Show, band, song, venue and Year in Review links open their
  placeholder. Other claimed paths, and our pages the app doesn't claim
  (`/reset/*`), open in SFSafariViewController.
- **Referral links open the app (D-6).** `apple-app-site-association` now
  claims `/` with a `ref` query; a bare `https://mysetlists.net/` still
  opens Safari. In the Capacitor app, `DeepLinkListener` already routes
  `/?ref=…` to the home page, where `AppContext` keeps the ref until sign-in.
  In the native app the ref is kept until the next account sign-in or guest
  upgrade, or used at once when an account is signed in.
- **Trying the app locally:** a Debug build launched with
  `MYSETLISTS_EMULATORS=<host>` uses the Auth emulator (and Firestore at
  `<host>:8080`), so guests and sign-in can be tried without production
  accounts.

---

## [5.60.17] — 2026-11-15

Ships in **iOS 3.13.33** (Capacitor, `MARKETING_VERSION` 3.13.32 → 3.13.33)
and **native 4.0.2** (4.0.1 → 4.0.2). Nothing changes in the web or
Capacitor apps.

**Native app Part 5: signing in, and the client for the Netlify functions.**

- **Ways in** (`Core/Auth/SessionStore`, screens in `Features/Auth`):
  - Sign in with Apple (a SHA-256 nonce; the name Apple sends once is set
    through `moderate-content`'s filter), Google (GoogleSignIn), and email
    and password.
  - "Forgot password", through `send-password-reset`.
  - "Continue as guest", on Firebase anonymous auth.
  - Every way in is disabled until the terms box is ticked. Apple's and
    Google's own buttons are used.
- **Guests upgrade without losing anything.** Linking Apple, Google or email
  keeps the uid, then `account-linked` gives them what a sign-up gets. If the
  credential already has an account, the app offers to sign in to it and
  move the guest's shows (`adopt-guest-shows`): duplicates stay, and a
  "possible" match moves only if the person picks it.
- **Gates, in the web's order** (`Core/Session/AccountGate`): update
  required, then signed out, then suspended (`userProfiles.banned`), then
  terms (`Terms.version`). The profile is tri-state, so an account that has
  accepted never sees the terms gate flash.
- **Updates:** `config/app` is read at launch and on every return to the
  foreground. Below the latest version there's a dismissible banner; below
  the minimum, a screen that can't be dismissed, with deletion still
  reachable. A new shared table, `fixtures/app-version/version-status.json`,
  is run by `lib/appVersion.js` (`lib/__tests__/appVersionGolden.test.js`)
  and the Swift `AppVersion`.
- **Account deletion:**
  - Apple accounts confirm with Apple first, so `delete-account` can revoke
    Apple's tokens (only when it's the same Apple ID). Backing out of
    Apple's sheet cancels the deletion.
  - Deletion is reachable from the app and from the update-required screen.
- **Sign-out never hangs:** push token, Firebase, Google, local state, each
  step bounded (`SignOutRunner`). A guest is warned that signing out loses
  their shows, and offered to create an account first.
- **API client** (`Core/API`):
  - Calls `/.netlify/functions/<name>` with the Firebase ID token, and
    retries a 401 once with a fresh token.
  - Typed errors: `signInRequired`, `accountRequired` (a guest), `forbidden`,
    `rateLimited` (Retry-After), `offline`, `server`.
  - Request types for `normalize-show` (`ShowInput`, every kind; each
    `fixtures/shows` input round-trips through it), `friends.js`, the setlist
    operations, `delete-account`, `account-linked`, `adopt-guest-shows`,
    `send-password-reset` and `moderate-content`'s `profileName`.
- **The recap field:** `YearInReviewDocument.recap` (5.60.16). The
  production decode scan now checks it too: still 0 failures.
- **Tests:**
  - 53 Core unit tests, all passing.
  - A new app-hosted target, `MySetlistsTests`, runs `SessionStore` against
    the Firebase Auth emulator with the real SDK
    (`npm run test:native-auth-emulator`): guest, guest to email (same uid),
    the credential-in-use path, and the error messages. 4 of 4 pass. While
    the app hosts tests it doesn't start Firebase itself.
- **No data export in v1** (decided 2026-11-15): the requirement is now
  "deletion is always reachable". **The privacy policy** gains a line under
  "Your Rights and Choices": people can request a copy of their data by
  emailing support@mysetlists.net. "Delete Your Account" now says people can
  delete their account and all their data at any time from Profile → Delete
  My Account in the app or on the website, or by emailing support. (It used to
  say to email us, though both apps delete in-app.) `export-my-data` is noted
  as a post-launch idea (`docs/ios-native/DECISIONS.md`).
- **Still open:** sign-out leaves Firestore's offline cache on the device.
  Part 6 clears it (terminate, `clearPersistence()`, a fresh instance).

---

## [5.60.16] — 2026-11-15

Ships in **iOS 3.13.32** (Capacitor, `MARKETING_VERSION` 3.13.31 → 3.13.32).
No native change. Nothing changes on screen: the web still shows the same
recap.

**The 2026 recap is computed on the server too.** Part 4 flagged it: the
native app reads numbers from the server and never ports a calculator, but
`computeYearRecap` (the recap page, the My Shows banner and the Stats card)
ran only in the browser.

- **The server writes it.** Every `yearInReviews/{uid}_{year}` now carries a
  `recap` next to `stats`, written by the same paths: the 6-hourly
  `community-stats` rebuild for everyone, and `recompute-my-stats` at once for
  its caller. A year with no shows gets `recap: null`. A review from before
  this release has no `recap`, so the next run fills it in. On 2026-11-15
  that's both stored reviews, neither public; no backfill is needed.
- **One calculator, shared.** `lib/yearRecap.js`, and the run detection it
  uses (`lib/runIndex.js`), are now CommonJS with relative requires, so the
  functions require the same file the web imports (CLAUDE.md's rule for
  shared logic). `artistSlugFromName` moved to `lib/artistSlug.js`;
  `lib/songIndex.js` re-exports it, unchanged. It was not merged with
  `lib/stats/keys.js` `artistNameKey`, which trims first and would change
  existing run keys and song links.
- **Rules:** a client can't create, change or remove `recap`
  (`tests/rules/yearInReviews.rules.test.js`). Every app version writes the
  review with `merge` and never touches it, so nothing in the field breaks.
- **Tests:** `tests/stats/userStats.test.js` checks that the written recap is
  `fixtures/year-in-review`'s `expected.recap` for every fixture, that old
  reviews get one, that `recompute-my-stats` writes it at once, and that a
  second run changes nothing. The existing recap, run index and fixture
  tests pass unchanged, and `next build` still compiles every page.

---

## [5.60.15] — 2026-11-15

Ships in **iOS 3.13.31** (Capacitor, `MARKETING_VERSION` 3.13.30 → 3.13.31)
and **native 4.0.1** (4.0.0 → 4.0.1). Nothing changes for users of the web
or Capacitor apps.

**Native app Part 4: the models and the contract with the server.**

- **Core models** (`ios-native/Packages/Core/Sources/Core/Models`):
  - `Show` and `Song`, `UpcomingShow`, `UserProfile`, `UserStats`,
    `PublicUserStats`, `CommunityStats`, `YearInReviewDocument` and its
    stats, `YearRecap`, `AppConfig`, `ShowTag`, `PendingEmailTag`,
    `ShowSuggestion`, `FriendEdge`.
  - Read-only: `Show` isn't `Encodable`, because the app never writes a
    whole show.
  - Tolerant only where production needs it, each case documented:
    - a stored `id` field (no `@DocumentID`)
    - `createdAt` as a Timestamp or an ISO string
    - `null`, `""` and absent meaning the same
    - songs without `set`, and `setBreak`
    - followed bands as objects or plain names
    - `avgShowRating` and the leaderboard's `avgRating` as a number or a
      numeric string
    - the old `odubleserId` key

    A wrong type is an error, not a silent default.
- **`ShowDate`**: `lib/showDate.js`'s readers ported to Swift (the app
  never writes a show date). The new shared golden table
  `fixtures/dates/show-dates.json` (65 rows) runs against both:
  `lib/__tests__/showDateGolden.test.js` and `ShowDateGoldenTests`.
- **Contract tests** (Swift Testing, 29 in CoreTests):
  - Every `fixtures/shows` document decodes, every field it carries is one
    the model knows, and every value survives the round trip. Their
    stored context documents (existing shows, tags, upcoming shows)
    decode too.
  - Every `fixtures/year-in-review` case's Year in Review and recap
    re-encodes to the same JSON.
  - One test for each production variant, decoded through
    `Firestore.Decoder` with real Timestamps.
  - CoreTests bundles the repo's `fixtures/` folder through a symlink, so
    there's one copy.
- **`scripts/scan-show-decode.js`** (read-only, counts only): checks every
  production document against the models' decoding rules.
  `tests/native/decodeScan.test.js` checks the checker. On 2026-11-15:
  **0 of 1,749 documents would fail**, across 12 collections (1,501
  shows, 128 tags, 45 profiles, …).
- **Flagged, not built:** no server function serves the 2026 recap
  (`computeYearRecap` runs only in the browser). `YearRecap` decodes it, but
  the native app needs it from the server before it can show it.

---

## [5.60.14] — 2026-11-15

Ships in **iOS 3.13.30** (Capacitor, `MARKETING_VERSION` 3.13.29 → 3.13.30)
and starts the **native app at 4.0.0**. Nothing changes in the web app or the
Capacitor app; `ios/` is untouched apart from its version.

**The native app's project** (native app Part 3, `ios-native/`).

- **`ios-native/MySetlists.xcworkspace`**: the app target plus three local
  Swift packages:
  - **Core**: Firebase 13 (Auth, Firestore, Messaging, Storage, Crashlytics)
    and GoogleSignIn 10
  - **Features**: the screens
  - **DesignSystem**: Plus Jakarta Sans, Google Fonts' variable TTFs (OFL),
    weights 200 to 800
- **The app target**: bundle ID `com.mysetlists.app`, iOS 18.0, iPhone and iPad
  (an update can't drop iPad support), Swift 6, version 4.0.0. Firestore
  offline persistence is on. Crashlytics reports from Release builds.
- **Capabilities match the Capacitor app exactly**: Sign in with Apple, push
  (development and production APNs), universal links for `mysetlists.net`.
  There is **no keychain-sharing entitlement**, so the keychain access group is
  `66N4YR3VP9.com.mysetlists.app`, the group the Capacitor app's Firebase
  session lives in (Q-01).
- **Config:** `GoogleService-Info.plist` for the existing iOS Firebase app,
  committed as in the Capacitor project. `PrivacyInfo.xcprivacy` keeps the
  Capacitor app's data types, adds Crashlytics's crash and diagnostic data,
  and drops analytics (the binary links no analytics SDK).
- **CI:**
  - Release builds upload their dSYM to Crashlytics (a build phase;
    `SKIP_CRASHLYTICS_UPLOAD=YES` turns it off for local builds).
  - `ios-native/ci_scripts/ci_post_clone.sh` installs nothing (no npm). It
    checks the Firebase config and `Package.resolved`.
  - `docs/ios-native/XCODE-CLOUD.md` has the setup steps for Phillip: one
    Xcode Cloud product builds the native app, the Capacitor app is built by
    hand during the transition (D-7), and the new product's next build number
    is set above the last Capacitor build.
- **Netlify skips a build when every changed file is under `ios-native/`**
  (`ignore = "sh scripts/netlify-ignore.sh"` in `netlify.toml`). Any other
  changed file builds, including docs, `CHANGELOG.md`, `package.json`, rules
  and functions. So do the cases the script can't be sure of: a retried
  deploy, a missing base commit, a file moved into `ios-native/`.
  `tests/ci/netlifyIgnore.test.js` checks each case against a scratch git
  repo.
- **Tests (Swift Testing)**: `CoreTests` and `DesignSystemTests`. The
  DesignSystem tests check that the fonts register and resolve at every
  weight the web uses. Both pass on the iOS 27 simulator. The Release device
  build compiles and produces a dSYM.

---

## [5.60.13] — 2026-11-15

Ships in **iOS 3.13.29** (`MARKETING_VERSION` 3.13.28 → 3.13.29). Nothing in
the web app or the Capacitor app changes: their guests stay local and
everyone else is an account. This is the server side the native app's guests
need.

**Guests on Firebase anonymous auth: the rules and the server** (native app
Part 2, `docs/ios-native/DECISIONS.md`).

- **Who is a guest.** A token whose provider is `anonymous` and has no linked
  identity: `isAnonymous()` in `firestore.rules` and `storage.rules`, and
  `isAnonymous(decoded)` in `netlify/functions/lib/firebaseAdmin.js`. Server
  jobs ask Firebase Auth instead (`isAnonymousAuthUser`,
  `listAnonymousUids`), never a profile field. The Auth emulator test
  (`tests/auth/anonymousLink.test.js`) confirms that linking email or Google
  changes the token at once (`sign_in_provider` becomes `password` or
  `google.com`, with the same uid).
- **What a guest keeps:** their own shows, upcoming shows, profile, wishlist,
  bucket list, tours, alert settings, push token and stats; public data;
  `normalize-show` for their own shows; re-sync and the setlist operations;
  following bands; feedback; deleting the account; a private Year in Review.
- **What needs an account** (rules `isAccount()`, functions `requireAccount`,
  403 `account_required`):
  - friends, friend requests, tags, invites and suggestions
  - reading or writing comments, photos, meetups, activity and venue reviews
    (guests see a "create an account" prompt instead)
  - reports and blocks
  - festivals (join, create, picks) and venue records
  - roadmap submissions and votes
  - public pages: shared collections, poster shares, a public Year in Review
  - AI ticket and screenshot scans
  - `send-email`
  - `normalize-show`'s `tag` and `email-tag` inputs
- **Rankings and totals leave guests out.** The 6-hourly stats rebuild reads
  the guests from Firebase Auth. They're unranked and not in `totalUsers`
  (which the 1,000-user rule reads) or the community totals.
  `recompute-my-stats` gives a guest their own numbers, unranked.
- **The welcome email waits for a guest to link.** It is held with nothing
  recorded (`held_anonymous`), where before a guest would have been marked
  `skipped_no_email` for good.
- **New: `account-linked`.** Called once after a link. It runs what a new
  sign-up gets, which a link otherwise skips: claims an invite to the new
  address, follows a referral, sends the welcome email if due, recomputes
  stats (now ranked) and marks the profile converted. Idempotent.
- **New: `adopt-guest-shows`.** For a guest who signs in to an account they
  already have (`credential already in use`). With both tokens, `preview`
  shows what would move and `commit` moves it. Duplicates (`classifyDuplicate`)
  stay with the account, and a `possible` match moves only if the user picks
  it. Shows are copied as stored, with ratings and notes. Upcoming shows and
  followed bands move too, then the guest account is deleted.
- **CLAUDE.md** gains the native versioning rule (Q-09: `ios-native/` PRs also
  bump the native 4.0.x version; the Capacitor app never takes 4.x) and the
  guest invariant. `docs/ios-native/DECISIONS.md` gains the v1 scope, the
  build order and the cutover timing.
- **Tests:** `tests/rules/anonymous.rules.test.js` (Firestore and Storage),
  `tests/security/anonymous.test.js` (every refusal, the welcome email,
  stats, both new functions), and `tests/auth/anonymousLink.test.js` (Auth
  emulator, `npm run test:auth-emulator`). `test:rules` now starts the
  Storage emulator too, and the rules workflow runs on `storage.rules`
  changes and the Auth emulator test.

**After deploy:** the rules deploy from `main` by the workflow. Once they're
live, Phillip enables the Anonymous provider in Firebase (Authentication →
Sign-in method). Nothing uses it until the native app ships.

---

## [5.60.12] — 2026-11-15

Ships in **iOS 3.13.28** (`MARKETING_VERSION` 3.13.27 → 3.13.28). Only the
average-rating display changes in the app; the rest is data and docs.

**Data cleanup before the native app.** The SwiftUI foundation audit
(`docs/ios-native/FOUNDATION-AUDIT.md`) scanned production's field types
(counts only). Three findings are fixed in the data here; the rest are left
for tolerant decoding in the Swift models.

- **Tag dates to ISO** (`scripts/normalize-tag-dates.js`, dry run by
  default, `--apply`). A tag keeps its own copy of the show, so the 5.59.10
  show-date migration didn't reach it: 108 of 127 `showTags` and 7 of 8
  `pendingEmailTags` still carried `DD-MM-YYYY`. Uses the 5.59.10 rules
  (`planDateFix`). An ambiguous date is checked against the sender's own
  show with the same setlist.fm id, then setlist.fm, and never guessed.
  The old value is kept in `showData.dateNormalizedFrom`.
- **No addresses on friend requests**
  (`scripts/scrub-friend-request-emails.js`, dry run by default,
  `--apply`). Requests from before 5.59.7 carried `fromEmail` and
  `toEmail`, which both people can read. Friends shows the requester's name
  and "Wants to be friends" instead of their address.
- **`userStats.avgShowRating` is a number** (8.3, not `"8.3"`), and
  `STATS_VERSION` is 2. Apps from before this compare a stored document's
  version with 1, so they compute locally instead and still show one
  decimal. My Shows and Profile format it with `formatAverageRating`
  (`lib/stats`). Every user's document is rewritten by the 6-hourly
  `community-stats` run, or at once by `scripts/backfill-user-stats.js
  --apply`.
- **`docs/ios-native/DECISIONS.md`**: the native app's approved decisions,
  in the repo for future sessions, with a pointer in CLAUDE.md.

---

## [5.60.11] — 2026-11-15

Ships in **iOS 3.13.27** (`MARKETING_VERSION` 3.13.26 → 3.13.27). Changes how
the app reads friends' shows, so it needs a new iOS build.

**Friends no longer read each other's show histories** (pre-native server
moves, Part 6, the rest of SCOPING item 6).

- **On the server now** (`netlify/functions/friends.js`, mutual friends
  only, never across a block):
  - `remove`: both sides of a friendship. The app no longer deletes from
    the other person's list.
  - `showsTogether`: the shows two friends were both at, with the friend's
    show cut down to what the screen shows (the event, their rating, the
    songs with their ratings and comments). Before, the app read the
    friend's whole history.
  - `showsTogetherCounts`: the Friends page's counts in one request, instead
    of one full read per friend.
  - `suggestionScan`: "were you there together?" suggestions, for a new show
    or all of them. Before, the app read every friend's whole history on
    every show added.
- **Show suggestions work again.** The app checked whether a suggestion
  existed with a read the rules refuse for a document that doesn't exist,
  so every attempt failed quietly: production has 0 suggestions, though
  mutual friends share 156 nights. The server creates them now, for each
  new show, and none for a night two friends are already tagged together
  on (`netlify/functions/lib/showSuggestions.js`).
- **Backfill** (`scripts/backfill-show-suggestions.js`, dry run by
  default, `--apply`, idempotent): the suggestions the old scans should
  have made, once. In-app only: marked `backfill: true`, and send-email
  refuses the suggestion email for them (nothing pushes suggestions). One
  card each, since a single grouped entry would need new UI. The dry run
  reports how many each user would get and flags anyone over 10; `--apply`
  refuses until `config/app.latestIosVersion` is at least 3.13.27.
  Production dry run: 11 suggestions across 6 pairs (62 nights skipped as
  already tagged together); one user would get 11.
- **No rules change.** iOS 3.13.26 and earlier still read friends' shows,
  delete themselves from friends' lists and create suggestions themselves,
  so the rules keep allowing it until `minSupportedIosVersion` passes them.
  That and every other cleanup waiting on an old build is listed in the new
  `docs/ios-native/GATED-CLEANUPS.md` (`lib/appVersion.js` points there).
- **Production parity (read-only):** 14 mutual friend pairs; the Shows
  Together count is the same as the app's for each; no friendship where
  the app could read and the server refuses (one-sided or blocked).
- Tests: `tests/security/friendReads.test.js` (new).

---

## [5.60.10] — 2026-11-15

Ships in **iOS 3.13.26** (`MARKETING_VERSION` 3.13.25 → 3.13.26). Changes how
the app loads a signed-in user's shows, so it needs a new iOS build, **and
a check on a real device before it ships** (below).

**Your shows stay up to date while the app is open** (R-06, part 2;
part 1 is 5.60.9).

- **Before:** the app read a user's shows once (`getDocs` in `loadShows`)
  and never again, so an edit made on another device appeared only after a
  reload.
- **Now:** a live listener on `users/{uid}/shows` (`lib/liveShows.js`). An
  edit, an add or a delete on another device shows here within moments.
- **It fails loudly and never hangs** (the 5.36.4 lesson, `lib/firebase.js`):
  no first snapshot within 10 s, or a listener error, and the shows are
  read once instead, with a 15 s deadline of its own. Whatever happens,
  loading ends; if nothing could be read the user is told to check the
  connection and reload, and the failure is logged. A listener that
  answers late is still used.
- **A snapshot never undoes what this device just did.** A show this
  device is still saving (written offline, or in the outbox) stays until
  the server has it, and a setlist whose edit is still in its transaction
  keeps this device's copy until the transaction returns. Everything else
  is the server's: a show deleted elsewhere goes.
- The listener stops on sign-out and session end (`resetUserState`, a
  synchronous step in `lib/signOutFlow.js`), when another user signs in,
  and when the app closes. Guests are unchanged (localStorage).
- Tests: `lib/__tests__/liveShows.test.js` (the listener that never
  answers, both reads hanging, a listener error or throw, a late answer,
  stop before anything arrives, the merge rules, and the wiring).

---

## [5.60.9] — 2026-11-15

Ships in **iOS 3.13.25** (`MARKETING_VERSION` 3.13.24 → 3.13.25). Changes how
the app saves edits to a show, so it needs a new iOS build.

**Editing a show writes only what changed** (pre-native server moves,
Part 5, R-06). No data-shape change.

- **Before:** every edit (a show rating, a comment, a song rating, a
  reorder) saved the whole show from the copy this device loaded, every
  field. Two devices with the same show open took turns erasing each
  other: a song rated on the phone was gone the next time the laptop
  changed anything about that show, a deleted song came back, a comment
  vanished after a reorder.
- **Now:** a show's rating, comment and archival pick are an `updateDoc` of
  that one field; tagging friends is `arrayUnion`, so a friend tagged from
  another device stays; and every setlist change is an edit by song id
  (`lib/setlistEdits.js`: rate, comment, rate the unrated, add, delete,
  undo, reorder), applied in a Firestore transaction to the setlist as
  stored. The screen changes at once and the write follows. A reorder
  keeps each song's stored rating and comment and any song added elsewhere
  meanwhile.
- **Offline**, or when the transaction can't run, the edit is written from
  this device's copy, last write wins, as before. Guests' shows are on the
  device only, as before.
- `saveShow` is gone; nothing in the app writes a whole show any more.
  `removeSongFromSetlist` and `insertSongAt` moved to `lib/setlistEdits.js`
  (CommonJS), re-exported from `lib/setlistGrouping.js`.
- Tests: `lib/__tests__/setlistEdits.test.js` (each edit, and five
  two-device cases, each showing the old write losing the other device's
  change and the new one keeping it).

---

## [5.60.8] — 2026-11-15

Ships in **iOS 3.13.24** (`MARKETING_VERSION` 3.13.23 → 3.13.24). The
festival form's "is this one of these?" now asks the server, so it needs a
new iOS build.

**Festival matching has one implementation** (pre-native server moves,
Part 3).

- **One rule.** `lib/festivalMatch.js` is CommonJS and every caller
  requires it. Gone: the CommonJS twin
  (`netlify/functions/lib/festivalMatchRule.js`) and its parity test, and
  the hand-kept ports in `admin-migrate-festivals.js` and
  `admin-repair-festival-split.js`. The twin's two extra helpers
  (`festivalStartMs`, `startGapDays`, the admin merge's edition guard)
  moved into the rule with their tests.
- **`match-festivals`** (signed in): the create form's matches, from the
  same bounded catalog queries the app ran (a name prefix and a ±7-day
  start window, 20 each), festivals the user already joined left out, in
  the rule's own answer shape. `AppContext.findFestivalMatches` calls it.
- **`normalize-show` suggests a festival** for a new show not already
  attached to one: the show's day inside the festival's dates, and the
  band on its lineup or the show in its city (`festivalsForShow`).
  Returned as `festivalMatches`, never written; nothing in the app shows
  it yet.
- **Production parity (read-only):** across all 45,753 pairs of the 303
  catalog festivals, the removed twin and the shared rule agree on every
  pair, as does the removed migrate port on every dated pair (45,451). 35
  of the 1,413 shows not attached to a festival would get a suggestion,
  all by city.
- Tests: `tests/festivals/matchFestivals.test.js` (new);
  `lib/__tests__/festivalMatch.test.js` gains the `startGapDays` cases.

---

## [5.60.7] — 2026-11-15

Ships in **iOS 3.13.23** (`MARKETING_VERSION` 3.13.22 → 3.13.23). The show
page's re-sync, the Internet Archive review and the admin scan now call the
server, so it needs a new iOS build.

**Every setlist change from a source happens on the server, and the
"never lose a rating" guard lives only there** (pre-native server moves,
Part 2).

- **The operations** (`netlify/functions/lib/setlistOps.js`), each a
  signed-in function on the caller's own shows: `propose-setlist` (the
  merge, in memory, for the Archive review), `accept-proposal` (a proposal
  the user looked at, or the stored Archive backfill proposal),
  `reject-proposal`, `resync-show` (re-fetch and write, never an Archive
  setlist unreviewed) and `scan-missing-setlists` (the band source, else
  setlist.fm, a few shows per request). Answers keep the shapes the show
  page and the review sheet read, plus the fields written.
- **The guard** (`lostNotes`) runs on every write, inside a transaction
  against the show as stored. Before, the app merged against the copy it
  had loaded, so a rating made since on another device could be written
  over; the app's setlist.fm scan and the admin auto-populate wrote over a
  show that had gained songs since they looked; and the admin resync's
  band-source write had no guard and no transaction. Each case is
  reproduced in `tests/setlists/setlistOps.test.js` and now keeps the
  rating.
- **Scheduled scan.** `scan-missing-setlists-scheduled` (every 6 hours)
  finds setlists for shows that have none, across every account, the
  longest unchecked first, through the same merge and guard; a show checked
  waits 30 days. A failed setlist.fm search is an error, not "no setlist",
  so an outage doesn't park shows for a month. Leaves the App Review
  accounts alone (one list now, `lib/reviewAccounts.js`). Production: 233
  shows with no setlist across 14 accounts.
- **The admin tools fold in.** `admin-resync-setlists` resolves sources
  with the app's registry (`resolveSource`; its hand-kept copy sent El
  Goose its slug, the app sends the numeric artist id) and writes in
  guarded transactions. `admin-populate-setlist` and
  `admin-find-missing-setlists` use the shared setlist.fm search and song
  parser (their copies are gone; populate's parser also set `debut`, which
  no other path does), and find-missing's auto-populate writes only into a
  setlist still empty.
- **The app** (`context/AppContext.jsx`) asks and shows: the merge, the
  guard and the writes are gone from the client.
- **`scripts/normalize-shows.js`** also prints how many shows carry
  `normalizationError` (ones the sweep gave up on), by code. Production: 0.

---

## [5.60.6] — 2026-11-14

Ships in **iOS 3.13.22** (`MARKETING_VERSION` 3.13.21 → 3.13.22). Changes
how the app adds shows, so it needs a new iOS build.

**Every show the app adds is built by `normalize-show`** (pre-native server
moves, Part 1b). The web app sends what the user picked or typed; the
server builds and writes the document (5.60.5), and the app shows that
document. The iOS app gets the same through this build.

- **Every add path.** The search (one show and "Add all"), the manual form
  and bucket-list "Mark attended", the ticket scan (a setlist.fm match or a
  typed row), the screenshot/CSV import, the tour browser, the Songs I've
  heard tool, the festival lineup import, an upcoming show converted after
  the date, and accepting a friend's tag or an email tag (the server checks
  the tag is the user's and marks it accepted). Guests, who have no
  account, build their shows on the device with the same code
  (`lib/normalizeShow.js`), band source included.
- **Offline.** When `normalize-show` can't be reached (no signal, a
  timeout, a 5xx), the show is built on the device with the same code,
  shown at once, written with `needsNormalization` and its input, and kept
  in a per-user outbox in localStorage (`lib/showAdd.js`). Back online (the
  `online` event, the app coming to the foreground, or the next sign-in),
  the outbox commits under the same show id; the server normalizes the
  document in place and keeps whatever the user did to it meanwhile. An
  entry commits only once the device's own write has reached Firestore, so
  a late write can't land on the server's document. The hourly sweep
  finishes anything a device never sends. Accepting a friend's tag needs a
  connection, and says so.
- **One duplicate rule everywhere** (`classifyDuplicate`): the tour browser,
  "Add all", the Songs I've heard picker (`lib/tourBrowse.js`) and the
  spreadsheet import's plan (`lib/importSheet.js`) use it, as the server
  does. A "possible duplicate" (same band and day, another venue) is a
  question: the single add asks ("Add … as a separate show?"), the pickers
  show it, the spreadsheet import skips and lists it. A venue that differs
  only in punctuation is the same show.
- **No client builder left.** Gone from the app: the ticket scanner's own
  copy of the setlist.fm conversion, the per-picker song parsing, the
  festival import's local document building, the tag-merge write and the
  client's tag-accepted writes. `setlistToShowData` is the server's
  `showDataFromSetlistfm`. New inputs: a setlist.fm `row` (the tour and
  lineup lists), and a tag on an upcoming show accepted after its date
  (`asPastShow`). The sweep stops retrying an input the server refuses
  (a withdrawn tag) and records `normalizationError`.
- Tests: `lib/__tests__/showAdd.test.js` (the outbox, the request, and
  offline end to end: an offline add, a rating meanwhile, the outbox
  committed to the real handler, one document with the rating kept and the
  band source applied; and the sweep when a device never returns),
  `lib/__tests__/tourBrowse.test.js` now runs in `test:unit`, two new show
  fixtures (`setlistfm-row`, `tag-upcoming-past`).

---

## [5.60.5] — 2026-11-14

Ships in **iOS 3.13.21** (`MARKETING_VERSION` 3.13.20 → 3.13.21). Server and
shared-module changes only: nothing the app does changes, so no new iOS
build is needed for this one.

**`normalize-show`: every new show, built on the server** (pre-native
server moves, Part 1a). The web app moves onto it in Part 1b; the Swift app
starts on it.

- **The endpoint.** `POST /.netlify/functions/normalize-show`, signed in,
  `{ mode: 'preview' | 'commit', input }` or up to 25 `inputs`. Input kinds:
  `setlistfm` (by id or setlist), `manual`, `csv-row`, `festival-row`, `tag`,
  `email-tag`, `upcoming`. It returns the canonical document, the duplicate
  verdict and what the band source said; `commit` writes it in a
  transaction. A tag must be addressed to the caller, an email tag sent to
  the caller's own address, an upcoming show the caller's own. Per-user
  daily quota and the per-IP setlist.fm limit.
- **One duplicate rule** (`lib/showIdentity.js` `classifyDuplicate`):
  setlist.fm id, then artist + venue + calendar day (case and punctuation
  ignored), else a `possible` match, which never writes until the user
  confirms. A tag for a show already logged credits the friend on it.
- **Offline.** A show the app writes on the device with
  `needsNormalization` and its input is normalized in place under the same
  id when the app (or the hourly sweep) commits it, keeping the user's
  rating, comment and song notes (the merge rule and the ratings guard).
  Firestore's offline cache stays off; the device outbox is Part 1b.
- **The sweep.** `normalize-shows-sweep` (hourly): pending shows from their
  saved input; once a day, every show's date format, `isManual` and a
  missing setlist, and nothing a user wrote. `scripts/normalize-shows.js`
  runs it by hand (dry run by default, `--apply`). Needs the new
  collection-group index on `shows.needsNormalization`
  (`firestore.indexes.json`, deployed with the rules).
- **Production (read-only):** 0 of 1,498 shows need a stored fix. 205
  differ from the canonical shape only in how they spell empty (`city`
  absent, `tour: ''` vs `null`, empty `country`/`comment`), and 15 setlists
  have untitled entries; none of that is rewritten.
- **Golden fixtures** in `fixtures/shows/` (twelve cases, every kind, the
  band source, all three duplicate rules, a refused input) for the Swift
  contract tests. `lib/__tests__/normalizeShow.test.js` also checks the web
  app's add path builds the same documents.
- **One implementation, shared.** `lib/showDoc.js`, `lib/showIdentity.js`,
  `lib/setlistParser.js`, `lib/setlistSources.js` and
  `lib/bandSetlistMerge.js` are CommonJS, and the rules with no network in
  them move from `lib/bandSetlist.js` to `lib/bandSetlistRules.js`; new
  `lib/showInputs.js` and `lib/normalizeShow.js`. Gone:
  `netlify/functions/lib/bandSetlistMergeRule.js` and its parity test, and
  the hand-copied date and name rules in `band-setlist`, `get-tour-shows`,
  `get-artist-tours`, `search-festival-lineup` and `admin-resync-setlists`.
  `normalizeSongTitle` and the venue matchers each have one definition.
- **`admin-bulk-import`** builds its shows the same way (ISO date, minted
  ids, the duplicate rule, `setlistSource`), not by hand.
- **Song ids and the clock** are seams (`extractSongsFromSetlist`'s
  `idFor`, `buildShowDoc`'s and `bandSetlistShowFields`'s `now`); production
  ids are unchanged.

---

## [5.60.4] — 2026-11-14

Ships in **iOS 3.13.20** (`MARKETING_VERSION` 3.13.19 → 3.13.20). Needs
to be in the iOS build submitted for the Dec 2 Year in Review launch.

**Year in Review counts bands and songs the same way everywhere, and the
public copy's numbers are the server's** (pre-native server moves, Part 4).

- **One definition.** `/year-in-review` (`lib/yearInReviewStats.js`)
  counted a band by its lowercased name, so "Goose" and "Goose (US)", or
  "The Band" and "Band", were two bands there and one in the recap, Stats
  and the leaderboard. It now uses `lib/stats/keys.js` (`bandKey`,
  `songKey`), like `lib/stats` and the 2026 recap (`lib/yearRecap.js`,
  which now imports the same keys; its numbers can't change). A song title
  with no a–z/0–9 characters ("東京") now counts as a song there too, as
  it always did in the recap. Once-per-show song counting moved to
  `lib/stats/perShow.js`; `lib/songCounts.js` re-exports it.
- **Production parity (counts only, every user):** 234 user-years with
  shows. One user-year has one fewer band and a different top band (two
  spellings merged); nothing else changes: highest-rated band 0, most-heard
  song 0. The page and the recap disagreed on the band count in 1
  user-year before and 0 after. The recap, banner and Stats card are
  unchanged.
- **The public copy is the server's.** `lib/yearInReviewStats.js` is
  CommonJS now, and `netlify/functions/lib/userStats.js` writes
  `yearInReviews/{uid}_{year}.stats` (and `statsComputedAt`) on every
  existing review: after a show change (`recompute-my-stats`) and every 6
  hours (`community-stats`). Only when the numbers differ; never creates a
  review. The app no longer writes `stats`: the owner's page computes its
  own on the device, as before, and making a review public creates the
  document and waits for the server to fill it in. iOS 3.13.19 and earlier
  still write `stats` on every visit; the next recompute or rebuild
  replaces them.
- **Rules:** a review can only be filed under its owner's own
  `{uid}_{year}` id, and `userId` and `year` never change. Until now anyone
  signed in could create `{someoneElse}_{year}` with their own numbers,
  shown at the other person's public address. Every app build writes the
  right id, so nothing in the field breaks. Production: 0 misfiled.
  Refusing client-written `stats` waits for `minSupportedIosVersion`.
- **Golden fixtures** in `fixtures/year-in-review/` (seven cases: band
  spellings, legacy and New Year dates, songs once per show, milestones,
  venues by city, an empty year), each with the exact output of both
  calculators, for the Swift app's contract tests. Checked in three time
  zones by `lib/__tests__/yearInReviewFixtures.test.js`; see
  `fixtures/README.md`.
- `scripts/year-in-review-parity.js`: the report above, and `--apply` to
  write the server numbers now instead of waiting for the 6-hourly run.
- Tests: `tests/stats/userStats.test.js` (reviews refreshed, idempotent,
  misfiled ignored, no `undefined`, parity report),
  `tests/rules/yearInReviews.rules.test.js` (new).

---

## [5.60.3] — 2026-11-14

Ships in **iOS 3.13.19** (`MARKETING_VERSION` 3.13.18 → 3.13.19). Server
and script changes only; nothing in the app changes, so no new iOS build
is needed for this one.

**Hotfix from the pre-native server-moves audit**
(`docs/ios-native/SERVER-MOVES-AUDIT.md`, added here).

- **No admin email on show documents.** `admin-bulk-import` stamped every
  show it wrote with `importedByAdmin: <the admin's email>`, and show
  documents are readable by the owner's friends. It now writes
  `importedByAdmin: true`; who ran the import stays in `adminAuditLog`
  (`performedByUid`). `scripts/scrub-show-admin-emails.js` replaces the
  stored copies (dry run by default, `--apply`, idempotent, counts only).
  Production before the fix: 49 of 1,498 show documents, and no other
  show field holds an address.
- **The ratings guard in `admin-populate-setlist`.** It refused only a
  hand-made (`isManual`) setlist, so a setlist.fm show with rated or
  commented songs could be overwritten. It now runs the shared guard
  (`lib/setlistNotes.js`) before spending a setlist.fm request and again
  inside a transaction at write time, and returns 409 `would-lose-notes`
  with the counts. A cross-reference no longer copies the donor's ratings
  and comments along with the songs.
  Production: no show has ever been written by a populate (no show
  carries `populatedAt`), so nothing was overwritten and nothing needs
  restoring.
- **One definition of the guard.** `userNoteCounts` and `lostNotes` move
  to `lib/setlistNotes.js` (CommonJS, shared by the app and the
  functions). `lib/bandSetlist.js` re-exports `userNoteCounts`;
  `admin-resync-setlists.js` drops its private copies.
- `tests/security/adminShowWrites.test.js` covers both functions and the
  scrub plan.

---

## [5.60.2] — 2026-11-14

Ships in **iOS 3.13.18** (`MARKETING_VERSION` 3.13.17 → 3.13.18).

**Discover is hidden from navigation for now; it isn't useful yet.** One
flag, `DISCOVER_NAV_ENABLED` in `lib/constants.js` (false), next to
`PLAYLIST_CREATION_ENABLED`. Flip it to true to bring everything back;
nothing was deleted.

- Hidden: the sidebar item (desktop and the phone/iOS drawer), the
  "Fans also see" button on band rows (`FansAlsoSeeLink`, the only
  in-app link to `/discover/?band=`), and the 5.54.0 release note line
  that says Discover is in the menu.
- `/discover` and `/discover/?band=` still work for direct links and were
  already `noindex` (`app/discover/layout.jsx`). Universal links in the
  apple-app-site-association file still open them in the app.
- Checked, nothing leading there: landing page, empty states, How to Use,
  onboarding, emails, and the `lib/navRoutes.js` parent chains (nothing
  has `/discover` as a parent except its own `?band=` detail).
- `lib/__tests__/discoverHidden.test.js` fails if new code links into
  `/discover` without going through the flag.

---

## [5.60.1] — 2026-11-14

Ships in **iOS 3.13.17** (`MARKETING_VERSION` 3.13.16 → 3.13.17).

**Community is back in the sidebar, with Guideline 1.2 controls and a
leaderboard opt-out.**

- **Sidebar:** "Community" (`Users` icon, the one it had) right after
  Stats, on the desktop sidebar and the phone/iOS drawer; guests see it
  too. It fell out in the March brand refresh (`2ed5bba`), not for App
  Review. Every sidebar item is now a 44pt target on touch
  (`min-h-[44px] md:fine:min-h-0`). Its back control goes to Stats.
- **Report and block:** each name on Top Show-Goers and Top Raters opens
  the existing profile sheet (`UserLink` → Report, Block). Blocked users
  stay hidden (#407).
- **Opt-out:** Profile → "Show me on the community leaderboard", on by
  default (`userProfiles.showOnLeaderboard`; the rules require a boolean).
  Off takes you off the boards at once (recompute) and on every rebuild;
  your own rank is unchanged.
- **Guests** can view Community; "Add" opens sign-up and names aren't
  tappable. The landing footer link starts guest mode instead of looping
  back to the landing page. Empty boards say so.
- **No user counts until 1,000 users** (decision, 2026-11-14): one helper,
  `lib/userCount.js` `shouldShowUserCount(totalUsers)`, on the threshold
  the landing page has used since `00e2a82`. Below it the number is hidden
  entirely. Routed through it: the Community "Total Users" tile, the
  landing "N+ fans" line and stats strip, the Profile rank card's "of N",
  and Discover's "N <band> fans see them often" (twice). Checked and free
  of user counts: public band, song and heard pages, emails, share images
  and posters, Year in Review, How to Use, meta descriptions and JSON-LD.
  Admin is exempt.

---

## [5.60.0] — 2026-11-14

Ships in **iOS 3.13.16** (`MARKETING_VERSION` 3.13.15 → 3.13.16). 5.59.15
(#407) took 3.13.15 while this was being built.

**Branded password reset.** "Forgot password" no longer uses Firebase's
built-in email (sent from `noreply@show-tracker-d7a4d.firebaseapp.com`,
with a long `__/auth/action?oobCode=…&apiKey=…` link). The email now comes
from `MySetlists <noreply@mysetlists.net>` in the same layout as every
other MySetlists email, with a short link: `https://mysetlists.net/reset/<token>`.

- **`send-password-reset`** (`POST { email }`). A password account gets a
  one-hour, one-use link. A Google- or Apple-only account gets a short
  "you sign in with Google/Apple, there's no password to reset" email
  instead. An unknown or disabled address gets nothing. The answer is the
  same `200 { ok: true }` in every case, and takes at least 3 s, so it
  can't be used to find out who has an account. A request that takes longer
  is logged as `slow`. The email is sent before the function returns,
  because Netlify can freeze a function once it has answered. Limits: 3
  per address and 10 per network per hour, both counted before the account
  lookup.
  Transactional: no unsubscribe footer, sent whatever the user's email
  opt-out (`buildTransactionalEmail` in `lib/outgoingEmail.js`).
- **`complete-password-reset`** (`POST { token, newPassword }`). It checks
  the password against the sign-up rules, marks the token used in a
  transaction, sets the password with `auth.updateUser`, signs out every
  other session (`revokeRefreshTokens`), and deletes the account's other
  unused links. A missing, expired or used link gets one answer: "This
  reset link is invalid or has expired." 20 attempts per network per hour.
- **Tokens.** 16 base62 characters from `crypto.randomBytes`. Only the
  SHA-256 is stored, as the id of `passwordResetTokens/{hash}` (`uid`,
  `email`, `createdAt`, `expiresAt`, `used`). `firestore.rules` denies the
  collection to every client. A TTL policy on `expiresAt`
  (`firestore.indexes.json`) clears old ones. The account purge covers the
  collection (`lib/userDataPurge.js`).
- **`/reset` page.** `app/reset` is a real pre-rendered route.
  `netlify.toml` 301s `/reset/<token>` to `/reset/?token=<token>`, the same
  pattern as `/shows/?show=`. It renders outside the app shell, signed in
  or not, with the "Send a new link" form when a link has expired. The
  page is `noindex`, and `public/_headers` sends `Referrer-Policy:
  no-referrer` and `Cache-Control: no-store` for it. It loads no analytics
  or third-party scripts. `/reset` is not a Universal Link, so on an
  iPhone it opens in Safari. A test fails if `apple-app-site-association`
  ever claims it. After a reset, the page tells the user they can sign in
  on the web or in the app.
- **Forgot password screen.** It now says Apple and Google accounts have no
  password. A "Hide My Email" account is registered under its
  `@privaterelay.appleid.com` address, so typing a real address finds
  nothing, and the screen can't say so.
- **One set of password rules.** At least 8 characters, with an uppercase
  letter, a lowercase letter and a number. They now live in
  `netlify/functions/lib/passwordRules.js`, which the sign-up form, the
  reset page and the server all use.
- Tests: `tests/security/passwordReset.test.js` (in `npm run test:unit`),
  plus a `passwordResetTokens` case in `tests/rules/security.rules.test.js`.

**After merging:**
- Run `npm run deploy:rules` to deploy the new rule and the TTL policy.
- Check that `mysetlists.net` is registered as a **domain**, not only as
  `phillip@mysetlists.net`, under Sign in with Apple for Email
  Communication in the Apple Developer portal. Otherwise mail from
  `noreply@` never reaches `@privaterelay.appleid.com` addresses, and
  Apple-only users don't get the "no password" email.
- The project's Firebase password policy is the default (6 characters,
  enforced), and `auth.updateUser` doesn't apply it. The server checks the
  sign-up rules itself.

Firebase's own reset email template is untouched and simply no longer
triggered by the app. The iOS app shows the same form (the bundled web
app, through `apiUrl()`), so iOS 3.13.16 sends the new email too. Older
iOS builds keep sending Firebase's email until people update. A native
Swift reset screen, if one is ever added, should call these two
functions.

---

## [5.59.15] — 2026-11-14

Ships in **iOS 3.13.15** (`MARKETING_VERSION` 3.13.14 → 3.13.15): the app
needs this build to read server stats and stop writing counts.

**Server-side stats and rank (B-05, SCOPING §7.2).** The last
prerequisite before the SwiftUI app: one server-side implementation of
the numbers people see. One commit per part.

- **`lib/stats`**: pure, documented definitions (show, song, band,
  venue, years) used by the functions and the web app; golden tests.
  `lib/showDate.js` is now CommonJS so the functions share it.
- **`userStats/{uid}`** (owner and admin read) and **`publicUserStats/{uid}`**
  (signed-in read), written only by the server: `recompute-my-stats`
  after the web app changes shows (debounced, rate-limited), and the
  existing 6-hourly `community-stats` job for everyone (the safety net for
  iOS 3.13.14 and earlier). `scripts/backfill-user-stats.js` (dry run
  with a parity report, `--apply`).
- **Rank is one document read** (B-05 fixed): no client reads every
  profile. Ranked accounts only (no test users, no banned, at least one
  show); ties share a rank.
- **Leaderboards and community totals** from server numbers only;
  blocked users are hidden in your copy; "Updated <time>" shown.
- **The web app writes no counts to `userProfiles`** and reads other
  users' counts from `publicUserStats` (Friends list, profile sheet).
  Headline numbers come from `userStats` (or `lib/stats` until it exists).
- **Definitions (approved):** bands by `artistNameKeyLoose` (2 accounts
  change), unique songs by `songTitleKey` (2 change; 8 more lose a blank
  setlist entry the old header counted), leaderboard venues by name +
  city (3 change); stale stored counts corrected (1 show count, 3 song
  counts).
- Rules: `userStats` and `publicUserStats` deny every client write;
  emulator tests. Account deletion purges both documents.
- Housekeeping: `.netlify/` and `docs/prompts/` ignored.

---

## [5.59.14] — 2026-11-14

Ships in **iOS 3.13.14** (`MARKETING_VERSION` 3.13.13 → 3.13.14).

**Logout works on iOS again.** Broken since iOS 3.11 (#377): every build
from 3.11 to 3.13.13 has it.

- **Root cause.** `lib/pushAlerts.js` `messaging()` was an async function
  that returned the Capacitor `FirebaseMessaging` plugin. The plugin is a
  Proxy that answers every property, `then` included, so awaiting the
  function called `FirebaseMessaging.then(resolve, reject)`; Capacitor sent
  that to iOS as a method call, rejected it ("FirebaseMessaging.then() is
  not implemented on ios") and never resolved. `handleLogout` awaited the
  push cleanup before `signOut`, so on iOS it stopped there: Logout
  highlighted and nothing happened. Web was unaffected (no plugin).
- `messaging()` returns `{ fm }`, so every push call settles. This also
  repairs push on iOS, which had never worked since 3.11 (no offer, no
  token, taps didn't navigate).
- `lib/signOutFlow.js` `performSignOut`: push cleanup, web signOut,
  native `FirebaseAuthentication.signOut()` (new, clears the Keychain
  session and Google/Apple SDK state), local state, then navigation; each
  step time-limited and best-effort, so no cleanup can block sign-out.
  Logout and account deletion both use it (deletion used to stop on
  "Deleting…" on iOS after a successful delete).
- `resetUserState()` clears every per-account list on logout and whenever
  the session ends, so a second account never sees the first one's data.
- The iOS push **offer** (first-follow explainer, "Turn on push alerts")
  waits for `config/app.iosPushOfferEnabled` (default false; Admin → Tools
  → App versions; rules allow admin-only boolean writes). Token sync and
  notification taps for people who already allowed push run regardless;
  logout and deletion never read it.
- Tests: `lib/__tests__/signOut.test.js` (the sequence with mocked
  plugins, a throwing and a never-settling step, the Capacitor proxy on a
  simulated iOS bridge, and a guard against returning a plugin),
  `appVersion.test.js` (+3), `appConfig.rules.test.js` (+1).

---

## [5.59.13] — 2026-11-14

Ships in iOS 3.13.13 (`MARKETING_VERSION` 3.13.12 → 3.13.13). No app
change; the version moves because every PR bumps it.

**Integration tests brought in line with 5.59.12.** Two checks failed on
`main` after #404, both expecting the old behavior:
- `spotify-token` without sign-in now answers 401 (it required sign-in in
  5.59.12); the test expected 400/500.
- `get-artist-stats` was deleted; a missing function path falls through
  Netlify's catch-all and returns the app's HTML with a 200, not a 404. The
  test now checks that no JSON comes back.

---

## [5.59.12] — 2026-11-13

Ships in iOS 3.13.12 (`MARKETING_VERSION` 3.13.11 → 3.13.12).

**Netlify function hardening (the #398 follow-ups).** One commit per part.
Every change works with iOS 3.13.7 and later as they are; no new
enforcement flag is needed.

- **heard-share:** stays anonymous (a signed-out public tool) but takes
  exactly `{ slug, code }` (400), at most the longest code plus 4 KB
  (413), and 50 stores per network per day (429). The heard page says why
  a link failed.
- **Cache writers** (enrich-artist, get-entity-info,
  archival-audio-lookup): input validated before it becomes a cache key;
  only good upstream answers cached, at most 100 KB; cache misses count
  against a `metadata` network limit of 300 a day. The setlist cache
  skips responses over 800 KB. **get-artist-stats is deleted** (nothing
  called it, and each anonymous request read every user's shows).
- **my-poster:** 100 images and 20 shares per user per day. Its SVGs
  reference nothing external, so there is no URL fetch to abuse (now
  tested).
- **create-shared-collection:** the server builds the public snapshot
  from the caller's own shows (the request body is ignored); the owner's
  name is their display name, never the email; 5 per day, 50 in total.
- **Spotify functions:** sign-in required (the feature is switched off,
  so no shipped build calls them).
- **One admin check:** `isAdmin(decoded)` in `lib/firebaseAdmin.js` (the
  `admin` custom claim, or the allowlisted address with a verified email)
  replaces 15 inlined copies that skipped `email_verified`; the Firestore
  and Storage rules say the same. `scripts/set-admin-claim.js` sets the
  claim.
- **ESLint:** `eslint.config.js`, `npm run lint` and a Lint workflow that
  fails on errors only. It found two real bugs, fixed: a hook after an
  early return on the profile page, and a `window.name` read in the Stats
  venue list. 72 warnings remain as a backlog.
- `apiErrorMessage` gives friendly wording for 400 and 413 too, and never
  shows a machine code.

---

## [5.59.11] — 2026-11-13

Ships in iOS 3.13.11 (`MARKETING_VERSION` 3.13.10 → 3.13.11). No app
change; the version moves because every PR bumps it.

**`scripts/normalize-show-dates.js` no longer stops on a failed setlist.fm
lookup.** The first dry run after 5.59.10 aborted on the first ambiguous
date, because the key had come from `netlify env:get`, which prints a
secret masked (`****…`), and setlist.fm answered 403.

- A failed lookup (setlist.fm down, a timeout, a refused key) sends that
  show to the review list and the run carries on. The summary says how
  many lookups failed so they can be retried.
- After a 401/403 the key counts as refused: later shows go straight to
  review instead of repeating the same refused request.
- A masked key is recognized and treated as no key, with a message saying
  to paste the real one from the Netlify UI.
- Tests in `lib/__tests__/showDate.test.js` (now 25).

---

## [5.59.10] — 2026-11-13

Ships in iOS 3.13.10 (`MARKETING_VERSION` 3.13.9 → 3.13.10).

**Data correctness before the Swift app.** One commit per part; each can
be reverted on its own. Every part is compatible with iOS 3.13.7 and
later (details in the PR).

- **One canonical show date (B-06 to B-09).** `lib/showDate.js` holds
  every date rule: reading any stored format (ISO, `DD-MM-YYYY`,
  unpadded, with a time, Date, Timestamp), formatting, comparing, the
  year, the local "today", and the parser for typed dates. New writes are
  ISO only. The setlist scan (B-06), the duplicate check (B-07) and Shows
  Together (B-08) compare calendar days (`lib/showIdentity.js`). B-09:
  the admin import's `new Date(s)` fallback saved the day before anywhere
  east of UTC. `scripts/normalize-show-dates.js` rewrites stored dates
  (dry run by default, `--apply`); ambiguous dates are checked against
  setlist.fm, never guessed.
- **Local "today" (B-02).** New shows default to today on the device, not
  the UTC date (tomorrow, on a US evening). Bucket list, search, a song's
  current gap and the importer use the local day too.
- **Festival imports use the shared builder (B-13).** `mintShowId` and
  `buildShowDoc` move to `lib/showDoc.js`; the festival import builds
  shows through them, with the band-source setlist, like every other add.
  No existing document needed re-keying (0 `isManual` mismatches).
- **`odubleserId` → `userId` (B-03),** backward compatible: profiles and
  `communityStats` carry both; the leaderboard view prefers `userId`.
- **One venue-count definition (B-04).** `lib/venueCount.js`: distinct
  name + city, trimmed, lowercased, whitespace collapsed. Used by every
  screen and the public profile page; the leaderboard's own count waits
  for the server-side stats PR (B-05).
- **Guest rescue.** Guest shows move into the account automatically on
  sign-up or sign-in, through the normal builder, skipping duplicates;
  nothing is removed from the device until its write is confirmed, and a
  failed write is retried next launch. The old import dialog, whose Skip
  deleted the shows, is gone. A non-blocking banner asks guests with
  shows to create an account (snoozed 7 days when dismissed).
- **Minimum supported iOS version.** `config/app` (admin-only writes,
  readable by all) with `minSupportedIosVersion` / `latestIosVersion`,
  set from Admin → Tools → App versions. iOS 3.13.10+ shows an update
  banner below the latest and a blocking update screen below the minimum,
  with Profile (account deletion) always reachable. No-op on the web.

---

## [5.59.9] — 2026-11-13

Ships in iOS 3.13.9 (`MARKETING_VERSION` 3.13.8 → 3.13.9). Submit 3.13.9
in place of 3.13.8: it carries everything 3.13.8 does.

**Artist photo fetching removed.** No screen has shown artist photos since
the show-card redesign on 2026-08-26 (`b1e535c`), but the app kept fetching
and storing them: on every show added, once per artist for a tour batch,
and in a My Shows backfill that re-requested every show still missing a
photo on every visit, 2.5 s apart (a band with no Wikipedia photo was
asked about forever). With B-01 fixed in 5.59.8 those requests would also
have started reaching Netlify and MusicBrainz from iOS.

- Removed: `lib/artistImage.js`, `netlify/functions/artist-image.js`,
  `backfillArtistImages` (`context/AppContext.jsx`) and its trigger in
  `app/shows/page.jsx`, and the fetches in `addShow` and the tour bulk add.
- Existing `artistImage` values on show documents are left as they are.
  Nothing reads them. Bringing photos back to the cards would be a design
  change of its own; the function is in git history.
- Older clients that still call `artist-image` get no image back, which
  they already handled as "no photo".

---

## [5.59.8] — 2026-11-13

Ships in iOS 3.13.8 (`MARKETING_VERSION` 3.13.7 → 3.13.8). 3.13.7 is in
App Review; this is the next build.

**Audit follow-ups: B-01, B-11 and the shared-quota proxies.**

- **B-01: artist images load in the iOS app.** `lib/artistImage.js`
  fetched `/.netlify/functions/artist-image` with a relative URL, which on
  iOS resolves against `capacitor://localhost` and never reaches Netlify.
  It now goes through `apiUrl()`. `artist-image` answers with a CDN cache
  (a day when an image is found, an hour when not), since the app now adds
  lookups and MusicBrainz asks for about one request a second. Shows saved
  from the app without an image are filled in by the existing backfill.
- **B-11: Sign in with Apple tokens are revoked on account deletion.**
  For an Apple account, deleting it now asks Apple to confirm once more
  (`lib/appleRevocation.js`): on iOS the native sheet returns a one-time
  authorization code, on the web the popup returns Apple's access token.
  `delete-account` hands it to Firebase's `accounts:revokeToken`
  (`netlify/functions/lib/appleRevoke.js`) **before** it disables the
  account, because Firebase checks the user's ID token. Firebase uses the
  Apple key on the project's Apple provider, so no Apple key lives in
  Netlify. Backing out of Apple's sheet cancels the deletion; any other
  failure (Apple down, a different Apple ID on the device) is logged and
  the deletion goes ahead. Older builds send no token and delete as before.
- **Per-IP daily limits on the proxies that spend a shared API quota**
  (#398 follow-up 2). `lib/proxyLimit.js` wraps the ten setlist.fm
  proxies (search-setlists, search-artists, search-artist-shows,
  get-artist-tours, get-tour-shows, get-artist-info,
  get-artist-song-stats, band-setlist, setlistfm-links,
  search-festival-lineup) at 2,000 a day, and ticketmaster-events and
  seatgeek-events at 500 each, counted in `rateLimits/proxy_{service}_ip_{hash}_{day}`
  (IP HMAC-hashed). The limits sit well above one person's day, including
  a 1,000-row spreadsheet import, and can be changed with
  `PROXY_LIMIT_SETLISTS` / `PROXY_LIMIT_TICKETMASTER` /
  `PROXY_LIMIT_SEATGEEK`. A 429 keeps its CORS headers. The limiter fails
  open. `admin-resync-setlists`, which calls band-setlist from Netlify's
  own IPs, sends an `X-MySetlists-Internal` HMAC header and is exempt.
- Tests: `tests/security/auditFollowups.test.js` (18) and
  `lib/__tests__/appleRevocation.test.js` (9), in `npm run test:unit`.

**Check after deploy:** Firebase console → Authentication → Sign-in
method → Apple must have the OAuth code flow configuration (Services ID,
Apple team ID, key ID, private key), or Firebase answers the revoke with
an error, which `delete-account` logs as `Apple token not revoked`.

---

## [5.59.7] — 2026-11-13

Ships in iOS 3.13.7 (`MARKETING_VERSION` 3.13.6 → 3.13.7, after #398's
3.13.6).

**Security PR 2: the Firestore rules (S-01 to S-05).** Follows #398, which
secured the functions (B-10, S-06, CORS). Rules deploy on merge, while the
iOS builds people already have keep their old bundled code until updated.
**On iOS 3.13.6 and earlier, until they update: sending or accepting a
friend request, claiming an email invite, referral links and "add friend
by email" stop working; and
once the cleanup script below has run, saving the profile fails** (the old
client writes `email`). This ships at once rather than waiting for 3.13.7
adoption.

- **S-04: nobody can add themselves to someone's friends list.** The rules
  let a client write only its own list (either party may still remove an
  edge). `netlify/functions/friends.js` writes the other side after
  checking what justifies it: accepting a pending request, an invite to
  the caller's own address (`claimInvites`; the client then asks
  `send-email` for `friend_joined`), or a referral link. Referral links are
  now signed (`lib/referralToken.js`, HMAC under `UNSUBSCRIBE_SECRET` with a
  `referral:` prefix): the Invite page (`referralLink`) and the invite and
  tag-by-email emails (`emailAuthorization.js`) hand out signed links,
  which still auto-friend; an old `?ref=<uid>` link sends the referrer a
  friend request. Refused across a block.
- **S-03: shows are private to you, your friends and the admin**, readable
  only when the owner's own friends list names the reader. Shows Together
  with someone whose list doesn't name you (a one-sided friendship) now
  fails, on every build.
- **S-01: no email addresses on profiles.** Profiles (readable by every
  signed-in user) no longer get `email` or `invitedByEmail`; the rules
  refuse both. Server readers get addresses from Firebase Auth
  (`netlify/functions/lib/accountEmails.js`): opt-out checks
  (`emailPolicy.js`, `outgoingEmail.js`), announcements, on-sale /
  anniversary / followed-band alerts, the roadmap email, the admin Users
  tab (`admin-list-auth-users` returns `email`), the unsubscribe list and
  bulk import. "Add friend by email" is a server lookup
  (`friends.js lookupByEmail`: uid and name only, 50 a day) instead of
  downloading every profile. New friend requests, invites and email tags
  don't store the sender's address. **Run
  `node scripts/strip-profile-emails.js --yes` once this is live** to
  delete the copies already stored (dry run without `--yes`).
- **Roadmap items carried addresses in public** (found while fixing S-05):
  `roadmapItems` are readable signed out and held `submitterEmail`,
  `contributors[].email` and `notifiedEmails`. Feedback no longer writes
  them, `notify-roadmap-completion` resolves the submitter and voters by
  uid and keeps its sent list in `roadmapItems/{id}/private/notifications`
  (no client rule), and the same script moves the old fields there.
- **S-02 and S-05: the open collections.** `friendRequests` (parties only;
  the recipient may decline, accepting is server-side), `pendingEmailTags`
  (the sender and the address it was sent to), `invites` (the inviter and
  the admin), `adminAuditLog` (admin read, no client writes),
  `ticketCache` (read-only: `ticketmaster-events` and `seatgeek-events`
  write it now, via `lib/ticketCacheStore.js`), `guestSessions` (the app's
  shape only, admin read; conversion counts guest shows on the device),
  `roadmapItems` (drafts private, admin edits, a vote moves the count by
  one alongside your own voter doc) and `feedback` (submitter and admin).
  `rateLimits` and `emailSends` from #398 get explicit server-only rules.
- Tests: `tests/rules/security.rules.test.js` (attacks and the app's own
  writes for every rule above) and `tests/security/friends.test.js`.

---

## [5.59.6] — 2026-11-12

Ships in iOS 3.13.6 (`MARKETING_VERSION` 3.13.5 → 3.13.6, after #397's
3.13.5).

**Secure the Netlify functions: AI scans, `send-email` (S-06) and CORS.**

- **Shared helpers** in `netlify/functions/lib/`: `requestAuth.js`
  (`requireUser` → `{ uid, email, isAdmin }` or a 401), `cors.js` (one
  allowlist: mysetlists.net, www, `capacitor://localhost`, local dev; a
  deploy preview may echo only its own URL) and `rateLimit.js` (daily
  counters in the server-only `rateLimits` collection, by transaction).
  Admin stays the `ADMIN_EMAILS` allowlist, and now also requires a
  verified email (`isAdminClaims`).
- **AI scans** (`analyze-tickets`, `analyze-screenshot`, shared code in
  `lib/aiScan.js`). Live now: JPEG/PNG/WebP/GIF only, with the bytes
  checked against the declared type; ≤4 MB per image; at most 10 images per
  ticket scan; the CORS allowlist; and generic error messages (no Anthropic
  error bodies, status codes, raw model text or configuration details).
  With a token: 20 scans per user per day (admins exempt). Without one,
  while enforcement is off: 100 a day across everyone and 10 per IP
  (hashed, never stored). `REQUIRE_AUTH_AI=true` in Netlify turns on the
  token requirement; leave it off until the 3.13.6 iOS build is live,
  because 3.13.5 and earlier send no token.
- **Client:** `authedFetch()` and `apiErrorMessage()` in `lib/api.js`
  attach the ID token to the scan calls and word 401/429.
- **Guests can't scan.** `/scan-import/` opens on the file import for a
  guest, the Scan Tickets tab shows "Create a free account to scan
  tickets" (`components/GuestScanPrompt.jsx`), the dropzone stops
  accepting images, and My Shows says "Import" and drops the screenshot
  tip. CSV/Excel import and manual entry are unchanged.
- **`send-email` takes no HTML, subject or free-form recipient.** The
  browser sends `{ type, …ids }` (`sendNotification` in `lib/email.js`).
  The server checks that the caller sent the tag, invite or notification
  the email is about, looks the recipient up and builds the email from
  `lib/notificationTemplates.js` (moved from `lib/emailTemplates.js`,
  which now re-exports it, with every value HTML-escaped). Rules per type
  are in `lib/emailAuthorization.js`.
- **Old iOS builds keep working.** Their `{ to, subject, html, type }`
  calls are matched to the record written just before them, and the email
  is rebuilt from that record. The client's HTML and subject are never
  used, and a call with no record behind it sends nothing.
- **`send-email` limits:** daily limits per type on top of the existing
  30 an hour, and one-time markers in `emailSends` (the same tag is never
  emailed twice, and an invite can't be re-sent within 24 hours). Admin
  one-off messages are plain text.
- **No function answers `Access-Control-Allow-Origin: *`** any more. The
  53 that did, plus `artist-api`, go through `withCors`. CDN-cached
  responses carry `Netlify-Vary: header=Origin`, so the iOS app never
  gets a copy cached for the website.
- `rateLimits` and `emailSends` are stamped with the user's uid and purged
  on account deletion (`lib/userDataPurge.js`).
- Tests: `tests/security/` (auth helper, rate limiter, CORS, AI
  endpoints, and every `send-email` type allowed and denied, in both
  shapes) and `e2e/smoke/guest-scan.smoke.spec.js`. The AI and email e2e
  specs are updated.

---

## [5.59.5] — 2026-11-12

Ships in iOS 3.13.5 (`MARKETING_VERSION` 3.13.4 → 3.13.5).

**Native SwiftUI app: scoping audit (docs only).**

- **`docs/ios-native/SCOPING.md`** audits the Capacitor iOS app ahead of a
  native SwiftUI rewrite: every screen and flow, the native plumbing,
  a line-cited classification of every function and derived value in
  `context/AppContext.jsx` and the `lib/`/`hooks/` helpers, the Firestore
  collections with their type inconsistencies and Swift `Codable`
  sketches, auth and what resets at cutover, every Netlify function and
  client-side key, the App Review carry-over list, and a proposed v1
  scope, server-side moves, project structure and cutover plan.
- Bugs found while reading are listed as separate tickets in the
  document (B-01 to B-13, S-01 to S-06) and are not fixed here.
- No app code changed. The service worker cache name is restamped to the
  new version by `scripts/stamp-service-worker.js`, as on every release.

---

## [5.59.4] — 2026-11-11

Ships in iOS 3.13.4 (`MARKETING_VERSION` 3.13.3 → 3.13.4, after #395's
3.13.3).

**No first-show animation; the welcome email loses its emoji and links
the band page.**

- **First-show animation removed** (`context/AppContext.jsx`,
  `app/AppProviderWrapper.jsx`). The bouncing "🤙 First show added!"
  overlay and its `showCelebration` state are gone. It was the whole
  celebration (no CTA), used Tailwind's built-in `animate-bounce`, no
  package and no haptics, and the iOS app runs the same web code. A
  guest's first show now opens the account prompt immediately instead of
  two seconds later. The welcome email request (`noteShowsAdded`) never
  depended on it and is unchanged.
- **Welcome email: no emoji or icons.** New subject "Your first show is
  in. Here’s what else MySetlists can do"; the five section headings are
  plain text. The logo, layout, buttons, dark mode and unsubscribe
  footer/headers are unchanged.
- **Welcome email: band page line.** When the band of the show the app
  named (the one just saved, or the first of a batch) has a published
  band page, one line follows the intro: "Want more {band}? … on the
  {band} band page →". It links to `/bands/?band=<slug>`, a universal
  link: it opens the band in the iPhone app, the band screen on the web
  when signed in, and `/artist/<slug>/` when signed out. "Published" means
  an entry in the snapshot index, not just a config listing. Phish past
  its 24 hours still gets the line. The lookup times out after 3 seconds,
  and any failure sends the email without the line.
- **One name matcher.** `findArtistByName` in
  `netlify/functions/lib/publicArtistSnapshot.js` (artistNameKeyLoose,
  as `lib/bandScreens.js` uses); `followedBandAlerts.js` now uses it too.
- **Admin** (`WelcomeEmailCard.jsx`): preview and test-send either
  variant, "With band page (Goose)" or "No band page". The Goose test send
  runs the live lookup and reports whether it found the page. The preview
  modal now opens full size: it was rendered inside the card, whose
  `backdrop-blur` clipped it to the card's height.
- Tests: no-emoji checks on every variant (subject, preheader, HTML,
  sent payload), the band line and its lookup failures, name matching
  ("moe.", "King Gizzard & the Lizard Wizard"), both admin variants, and a
  source check that the animation is gone and `addShow` still triggers the
  email.

## [5.59.3] — 2026-11-11

Ships in iOS 3.13.3 (`MARKETING_VERSION` 3.13.2 → 3.13.3; the build number
is left to Xcode Cloud).

**The build no longer downloads Plus Jakarta Sans from Google.**

`app/layout.jsx` loaded the font with `next/font/google`, which fetches the
Google Fonts stylesheet and font files during every `next build`. When
Google returned a bad response the whole build failed with "An error
occurred in `next/font`. TypeError: Cannot read properties of null (reading
'1')", even on code that had just built. That failed the production deploy
of 858c3f5 and a deploy preview on 2026-11-11.

- The font files are now committed under `app/fonts/` with the SIL OFL
  license text, and loaded with `next/font/local`
  (`app/fonts/plusJakartaSans.js`). `next build` makes no font requests.
- They are byte-for-byte the files the Google loader was serving (Google
  Fonts v12, variable files), with the same weights (300–700),
  styles (normal, italic), `font-display: swap`, unicode ranges and
  preloading (latin only). The latin-ext, Vietnamese and extended Cyrillic
  files are kept too, because the Google loader declared them and the
  browser fetched them for names with characters like ł, ř or ő.
- The size-adjusted Arial fallback (shown while the font loads, and for
  characters the font lacks) is now a plain `@font-face` in
  `app/globals.css` with the exact metrics the Google loader generated.
  `next/font/local`'s own calculation came out about 0.7% wider.
- `<body>` gets the font stack from an inline style instead of a generated
  class; nothing else that renders changes.

---

## [5.59.2] — 2026-11-11

Ships in iOS 3.13.2 (`MARKETING_VERSION` 3.13.1 → 3.13.2, after #393's
3.13.1). Everything here is on the server or the admin screen, so the
3.13 build already in review doesn't need replacing.

**Each Year in Review email sends once, and the In-App Event media is in
the repo.**

- **Send-once guard** (`admin-send-announcement.js`, `yearRecapEmail.js`).
  A recap email is sent under a fixed id, `announcements/recap2026ready` or
  `announcements/recap2026final`, created with `create()`. Pressing Send on
  an email that has already gone out returns a 409 and sends nothing, even
  when two tabs press Send at the same moment. A send that stopped part-way
  is finished with Resume, which uses the same document. Ordinary
  announcements are unchanged.
- **Admin card.** Preview now shows "Already sent <date>: n sent…" and
  disables Send, or offers Resume when recipients are still pending. After
  a send it asks for a fresh preview.
- **Event media** (`scripts/render-recap-event-art.js` →
  `docs/app-store/year-in-review-2026/`): the 1920×1080 event card and the
  1080×1920 details-page image, drawn with the recap card's renderer and
  palette, as JPEG with no alpha channel. They follow Apple's media
  guidance: no text or logos, no borders or gradients (the App Store adds
  its own), main shapes centered for the automatic crop. The folder's README has the
  event metadata (name, descriptions, badge, dates, deep link) and the
  email steps.
- Tests: `tests/email/yearRecapEmail.test.js` now covers a second Send
  (409, nobody emailed again), preview reporting it, the other template
  still sending, and two Sends racing (only one creates the send).

---

## [5.59.1] — 2026-11-11

Ships in iOS 3.13.1 (`MARKETING_VERSION` 3.13 → 3.13.1; the build number
is left to Xcode Cloud).

**Show tags are private to the two people on them.**

Until now `firestore.rules` gave every signed-in user full read and write on
`showTags`. Each tag holds who tagged whom at which show, the tagger's
display name and a copy of the show. That meant anyone signed in could list
every tag, rewrite one or delete it.

- **Read:** only the tag's sender (`fromUid`) or recipient (`toUid`). Every
  query the app runs filters on one of them, so all of these keep working:
  the incoming-tags listener, upcoming tag statuses, revoking, blocking
  (`lib/moderation.js`) and the Year in Review show buddy
  (`lib/yearRecapData.js`, accepted tags where `fromUid` is you).
- **Create:** only as yourself (`fromUid == auth.uid`), `pending`, to
  someone other than yourself, with only the fields the app writes.
- **Update:** the recipient can accept or decline a pending tag (sending
  the same answer again is allowed, so a double tap doesn't error). The
  sender can revoke a pending tag (`status` + `revokedAt`) and update
  `showData` on a pending upcoming-show tag (what `updateUpcomingShow`
  does when you change the date or venue). No other field can change.
- **Delete:** either party, which the block flow needs to clear tags in
  both directions.
- Account-deletion purges (`netlify/functions/lib/userDataPurge.js`) and
  the seed/verify scripts use the Admin SDK and aren't affected.
- New `tests/rules/showTags.rules.test.js` (24 cases) runs as part of
  `npm run test:rules`.

**Rules deploy needed:** `deploy-firestore-rules.yml` deploys
`firestore.rules` on merge to `main`. If that run fails, deploy by hand with
`npm run deploy:rules`. No client change: the web and iOS builds are only
here for the version bump.

---

## [5.59.0] — 2026-11-11

Ships in iOS 3.13 (`MARKETING_VERSION` 3.12.11 → 3.13, a minor bump as
asked. The build number is left to Xcode Cloud). This build must be
approved before 2026-12-02: the recap is bundled, and the App Store In-App
Event (Dec 2 – Jan 1) links to it.

**Year in Review 2026: "Your 2026 in live music", a recap that launches
on December 2 and keeps updating through New Year's Eve.**

- **The recap** (`components/yearInReview/YearRecapView.jsx`, computed by
  `lib/yearRecap.js`): headline numbers (shows, bands, venues, songs heard,
  new bands, new venues, and cities when there's more than one), top 5
  bands, top 10 songs (a song played twice at one show counts once, as on
  Stats), rarest catch and bust-outs witnessed, show buddy, highlights
  (first show, most recent, busiest month, longest run), "Updated through
  <latest show>", and "Missing a show? Add it". Shows with no setlist count
  toward shows, bands and venues but not songs, with a line listing them.
  Bands and songs are keyed the way Stats keys them (`artistNameKeyLoose`,
  `songTitleKey`), so the numbers agree.
- **Rarest catch and bust-outs** (`lib/yearRecapRarity.js`) are
  `heardRecord.js`'s own `matchLoggedShows` + `buildRecord`, run on the
  year's shows against `/api/artist-shows` for Goose, Phish, Umphrey's
  McGee and King Gizzard only. The section is hidden when there's nothing
  to show; it never shows a zero or a placeholder.
- **Show buddy** counts only accepted tags: `taggedFriendUids` is written
  while a tag is still pending, so the tags you sent are confirmed against
  `showTags` with `status == 'accepted'` (`lib/yearRecapData.js`), plus
  shows a friend tagged you on (`taggedByUid`). Links to Shows Together,
  which now has a URL: `/friends/?together=<uid>`.
- **The recap card** is drawn on the server like the "Songs I've heard"
  posters (`netlify/functions/lib/yearRecapCard.js`, resvg): 1080×1920 and
  1080×1350, type only, navy / mint / orange. Save or share on iOS,
  Download and Share on the web, through `components/heard/PosterShare.jsx`
  (pulled out of `MyPosterView.jsx`, which now uses it too). The show
  buddy's first name is on the card only when the server confirms they're
  your friend and their profile is public; the app sends a uid, never a
  name.
- **Share link.** `POST /api/my-poster` with `recap` stores it in the same
  Blobs store as the posters, under the same `/p/<code>/` addresses, with
  `type: 'recap'`. The page is server-rendered with a 1200×630 OG image, a
  "Make your own 2026 recap" button and `noindex`. Stored: counts, band and
  song names, rarest catch, bust-outs, busiest month, longest run. Never a
  user id, email, notes, show ids or friend names (unless public, as above).
- **Launch gate** (`lib/recapLaunch.js`): the recap replaces the old layout
  for your own 2026 review from 2026-12-02 00:00 Pacific. Before then every
  year keeps today's page. `RECAP_FORCE_LIVE` flips it for a test build;
  `?recap=preview` shows it early to admins only, on any build. With no
  `?year=`, the page opens on 2026 once it's live.
- **Entry points, Dec 2 – Jan 15 only:** the My Shows banner ("Your 2026 in
  live music is ready →"; dismissal remembered on the device, and storage
  failures only mean it comes back) and a card at the top of Stats. The
  banner used to show from Dec 1 through February and return every visit.
- **Signed out**, `/year-in-review/` opens sign-in over the landing page and
  keeps the URL, so the event's link
  (`https://mysetlists.net/year-in-review/?year=2026`) lands on the recap
  after signing in, cold or warm. The route, the AASA entry and the iOS
  deep-link handling were already in place (5.46.0, 5.47.18).
- **"Add it"** opens Search with `?returnTo=/year-in-review/?year=2026`,
  which shows a "Back to your 2026 recap" bar.
- **Emails, built and switched off** (`netlify/functions/lib/yearRecapEmail.js`):
  "Your 2026 in live music is ready" (Dec 2) and "Your final 2026 recap,
  NYE included" (Jan 2). They go out from Admin → Announcements through
  `admin-send-announcement.js`'s new `audience: 'recap-2026'`: only accounts
  with a 2026 show, both opt-outs applied (category `announcement`),
  signed unsubscribe link and `List-Unsubscribe` headers, resumable and
  never twice. The server builds the subject and body from the template and
  refuses a real send unless `YEAR_RECAP_EMAILS_ENABLED=true` is set in
  Netlify; preview and "send test to me" always work. Nothing sends on
  deploy. The old `yearInReviewReadyEmail`, which nothing called, is gone.
- **Fixed: a public Year in Review went private whenever its owner opened
  it.** The page started at "private" and wrote it back on every visit;
  it now reads the stored choice and never overwrites it.
- **Fixed: the old page's share link in the iOS app was
  `capacitor://localhost/…`.** It's always the mysetlists.net address now.
- A year picker on your own Year in Review, for every year you've logged.
- Tests: `lib/__tests__/yearRecap.test.js` (hand-counted account, buddy,
  rarity, launch dates), `tests/public-pages/yearRecapCard.test.js` (what
  a stored recap may contain, the buddy gate, the share page),
  `tests/email/yearRecapEmail.test.js` (audience, templates, the send flag).

## [5.58.1] — 2026-11-11

Ships in iOS 3.12.11 (`MARKETING_VERSION` 3.12.10 → 3.12.11, the default patch
bump. The build number is left to Xcode Cloud).

**How to Use is a public page, and search engines may index it.**

Search Console reported `/how-to-use/` "Excluded by 'noindex' tag" from an
`X-Robots-Tag` header. No rule matched too much: `public/_headers` starts
with a default `/* → noindex, nofollow` and allows listed paths, and
`/how-to-use` was never listed. Behind that, the page wasn't public at all:
signed out, it showed the landing page, so App Review opening the App
Store Support URL got the marketing page, not the guide.

- **Signed out, `/how-to-use/` shows the guide** (`PUBLIC_PATHS` in
  `app/AppProviderWrapper.jsx`), with the public header from the
  comparison pages (now `components/PublicHeader.jsx`, shared) and the site
  footer. Signed in or in guest mode it's inside the app shell as before;
  a returning user sees the app skeleton while auth resolves, as on `/`.
  The static export now holds the whole guide instead of "Loading...".
- **"Still have questions?"** points a signed-out visitor at
  support@mysetlists.net, since the Feedback page needs an account. The
  rest of the copy is unchanged.
- **Its own title, description and canonical** (`app/how-to-use/layout.jsx`).
  It used to inherit the home page's title, with no canonical.
- **`public/_headers`** allows `/how-to-use`, and every rule now says why
  it's there. The `/*` default stays: the SPA catch-all serves the home
  page with a 200 for any unknown path, and that header is the only thing
  keeping those soft 404s out of the index. Redundant trailing-slash
  duplicates are gone (Netlify matches `/x` for `/x/`, checked in
  production).
- **`sitemap-pages.xml`** lists `/how-to-use/`, lists the legal pages with
  the trailing slash they're served at (the bare paths are 301s), and no
  longer lists public profiles (`/u/<handle>/`), which are
  `noindex, follow`. The Firestore read that listed them is gone.
- **Tests:** sitemap-pages has no `/u/` URLs and every static URL ends in a
  slash; every static sitemap URL has an allow rule in `public/_headers`,
  and the `/*` default is still there. The mobile-nav smoke test's
  `coldLaunch` also waits for the signed-in hint to clear, since
  `/how-to-use/` no longer says "Loading..." while auth resolves.

No other route changes its indexing: app routes, admin, `/u/`, thin song
pages (`noindex, follow`) and share links behave as before.

---

## [5.58.0] — 2026-11-09

Ships in iOS 3.12.10 (`MARKETING_VERSION` 3.12.9 → 3.12.10, the default patch
bump. The build number is left to Xcode Cloud).

**A festival can be added with only its year, and announced lineups come
from a file the admin keeps.**

- **Year-only festivals.** The festival form has "I don't know the exact
  dates", which swaps the two date fields for a year (1900–2100). The
  shared document then has `year` and no `startDate`/`endDate`. Festivals
  with dates now also store `year` (their start date's year); festivals
  from before 5.58.0 and the 242 already seeded don't have it, and don't
  need it. The creator can add the dates later, or take them away again.
- **Rules change** (`firestore.rules`, `festivals` create and update): a
  festival has either both dates (as before, with an optional `year` that
  must be the start date's year) or no dates and an integer `year` from
  1900 to 2100. Never one date, never null dates, never neither. Clients
  before 5.58.0 never send `year`, so their writes still pass. `year` is
  added to both `hasOnly` lists; nothing else changes. New
  `tests/rules/festivals.rules.test.js` (17 cases, in `test:rules`).
- **Matching.** When either festival has no dates, the date gate becomes
  "same year" (`yearsAgree` in `lib/festivalMatch.js` and its CommonJS copy,
  with parity tests). Two festivals that both have dates are matched exactly
  as before, so Coachella and ACL weekends stay apart; a year-only
  "Coachella 2024" is offered both weekends to pick from. Bonnaroo 2025 still
  never matches 2026. The create form's lookup runs only the name-prefix
  query for a year-only draft. The admin merge tool never clusters a
  year-only festival automatically.
- **Screens** read dates through the new `lib/festivalDates.js`: the year
  shows where dates would; lists sort a year-only festival after that
  year's dated ones; "Add shows" offers that year's shows; festival picks
  treat it as upcoming through 31 December; "Search lineup" falls back to
  setlist.fm's year-scoped search and says it can't narrow to the
  festival's days. Ticketmaster isn't asked about a festival with no dates.
- **Announced lineups.** `data/festival-lineups.json` (empty for now) lists
  lineups by catalog `seedKey` or any `festivalId`, with an optional https
  `sourceUrl`. New admin function `admin-seed-festival-lineups.js` and
  AdminView card "Seed Festival Lineups" write them, dry run first, into
  the same four fields Ticketmaster lineups use, with
  `lineupSource: "seed"`. Plan actions: `set`, `replace`, `unchanged`,
  `missing`, `failed`; writing the same file twice writes nothing.
  `festival-lineup.js` never replaces a lineup from the file, and festival
  picks credits it as "The announced lineup". Taking an entry out of the
  file doesn't remove its lineup. No background job: Ticketmaster's terms
  rule one out, and the file is updated by hand when a festival announces.
  `node scripts/festival-seed-dryrun.js --lineups` previews it read-only.
- **Past lineups aren't pre-seeded.** setlist.fm's terms forbid storing its
  data, and MusicBrainz had a usable lineup (10+ performers) for 18 of the
  252 past catalog festivals. The live "Search lineup" is unchanged.
- `festivalMatch`, `festivalMatchParity`, `festivalGrouping`,
  `festivalMerge` and `lib/__tests__/festivalLineup` tests existed but were
  not in `test:unit`; they are now, with the new `festivalDates` and
  `tests/recommendations/festivalLineupSeed` tests.

Older app versions (iOS 3.12.9 and earlier) show a year-only festival with
no date, and credit a lineup from the file as "Lineup from Ticketmaster".

## [5.57.0] — 2026-11-09

Ships in iOS 3.12.9 (`MARKETING_VERSION` 3.12.8 → 3.12.9, the default patch
bump. The build number is left to Xcode Cloud).

**The shared festival catalog is pre-populated.** Until now it held only
festivals users typed in, so almost everyone creating a festival was the
first. `data/festival-seed.json` holds 293 US festival editions across 78
brands, 2021 through 2027 (no country, rap/hip-hop or electronic-specific
festivals; 2027 only where dates are announced). A new admin function adds
them to the catalog as ordinary canonical festivals, so the create form
offers them and a user joins in one tap.

- **Seeder**, `netlify/functions/admin-seed-festivals.js`, admin only, a dry
  run unless the body is `{ "commit": true }`. Each record is checked with
  the app's own match rule against the catalog as it stands:
  `create`, `matched_existing` (already there, same dates and city),
  `conflict` (matched, but dates or city differ), `skip` (already seeded)
  or `failed`. It never writes to a festival that exists, user-created or
  not, and never touches an attendance record or a show. Matches and
  conflicts are reported for a human to decide.
- **Confidence filter.** `{ "confidence": ["verified", "high"] }` creates
  only those levels (omitted = all). The rest are reported as `excluded`,
  and a later run that includes them creates exactly those. It gates
  creation only: an excluded-level record that matches an existing
  festival is still reported as a match. An unknown level is a 400. The
  admin card has a checkbox per level; a write always repeats the levels
  of the dry run it follows. Against production today, verified + high is
  242 creates, 3 matches and 48 medium records excluded.
- **Idempotent.** Document ids are `seed_<seedKey>` (e.g.
  `seed_bonnaroo-2025`) written with `create()`, so a second run creates
  nothing and two racing runs can't write one festival twice. Batches of
  400; a failed batch is retried one document at a time so one bad record
  costs only itself.
- **Same fields as a user-created festival** (`name`, `nameNormalized`,
  `startDate`, `endDate`, `location`, `edition`, `createdBy`, `createdAt`,
  `updatedAt`) plus `source: "seed"`, `seedKey`, `seedConfidence`, `genre`,
  `status`, `notes`. `createdBy` is `"system:seed"`. `location` is
  `"City, ST"`, the create flow's free-text shape; the seed's venue is left
  out. `nameNormalized` is recomputed with the app's normalizer (the seed
  file's guess differed for 22 records). A test checks the field list
  against both `firestore.rules` and `createFestival`.
- **No rules change.** Admin-SDK writes bypass rules; signed-in users read
  seeded festivals like any other; and since no uid equals `system:seed`,
  the existing creator-or-admin update rule leaves them admin-editable only.
- **Dry run output**: AdminView → Seed Festival Catalog (one table per
  action, sorted by start date, with `seedConfidence`), or
  `node scripts/festival-seed-dryrun.js --env <file>`, which reads
  production and has no write path.
- **UI**: a catalog festival says so where a user festival says "created by
  another user": in the create form's matches, on the festival header, and
  in the edit modal, which explains its details can't be edited here (the
  user's notes still can). `status: "cut_short"` (Bonnaroo 2025) shows a
  "Cut short" note on the header. The seed's `notes` reach the UI as
  `catalogNote`, never as the user's own `notes`. `lib/festivalCatalog.js`.
- New test `lib/__tests__/festivalSeed.test.js` (in `test:unit`): field
  names, idempotency, matches and conflicts, and create-form suggestions
  for Coachella/ACL weekends, Bonnaroo 2025 vs 2026, multi-weekend spans,
  single-day festivals and Hulaween across Oct/Nov.

The festivals appear only once the seeder has been run for real
(AdminView → Write Festivals) after this deploys.

## [5.56.0] — 2026-11-08

Ships in iOS 3.12.8 (`MARKETING_VERSION` 3.12.7 → 3.12.8, the default patch
bump; 3.12.7 went to the welcome email, #387, at 5.55.0. No app change. The
build number is left to Xcode Cloud).

**Search indexing, phase 1: links between band and song pages, thin pages
out of the index, a sitemap per band.** Search Console listed about 2,690
song URLs as "Discovered – currently not indexed": each band page linked to
about 50 of its songs, and song pages linked to no other song. Everything
here is in the public band and song pages, which Netlify functions render
from the band-page snapshot. Nothing in the static export changes.

- **Song index**, `/artist/<slug>/songs/`, for the four bands with song
  pages (Goose, Phish, Umphrey's McGee, King Gizzard). Every song, A to Z,
  grouped by letter with a jump bar. Each row has the song (linked to its
  page), times played and the date last played. Thin songs are listed too.
  New function `public-artist-songs.js`, with `renderSongIndex` in
  `lib/publicArtistPages.js`. The band page links to it twice: under the
  stats, and after the most-played table ("All 368 Goose songs →").
- **Related songs** on every song page: 6 links to the indexable songs
  played most often at the same shows. They're scored by cosine similarity,
  so each song doesn't just list the same few staples. The snapshot job
  computes them (`related` on each song, `artistSnapshotStats.js`: 70 ms for
  Umphrey's 2,975 shows). The list is topped up from the songs next to it
  A–Z when it has fewer than 6. A snapshot written before this release gets
  the A–Z neighbours alone until the next forced run. Each song page also
  links to the song index.
- **Thin pages.** A song played fewer than 3 times (`SEO_MIN_PLAYS_FOR_INDEX`
  in `artistSnapshotStats.js`, the only place the threshold lives) sends
  `noindex, follow` as a meta tag and an `X-Robots-Tag` header. It's left
  out of the sitemaps and out of every related-songs list. The page itself
  is unchanged, and the song index still links to it. Today that's 1,095 of
  2,691 song pages.
- **Fans also track**: 4–6 links on every band page to other band pages. The
  lists are hand-curated as `alsoTrack` in `config/public-artists.json`,
  only published bands are linked, and the featured bands fill a list below
  4.
- **Fewer links out.** For archive bands (Songfish sites and phish.net),
  show dates and venues are now plain text. That covers recent shows,
  recent performances, bust-out dates, a song's first and last play, and its
  longest gap. Each table gets one followable link to the archive instead,
  and the source line and the song's "every performance" link stay. setlist.fm
  bands keep a link on every show row: setlist.fm's terms want each setlist
  shown linked, never `nofollow` (`docs/setlistfm-compliance.md`). Goose's
  band page goes from 31 links to elgoose.net to 2.
- **Sitemaps.** `/sitemap.xml` is an index of `sitemap-pages.xml`,
  `sitemap-artists.xml` (`/artists/` and the 20 band pages, no longer the
  songs) and one `sitemap-artist-<slug>.xml` per song-page band (its song
  index and each indexable song). `lastmod` changes:
  - a song page: the date the song was last played
  - a band page or song index: the band's latest show
  - each child sitemap in the index: the newest `lastmod` inside it
  - pages with no honest date: none at all
  - `priority` and `changefreq` are gone everywhere
  - Netlify can't match a slug inside a file name, so `netlify.toml` lists
    each band's sitemap; a test fails if a song-page band is missing one
- **Structured data.**
  - Band pages: `MusicGroup.sameAs` now points to the band's MusicBrainz
    page (from the config's mbid), not to the setlist archive.
  - Song pages for originals: `MusicComposition`, with the band as composer.
  - Covers and the song index: breadcrumbs only.

After deploy, run `node scripts/run-artist-snapshot.js --force` so every
snapshot gets its related songs. A plain run reports every artist "fresh"
and writes nothing. No `SCHEMA_VERSION` bump: nothing has to be refetched.

---

## [5.55.0] — 2026-11-08

Ships in iOS 3.12.7 (`MARKETING_VERSION` 3.12.6 → 3.12.7, the default patch
bump. The build number is left to Xcode Cloud).

**A welcome email after a new user's first show.** One email, once per
account, with short how-tos for five features: scanning a ticket stub,
importing ticket history from a screenshot, adding photos, tagging friends,
and Tours and Festivals.

- **Trigger.** The four functions in `context/AppContext.jsx` that write
  shows (`addShow`, `addShowsFromTour`, `importShowsToFestival`,
  `handleMigrateData`) call one helper, `noteShowsAdded(prevCount, added)`,
  after the write succeeds. Every add path reaches one of the four: manual,
  search, ticket scan, file and screenshot import, accepting a tag, upcoming
  → past, festival lineup, tour browse, Heard, and guest migration. When the
  account went from 0 shows to some, the helper POSTs to
  `send-welcome-email` without awaiting it (`lib/welcomeEmailTrigger.js`),
  so a save never waits on it. A guest has no account; their shows reach the
  helper through the migration prompt once they sign up.
- **The server decides** (`netlify/functions/lib/welcomeEmail.js`). The
  browser's "0 shows" is its in-memory list, also 0 before shows load, so
  the server doesn't trust it. The account must have been created on or
  after `WELCOME_EMAIL_START` (2026-11-08), which keeps every existing user
  out with no backfill. It must have at least one show. The send is claimed
  in a transaction on `userProfiles/{uid}.welcomeEmail`, so concurrent calls
  (a 200-show import, bulk tag accepts) send once. Outcomes are recorded
  there: `sent` (with the Resend id), `failed` (retried on the next save, up
  to 3 attempts), `skipped_opt_out`, `skipped_no_email`, `skipped_existing`.
  An opted-out user is never sent it later, even after opting back in. The
  category is `notification`, so the Profile "all emails" switch and
  address suppressions block it; the announcements switch doesn't.
- **The email** (`netlify/functions/lib/welcomeEmailTemplate.js`,
  re-exported by `lib/emailTemplates.js`). From Phillip, reply-to
  `ANNOUNCEMENT_REPLY_TO` (falling back to the admin address), with the
  signed unsubscribe footer and `List-Unsubscribe` headers from
  `buildEmail()`. Copy uses the app's real labels; a test checks each one
  against the component that renders it. Links go to real routes that are
  also universal links: `/scan-import/`, `/scan-import/?import=1`, the new
  show's `/shows/?show=<id>`, `/tours/`, `/festivals/`.
- **Dark mode.** `wrapEmail()` takes `{ darkMode, preheader }`. Dark mode
  adds `color-scheme` metas and `prefers-color-scheme` overrides keyed on
  classes the wrapper now always carries. Other emails render as before.
- **Firestore rules.** `welcomeEmail` is server-only: an owner can't create a
  profile with it or change or clear it (`tests/rules/welcomeEmail.rules.test.js`).
- **Admin.** A user's detail shows their welcome email status, with a
  preview and "Send test to me" (sample data, admin only, writes nothing).
- **Screenshot import** is site-agnostic in its wording: the extraction
  prompt names SeatGeek, DICE and others, reads order histories, and skips
  parking passes and add-ons. The My Shows empty state says the same.
- `sendOne()` now returns Resend's message id. The test fake's
  `runTransaction()` now buffers writes and retries on conflict, as
  Firestore does.

---

## [5.54.0] — 2026-11-07

Ships in iOS 3.12.6 (`MARKETING_VERSION` 3.12.2 → 3.12.6, the default patch
bump; 3.12.4 went to the community leaderboard, #385, at 5.52.1, and 3.12.5
to on-sale alerts, #384, at 5.53.0. The build number is left to Xcode Cloud).

**Discover bands, and festival picks.** Both use one scoring engine,
`lib/recommendations.js`, shared by a nightly job and the app.

- **The rule.** A user's seeds are the bands they follow (weight 2.0) and
  the bands they've seen (1.0), plus 0.1 per extra time seen, capped at +0.5.
  For each band A, the job counts `fans(A)`, the users who follow A or saw A
  twice or more. It also counts `co(A,B)`, those of them who saw B twice or
  more, and `seen2(B)`, everyone who saw B twice or more. The score is
  `affinity × lift^0.7`, where `affinity = co / (fans + 2)` and lift compares
  it with `seen2 / active users`. That ranks a band 6 of 10 Goose fans see,
  and few others do, above Phish, which 8 of the 10 see along with everyone
  else. Every count is of distinct users, so someone who saw a band 40 times
  counts once. Tunable constants are at the top of the module.
- **Band keys.** One key, the band screens' `artistNameKeyLoose`: "Goose
  (US)", "The Goose" and "goose " merge before counting. Re-implemented in
  the CommonJS module, and a test asserts the two agree.
- **Nightly job.** `netlify/functions/band-affinity.js` runs at 14:00 UTC.
  It's a plain scheduled function, because a full recompute takes seconds at
  today's size (37 accounts, about 1,500 shows). It writes
  `bandAffinity/{bandKey}` (top 50 candidates per band) and
  `bandPopularity/all`, and deletes documents for bands that no longer
  qualify. Test accounts are left out. The log line reports how many
  accounts would see at least one suggestion (`withSuggestions` out of
  `withShows`). At this size that may be few. Lowering `SEEN_THRESHOLD` is
  the lever if it's too few.
- **Privacy.** The shared collections hold counts only, never a user id,
  name or show, and no pair seen by fewer than three people (`MIN_CO_FANS`)
  is stored. Account deletion doesn't touch them: the next run rebuilds
  without the account. Discover scores on the device, so a user's own shows
  and follows never leave it.
- **Discover** (new left-nav item, signed in only) shows up to 20 bands the
  user hasn't seen. Each has the reason ("Because you like Goose and
  Umphrey's McGee"), how many fans of that seed see it often, Follow, and
  "Not interested". Dismissals are stored in `users/{uid}/discover/prefs`
  and can be brought back. It reads the heaviest 25 seeds at most. A user
  with no shows is asked to add or import some. If nothing qualifies, it
  says so instead of padding the list with popular bands.
- **Fans of X also see…** appears on band screens and, for every other band,
  at `/discover/?band=<name>` (a "Fans also see" link in each My Shows
  artist row). It isn't personalized, and bands the viewer has seen are left
  out. It's signed in only and not on the public `/artist/` pages.
- **Festival picks.** An upcoming festival's detail page asks the new
  `festival-lineup` function for the lineup. The function looks it up on
  Ticketmaster (the attractions on the festival's own events), refetches at
  most once a day and only when someone opens the festival, and stores it on
  the shared festival with a link back to Ticketmaster. The lineup shows in
  three groups: recommended for you, bands you love (followed, or seen
  twice+), and everyone else (alphabetical, "Seen once" badged). With no
  Ticketmaster lineup, the user can type one in. It's saved on their own
  attendance record and only they see it, so no typed text reaches anyone
  else (no new UGC on iOS). SeatGeek isn't used: its API terms couldn't be
  read.
- **Rules.** `bandAffinity` and `bandPopularity` are signed-in read and
  client write never. `users/{uid}/discover` is owner-only. The festival
  update rule now allows the four lineup fields but forbids any client from
  changing them.
- **Privacy policy** names the anonymous counts and the Ticketmaster lookup.

**After merging:** deploy `firestore.rules`, then trigger `band-affinity`
once with "Run now" in the Netlify UI. Otherwise Discover is empty until
14:00 UTC.

## [5.53.0] — 2026-11-07

Ships in iOS 3.12.5 (`MARKETING_VERSION` 3.12.4 → 3.12.5; the build number is
left to Xcode Cloud).

**On-sale alerts for followed bands.** Followers with a home city hear when a
band has a show going on sale within their radius: venue, date, presale windows
and public on-sale in their time zone, plus a code, ticket portal or sign-up
link. A second notice goes out about an hour before the sale opens. Email, push
and in-app are switched separately (`notificationPrefs.onsaleAlerts`). No new
iOS permission and no new paid service.

- **Scan** (`onsale-scan`, every 6 hours, `lib/onsaleAlerts.js`). Ticketmaster
  dates merged with shows from band emails by `eventKey` (band + date + city),
  so one show is one alert. `onsaleAlerts/{uid}_{eventKey}` is written with
  `create()`, so nobody is told twice; later changes update it silently. One
  digest email per user per run. Stops at 12 minutes or 900 bands; the next run
  starts with the bands not reached.
- **Reminder** (`onsale-reminder`, every 15 minutes). Re-reads `presaleIntel`,
  so a code that arrived after the announcement is included. A sale whose public
  time is TBA, with no dated presale, gets no reminder.
- **Presale inbox** (`inbound-email`, `lib/inboundEmail.js`). Resend's
  `email.received` webhook, Svix signature checked. Only allowlisted senders are
  read. DKIM, SPF or DMARC failure is a reject. Any DMARC result but pass is held
  for the admin, because a DKIM pass alone doesn't prove who sent it. Raw email
  is deleted after 90 days.
- **Parser** (`lib/presaleParser.js`). Claude Opus 5.5, no tools, strict JSON
  schema, the email delimited as untrusted data. The server then re-checks: a code
  must appear verbatim in the email, a link must be one the email contains,
  personal codes are never stored, and below 0.8 confidence waits for review.
- **Codes come only from a band's own emails.** Seated's emails supply sign-up
  links and dates, because of Seated's terms on using its content for third
  parties. This also leaves out Part 3e of the brief: codes found in Ticketmaster
  listing text are not shown.
- **Home location is not on `userProfiles`.** Every signed-in user can read that
  collection, and Profile promises home location is never public. It lives in
  owner-only `alertSettings/{uid}`, in the purge map with `onsaleAlerts`.
- **City search** is a static list (`public/data/cities.json`, GeoNames, CC BY
  4.0), built by `scripts/build-city-list.js`.
- **Ticketmaster.** `fetchArtistEvents` now returns sale fields and pages past
  200 events. When several attractions share a band's exact name, the one with
  the most upcoming events wins and is flagged for the admin. On-sale links carry
  no affiliate parameter.
- **Admin → On-sale alerts** (`admin-onsale`). Inbox health, review list, sender
  allowlists, recent alerts, low-confidence attractions and "Run scan now".

**Needed before this works in production:** `TICKETMASTER_API_KEY` (also missing
for the existing tour alerts, which do nothing without it) and
`RESEND_WEBHOOK_SECRET` in Netlify; receiving enabled on
`inbound.mysetlists.net`; and the sender allowlists filled in.

---

## [5.52.1] — 2026-11-07

Ships in iOS 3.12.4 (`MARKETING_VERSION` 3.12.2 → 3.12.4; 3.12.3 and 5.52.0 are
taken by the open on-sale alerts PR. The build number is left to Xcode Cloud).

**The community leaderboard is built on the server, and only the server can
write it.** `communityStats/global` was rebuilt in the browser of whoever loaded
the app, added a show or deleted one while the stored copy was over an hour old,
so `firestore.rules` let any signed-in user write it. Anyone could have replaced
the leaderboard and the landing page's user and show counts.

- **New scheduled function `community-stats`** (every 6 hours, at :50). It reads
  every profile and every `users/{uid}/shows` doc with the Admin SDK, using one
  collection-group query instead of a read per user, and writes the same fields
  as before, so `CommunityStatsView` and the landing page are unchanged. The
  logic is in `netlify/functions/lib/communityStats.js`.
- **Rule:** `communityStats/{docId}` is now `allow write: if false`. Reads stay
  public.
- **Client:** `updateCommunityStats()` and its five call sites are gone from
  `context/AppContext.jsx`. Page load, adding a show and deleting one no longer
  read every user's shows.
- **Test users are left out**, with their shows, the same way the admin Stats
  tab leaves them out by default (`computeTotals` in `lib/adminUsers.js`). The
  public totals can drop by however many test accounts there are.
- A song with no name no longer drops that user's whole show list from the
  rebuild; only the song is skipped.
- Tests: `tests/community/communityStats.test.js` (in `test:unit`) and a
  `communityStats` case in the rules tests.

## [5.51.1] — 2026-10-31

Ships in iOS 3.12.2 (`MARKETING_VERSION` 3.12.1 → 3.12.2, the default patch bump;
the build number is left to Xcode Cloud).

**Scanning tickets and importing screenshots work again.** Both functions asked
for `claude-sonnet-4-20250514`, which Anthropic retired on June 15, 2026, so
every scan since then has failed with a 404. They now use `claude-sonnet-5-5`.

- **Request changes for the new model.** It thinks by default and its default
  effort is `high`, so `analyze-tickets` and `analyze-screenshot` now send
  `output_config.effort: 'low'`, which suits plain extraction and keeps them
  inside Netlify's synchronous function limit. `max_tokens` goes from 4096 to
  16000 because thinking counts toward it. Both also opt in to
  `fallbacks: 'default'`.
- **A readable error.** A failed call showed the user "Anthropic API error". It
  now says the scan couldn't be read and to try again, and the upstream failure
  goes to the function log, where an outage like this one can be seen.

## [5.51.0] — 2026-10-30

Ships in iOS 3.12.1 (`MARKETING_VERSION` 3.12 → 3.12.1, the default patch bump;
the build number is left to Xcode Cloud).

**MySetlists on iPad.** The iOS target is universal again
(`TARGETED_DEVICE_FAMILY` `1` → `1,2`), undoing the iPhone-only decision made
for v1.0 in #293. The first submission needs a 13" screenshot set.

- **Most of the layout was already there.** The sidebar is persistent from
  `md` up on every platform and there has never been a tab bar, so navigation
  and its order are unchanged. An iPad mini in portrait (744pt) and narrow
  Split View or Slide Over windows are under `md`, so they get the header and
  drawer, as a phone does.
- **Crushed setlists in the split view.** `ShowDetailView` chose its 300px
  side column with `lg:`, which measures the screen rather than the pane. In a
  split on a 12.9" iPad in portrait that left the setlist about 92px. In a
  split the page now decides from the pane's width
  (`splitPaneHasSideColumn`, `lib/platform.js`), and the two columns stack
  below 640px.
- **The split view is now shared.** `components/layout/SplitView.jsx` replaces
  `ShowsSplitList`, and Tours and Festivals use it as well as My Shows. An
  11" iPad in portrait has a 514px column, below the 600px minimum, so it stays
  one screen at a time.
- **Two-column Tours and Festivals lists** from an 800px content column
  (`WIDE_LIST_MIN_WIDTH`), so on iPads in landscape. Wishlist keeps its stacked
  sections, which are deliberate and already use the full width.
- **44pt tap targets on touch screens at every width.** `min-h-touch
  md:min-h-0` assumed wide meant a mouse. The shrink now also needs the new
  `fine:` variant, which also hides the sidebar's `⌘K` hint on touch screens.
- **The show filter's date box is no longer blank on touch screens.** iOS draws
  an empty date input with no placeholder, so the filter on My Shows, Stats,
  Tours and Festivals looked like an empty box, on iPhone as well as iPad. It
  now reads "Any date" until a date is picked.

**Web:** the split view and wide lists are native only
(`hooks/useContentColumnWidth.js`), and with a mouse nothing changes at any
width. A touch screen in a browser at 768px or wider, such as an iPad in
Safari, gets the 44pt targets, loses the `⌘K` hint and gets the "Any date"
label.

---

## [5.50.0] — 2026-10-29

Ships in iOS 3.12 (`MARKETING_VERSION` 3.11.3 → 3.12, a minor bump as asked;
the build number is left to Xcode Cloud).

**Internet Archive setlists for more bands.**

- The Internet Archive source now covers Live Music Archive bands as well as
  Grateful Dead: Keller Williams, Karl Denson's Tiny Universe, Tea Leaf
  Green, Galactic and moe. Chosen from production data (shows logged with
  no setlist or a thin one) and a five-date check per band against the tapes;
  the audit table, and the bands not added and why, are in
  `docs/setlist-sources/internet-archive.md`.
- One adapter for every band (`netlify/functions/lib/archiveAdapter.js`),
  each band one opt-in entry in `config/internet-archive.json`: collection,
  exact creator names, protected titles, excluded dates, title aliases. Items
  are kept only when a creator matches exactly, because archive.org's creator
  search is a phrase match and returns tribute acts.
- Parser fixes found on the new bands, shared with Grateful Dead: "set
  break"/"encore break" tracks become breaks (with none, one set rather than
  a guess), "I:" headers, a "Disc 1" block before "(set II)", unnamed or
  "untitled" tracks mark the tape incomplete, and banter, thanks, band-member
  lists, photo credits, "tmp", fades, bracketed talk, cover credits and lost
  apostrophes are cleaned. With only track titles to go on, the tape is
  picked soundboard first, then the fullest list, then downloads.
- The credit now reads "Setlist from a tape on the Internet Archive,
  recording `<id>`. Tape setlists can be incomplete." in the app and on
  public show pages.
- `band-setlist` cache version 6. Fixture tests for 25 real dates
  (`lib/__tests__/archiveBands.test.js`).

**Import from Concert Archives, or any spreadsheet.**

- The file import (Scan / Import → Import File) was rebuilt: CSV (comma or
  semicolon) and Excel, columns detected from common headers and fixable,
  remembered for the session. Dates in ISO, US, day-first and month-name
  forms; ambiguous ones like 03/04/2019 must be confirmed before importing.
  A row listing several artists can be split into one show per band.
- Every row is matched before anything is saved (band archive, then the
  Internet Archive, then setlist.fm), and the preview says what it found or
  why not. Shows already logged, and repeats within the file, are skipped and
  never doubled. An Internet Archive setlist that can't be written unasked
  arrives as a pending proposal to review.
- Importing saves one show at a time with progress and a Stop that keeps
  what's saved, and ends with "Imported N shows; N with setlists; N skipped
  as duplicates; N not matched" and a CSV of the rows that weren't imported.
- `search-setlists` takes a `date`, so a row costs one setlist.fm request.
- New page `/switch/concert-archives/` (static, indexable, FAQPage JSON-LD),
  linked from the comparison page and the import, whose button signs you in
  and opens the import (`/scan-import/?import=1`; not `?tab=`, which the app strips for the
  Friends deep link). No Concert Archives
  pages or APIs are read; the import only reads the file you choose.
- Tests: `lib/__tests__/importSheet.test.js` (headers, dates, duplicates)
  and `lib/__tests__/importFlow.test.js`, a 300-row file end to end.

## [5.49.3] — 2026-10-29

Ships in iOS 3.11.3 (`MARKETING_VERSION` 3.11.2 → 3.11.3, after #379's
3.11.2; the build number is left to Xcode Cloud).

**Signing in keeps the link you opened.**

- Open an email's venue or Year in Review link while signed out, and you see
  the landing page with the link's URL intact. Signing in from there sent
  you to My Shows instead of the venue or the Year in Review: the auth
  listener (`context/AppContext.jsx`) went to `/shows/` on every sign-in
  that wasn't a session being restored. It now does that only when a
  *different* account signs in on the same page, the case it exists for
  (the URL may name the last account's show). Signing out already goes to
  `/`, so a signed-out visitor still on a detail URL came from a link. The
  same fix makes a `/p/` poster's "Make your own" land on `/my-poster/`
  after signing in, as `app/AppProviderWrapper.jsx` says it should. A guest
  signing in still goes to My Shows, since the URL may name a local guest
  show that the migration prompt is about to move.
- The rule is `signInLeavesRoute` in `lib/deepLinks.js`, with five cases in
  `lib/__tests__/deepLinks.test.js`.
- Audited the reload and deep-link paths for `/venues/`, `/venue-dashboard/`
  and `/year-in-review/`: the query-param routes (5.46.0), the `netlify.toml`
  301s from the old path shapes, and the iOS translation of those shapes
  (5.47.18) all hold. They are checked against production, against `out/`
  served with no Netlify in front, and by the existing deep-link tests. No
  route changes.

## [5.49.2] — 2026-10-29

Ships in iOS 3.11.2 (`MARKETING_VERSION` 3.11 → 3.11.2; the build number is
left to Xcode Cloud). 3.11.1 and 5.49.1 went to the rules-test PR (#378),
which merged first.

**Anniversary reminders push to iPhones too.** Since 5.49.0, band alerts
went to every device, while anniversary reminders still went only to the
legacy web token. So on iOS, the anniversary "Push only" setting sent
nothing at all.

- **Every device.** The reminder now goes to each device in `pushTokens`,
  plus the legacy web token, and dead tokens are deleted.
  `netlify/functions/lib/pushDelivery.js` now holds the token loading,
  sending, dead-token removal, FCM message shape and `prefFor` for both
  jobs. The band job uses it unchanged; all of its tests pass as before.
- **A tap opens the show** (`/shows/?show=<id>`), through the same
  deep-link handling. The email's "Relive this show" button now opens that
  show too; before, it went to the show list.
- **Nobody is told twice.** The reminder is now written with `create()`,
  not `set(merge)`, and the email and push go out only when the create
  succeeds. Before, any second run on the same day (a retry, or "Run now"
  in Netlify) emailed everyone again and marked their reminder unread.
- **Settings.** Anniversary reminders get the same separate Push and Email
  switches as band alerts. The old "Notify me via" menu is gone. Saved
  `method` values still read the same. The push explainer and the settings
  card now mention anniversaries.
- **Code.** The job's logic moved into
  `netlify/functions/lib/anniversaryAlerts.js`. The handler only connects
  it to Firestore, Resend and FCM.
- **Tests:** `tests/notifications/anniversaries.test.js` (in `test:unit`)
  covers:
  - only today's anniversaries match
  - one push per device and one email per reminder
  - a same-day rerun sends nothing and keeps a read reminder read
  - a dead token is deleted
  - push and email are switched separately, and old `method` prefs read
    the same way
  - reminders off means nothing at all

  `lib/__tests__/alertChannels.test.js` checks that the anniversary link
  opens the show.

## [5.49.1] — 2026-10-29

Ships in iOS 3.11.1 (`MARKETING_VERSION` 3.11 → 3.11.1; the build number is
left to Xcode Cloud). No change to the app or the site.

**The `pushTokens` rule is tested, and the rules tests now run in CI.**

- **`tests/rules/pushTokens.rules.test.js`** (in `npm run test:rules`)
  tries every attack on the 5.49.0 rule against the emulator:
  - a token is readable only by its owner, whether fetched alone or by query
  - nobody can list the collection
  - a write must name the writer as owner and carry only `userId`,
    `platform` and `updatedAt`
  - only the owner can delete a token
  - a token another account left on the same device can be taken over,
    and is then the new owner's alone
  - signed out, nothing
- **`.github/workflows/rules-tests.yml`** runs `npm run test:rules` (Java 21
  plus the Firestore emulator) on every PR that touches `firestore.rules`,
  `firebase.json` or `tests/rules/`. Until now nothing ran it:
  `deploy-firestore-rules.yml` deploys whatever is on `main` untested, and
  the emulator needs Java, which not every dev machine has.

## [5.49.0] — 2026-10-28

Ships in iOS 3.11 (`MARKETING_VERSION` 3.10.1 → 3.11, a minor bump for a new
feature; the build number is left to Xcode Cloud).

**Push alerts on iPhone for bands you follow.** A tour announcement or a
bucket-list venue match now sends a push alongside the email, with push and
email switched separately in Notifications settings.

- **Asked in context, never at launch.** The first time you follow a band in
  the app, a short explainer (`components/notifications/PushOfferModal.jsx`)
  comes before iOS's own prompt. "Turn on push alerts" in Notifications
  settings asks too, and points to iOS Settings once push has been refused.
  Declining says email alerts still work.
- **Tokens per device**, in a new owner-only `pushTokens/{fcmToken}`
  collection (`{ userId, platform, updatedAt }`), not on `userProfiles`,
  which every signed-in user can read. A token is refreshed on launch and
  whenever FCM rotates it. It is removed on sign-out and on account deletion
  (`userDataPurge.js`). The job also deletes any token FCM reports as
  unregistered (`lib/pushAlerts.js`, `firestore.rules`).
- **One push per alert per device**, behind the same `create()` dedup as the
  email: a rerun, or a run that died before saving its ledger, pushes
  nothing again. A bucket-list date inside a new tour rides in the tour push,
  as it does in the email. Copy: "Goose announced a spring tour: 14 dates" /
  "Billy Strings plays Red Rocks Amphitheatre on Jun 3". No marketing pushes.
- **A tap opens the right screen.** The push carries a universal link that
  `DeepLinkListener` routes like any other: a tour opens the band's screen
  (`/bands/?band=<slug>`) when it has one, and Notifications otherwise. A
  venue match opens Notifications, where the date and ticket link are.
- **Per-channel settings.** `notificationPrefs.followedBands` and
  `.venueBucketList` gain `push` and `email` booleans
  (`lib/alertChannels.js`). Saved `method` values still read the same, and
  every save writes `method` too for older app versions. Defaults: push on
  once permission is granted; email unchanged.
- **Plugin swap.** `@capacitor/push-notifications`, which was installed but
  never used, is replaced by `@capacitor-firebase/messaging`. That plugin
  returns an FCM token, so iOS and web push share one send path. The two
  can't be installed together. `AppDelegate.swift` forwards the APNs token
  to it.
- **Manual step before this works:** upload an APNs auth key (.p8) to
  Firebase → Project settings → Cloud Messaging. See the PR.
- **Tests:** `tests/notifications/followedBands.test.js` (push copy and links,
  one push per device and one email per alert, rerun sends nothing, dead
  tokens removed, channel switches) and `lib/__tests__/alertChannels.test.js`
  (client/job pref parity, every push link opens a known screen), both in
  `test:unit`.

## [5.48.1] — 2026-10-28

Ships in iOS 3.10.1 (`MARKETING_VERSION` 3.10 → 3.10.1; the build number is
left to Xcode Cloud).

**Every Internet Archive setlist links to its tape.** An audit against the
Archive's permission (Patron Services, October 26, 2026, request 1669802),
now recorded in `docs/setlist-sources/internet-archive.md`, found the credit
only on the show page and the review screens.

- **The credit is now shown in four more places:** run nights, Shows
  Together, the setlist editor and the public show page
  (`/u/<handle>/shows/<id>`). It reads "Setlist via the Internet Archive,
  recording `<identifier>`" and links the archive.org item.
- **One component.** The show page's inline credit is now
  `components/shows/BandSourceAttribution.jsx`, used by every per-show view.
  El Goose and Phish.net setlists get their credit in those views too. The
  server-rendered page uses `netlify/functions/lib/archiveAttribution.js`.
- **Run nights** carry `sourceShowId` and `sourcePermalink`
  (`lib/runIndex.js`).
- **Confirmed, no change needed:**
  - Every archive.org request is made from a Netlify function.
  - The backfill sends at most one request a second, a single lookup makes
    its requests one at a time, and results are cached in `bandSetlistCache`.
  - Requests send `MySetlistsApp/1.0 (https://mysetlists.net; …)`.
  - Recordings are link-out only. No audio is downloaded, proxied or stored.
- **Test:** `tests/setlist-cache/archiveAttribution.test.js` (in
  `test:unit`). It pins the credit in every per-show view and on the public
  page, and checks that no client code requests archive.org, that the
  User-Agent is right, and that the only download is the info `.txt`.

## [5.48.0] — 2026-10-28

Ships in iOS 3.10 (`MARKETING_VERSION` 3.9.19 → 3.10, a minor bump for a new
feature; the build number is left to Xcode Cloud).

**A "Songs I've heard" poster for every band you've logged.** Until now the
poster tool (`/heard/<slug>/`) covered only the four archive-backed bands,
because rarest catches, bust-outs and "still chasing" need the band's whole
history. A signed-in user can now make one for any band, from their own
logged shows and setlists. No new data is fetched.

- **`/my-poster/?artist=<name>`** (`app/my-poster/`,
  `components/heard/MyPosterView.jsx`): a real pre-rendered route with a query
  parameter, per CLAUDE.md, so it works on the web and in the iOS app with no
  Netlify behind it. `noindex`. Shows, years, venues, songs and performances;
  your top 10; every song with its count and first and last time heard,
  sortable; shows with no setlist listed with an "Add setlist" link. The
  band-history sections are left out, with one line saying which bands have
  them. Signed out, the page opens sign-in and stays on the poster.
- **The record** (`lib/myPoster.js`) counts the way Stats → Songs does
  (`lib/songCounts.js`): a song played twice at one show is heard once there,
  "performances" counts every play, and manual and `notInSource` songs count
  like any other. One band is one `artistNameKeyLoose`, so "Widespread Panic"
  and "Widespread Panic (US)" are one band.
- **The poster** is the `/heard/` poster (`heardRecord.js` `posterSvg`) in a
  personal mode: same design and sizes, "First show / latest show" where
  rarest catch and bust-outs go, a longer "Most heard", and the credit "From my
  MySetlists show log". Drawn on the server from the record the app posts
  (`POST /api/my-poster`, signed in), so it matches the share image. Download
  on the web; the share sheet on iOS and phones.
- **Share links**, `/p/<code>/` (`netlify/functions/public-poster.js`,
  `lib/myPosters.js`): the record is stored in Netlify Blobs (`my-posters`)
  under a random 12-character code and served as a `noindex` page with an OG
  image and "Make your own". Only a band name, counts, the first and latest
  show and the songs heard are stored: no user id, name, email, notes or
  ratings. `heardRecord.js` `cleanPersonalRecord` keeps those fields and drops
  the rest, in the app and again on the server.
- **"Make my poster"** (`components/heard/MakePosterButton.jsx`) on band rows
  in My Shows (By artist), Stats → Artists and the band screens now goes to
  `/my-poster/` for every band without an archive, once it has 2 shows with a
  setlist. Archive-backed bands still go to `/heard/<slug>/?mine=1`.
- The resvg renderer moved to `netlify/functions/lib/posterImage.js`, shared
  by `public-heard-image.js` and the two new functions (each has the resvg and
  font lines in `netlify.toml`).
- `/my-poster` is in `lib/navRoutes.js` (back goes to the band's screen, or Top
  Artists) and in the universal-link list.
- New tests: `lib/__tests__/myPoster.test.js`.

## [5.47.19] — 2026-10-27

Ships in iOS 3.9.19 (`MARKETING_VERSION` 3.9.18 → 3.9.19; the build number is
left to Xcode Cloud). A version bump only, so a new App Store version can carry
the refreshed screenshots and app preview. No code changes beyond 5.47.18.

- Bug fixes and performance improvements.

## [5.47.18] — 2026-10-26

Ships in iOS 3.9.18 (`MARKETING_VERSION` 3.9.17 → 3.9.18; the build number is
left to Xcode Cloud). Follows 5.47.17 / 3.9.17, the band and song screens
(#372).

**Links open the screen they name in the iOS app.** Before this, nothing in
the app listened for a link: a `mysetlists://` URL opened the app on whatever
screen it last showed, and universal links couldn't work at all, because
mysetlists.net served the app shell where Apple looks for its
`apple-app-site-association` file.

- **`components/layout/DeepLinkListener.jsx`** follows `appUrlOpen` (warm) and
  `App.getLaunchUrl()` (cold launch), once per link, and `router.push`es the
  route `lib/deepLinks.js` gives. Mounted outside `AppShell`, so a cold-launch
  link arriving while auth resolves isn't lost.
- **A link starts a fresh trail.** The listener resets the in-app history
  (`resetNavHistory` in `context/DismissStackContext.jsx`) and replaces the
  current entry, so back from a linked screen follows `lib/navRoutes.js`
  (a song → its band) instead of returning to whatever screen the app
  happened to boot on.
- **`lib/deepLinks.js`** maps `https://mysetlists.net/<path>` and
  `mysetlists://<path>` to an in-app href, with the same old-shape rewrites
  `netlify.toml` 301s on the web (`/shows/<id>` → `/shows/?show=<id>`, venues,
  venue dashboards, Year in Review, festivals, `/upcoming`). A path
  `lib/navRoutes.js` doesn't know isn't followed. `mysetlists://spotify-callback`
  is left to the Spotify sign-in flow, which listens for it itself.
- **`public/.well-known/apple-app-site-association`**, served as JSON
  (`public/_headers`), lists the app's screens for team `66N4YR3VP9`,
  `com.mysetlists.app`. `/` and the public web pages (`/artist/`, `/heard/`,
  `/u/`, `/compare/`, the legal pages) stay in Safari.
- **The list can't drift from the routes.** `lib/__tests__/deepLinks.test.js`
  fails if a screen in `lib/navRoutes.js` is missing from the file, or the
  file links a path the app can't open. `/bands` (the band and song screens,
  5.47.17) is in it, so `mysetlists://bands/?band=goose&song=arcadia` opens
  that song.

---

## [5.47.17] — 2026-10-26

Ships in iOS 3.9.17 (`MARKETING_VERSION` 3.9.16 → 3.9.17; the build number is
left to Xcode Cloud). The number may need re-basing at merge: this PR is held
until after the Product Hunt launch.

**Band and song screens in the app, with your stats beside the band's.** The
public band and song pages (`/artist/…`) are Netlify Functions, so they have
never existed in the iOS app. The same snapshot, as JSON, now renders natively
at `/bands/?band=<slug>` and `/bands/?band=<slug>&song=<songSlug>`: a real
pre-rendered route with query params (`out/bands/index.html`), no dynamic
route, `noindex`. Signed in on the web you get the same screens; signed out,
`/bands/` sends you to the public page.

- **Band screen:** shows, first and last show, source credit; **You and this
  band** (your shows, songs heard, your most heard, Make my poster for the
  archive bands); most played with **heard N×**; most overdue originals and
  covers, not played in 5+ years, and the biggest bust-outs, marking what
  you've heard and the bust-outs you were there for; recent shows marked
  **You were there**, linking to your show; Follow.
- **Song screen:** "Played 221 times · you've heard it 3 times"; times
  played, first and last played, current and longest gap, original or cover;
  **your stats** (times heard, first and last heard, your gap, every show of
  yours it was played at); recent performances, marking yours.
- **Your numbers are Stats → Songs' numbers.** They come from
  `lib/songIndex.js`'s `buildSongIndex`, run over the band's shows; no second
  gap calculation. A band logged as "Goose" and "Goose (US)" is one band, and
  titles go through the band's aliases (`config/song-title-aliases.json`), so
  setlist.fm's "SOS" counts as Same Old Shenanigans here (Stats → Songs still
  lists it as SOS).
- **Entry points:** Band stats in My Shows → By artist and Stats → Artists;
  the band name on a show; setlist titles on a show or a run open the band's
  song screen when it has one, else the existing `/songs/` page. Shown only for
  bands with a snapshot.
- **New `/api/artists`:** the bands with a snapshot that may be shown now
  (Phish past its 24 hours is left out). If it can't be fetched, the app
  assumes every configured band has one, and that band's screen shows its
  error state.
- **Data and offline:** fetched through `apiUrl()` (absolute on iOS), cached
  per band and song for the session. A cached Phish response older than 24
  hours is dropped and fetched again, never shown; a 503 shows "temporarily
  unavailable". Offline: "Couldn't load Goose stats. Try again".
- **Back:** `lib/navRoutes.js` has `/bands` (back to Top Artists) with `song`
  as a detail param whose parent is its own band, so a cold deep link to a
  song goes back to `/bands/?band=goose`. A detail selector can now name its
  own parent.
- Tests: `lib/__tests__/bandScreens.test.js` (counts equal Stats → Songs,
  aliases, the Phish cache rule, offline), `/bands` in `navRoutes.test.js`,
  `/api/artists` in `tests/public-pages/artistPages.test.js`.

---

## [5.47.16] — 2026-10-26

Ships in iOS 3.9.16 (`MARKETING_VERSION` 3.9.15 → 3.9.16; the build number is
left to Xcode Cloud). Web only in practice: `/heard` is not in the app bundle.

**setlist.fm import on `/heard` reads every page, however many shows.** The
import read the whole attended list in one function call, and a function
stops at 10 seconds, so a large account was cut off: a real account with 231
attended shows stopped a page short.

- **One page per call.** `heard-import.js` takes `?page=` and returns that
  page's band nights, each matched to an archive show or not
  (`lib/heardImport.js` `matchNights`), with `total`, `pages` and the page's
  setlist count. A page past the end is an empty page, not an unknown user.
- **The browser pages through** (`lib/heardImportPaging.js`, inlined into the
  page like `createHeard`): page 1, then the rest one after another, at
  least 500 ms apart (about 2 a second). Progress reads "Importing… 120 of
  231 shows checked · 9 Goose shows found", with Cancel, which keeps and
  ticks what was found so far.
- **Retries.** A failed page is asked for twice more (1 s, then 2 s). A 429
  waits for setlist.fm's Retry-After (passed through) and retries, up to 5
  times, without using up those two. A page that still fails is skipped,
  the rest are read, and the result says how many pages were missed.
- **Result** as before, in the new words: "Found 14 Goose shows on
  setlist.fm; 13 matched elgoose.net", unmatched shows listed.
- **Cache.** Each attended page is cached for 1 hour in `setlistCache`
  (within the 24-hour rule, `lib/setlistCache.js`), keyed by username and
  page and shared by the four bands, holding only artist mbid, date, venue
  and city.
- The signed-in "Edit selection" picker uses the same form and flow.

## [5.47.15] — 2026-10-26

Ships in iOS 3.9.15 (`MARKETING_VERSION` 3.9.14 → 3.9.15; the build number is
left to Xcode Cloud).

**Developer guide only; no app or site changes.**

- **CLAUDE.md: a change to the band-page snapshot needs a forced run after
  it deploys.** The snapshot job only rebuilds bands that are due, by age or
  by `SCHEMA_VERSION`. After 5.47.13 (which added `overdueOriginals` and
  `notPlayedSince` without a version bump), a plain re-run reported every
  band "fresh" and wrote nothing. Production went without the overdue / not
  played in 5+ years split until
  `node scripts/run-artist-snapshot.js --force`. The note says when to force
  a run and when to bump `SCHEMA_VERSION` instead (a bump also refetches
  every band's full history). It also covers the hour-long CDN cache on
  `/api/artist` and the band pages.

## [5.47.14] — 2026-10-26

Ships in iOS 3.9.14 (`MARKETING_VERSION` 3.9.13 → 3.9.14; the build number is
left to Xcode Cloud).

**Ready for iPhone Duo, and for landscape on every iPhone.** Layout and
safe-area work only; no tab, page or navigation changes. The web layout is
unchanged at every width (every inset is 0 there).

- **Sidebar and content column clear the status bar and side insets at md
  and up.** Both used `md:pt-0`, on the assumption that only phones have a
  top inset, and the fixed sidebar sat at `left: 0` with no side inset. In
  landscape on a current iPhone the Dynamic Island covered the sidebar;
  on iPhone Duo's open display the status bar would have covered the top
  of the page. The sidebar is now `w-sidebar` (16rem plus the left inset,
  new `--sidebar-w` token) and pads by the inset; the column pads by
  `safe-top`. The mobile header also pads its side insets.
- **The sidebar scrolls as a whole.** Its nav list had its own overflow,
  so on a short landscape screen it shrank to nothing and only the footer
  links (Admin, Feedback, Logout…) were left.
- **Overlays keep clear of the insets.** New `p-safe-gutter` utility
  (`app/globals.css`): 1rem, or the device inset where that is bigger —
  exactly `p-4` on the web. Used by the centred modals, and at md and up by
  the shared `Modal`, `SetlistEditor` and `SongHistoryModal` sheets (which
  pad the side insets below md). Their `85vh`/`90vh` caps are now
  `min(85dvh, 100%)` / `min(90dvh, 100%)`, so a card never runs past the
  padded area. Overlays that start after the sidebar use `md:left-sidebar`.
- **`min-h-screen` → `min-h-dscreen`** on page roots; the footer and the
  show-detail "saved" toast clear the home indicator.
- **My Shows side by side, native app only.** When the content column is at
  least 600px wide (`SPLIT_VIEW_MIN_WIDTH`, `lib/platform.js`), an open show
  sits beside a compact list of the shows the timeline is showing
  (`components/shows/ShowsSplitList.jsx`, `hooks/useSplitView.js`). The
  test is the column's measured width, not the device, so it follows
  folding, unfolding and rotation. No iPhone reaches 600px; iPhone Duo's
  open display does. Picking another show replaces the history entry, so
  back still leaves the detail in one step. The web never splits.
- Camera: no change. Ticket scanning uses the system camera picker with the
  plugin's default rear camera, which is right for tickets; iOS owns
  rotation and fold changes there.

## [5.47.13] — 2026-10-26

Ships in iOS 3.9.13 (`MARKETING_VERSION` 3.9.12 → 3.9.13; the build number is
left to Xcode Cloud).

**Share links say the right number and always point at the record.**

- A shared "Songs I've heard" record said "4 shows, 49 songs heard" when it
  had 43 songs and 49 performances. The headline (page title, description,
  `og:title`, the h1, the share-sheet title) and the tool's dock now count
  distinct songs, the same number as the Songs stat, "Every song heard" and
  the preview card and posters, which already did.
- On a `/heard/<slug>/?mine=1` page (the poster from your logged shows) the
  address bar is a personal link that opens a sign-in prompt for anyone
  else. Every control now gives the record's `/r/<code>/` link instead:
  Share link, a new **Copy link** button, and the poster's Share (the link
  is in its text). Both buttons write the link inside the tap, since Safari
  refuses the clipboard and the share sheet after an `await`. In "your
  shows" mode the page's canonical link points at the `/r/` link too, which
  is what Safari on iOS and Chrome on Android share from their own share
  buttons. `e2e/smoke/heard-share.smoke.spec.js` checks all three agree and
  open the same record; it serves the pages itself, so it runs against any
  base URL.

**Band pages: most overdue vs. not played in 5+ years.**

- Long-running bands' current-gap lists were their retired songs (Umphrey's
  McGee's started with Slow, Vibe and Gut Strut, last played in 1998-99).
  "Songs most overdue" and "Covers most overdue" now take only songs played
  at least 5 times and at least once in the 5 years up to the band's latest
  show (counted from that show, not today, so the Grateful Dead's page still
  has a list). A new "Songs not played in 5+ years" lists the originals
  played at least 5 times that weren't, oldest first, with the date.
- The snapshot and `/api/artist` carry `overdueOriginals`, `overdueCovers` and
  `notPlayedSince`. `originalGapLeaders` and `coverGapLeaders` stay as they
  were for older readers. A snapshot written before this shows its old lists
  under the old headings until the next run. The gap check before publishing
  covers the new lists.
- Checked against production data: on Umphrey's, Goose and Phish no song
  played in the last 5 years leaves the lists. Goose's only song not played
  in 5+ years is Gringo.
- Umphrey's "I Am Hydrogen" is a Phish cover on allthings.umphreys.com
  (6 plays, last 1998-03-19) as well as here, so no override was needed.
  All 1,082 matched Umphrey's songs have the same original/cover flag as the
  archive's song list.

## [5.47.12] — 2026-10-23

Ships in iOS 3.9.12 (`MARKETING_VERSION` 3.9.11 → 3.9.12; the build number is
left to Xcode Cloud).

**Anniversaries land on the right day, for every show.** Two date bugs in
the "on this day" code, found while building "Relive this night".

- Ticket-scanner shows store their date as `DD-MM-YYYY` ("23-10-2019").
  Both the reminder job and the upcoming-anniversaries list sliced dates as
  if they were `YYYY-MM-DD`, reading that one as month-day "10-20" and year
  "23-1". Those shows never got a reminder, and showed up on the wrong day,
  or not at all, in the calendar. Both now read dates through
  `toIsoDate` / its CommonJS mirror `isoDate`.
- The upcoming-anniversaries list (`lib/anniversaries.js`) took "today"
  from the UTC date, which on a US evening is already tomorrow, so that
  evening's anniversary showed as a year away. It now uses the device's
  local date (`localIsoDate`, new in `lib/utils.js`).
- The reminder job still uses the UTC date, on purpose: it runs at 13:00
  UTC, when that is the local date everywhere from UTC−11 to UTC+10. New
  Zealand and the Pacific get the reminder a day late, as before. Fixing
  that needs a per-user time zone, which isn't stored.
- The job's matching moved to `netlify/functions/lib/anniversaryMatch.js`,
  with tests. `anniversaries.test.js` now runs in `test:unit` (it wasn't
  before), pinned to Los Angeles.

## [5.47.11] — 2026-10-23

Ships in iOS 3.9.11 (`MARKETING_VERSION` 3.9.10 → 3.9.11; the build number is
left to Xcode Cloud).

**Relive this night's magic.** Open My Shows on the anniversary of a show
you went to and that show is the first card, under "Relive this night's
magic" and "N years ago tonight".

- `lib/reliveThisNight.js` picks it: today's month and day, any earlier
  year, the most recent one when there are several. Shows from this year
  don't count. A Feb 29 show comes back on Feb 29 only.
- "Today" is the device's local date, not the UTC date, so a US evening is
  still today. Show dates are read through `toIsoDate`, so ticket-scanner
  shows stored as `DD-MM-YYYY` match like the rest.
- Once a day, per user, per device: the first load of the day shows the
  card and records the date in localStorage
  (`mysetlists_relive_this_night:<uid>`). A reload later that day shows
  nothing. Within one visit the card stays put, including after opening the
  show and coming back, until it is dismissed with its ✕.
- Only on the plain My Shows list of a signed-in user whose shows have
  loaded. Not for guests, not while a filter or saved search is active, and
  not while the email-tag review replaces the list. Those visits don't use
  up the day.
- `showsLoadedFor` is now on the app context.
- Not changed: `lib/anniversaries.js` and the anniversary reminder function
  still read "today" as the UTC date and slice `DD-MM-YYYY` dates wrongly.
  That is a separate fix.
## [5.47.10] — 2026-10-23

Ships in iOS 3.9.10 (`MARKETING_VERSION` 3.9.9 → 3.9.10; the build number is
left to Xcode Cloud).

**"Internet Archive dry run" on the admin page.** Next to "Re-sync from El
Goose": starts `admin-resync-setlists-background` with `dryRun: true` for
every Grateful Dead show, using the signed-in admin's token, and shows the
report saved at `adminResyncRuns/gd-dry-1` when it lands: proposals, source
only, needs review, not proposed, nothing on the Archive, excluded, errors.
"Last report" shows the saved one without starting a run. No write button.

- `admin-resync-setlists` takes `{ readRun: runId }` and returns a saved
  background report, behind the same admin check, so the page needs no
  Firestore rules for that collection.
- The background function saves the caller's `requestId` with the report,
  so the page waits for its own run rather than showing an older one.

---

## [5.47.9] — 2026-10-23

Ships in iOS 3.9.9 (`MARKETING_VERSION` 3.9.8 → 3.9.9; the build number is
left to Xcode Cloud).

**A re-sync leaves an up-to-date show alone.** Found running the live Goose
re-sync: `mergeBandSetlist` reported `changed: true` for any show the source
had songs for, so 6 of 24 shows whose setlists already matched El Goose
exactly would have been rewritten, moving only `setlistFetchedAt`. They had
to be passed as `skipShowIds` by hand.

- `mergeBandSetlist` (both copies) now compares the merged setlist with the
  stored one and returns `changed: false`, `skipped: 'identical'` when they
  match field for field. Key order doesn't matter, and null and missing
  count as the same.
- `admin-resync-setlists` skips an identical show unless its show-level
  fields would change (`setlistSource`, `sourceShowId`, `sourcePermalink`,
  `setlistNotes`, `isManual`, a missing `tour`). A setlist.fm show whose
  songs already match is still switched to the band source. The row's note
  reads "unchanged — the source matches the stored setlist".
- The app's own paths follow the same rule through `mergeNeedsWrite`
  (`lib/bandSetlist.js`). The re-sync button on a show that already
  matches says "nothing to change". Accepting a stored Internet Archive
  proposal whose songs match still switches the source and records the
  decision. Adding a show works as before.
- Checked against production: a Goose dry run after the live re-sync
  reports all 24 shows unchanged and nothing to write.

---

## [5.47.8] — 2026-10-23

Ships in iOS 3.9.8 (`MARKETING_VERSION` 3.9.7 → 3.9.8; the build number is
left to Xcode Cloud).

**Grateful Dead setlists from the Internet Archive, for shows already
logged, with the user's say-so.** Builds on 5.47.3's Archive adapter and
5.47.7's re-sync.

- **One switch.** `config/internet-archive.json` `enabled: false` stops every
  Archive request: the app's registry, `/api/band-setlist` (which covers app
  builds already installed), the adapter itself, and the admin re-sync. New
  Grateful Dead adds then keep setlist.fm's setlist. Setlists already saved
  from the Archive keep their credit.
- **Parsing fixes**, each on the text that broke: `%` and `#` between titles
  (1968-02-14, 1988-03-31), "disc 1" and bare track numbers (1971-08-14),
  "Dear Mr. Fantasy" read as a sentence, a notes paragraph after the
  setlist ("w/ David Crosby; …") rejecting the whole description, teases
  counted as songs, footnote lists read as an encore.
- **Choosing a tape**, in order: complete, not much shorter than the
  fullest, set breaks written by the uploader before inferred ones,
  agreement with the other tapes (spelling and Drums/Space/Jam aside),
  soundboard > matrix > audience, downloads, identifier. A set-2-only tape
  (`s2p`) is partial.
- **Header-less descriptions** ("…Dancin' In The Streets Scarlet Begonias->…",
  the most-downloaded upload's usual format) are split at the missing comma
  using the tape's own track titles. Inferred set breaks are never written
  on an add.
- **needsReview.** When the two best tapes disagree, the rule still picks
  one and the show is marked `needsReview`, with a "Check this setlist"
  note naming the other tape. Archive shows also store `sourceLicenseUrl`
  (null: no item in the collection carries a license).
- **Early and late shows** come back as two shows; the existing setlist
  picks one by song overlap, or nothing is written.
- **Backfill by proposal.** `admin-resync-setlists` covers the Archive: dry
  run by default, lookups in-process with one Archive request a second,
  and a live run writes `setlistProposal`, never the setlist. The app shows
  "Update setlist from the Internet Archive?" with the diff on the show, and
  "Review N shows" on My Shows, with Accept all after the total change
  count. Ratings, comments and songs you added are kept; a write that would
  leave fewer rated or commented songs is refused and flagged. A
  15-minute background variant and `scripts/archive-resync-dry-run.js` run
  the same walk.
- **Grateful Dead title aliases** (Rhythm Devils → Drums, Turn On Your
  Lovelight → Turn On Your Love Light, and 49 more, taken from the dry run's
  add/remove pairs) so ratings carry across spellings.
- **No backfill proposal from a weak tape**: partial, tracks-only, inferred
  set breaks, or fewer than 80% of the songs the show has now. Reported
  instead.
- **Drums, Space and Jam are protected** in Archive merges: an existing one
  the tape doesn't list is kept, and a Jam where setlist.fm has Space becomes
  Space. (Most tape descriptions write "Drums > Jam" or leave Space out.)
- **Dylan & the Dead** (1987-07-04, -10, -12) stay on setlist.fm: the
  Archive's tapes include Dylan's set. `excludedDates` in the config.
- **`applySourceOnly`** (admin re-sync, off by default): a live run writes
  an Archive setlist directly when no song changes and the tapes agree,
  with a "Now sourced from the Internet Archive" note on the show.
- Interactive lookups stop optional reads at 6.5 s so they answer inside a
  function's window; a cut-short answer isn't cached.

---

## [5.47.7] — 2026-10-23

Ships in iOS 3.9.7 (`MARKETING_VERSION` 3.9.6 → 3.9.7; the build number is
left to Xcode Cloud).

**Band-source re-sync that can run, and can't lose a rating.** Found while
dry-running a Goose re-sync from setlist.fm to El Goose.

- **The admin re-sync scanned nobody.** `admin-resync-setlists` listed users
  with `collection('users').get()`, but no `users/{uid}` document exists in
  production (shows live in its subcollection), so every run, dry or live,
  found zero users. It now lists them with `listDocuments()`.
- **Test accounts left alone.** The App Review accounts (`@alexreviewer`,
  `@jordanmills`), any profile marked `isTestUser`, and any `seed-` show are
  excluded by default and listed in the report; `includeTestAccounts: true`
  brings them back. New `skipShowIds` and `excludeUserIds` options.
- **A rated or commented song is never dropped.** When the source doesn't
  list it, the merge keeps it where it was, flagged `notInSource`, with a
  "not in source" badge on the setlist. A later re-sync that finds it clears
  the flag. Applies to every band-source write, in the app and the admin
  re-sync.
- **Title aliases per band** (`config/song-title-aliases.json`), so a rename
  carries the rating across: for Goose, "SOS" is "Same Old Shenanigans" and
  "Baby Don't You Do It" is "Don't Do It".
- **Two shows on one date.** When the source has more than one show at the
  matched venue (BottleRock 2025: two Goose sets, both "Napa Valley Expo"),
  or none matches the venue, the show whose songs overlap the existing
  setlist most is used. With no existing setlist, a tie, or under 50%
  overlap, nothing is written and the show is reported. `band-setlist`
  returns the contested shows with their songs (cache version 4).

---

## [5.47.6] — 2026-10-23

Ships in iOS 3.9.6 (`MARKETING_VERSION` 3.9.5 → 3.9.6; the build number is
left to Xcode Cloud). Built as 5.47.4 / 3.9.4 on 2026-10-21 and renumbered
when it merged after 5.47.5.

**Also fixes a 5.47.5 regression:** with site data blocked (Chrome's "Block
all site data"), the app showed "Application error" on load. The new
setlist.fm cache sweep read `window.localStorage` outside its `try`
(`lib/setlistfmLocalCache.js`); it is read inside it now, with a unit test
for that case. Caught by the "loads with all site storage blocked" smoke
test.

**One Songfish adapter for every Songfish archive, starting with Goose.**
elgoose.net runs on Songfish, and so do ttbase.net (Tedeschi Trucks Band),
kglw.net (King Gizzard), thecarton.net (Eggy), go-set.net (Dogs in a Pile)
and others, all on the same keyless v2 API. The Goose-only adapter is now a
generic one driven by a site registry.

- **Registry**: `config/songfish-sites.json`, one entry per site with its
  artists' names and numeric `artist_id`, `enabled`, attribution and
  `permissionStatus`. Goose on El Goose is the only enabled site. TTBase,
  KGLW.net, The Carton and Go-Set are listed **disabled**: their artists
  stay on setlist.fm, and `/api/band-setlist` refuses them as an unknown
  source, so their hosts are never contacted. Each gets turned on once its
  owner says yes.
- **Goose encores are labelled Encore again.** Songfish marks an encore
  with set number `e`, which was read as Set I, so every Goose encore was
  stored as the last song of the first set.
- **A Goose lookup can't return another band's show.** elgoose.net also
  carries Orebolo, Mt. Joy and guest sets. When no row matched Goose, the
  old filter kept every row, so a date only Orebolo played came back as
  Orebolo's setlist under Goose. Rows are now matched strictly on
  `artist_id`; no Goose rows means no setlist, and the app keeps
  setlist.fm's.
- **Every footnote is kept**, not just the first, where a song has several.
- **Attribution** reads "Setlist via El Goose", linked to the show's page
  on the archive.
- Cache version bumped to 3, so the fixes reach shows already cached.
- Unchanged: how setlists are stored, the setlist.fm fallback, and the
  public band pages (which read their own Songfish hosts from
  `config/public-artists.json`).
---

## [5.47.5] — 2026-10-23

Ships in iOS 3.9.5 (`MARKETING_VERSION` 3.9.3 → 3.9.5; 5.47.4 / 3.9.4 is
taken by the unmerged `songfish-adapter` branch; the build number is left to
Xcode Cloud).

**setlist.fm compliance, phase 1.** setlist.fm's API terms allow caching its
data only "for short periods" and require a followable link back wherever
it's shown. Neither was true. This release fixes the cache and the links.
Setlists stored on show documents are phase 2; the plan, with the
safeguards for migrating existing shows, is in `docs/setlistfm-compliance.md`.

- **24-hour cache, enforced by Firestore.** Every setlist.fm response cached
  in `setlistCache` lives 24 hours at most
  (`netlify/functions/lib/setlistCache.js`), down from up to 7 days, and an
  expired entry is never served, even when setlist.fm is down (it used to
  be, as "STALE"). A Firestore TTL policy on `expiresAt` deletes entries on
  its own; `scripts/setlist-cache-ttl.js` applies it and purged the 944
  entries that had built up since March.
- **Device caches swept.** The tour info, song stats and wishlist catalog
  caches in localStorage are cleared of expired entries on every load, not
  only when that screen is reopened.
- **"Source: {Band} setlist on setlist.fm"** under every setlist.fm setlist:
  the show page, setlist editor, run nights, Shows Together, search results,
  and the public show page, linked to the setlist's own page on setlist.fm.
  Stats, song pages, song history, Year in Review, tours, festival lineups,
  the wishlist catalog, and shared and profile pages credit setlist.fm too.
  Links are followable. New imports store `setlistfmUrl`; older shows look
  it up by `setlistfmId` through the cache (`/.netlify/functions/setlistfm-links`).
  The old setlist.fm chip on the show page never appeared: it read a `url`
  field no show had.
- **Public profiles** (`/u/…`) send `noindex, follow`, as a header and a
  meta tag. `public/_headers` doesn't reach function responses, so they had
  sent nothing.
- **Privacy policy** draft covering every data source and public setlist
  display is in `docs/privacy-policy-sources-draft.md`. Not published.

---

## [5.47.3] — 2026-10-21

Ships in iOS 3.9.3 (`MARKETING_VERSION` 3.9.2 → 3.9.3; the build number is
left to Xcode Cloud).

**Grateful Dead setlists from the Internet Archive.** The Archive's
GratefulDead collection is now the band source for the Grateful Dead, in
front of setlist.fm, the way El Goose is for Goose and Phish.net for Phish.
Nothing else changes source.

- **The Archive holds tapes, not setlists**, so the setlist is read from the
  uploaders' descriptions (or the info file, or the track titles) of every
  recording of the night. Only text with explicit set headers is trusted;
  the version most tapes agree on wins, complete tapes beat partial ones,
  and the header-less comma lists on the oldest uploads are never parsed.
  `netlify/functions/lib/archiveAdapter.js` has the rules.
- **New adds** take the Archive setlist only when it has explicit set
  breaks, comes from a complete tape, and the date has no early/late-show
  doubt. Otherwise the add keeps setlist.fm's setlist, as before.
- **Backfill with review**: My Shows offers "N Grateful Dead shows with no
  setlist", looks each up and shows the proposed setlist with a link to the
  recording. Nothing is saved until you press Save on that show; Skip and
  closing change nothing, and a show that has gained a setlist meanwhile is
  left alone. The show page's "Get setlist from Internet Archive" goes
  through the same review.
- **Source on the show**: "Setlist from Internet Archive, recording
  gd77-05-08…", linked to the item.
- **Caching**: a found setlist is cached for 30 days and a "not found" for
  7, so a repeat lookup doesn't hit the Archive. A timeout or rate limit is
  never cached.
- **Unchanged for Grateful Dead**: the admin "Scan My Shows" keeps using
  setlist.fm for these shows, because it writes without asking.

---

## [5.47.2] — 2026-10-21

Ships in iOS 3.9.2 (`MARKETING_VERSION` 3.9.1 → 3.9.2; the build number is
left to Xcode Cloud).

**No more "What's New" popup after sign-in.** The "A lot shipped this week"
announcement no longer opens when a signed-in user loads the app. Release
notes are still on `/release-notes`.

- **`ChangelogPopup` removed**: its render in `AppProviderWrapper` and the
  component itself are gone. The popup ID `popup-changelog-2026-08-31` was
  only ever read there, so a dismissal still sitting in a browser's
  `mysetlists_popup_dismissals` can no longer bring it back; it's ignored.
- **Every other prompt is unchanged**: the import-existing-shows prompt,
  guest sign-up nudge, first-show celebration, invite welcome modal, PWA
  install banner and playlist coach mark behave as before.

---

## [5.47.1] — 2026-10-21

Ships in iOS 3.9.1 (`MARKETING_VERSION` 3.9 → 3.9.1; the build number is
left to Xcode Cloud).

**Your poster from your shows.** Signed in, the Songs I've heard tool no
longer asks you to tick anything: it uses every show you've logged for the
band and opens on your record and poster.

- **"Your shows" mode on `/heard/<slug>/`**: your logged shows are matched
  to the archive's by date and venue, the picker is hidden behind "Edit
  selection", and both posters are drawn straight away. "From your 23 Goose
  shows in MySetlists · Edit selection".
- **Unmatched shows are listed, never dropped**: "2 shows not found on
  elgoose.net, so they aren't on this poster". When the archive has a
  different show that day, it says so, with "Add that show".
- **Venue matching**: the app's own rule first, then, for the same band on
  the same date, accents and theatre/theater folded and one distinctive
  word in common. On 59 recent Goose setlists from setlist.fm, matches go
  from 43 to 52; every remaining miss is a different event (a TV taping, a
  room inside another venue). Phish: 59 of 59.
- **Edit selection changes the poster only.** Your logged shows aren't
  touched, and edits aren't saved as the page's picks.
- **"Make my poster"** on band rows in My Shows (By artist) and Stats →
  Artists, for Goose, Phish, Umphrey's and King Gizzard; on iOS it opens the
  tool in the browser with your shows in the link. The public band page
  shows it too when you're signed in on the web.
- **`/heard/<slug>/?mine=1`** opens straight on your poster. Signed out, it
  offers sign-in (`/?login=1&next=…`) and comes back once your shows have
  loaded. `next` is only ever a `/heard/` poster, and expires after 30
  minutes.
- **Personal posters are never indexed**: `?mine=1` is `noindex` (meta
  and `X-Robots-Tag`), a `#mine=` link (which never reaches the server)
  noindexes itself from the page, and every variant's canonical is the plain
  `/heard/<slug>/`. `Netlify-Vary: query=mine` keeps the two cached apart.

---

## [5.47.0] — 2026-10-21

Ships in iOS 3.9 (`MARKETING_VERSION` 3.8.1 → 3.9; the build number is
left to Xcode Cloud). A minor bump: a new feature, on the web only.

**Songs I've heard** (`/heard/`): pick a band, tick the shows you were at,
and see every song you've heard live, with a poster and a link to share.
Free, no account. Goose, Phish, Umphrey's McGee and King Gizzard & the
Lizard Wizard, the four bands whose fan archives have every setlist.

### The data

- **The snapshot job now writes every show with its setlist**,
  `shows/<slug>.json` in the `public-artists` Blobs store, from the same
  fetch and the same checks as the band pages, so a gap or a bust-out here
  is the band page's number. Archive bands only: setlist.fm bands have
  only their newest 300 setlists, and a record over part of a history
  would undercount without saying so.
- Compact (each song, venue and tour once; a performance is `[song, gap]`):
  about 60 KB gzipped for Goose, 260 KB for Umphrey's. One file per band,
  served at **`/api/artist-shows?slug=`** with the band pages' cache rule,
  including Phish.net's 24 hours.
- Each performance now carries its set (Set I, Encore…) and the show its
  tour. The raw cache gets a format number; an old one is refetched in full
  the next time its band is due.

### The tool

- **`/heard/` and `/heard/<slug>/`**: server-rendered and indexable (real
  title, description, most played songs, FAQ); the picker and the record run
  in the page, from `/api/artist-shows`. Shows newest first by year, search,
  year and tour filters, "All 3 nights" for runs. Picks stay in
  `localStorage` (and the page works without it).
- **The record**, live: shows, years, venues, songs, performances; every
  song with your count (sortable, originals and covers labeled, linked to
  its song page); your top 10; rarest catches; bust-outs you witnessed
  (50+ shows, the band page's rule); debuts; the 10 most played originals
  you're still chasing.
- **Import from setlist.fm**: a username ticks every show on its public "I
  was there" list (`/api/heard-import`), matched by the band's MusicBrainz
  id (setlist.fm has a Belgian GOOSE too), date and venue, with what didn't
  match listed.
- **Signed in**: your own shows are pre-ticked, from the Stats page link
  (dates in the URL fragment) or, on the web, from `localStorage`.

### Poster and share link

- **Posters** at 1080×1350 and 1080×1920, concert-poster style in the brand
  palette, type only, with the source credit and `mysetlists.net/heard`.
  Download, or Share with the image where the browser can.
- **Share links**, `/heard/<slug>/r/<code>/`: the code is the picked shows
  by date, nothing personal, about 60 characters for 40 shows. Past ~900
  shows it's stored in Blobs (`heard-shares`) under a short id. The page
  renders the record server-side, says "Make your own", and is `noindex`.
- **Preview image** for every link (1200×630). Posters and previews are one
  renderer: the SVG in `heardRecord.js`, rasterized by resvg in
  `public-heard-image.js` with the app's font (Plus Jakarta Sans, OFL).

### Save to MySetlists

- **"Save these shows to MySetlists (free)"** carries the picks through
  sign-up like `?follow=` does (`?heard=`), then adds them through the
  bulk tour-add path: progress, already-saved shows skipped, a retry for
  failures, then an offer to follow the band.

### Links

- From each band page, each song page, the landing page footer, and the
  Stats page (opens in the browser on iOS). `/heard/` and each band's tool
  page are in `sitemap-pages.xml`.

---

## [5.46.1] — 2026-10-21

Ships in iOS 3.8.1 (`MARKETING_VERSION` 3.8 → 3.8.1; the build number is
left to Xcode Cloud).

Three comparison pages for search, with every MySetlists claim on them
checked against the code first.

### Comparison pages

- **`/compare/concert-archives/`, `/compare/setlist-fm/` and
  `/best-concert-tracker-apps-jam-bands/`**: real routes in the static
  export, server components with their full article in `out/`. Each has
  its own title, description, canonical, `FAQPage` JSON-LD from its FAQ, and
  "Last updated: October 2026". Layout: `components/compare/ComparePage.jsx`;
  the page list: `lib/comparePages.js`.
- **They render without the app shell, signed in or not**
  (`AppProviderWrapper` checks `isComparePath` before anything waits on
  auth).
- **Indexable and in the sitemap**: `index, follow` in `public/_headers`
  (the default there is `noindex`), and listed in `/sitemap-pages.xml`.
- **Linked from the landing page footer** (a new Compare column) and from
  each other. In the iOS app the footer links open mysetlists.net in the
  system browser; the pages are web-only.
- **"Start tracking your shows"** links to `/?signup=1`, which now opens
  the sign-up form for a signed-out visitor once auth resolves. "Get the
  iPhone app" links to the App Store listing (`APP_STORE_URL` in
  `lib/comparePages.js`).

### Claims corrected against the code

- MySetlists **has** photos and videos (shared with everyone who logged the
  show); the draft said it didn't.
- Band-native setlists come from **phish.net (Phish) and elgoose.net
  (Goose)** only, not "band-native archives" generally; there is no tease
  field, so "gaps, teases, segues" became "segues, gaps and jam charts".
- There is **no setlist.fm attendance import**: that row and FAQ are gone.
  The Concert Archives FAQ now points to CSV/Excel import and ticket scans.
- Tagging a friend sends an email and lets them add the show in one tap;
  there is no separate "shared show page".
- Setlists can be edited on your own show, so "Edit setlists: No" became
  "your own copy only".
- setlist.fm's iPhone-app row is gone: no official app could be confirmed.

---

## [5.46.0] — 2026-10-21

Ships in iOS 3.8 (`MARKETING_VERSION` 3.7.2 → 3.8, a minor bump for a new
feature; the build number is left to Xcode Cloud).

Two homepage claims made true, and every other feature claim checked.

### Follow a band

- **Follow / Following** (a bell) replaces the favorite-artist heart on show
  detail, the setlist editor, Stats and Profile ("Bands you follow"), and is
  new in My Shows' by-band rows. Follows are still
  `userProfiles.favoriteArtists`, now matched case-insensitively. Public
  band pages link "Follow <band>" to `/shows/?follow=<band>`, which is kept
  through sign-up and applied once signed in.
- **Daily alerts** (`followed-band-notifications`, 13:30 UTC, which starts
  `followed-band-notifications-background`): every followed band's
  Ticketmaster dates, looked up by attraction id. A run that finds 3 or more
  dates never seen before is a new tour; the first look at a band is a
  silent baseline. Any date at a venue on a follower's bucket list is a
  bucket-list match (in the tour email, not a second one, when it is part of
  a new tour). Logic and its tests: `netlify/functions/lib/followedBandAlerts.js`,
  `tests/notifications/followedBands.test.js`.
- **Nobody is told twice.** Each alert has a fixed notification id and is
  written with `create()`; email and push go out only when that succeeds.
  The per-band ledger (`bandAnnouncementLedger`) is written after the
  alerts, so a run that dies in between can't resend.
- **Replaces `venue-bucket-list-notifications`**, which re-emailed the same
  match every morning until the show and re-marked it unread. Its
  notification ids are kept, so nothing it already sent is sent again.
- **Emails** use the shared Resend layout, the signed unsubscribe footer and
  List-Unsubscribe header, and a signed **Unfollow <band>** link
  (`/api/unfollow`: a confirm page on GET, unfollow on POST).
- **In the app:** Notifications has a Band alerts tab, and tour alerts list
  their dates with ticket links. Notification settings has "Bands you
  follow" next to "Venue bucket list matches" (email only on iOS, which has
  no push yet). Concert notifications open with `showHref` instead of the
  unservable `/shows/<id>`.

### Year in Review

- **Counts:** Shows, Bands, Venues. A show's year now comes from
  `parseDate`: `new Date('2025-01-01')` is Dec 31 2024 west of Greenwich, so
  New Year's Day shows were counted in the previous year, and DD-MM-YYYY
  dates with a day above 12 were dropped. A band or venue typed two ways
  counts once. Tested against a hand-counted account
  (`lib/__tests__/yearInReview.test.js`).
- **Colors:** one per count, everywhere a count appears (the page, the share
  image, the My Shows banner, the landing page): Shows green, Bands amber,
  Venues white, from the app's own tokens. The Stats month heatmap gets a
  Fewer → More legend.
- **Links that reload.** `/year-in-review/<uid>/<year>/`, `/venues/<key>/`
  and `/venue-dashboard/<key>/` were dynamic routes with only a `_`
  placeholder in `out/`, so a reload or an email link rendered the root
  page. They are now `/year-in-review/?user=&year=`, `/venues/?venue=` and
  `/venue-dashboard/?venue=` (`yearInReviewHref`, `venueHref`,
  `venueDashboardHref` in `lib/showRouting.js`), with 301s from the old
  shapes in `netlify.toml`.
- **Deep links survive for signed-in users.** The auth listener sent every
  signed-in user to `/shows/` as soon as a saved session was restored, so
  opening any page cold (an email link, `/how-to-use`) landed on My Shows.
  It now does that only on an actual sign-in or account switch.

### Landing page

- Reworded to what ships: following a band; ratings out of 10 (no
  five-star or review-count claims); hours of live music; an advanced
  search example that uses real filters; step 01 shows search, not pasting a
  setlist.fm link; the Year in Review mock shows the real three counts.
- Removed: offline PWA, iOS push for announcements, the "virtualized list",
  archival-recording alerts on the wishlist.
- Hero sub-headline names "concert tracker" and "jam band". "Free forever"
  is now "Free".

## [5.45.2] — 2026-10-21

Ships in iOS 3.7.2 (`MARKETING_VERSION` 3.7.1 → 3.7.2; the build number is
left to Xcode Cloud). No app changes.

- **The snapshot job refuses a gap as large as the band's show count.**
  Gaps and the "Shows" stat come from the same show list, so no current gap
  or gap between two performances can reach the total. If one does, that
  artist's snapshot fails and the last good one stays published. All 20
  current snapshots pass.
- Checked after a report of inflated Goose gaps: the 699-show gap for Up On
  Cripple Creek and the 610 for Let's Dance match elgoose.net exactly, over
  Goose's own 842 shows (the earlier 619 and 582 left out the 168 shows with
  no known setlist; 674 is the count of shows with one). Nine gaps across
  Goose, Phish and Umphrey's McGee match their source sites.

## [5.45.1] — 2026-10-21

Ships in iOS 3.7.1 (`MARKETING_VERSION` 3.7 → 3.7.1; the build number is
left to Xcode Cloud). No app changes: everything here is the public band
pages' snapshot job and Netlify functions, and `out/` is the same 194 files.

Band pages: originals vs covers, and all-time gaps.

- **Originals and covers, labeled.** Every song carries `isOriginal` (true,
  false, or null when the source doesn't say) from the source's own flag:
  `isoriginal`/`original_artist` on the Songfish sites, `is_original` on
  phish.net (with the cover's artist from its songs list), and setlist.fm's
  `cover` object, whose absence now counts as an original. Most played songs
  show a "Cover" tag.
- **Current gaps split in two:** "Goose songs with the longest gaps"
  (originals) and "Goose covers with the longest gaps". Up On Cripple Creek,
  Let's Dance and Peaches En Regalia now lead the covers list, not the page.
  A song with no flag is in neither, and neither are the archives' non-songs
  ("Jam", "Drums", "Space", "Unknown", "Bass solo", "Dueling Drums"), which
  keep their song pages and their place in most played.
- **Biggest bust-outs:** the ten longest gaps ever between two performances
  of an original, with the last date before the gap and the bust-out date.
  Only for bands whose whole history is in the snapshot: Goose, Phish,
  Umphrey's McGee and King Gizzard. Skipped for the setlist.fm bands, whose
  300-setlist window would give wrong numbers; Dead & Company's 289 do all
  fit, but setlist.fm lists nearly every song of theirs as a Grateful Dead
  cover, so it has no originals to show. A bust-out needs a gap of 50 shows.
- **Gaps now count every show the archive lists**, including shows with no
  known setlist, as phish.net and the Songfish sites do, and a gap between
  two performances counts the bust-out show, as they print it. Goose's It
  Burns Within: 416 shows (was 252), matching elgoose.net. Shows phish.net
  excludes from its stats are left out here too.
- **Song pages** say "Original" or "Cover (by The Band)", and "Longest gap
  ever: N shows (date to date)".
- **JSON:** `/api/artist` and `/api/artist-song` carry the same fields
  (`isOriginal`, `originalArtist`, `longestGap`, `gapStart`, `gapEnd`, the
  two gap lists and `bustOuts`).
- Snapshot schema 2. The next run after deploy rebuilds every artist from a
  full fetch (about the size of the weekly full refresh), plus one show-list
  request per Songfish and phish.net artist per run from now on.

## [5.45.0] — 2026-10-22

Ships in iOS 3.7 (`MARKETING_VERSION` 3.6.7 → 3.7, a minor bump for the new
public pages; the build number is left to Xcode Cloud). Nothing in this
release is added to the app bundle: the new pages are Netlify functions, and
`out/` has the same 194 files (+2 KB, the landing footer's Bands links).

SEO Days 3–5: public band pages, song pages and a sitemap index.

- **Public band pages at `/artist/<slug>/`** for 20 bands, with `/artists/`
  listing them. Each has the band's show count, first and last show, the 10
  most recent shows, the 25 most played songs, the longest current gaps,
  a "Track your shows" call to action and a link to the data source. Fully
  public, server-rendered HTML with a unique title and description,
  canonical, OG tags, and `MusicGroup` + breadcrumb JSON-LD.
- **Song pages at `/artist/<slug>/song/<song>/`** for Goose, Phish,
  Umphrey's McGee and King Gizzard & the Lizard Wizard: times played, first
  and last played, shows since last played, average and longest gap, recent
  performances, and a link to the song on the band's archive. About 1,700
  pages before Phish's.
- **Band-native sources first.** elgoose.net, allthings.umphreys.com and
  kglw.net (Songfish), phish.net ("courtesy of Phish.net", never more than
  24 hours old), and setlist.fm for the other 16 bands. setlist.fm bands get
  band pages only, with song stats over their 300 most recent setlists.
- **A snapshot job behind all of it.** Every 6 hours a scheduled function
  starts a background function that refreshes Phish, and everyone else once
  a day, into Netlify Blobs. A failed or partial fetch never replaces the
  last good snapshot, unchanged data is not rewritten, and routine runs ask
  only for what can have changed (about 20 requests; a weekly full refresh
  is about 360). Manual trigger: `node scripts/run-artist-snapshot.js`.
- **The same snapshot as JSON** at `/api/artist?slug=…` and
  `/api/artist-song?slug=…&song=…`, for the iOS app to render natively later.
- **`/sitemap.xml` is a sitemap index** of `sitemap-pages.xml` (home, legal
  pages, public profiles) and `sitemap-artists.xml` (every band and song
  page, with `lastmod`).
- **Real 404s** for an unknown band or song, and for any other `/artist/…`
  path.
- **The landing page loses its last fixed numbers:** the "3.2M shows indexed"
  badge and the 180K artists / 42K venues tiles. The community counts and
  the "fans tracking" line appear only at 1,000 users or more. The footer
  gets a Bands column linking to `/artists/` and eight band pages (website
  only).
- **Fix: a phish.net error code other than 1 was read as success.** A bad
  key comes back as `error: 2`, which the show lookup reported as "no show
  on that date". Both archive adapters now treat any non-zero code as a
  failure.

---

## [5.44.7] — 2026-10-22

Ships in iOS 3.6.7 (`MARKETING_VERSION` 3.6.6 → 3.6.7; the build number is
left to Xcode Cloud). No change to the app itself; the version moves because
every PR bumps it.

- **`scripts/seed-review-account.js` never prints a password.** Both the
  dry run and the success message printed `<email> / <password>` for the
  App Review accounts. They now print the email and the password's source
  (`password: from REVIEW_PASSWORD`, or that the variable is unset).

---

## [5.44.6] — 2026-10-22

Ships in iOS 3.6.6 (`MARKETING_VERSION` 3.6.5 → 3.6.6; the build number is
left to Xcode Cloud).

Cleanup now that the landing page is what Google indexes.

- **The landing page shows real community counts or none.** The hero's
  "N fans tracking their shows" line and the Shows indexed / Active
  trackers tiles fell back to made-up figures (24,000+, 24K, 3.2M) until
  the real stats loaded, and the static HTML of `/` always has the
  fallback. Now each one appears only once the real number is in. Its
  space is kept empty until then, so nothing shifts. The "3.2M shows
  indexed" badge above the headline and the Artists / Venues tiles are
  unchanged.
- **`/roadmap` is out of the sitemap and the indexable pages.** Its items
  only render for a signed-in user, so Google got "Loading..." there. It
  now falls under the default `noindex, nofollow` in `public/_headers`.
- **`scripts/seed-review-account.js` has no default password.** Writing
  (`--yes`) requires `REVIEW_PASSWORD` and `REVIEW_FRIEND_PASSWORD`, and
  exits before touching Firebase without them. The password is also gone
  from `docs/app-review-1-2-reply.md`. It remains in git history, so the
  review accounts need new passwords.

---

## [5.44.5] — 2026-10-22

Ships in iOS 3.6.5 (`MARKETING_VERSION` 3.6.4 → 3.6.5; 3.6.4 is taken by
#346, now merged; the build number is left to Xcode Cloud). It changes how the app boots, so it needs a new iOS
build.

SEO week, day 2: make the pages render for Google.

### Pages are real HTML now

- **Every exported page used to be the same "Loading..." screen.**
  `AppProvider` and `DismissStackProvider` called `useSearchParams()`
  above every route, and in a static export that opts the whole tree out
  of pre-rendering, up to the root `<Suspense>`. Its fallback was the only
  thing in all 40 files in `out/`, including `/terms`, and all Google ever
  indexed. Both now get the params from
  `components/SearchParamsListener.jsx`, a leaf that mounts after
  hydration. The root `<Suspense>` is gone, so a new `useSearchParams()` in
  the providers fails `next build` instead of quietly blanking every page
  again. `MobileHeader` has its own boundary.
- **`/` paints the landing page without waiting for Firebase Auth.** It
  used to show a second "Loading..." until `onAuthStateChanged` fired (up
  to the 5-second fallback), then fetch the landing page as a separate
  chunk. `LandingPage` is now statically imported and rendered while auth
  resolves, so it is the static HTML of `out/index.html`. Its native-only
  footer link is decided after mount, so the first render on iOS matches
  that HTML.
- **No landing-page flash for returning users.** Signing in sets a "was
  signed in" hint in localStorage, and a null user or signing out clears
  it (`lib/signedInHint.js`). An inline `<head>` script reads it before
  first paint and sets `data-auth-hint` on `<html>`. CSS then shows an app
  skeleton instead of the landing page until auth answers. A guest session
  counts too. Crawlers and first-time visitors never have the hint.
- `/terms`, `/privacy` and `/cookies` also render while auth resolves, so
  they are real HTML too. Every other route waits on auth as before.

### Fixes

- **The app no longer crashes when site storage is blocked.** With Chrome's
  "Block all site data" (and some webviews), reading `localStorage` throws,
  and a read during `AppProvider`'s first render took the app down to
  "Application error". `lib/storage.js` now catches it and acts like an
  empty browser.
- **`/artist/*` returns a real 404** instead of the app shell with a 200
  marked `index, follow`, which Google treats as a soft 404. The two
  `netlify.toml` rules are meant to be swapped out for the Day 3 band
  pages.

### Security

- **The setlist.fm API key is read only from `SETLISTFM_API_KEY`.** Eleven
  functions fell back to a live key hardcoded in this public repository.
  They now read it through `netlify/functions/lib/setlistfmKey.js` with no
  fallback. When the variable is unset they log an error and return a 500.
  The old key is still in git history and has to be rotated at setlist.fm.

### Landing page copy

- Removed the "Checked in · Billy Strings · Red Rocks" sample card from the
  hero. It was made up, and it is now in the static HTML Google indexes.
- "Setlist data from" names only the sources the app pulls setlists from
  today: setlist.fm and elgoose.net. phish.net (wired up, but no
  `PHISHNET_API_KEY` on Netlify, so not live), Bandsintown and relisten.net
  (neither is a setlist source) are gone.

### Smaller app download

- The 19 MB App Review screen recording moved from `public/review/` to
  `docs/review/`. It was copied into `out/`, and so into the iOS app, on
  every build. `out/` went from about 24.0 MB to about 5.0 MB.

---

## [5.44.4] — 2026-10-20

Ships in iOS 3.6.4 (`MARKETING_VERSION` 3.6.3 → 3.6.4; the build number
is left to Xcode Cloud). Nothing in this release changes the app itself:
the bump follows the every-PR rule.

### Public profiles, show pages and shared collections load again

- **Fixed: every `/u/<handle>/`, `/u/<handle>/shows/<id>/` and
  `/shared/<id>/` page returned 404 "No profile handle given."** — since
  they shipped in v5.6.0. The `netlify.toml` rewrites passed the values as
  query-string placeholders (`public-profile?handle=:handle`), which never
  reached the function; called directly with `?handle=` the same function
  worked. The rewrites now put the values in the function path
  (`/.netlify/functions/public-profile/:handle`), and the three functions
  read them through `netlify/functions/lib/publicRouteParams.js`, which
  accepts the public URL or the function URL from `event.path` or
  `event.rawUrl`. An explicit `?handle=` still works.
- **Fixed: the sitemap listed `/u/alexreviewer/` twice.** More than one
  `userProfiles` doc can carry the same `handleLower`; the sitemap now
  lists each handle once. Google had been fed those 404s through the
  sitemap.
- New `tests/public-pages/routeParams.test.js` (13 cases), run by
  `npm run test:unit`.

---

## [5.44.3] — 2026-10-20

Web only. No iOS version bump: this release changes page metadata and a
social preview image, nothing the native app shows, so `MARKETING_VERSION`
stays at 3.6.3 (as asked for this release).

### Search and link previews

- **New site title and description** for search results and shared links:
  "MySetlists – Concert Tracker & Setlist Log for Jam Band Fans", with a
  159-character description naming Phish, Goose, Dead & Co and Widespread
  Panic.
- **Link previews now have a picture.** The preview image was an SVG,
  which Facebook, LinkedIn, iMessage, Slack and X do not display. It is now
  a 1200×630 PNG (`public/og-image.png`) in the current navy and mint
  palette, with `og:image:width`, `og:image:height` and `og:image:alt`.
  The SVG moved to `scripts/og-image.svg` as the editable source;
  `node scripts/render-og-image.js` re-renders the PNG with Playwright's
  Chromium, so there is no new dependency. The public profile, show and
  shared pages (`netlify/functions/lib/publicPageHtml.js`) fall back to the
  PNG too.
- **Canonical URL on the home page** (`<link rel="canonical"
  href="https://mysetlists.net/">`), set in `app/page.jsx` rather than the
  root layout, because every route inherits the layout's metadata and a
  canonical there would mark `/terms`, `/privacy` and the rest as
  duplicates of the home page. `metadataBase` was already set.

---

## [5.44.2] — 2026-10-16

Ships in iOS 3.6.3 (`MARKETING_VERSION` 3.6 → 3.6.3; 3.6.1 and 3.6.2 are
taken by #342 and by #343, now merged; the build number is left to Xcode Cloud).

### Sheets stay below the status bar while you type

- **Fixed on iOS: a sheet with the keyboard up grew under the clock and
  the Dynamic Island.** Seen on "Add shows from a tour", which opens on
  its artist search with the field focused: the title and the close X sat
  under the status bar, where the X could not be tapped. With the keyboard
  up, `ui/Modal` capped the sheet at `100dvh − keyboard − 0.5rem`, which
  left out the top safe area. The cap now subtracts `--safe-top` as well.
  It lives in one place, `maxHeightAboveKeyboard()` in
  `lib/keyboardInset.js`, and `AuthModal`, which had the same formula, uses it too.
- The keyboard-down cap is now `min(92dvh, 100dvh − safe-top − 0.5rem)`.
  It is unchanged on every current iPhone in portrait, and keeps the sheet
  out of the status bar on a viewport short enough that 8% is less than
  the top inset.
- Tested in the iOS simulator (iPhone 18 Pro) on "Add more shows" from a
  tour page, with the keyboard up and down.

---

## [5.44.1] — 2026-10-16

Ships in iOS 3.6.2 (`MARKETING_VERSION` 3.6 → 3.6.2; 3.6.1 is taken by
the open iOS 3.6.1 PR; the build number is left to Xcode Cloud).

### Swipe gestures are on

- **Swipe from the left edge to go back**, **swipe a sheet down to close
  it**, and **swipe the menu closed**, on phones in the app and the
  installed web app. In an ordinary mobile browser tab, the edge swipe is
  still left to the browser (`EDGE_SWIPE_BACK_IN_BROWSER_TAB`). The tap
  controls are unchanged.
- `TOUCH_GESTURES_ENABLED` in `lib/platform.js` was `false` from 5.36.1
  because all three gestures called an `impact()` haptic that
  `lib/capacitor.js` never exported. They threw a TypeError before
  navigating, dismissing or closing. `impact()` is now exported (light /
  medium / heavy). It does nothing off native, loads `@capacitor/haptics`
  lazily, and never rejects. Tests are in `lib/__tests__/haptics.test.js`.
- **Fixed on iOS: the edge swipe always snapped back.** Found on the
  iPhone simulator. WebKit fires `pointercancel` about 30px into any
  horizontal drag it takes as a native pan, and `useEdgeSwipeBack` treats
  a cancel as "changed my mind". `touch-action` can't prevent it, because
  WebKit reads it at touchstart and the wrapper only gets `pan-y` once the
  gesture is claimed. A non-passive `touchmove` listener now cancels the
  native pan once an edge drag is horizontal. Before the direction lock
  it does this only while the drag is at least as horizontal as vertical,
  so a scroll that starts at the edge still scrolls. `useDrawerSwipeClose`
  gets the same listener: it judged the swipe at the cancel point, so a
  slow menu swipe stopped following the finger. The sheet drag already
  sets `touch-action: none` on its handle and needed nothing.
- Tested in the iOS simulator (iPhone 18 Pro): edge swipe back (twice, on
  two screens), a vertical scroll starting at the edge, menu swipe fast
  and slow, a short menu swipe that snaps back, and sheet swipe-down.
- The three "Attempted import error: 'impact'" build warnings are gone.
- This replaces the unmerged #340, which deleted the gestures instead.

---

## [5.44.0] — 2026-10-16

Admin panel only, plus two signup-time fixes. Nothing user-facing, so no
in-app release note.

### Admin → Users, rebuilt

- **Signup date range** with native date pickers and 7 / 30 / 90 day and
  All-time presets (default: last 30 days), a match count, and filters for
  account type (All / Full / Trial) and test users (Real, the default /
  Test / All). Search by name or email is kept.
- **Columns:** name/email, signup date, account type, shows, invites
  sent, invited by, converted (with date), test-user flag. Sortable
  either way by signup date, shows, invites sent, invited by and
  converted; every filter and sort combines. The table scrolls sideways
  on a phone, with a sort picker in place of the column headers.
- **Trials** are guest sessions that never converted. A guest is not a
  Firebase account, so a trial row has no name, email or invites. A guest
  who signed up appears once, as their account, marked converted.
- **Signup dates come from Firebase Auth**, through the new admin-only,
  read-only `netlify/functions/admin-list-auth-users.js`.
  `userProfiles.createdAt` turned out to be missing on nearly every
  account made since 5.36.2 (see below), and the panel used to show a
  missing date as *today*, which put those accounts in every range. A
  date that is still unknown now shows as Unknown and is left out of
  date ranges.
- Rows, filters, sorts and totals live in `lib/adminUsers.js`, with unit
  tests in `lib/__tests__/adminUsers.test.js`.
- The "Converted only" / "Invited only" toggles are gone: sorting by
  either column does the same job, and the Conversions and Referrals tabs
  are unchanged.

### Test users

- New `userProfiles.isTestUser`. The admin marks or unmarks it per row.
- `firestore.rules`: an owner can't create a profile carrying it or
  change it; the admin may update it on any profile, as the only field in
  the write, and only to a boolean. Emulator tests added to
  `tests/rules/moderation.rules.test.js`.
- Guest trials can't be flagged: anyone can write a `guestSessions` doc,
  so no rule could protect the flag there.

### Admin → Stats

- New tab. Total Users, Total Shows, Total Songs and Songs Rated moved
  here from the top of Users. Same sums of the per-profile counters as
  before; test users are excluded unless "Include test users" is ticked.

### Admin → Roadmap removed

- The tab, its state and handlers, and `components/AdminRoadmapCard.jsx`
  are gone. The public `/roadmap` page, its data and the
  `notify-roadmap-completion` function are untouched. Feature requests
  from Feedback still create draft roadmap items; there is now no UI to
  publish them.

### Fixed: new accounts never got a createdAt

- Since 5.36.2, sign-in writes to the profile (terms acceptance, the
  server-side name sync) before `updateUserProfile()` runs, and that only
  wrote `createdAt` for a profile that didn't exist yet. The new
  `ensureProfileCreatedAt()` runs first in the auth listener and creates
  a new account's profile with Auth's creation time. Forward-only:
  existing profiles are not backfilled.

### Fixed: invites by shared link weren't recorded

- Joining from a `?ref=<uid>` link auto-friended the referrer but wrote
  no `invitedBy*` fields, so those users showed as not invited. It now
  records them, for accounts created in the last day and only when no
  inviter is already set. Forward-only.

---

## [5.43.0] — 2026-10-11

Ships in iOS 3.6 (`MARKETING_VERSION` 3.5 → 3.6; the build number is left
to Xcode Cloud).

### New: upcoming shows, with friends tagged as going

- **Add a show you're going to** from the new compact "Upcoming" list on
  My Shows. Search an artist's dates on Ticketmaster and SeatGeek and pick
  one, or type the show in yourself (artist, venue, city, date, optional
  notes). With nothing upcoming the list is one slim row, so My Shows on a
  phone still opens on your latest show. No new nav item: the old Upcoming
  page stays retired.
- **Stored apart from your history**, in `users/{uid}/upcomingShows`
  (owner-only rule in `firestore.rules`). That collection is read by no
  stat, total, song count, tour, run, year-in-review, public profile or
  server function, so upcoming shows can't count toward any of them. See
  `lib/upcomingShows.js`.
- **Detail view** at `/shows/?upcoming=<id>`: a query param on the real,
  pre-rendered `/shows` route, the same pattern as `?show=` (CLAUDE.md's
  routing section). `lib/navRoutes.js` declares it a `/shows` detail param,
  so the back control returns to the list. Shows the date, time, venue,
  notes, a ticket link, and who's going (Going / Invited).
- **Tag friends** through the existing flow: the same `showTags` documents,
  with `upcoming: true` on the show data and `upcomingShowId` on the tag.
  The tagged friend gets the existing in-app request ("tagged you as going
  to an upcoming show", button "I'm Going") and the existing tag email,
  whose copy now branches on `upcoming` (no new email type, so the tag
  preference and unsubscribe cover it). Accepting adds the show to their
  own upcoming list.
- **Edit, delete, remove a friend.** Editing updates any tag the friend
  hasn't answered yet; deleting or removing a friend marks their pending
  tag `revoked`, so it disappears from their Requests.
- **Did you go?** Once the date has passed, the show offers "Yes, add to My
  Shows": it finds the setlist on setlist.fm (artist + year search, matched
  on the date, venue as tie-break) and adds it through `addShow`, carrying
  over the tagged friends and notes. "I didn't go" deletes it.
- **Blocks.** Blocked accounts never appear in "who's going" or the tag
  picker. Blocking someone now also revokes every pending tag you sent
  them (past or upcoming) and takes them off your upcoming shows. Pending
  tags *from* someone you've blocked are now hidden (they weren't before).
- The Ticketmaster/SeatGeek fetch-and-cache moved unchanged from
  `components/UpcomingShows.jsx` to `lib/ticketEvents.js` so both features
  share it.

### Fixed: a show you just added can be opened straight away

- Every single add (search result, manual form, ticket scan, bucket list)
  now shows an "Added … — View show" toast that opens the normal show
  detail view. The id is the Firestore doc id, minted on the device, so it
  works immediately with no reload.
- Search results already in your library say **View show** instead of a
  disabled "Added" label.
- "Add Manually" on Search now takes you to My Shows, where the form opens.
  Before, it opened the form on a page you weren't looking at.
- Tagging friends from the manual add form recorded nothing on the new
  show (it saved to `users/{uid}/shows/undefined`) and could drop the new
  show from the list until a reload. Both fixed.
- Closing a show goes back to where you opened it from (Search, a toast,
  My Shows), on desktop as it already did on phones.

### Feedback is back in the sidebar

- In the bottom group with How to Use and Release Notes. The sidebar is
  also the phone and iOS menu, so this covers every platform. It left in
  the August nav trim (`1dfb4c1`).
- Guests see a "Sign in to send feedback" card instead of a Submit button
  that did nothing.

### Removed: Ask AI on Profile → Favorite Artists

- Removed the "Ask AI" button, `components/ArtistAIChat.jsx` and
  `netlify/functions/ask-artist-ai.js`. The Favorite Artists list, its
  Tour Info button and the heart stay. Ticket-stub scanning
  (`analyze-tickets.js`) has its own Anthropic call and is untouched, as is
  `ANTHROPIC_API_KEY`.
- No Firestore data was involved: the chat's daily limit lived in each
  browser's `localStorage` (`artist_ai_daily`), which is now simply unused.

---

## [5.42.0] — 2026-10-03

### New: search without an artist, and add every result at once

- **The artist is optional on Search → Search by Show.** A venue or a
  city, with or without a year, is a search of its own: "Madison Square
  Garden" + 2024 lists every show there that year, across artists.
  `netlify/functions/search-setlists.js` now accepts a venue or city
  without an artist. A year on its own is still refused (400) because
  that's every show on setlist.fm for twelve months. The form's button
  stays disabled until there's an artist, venue or city, and reads
  "Search Shows" when there's no artist. Enter in any field now runs the
  search. Before, Year and Venue did nothing until an artist was picked.
- **Add all.** Search results with more than one show get an "Add all N"
  button (signed-in accounts only; guest shows are added one at a time).
  It fetches every page of the search one at a time, 600 ms apart, to
  stay inside setlist.fm's rate limit. The cap is 10 pages / 200 shows,
  and it says so when a search has more. It then opens a review grouped
  by venue: setlist.fm matches venue names loosely, so "Madison Square
  Garden" also brings back the Hulu Theater at Madison Square Garden, and
  each venue can be unticked. Shows already in the account are excluded
  and counted. Confirming writes through `addShowsFromTour`, the same
  throttled, de-duplicating bulk add the tour browser uses, so the shows
  are identical to ones added one at a time.
- Paging and Add all use the query that produced the results on screen,
  not whatever the form says after it was edited.
- Shared helpers in `lib/setlistSearch.js` (`hasSearchTarget`,
  `setlistToShowData` — now also used by the single Add Show button,
  `fetchAllSetlistPages`, `groupShowsByVenue`), with unit tests in
  `lib/__tests__/setlistSearch.test.js`. Integration tests cover a
  venue + year search with no artist and the year-only 400.

---

## [5.41.0] — 2026-10-01

### Added: one show filter on My Shows, Stats, Tours and Festivals

- The My Shows filter (text search on artist or venue, Year, single date)
  is now one component, `components/shows/ShowFilters.jsx`. It includes the
  collapsing "Filters" toggle with a count badge on phones. The matching
  logic moved out of `AppContext`'s `sortedFilteredShows` into
  `lib/showFilters.js` unchanged, and that memo now calls it, so My Shows
  filters exactly as before. Page-specific controls sit in the component's
  two slots: `actions` and `children`.
- **Stats** (overview): the breakdown tabs, the period tiles and the
  heatmap are all computed from the filtered shows. `getSongStats`,
  `getArtistStats`, `getVenueStats` and `getTopRatedShows` take an optional
  show list. `useStatsPeriod` takes an optional source list, and falls back
  to the newest remaining year if the selected one is filtered out.
  - The separate Songs-tab Artist/Venue/Year filter in `StatsView` is
    replaced by the shared one. A show opened from Stats still sees the
    whole library (`allShows`) for its play counts and runs.
- **Tours**: the list is rebuilt from the filtered shows, so a filter
  narrows both which tours show and their stop counts. The tour page
  itself always uses the full index.
  - The shared filter replaces the Tours search and Year select. The
    tour-only Artist select, Favorites and Sort stay in the slots.
  - Search now matches artist or venue, as on My Shows, not tour name.
- **Festivals**: with a filter on, only festivals with a matching show are
  listed, and each count is the matching shows.
- Every option applies on every page, so none are hidden.

### Changed: a song played twice in one show counts once

- "Times seen" is now the number of distinct shows a song was played at.
  A sandwich (song > other song > song) or a reprise counts once. The rule
  lives in `lib/songCounts.js` and is used by:
  - Stats → Songs (`buildSongStats`)
  - the song index (`timesSeen`, and gaps now measured between shows, so a
    sandwich no longer produces a −1 longest gap)
  - the show page's "Seen N×" pills
  - the artist page's "Songs I've Seen"
  - Year in Review's most-seen song
- The setlist editor and the song history modal already counted per show.
  Stored setlists are untouched, and both occurrences still render in the
  setlist and in a song's performance list.

### Fixed

- **archive.org link uses YYYY-MM-DD.** `getStreamingPlatforms` normalizes
  the show date with `toIsoDate` before building any link. Ticket-scanner
  shows store setlist.fm's DD-MM-YYYY. The same fix covers the Relisten and
  PlayDead links, which had the same bug.
- **Public profile links.** `/u/{handle}` pages are Netlify functions, not
  app routes, so the Activity feed's relative `/u/…` links were dead in the
  iOS app. They are now absolute and open via the Capacitor Browser plugin
  (`lib/publicProfile.js`). Profile gains Open and Copy link buttons for
  your own public page. `public-profile.js` and `public-show.js` now
  format and sort DD-MM-YYYY dates correctly (`isoDate` /
  `formatShowDate` in `netlify/functions/lib/publicPageHtml.js`).
- **Password reset copy.** The "check your email" screen no longer says
  whether an address has an account, and the unreachable "No account found
  with this email" error is gone. Firebase email-enumeration protection is
  on for the project.

### Removed

- **"Select shows" on My Shows**, and everything that only it used:
  - selection state and the bulk action bar
  - `ArtistShowsRow`'s checkbox mode
  - `TagFriendsModal`'s bulk mode
  - `bulkTagFriendsAtShows` and the `skipEmail` option on
    `tagFriendsAtShow`
  - the `bulkShowTagNotification` email template

  Festival bulk-select is unchanged.
- **The landing page footer's "Product" column** (Browse shows, Artists,
  Venues, Stats). The pages themselves and the signed-in navigation are
  unchanged.

### Changed: landing copy and logo size

- "Built for the fan who calls the opener."
- The "Auto-import your shows" description and Step 01 both read "Scan a
  ticket, upload a photo of past ticket purchases, or search for a show".
- The Pick + wordmark lockup is 10% larger on the mobile header, the
  sidebar and the landing nav. The sizes live in one place,
  `BRAND_LOCKUP` in `components/brand/Wordmark.jsx`.

---

## [5.40.0] — 2026-09-27

### Changed: My Shows fits a show above the fold on phones

- **The first show card is now fully visible on load on a phone.** At
  390×844 its bottom edge moved from ~1035px to ~587px on the web (~634px
  in the iOS app with safe areas, against 810px of usable height), and it
  also fits on a 375×667 iPhone SE. Everything below is phone-only (below
  `md:`) — the desktop layout is pixel-identical at 768px and 1280px.
  - Tighter spacing in the page header (new `compact` prop on
    `PageHeader`), and the two action buttons now share one row.
  - **Smaller stats**: Shows / Artists / Venues / Avg Rating are one
    four-across row with an 18px figure (was a 2×2 grid at 22px), via a new
    `compact` prop on `StatFigure`. Desktop keeps the original sizes.
  - **Filters collapse**: the search/year/date/sort/saved-search card sits
    behind a "Filters" toggle, collapsed by default on phones. A count
    badge shows how many filters are applied, and they keep applying while
    the panel is closed. The toggle is a `button` with `aria-expanded` /
    `aria-controls`. Always open on desktop, as before.
- **The "Invite Friends" button is gone from My Shows.** Inviting is still
  on Profile and at `/invite`.

### Changed: Festivals moved up in the menu

- The sidebar and the mobile menu (one list, `components/layout/Sidebar.jsx`)
  now read Tours → Festivals → Wishlist → Bucket List.

### Removed: Upcoming

- **The Upcoming page and its nav entry are gone.** `/upcoming` now
  redirects to My Shows: a 301 in `netlify.toml` on the web, and a
  client-side redirect in `app/upcoming/page.jsx` for the iOS app, which
  never sees Netlify's rules. Also removed: `components/UpcomingShowsView.jsx`,
  the unused `components/upcoming/UpcomingItem.jsx`, the
  `upcomingShowsBadgeCount` state in `AppContext`, the How to Use section,
  and the Upcoming row in the landing page's app mock-up.
- **Kept, because other features use them:** the per-artist Upcoming Shows
  panel (`components/UpcomingShows.jsx`, in My Shows' expanded By artist
  rows and in `SetlistEditor`, used by Shows Together and Admin), the `ticketmaster-events` / `seatgeek-events` functions,
  the `ticketCache` collection and its rules, and `TICKET_CACHE_TTL` /
  `mergeTicketEvents` / `formatTicketDate`. No Firestore data was touched.

---

## [5.39.0] — 2026-09-26

### New: Saved searches, on My Shows

- **A search you save in Advanced Search now shows up on My Shows too**, as
  a toggle button next to the Sort row (Sort: Artist / Rating · Saved: your
  search names). Tapping one filters the list right there using that
  search's full criteria (artist, venue, date range, tour, festival,
  rating, friend, notes, setlist song) — not just the simple text/year
  filter the page already had — and tapping it again turns it back off.
  Previously a saved search only did anything from the Advanced Search
  page itself.
- Applying a saved search clears the simple search/year/date filter (and
  vice versa) — they're two different filtering systems under the hood
  (`lib/advancedSearch.js` vs. the context's plain text match), so mixing
  them silently would produce results neither system actually asked for.
  The "By artist" table view and the Timeline/By-artist tab switcher are
  hidden while a saved search is active, the same way Advanced Search's
  own results are a single list rather than tabs.
- "Clear" now also turns off an active saved search, and "Select shows" /
  "Select All" now selects what's actually on screen rather than
  whatever the plain filter would have shown underneath it.

---

## [5.38.2] — 2026-09-26

### Changed: Tagline

- **"Your Show History" is now "Track All Your Shows."** Updated everywhere
  it appeared as the standalone tagline: the sidebar/drawer lockup under the
  wordmark, `public/logo.svg` (embedded live in every transactional and
  announcement email via `netlify/functions/lib/emailLayout.js`'s
  `LOGO_URL`), the PWA manifest's app name, and the page `<title>`/Open
  Graph/Twitter metadata in `app/layout.jsx`. Left alone: body copy that
  happens to use the words "show history" in a sentence rather than as the
  tagline (the landing page, How to Use), and the historical changelog
  entry recording when the browser tab title was first set to the old
  wording — that's a record of the past, not a live string.
- **"track every show you've ever been to" is now "track all your
  shows"** in the transactional-email footer. Fixed in the one shared
  place (`emailLayout.js`'s `wrapEmail()`, used by the unsubscribe page,
  the admin announcement sender, and others) plus two functions that build
  their own email HTML independently rather than going through it
  (`venue-bucket-list-notifications.js`, `anniversary-notifications.js`).

---

## [5.38.1] — 2026-09-26

### Changed: Back to the green color scheme

- **The brand color is green again, not gold.** At some point the app's
  accent color was recolored gold while the underlying tokens stayed named
  `--green-primary` / `--green-light` / `--green-subtle` — a rename that
  only ever touched the values, never the names. That's restored here,
  using the exact green (`#10b981` / `#10d98a`, Tailwind's emerald) still
  sitting untouched in `public/app-icon-1024.svg`, which had been orphaned
  since the gold rebrand and never actually shipped anywhere.
- Every place that read `--green-primary`/`--green-light`/`--green-subtle`
  (buttons, links, badges, borders, focus rings, the landing page's own
  duplicate token set in `components/LandingPage.css`) picks this up
  automatically. A handful of spots had hardcoded the gold independently of
  the tokens — mainly button hover/shadow states
  (`components/ui/Button.jsx`, `Sidebar.jsx`'s "Create account" CTA,
  `TicketScanner.jsx`, `ArtistPicker.jsx`) and the unsubscribe-page email
  template (`netlify/functions/unsubscribe.js`, which now matches the
  green `lib/emailTemplates.js` had been using the whole time and never
  needed touching) — those are fixed individually.
- The logo (favicon, `public/logo.svg`, the sidebar/header `<Pick>` mark)
  is recolored to match — same shape, same everywhere-else usage, just
  green instead of gold.
- The app icon and PWA icons (`public/icon-192.png`, `icon-512.png`, and
  the iOS `App Icon.png`) are regenerated in the same green, matching the
  live logo's teardrop shape — the compiled icon had actually drifted to a
  different silhouette entirely along the way, not just a different color.
- Not touched: the separate amber accent (`--amber`, used for "setlists"
  in the wordmark, debut badges, etc.) — that was never part of the green
  rename and stays as its own thing. `public/og-image.svg` (the social
  share preview) already carries its own green, from a still-earlier design
  generation with a different logomark and a slightly different shade —
  left alone since it was never gold to begin with, flagged here as a
  known minor inconsistency rather than silently fixed.

---

## [5.37.0] — 2026-09-24

### Removed: Bust-out badges

- **The "bust-out" flame badges are gone** — the show detail page, the song
  page, and the per-user sensitivity setting in Profile. The badge's gap
  count came from setlist.fm's ~200-most-recent-shows window per artist,
  which for any band with a real touring history is a small, silently
  shrinking slice of their catalog: a song that hasn't surfaced in that
  window looks identical to a song that was never played, so the badge
  either said nothing about a genuine bust-out or asserted an exact "N shows
  since last played" figure the window couldn't actually prove. On top of
  that, the show page and the song page computed it two different ways — one
  against the *band's* show count, the other against the *user's own* — so
  the same song could show as a bust-out on one page and not the other, both
  under the identical badge. Rather than patch a feature whose underlying
  data can't support what the badge claims, it's removed outright:
  `lib/bustOuts.js`, `hooks/useBustOutAnalysis.js`,
  `hooks/useBustOutSensitivity.js`, `components/profile/BustOutSettings.jsx`,
  and the setlist-import-time `bustout`/`bustoutNote` tagging in
  `admin-populate-setlist.js`. `get-artist-song-stats.js` stays — it's shared
  with the Tour Info modal's Songs tab and Wishlist — but no longer computes
  or returns the per-show `showDates` list that existed solely to feed this.

### Fixed: "All shows at this venue"

- **It's now a real, dedicated page** — a "Your shows at [Venue]" heading
  with a count, the same venue info dropdown you clicked in from, and your
  shows at that venue rendered as the standard show card, reused unchanged
  from My Shows. Previously the link was a plain anchor tag (a full page
  reload, not an in-app navigation) that dumped you back on the ordinary My
  Shows list with the venue name typed into the free-text search box — no
  dropdown, no heading, no count, and matched by a loose substring check
  instead of the venue-key matching the rest of the app already uses, so a
  differently-spelled or CSV-imported venue could silently fail to match.
  Reachable directly at `/shows/?venueKey=<key>`, survives a reload, and has
  its own back control on both the mobile header and desktop.

### Fixed: My Shows nav didn't clear the venue/artist filter

- **Tapping "My Shows" from a filtered view (via Top Venues, Top Artists, or
  the venue page above) now actually returns to the full, unfiltered list.**
  The filter lived in shared app state that a navigation to the bare list
  never told to reset — the code that seeds the filter from a `?venue=` /
  `?artist=` / `?year=` link only ever *set* it, with no corresponding
  "nothing in the URL, so clear it" branch. That's now symmetric: landing on
  `/` or `/shows/` with none of those params present clears the search term,
  year, date and the "filtered to X" breadcrumb in one place. The existing
  filtered entry points (Top Venues, Top Artists, tour/run/festival venue
  and artist links) are unchanged.

### Also fixed in passing

- `lib/navRoutes.js` was missing a `/shows/:id` entry, which is what its own
  test (`navRoutes.test.js`) was failing on — a pre-existing gap unrelated to
  the work above, fixed because it was blocking `npm run test:unit` from
  running past that file. The app itself never links to `/shows/<id>`
  (everything goes through `showHref()`'s `?show=` pattern, since a static
  export can't serve a dynamic route with a runtime id), but a raw
  `/shows/<id>` URL can still reach the client router directly on native,
  where there's no Netlify redirect to rewrite it first.

### Known, not fixed here

- `search-setlists.js` and `get-artist-song-stats.js` both fall back to a
  hardcoded setlist.fm API key when `SETLISTFM_API_KEY` isn't set. Pre-
  existing, out of scope for this change.

---

## [5.36.5] — 2026-09-20

The TestFlight build cut from this release is the first to carry 5.36.3,
5.36.4 and the navigation fixes below. The last upload, 3.1 (32), shipped
5.36.2, so everything in those three releases reaches the app for the first
time here.

### Removed: The Cookie Banner

- **The web no longer shows a cookie consent banner.** 5.36.1 hid it on the
  native build on the grounds that a binary shipping its own content sets
  nothing for the notice to govern; the website kept it. It is now gone from
  both. Sign-in state lives in IndexedDB and `localStorage` rather than in
  tracking cookies, so there was no non-essential storage left for the banner
  to ask about.
- `/cookies` stays where it is and the footer still links to it. Removing the
  prompt is not the same as removing the policy.
- The e2e helpers that existed only to click the banner out of the way are
  gone with it. `dismissCookieBanner` was load-bearing for any test touching
  the bottom of the sidebar, which the banner used to cover.

### Fixed

- Show navigation from My Shows, My Profile, comments, stats and search, which
  5.36.4 left either reloading the list or landing on a blank detail page.
- Profile action buttons no longer wrap out of alignment on a phone.
- The show detail page waits for Firestore instead of flashing "Show not
  found" on a direct link.
- Firestore offline persistence is enabled, so edits made on a flaky
  connection survive until they can sync — the cause of the changes lost in
  the app but not on the web.

---

## [5.36.2] — 2026-09-17

App Review rejected 3.1 (31) under Guideline 1.2 (Safety: User-Generated
Content) on 2026-09-17. Apple named five requirements; the app met one and a
half of them. This release is the other three and a half, plus the camera
permission bug.

### Added: Terms You Actually Agree To

- **Nobody had ever agreed to the Terms.** They existed at `/terms`, said the
  right things, and were reachable while signed out — and none of that is an
  agreement, which is what Guideline 1.2 asks for. An unchecked checkbox now
  sits above the sign-in options with a plain-language summary of the rules,
  and Sign in with Apple, Sign in with Google and the email form are all
  disabled until it is ticked. The flag lives on `AuthModal`, not on either
  form, so one gate covers all three providers and switching between Sign in
  and Sign up does not silently drop a consent already given.
- **Existing accounts are gated too**, at their next launch. "Agree before
  logging in" is not a requirement that can be satisfied for new registrations
  only. The gate is an early `return` ahead of the app shell rather than an
  overlay, so there is no live screen underneath to swipe or scroll past.
- Acceptance is parked in `localStorage` and flushed to the user's profile once
  sign-in completes — at the moment the box is ticked there is no account to
  write to, which is exactly what "before registering" means.
- Guest mode is deliberately not gated: every surface that shows another user's
  content already short-circuits on `guestMode`, so there is nothing for the
  terms to govern.

### Added: A Profile You Can Open, With Block On It

- **The app had no screen for another user's profile.** Blocking was reachable
  from the friends grid and from a checkbox inside the report sheet — so
  blocking someone who had commented on a show required already being their
  friend. Section 4 of the Terms already told users they could block "from
  their profile", which was not true.
- Tapping any name — on a comment, a photo, a meetup message, an activity row —
  now opens that person's profile with **Block** and **Report** on it.

### Added: Blocking Tells Us

- Guideline 1.2 asks that blocking notify the developer, not only that it hide
  content. It was silent. A block now files a record in the moderation queue
  and emails us, with a count of how many separate users have blocked that
  account — a pattern no single report shows.
- Blocking also clears what was still in flight between the two: a friend
  request either way, and any show tag one had put on the other. Unfriending
  alone left those behind, and each is a way back in.

### Changed: Ejection Now Ejects

- The ban action set a flag and stopped, and the confirmation dialog said so
  out loud: "They keep their account and their existing posts, but cannot post
  again." Apple's wording is "ejecting the user". It now also disables the
  Firebase Auth account, revokes its refresh tokens — without which a session
  already open elsewhere keeps working for up to an hour — and sweeps every
  comment, message and photo that account posted into an admin-only
  quarantine. Moved, not deleted: mass-deleting a history on one report is not
  reversible.
- An ejected account now sees an explanation and a support address rather than
  an app where every action fails with a permission error.

### Added: The 24-Hour Commitment Has Something Keeping It

- A scheduled job re-sends the list of anything still open after 12 hours —
  half the window, because a reminder at the deadline is a post-mortem. It does
  not escalate or auto-action: an automated moderation decision taken because
  nobody looked is exactly the kind that should never be automatic.

### Changed: The Filter Is Now A Gate

- Display names, public handles and meetup descriptions were filtered in the
  browser and then written straight to Firestore, which the rules permitted. A
  filter a client can skip is advice, not a gate. All three now go through the
  server, and the rules refuse a direct client write to every one of them.
- **The signup form never filtered the display name at all** — only the profile
  editor did. The fastest route to a slur on every comment and friend card in
  the app was to sign up with one.
- The name Apple hands back on first sign-in is filtered too. Apple's sheet
  lets the user edit it, so it is user-supplied text, not something the
  provider vouches for.

### Fixed: "Spicy" Was A Slur

- `spic` is on the wordlist and the suffix allowance turned "spices" and
  "spicy" into matches — in an app whose users are jam band fans, for whom
  "spicy" is everyday vocabulary for a good jam. This was live, and rejecting
  real comments.
- Compound insults sailed through in the other direction: "fuck" was blocked
  and "fuckwit" was not, likewise "shithead", "cuntface", "shithole". The
  suffix list only allowed inflections.

### Fixed: Nobody Could Ever Claim A Handle

- `handles/{handleLower}` had no rule in `firestore.rules`, and Firestore
  denies every path without one — so the client transaction behind "claim your
  handle" was rejected on every attempt since the feature shipped. Moving the
  uniqueness check to the server repairs it.

### Fixed: The Camera Prompt That Never Appeared

- The ticket scanner asked for camera and photo-library access at the same
  time, with a comment claiming that was the fix. It was the cause:
  `@capacitor/camera` fires both iOS requests concurrently from two threads,
  iOS shows one system alert per window, and the camera alert was the one
  dropped. The scanner then failed against a permission the user was never
  asked for.
- Permissions are now requested one at a time, for the source the user actually
  chose, at the moment they choose it. A refused permission offers a route into
  Settings instead of "please try again", which could never have worked — iOS
  will not show the prompt a second time.
- All three permission descriptions rewritten to say what is accessed and why.

---

## [5.36.1] — 2026-09-14

### Changed: Three Surfaces The App Store Binary Should Not Carry

- **The Buy Me a Coffee link no longer renders in the native app.** Guideline 2.1(b) reads a link out to a tip jar as a business model that was never reviewed, and it is the most likely reason the question was asked. It is gated on `isNativePlatform()`, not deleted — mysetlists.net and the installed PWA still show it, because neither is the binary under review. Both call sites render client-side only, so neither reaches the exported HTML and neither can flash before it is removed. There is no `/support` route to close off; the link existed only as two anchors.
- **The cookie notice no longer renders in the native app.** The content it would govern is bundled in the binary and the app sets no advertising or tracking cookies, so on device the notice described something that was not happening. The website still shows it exactly as before.
- **The app stopped naming Spotify and Apple Music.** `PLAYLIST_CREATION_ENABLED` has been `false` since 5.32.0 (#297), but the copy never moved with it: the signed-out landing page — the first screen a reviewer sees — carried a "One-click Spotify playlists" feature card, two data-source badges and two more mentions in body copy, all for a feature that cannot be reached. The copy now hangs off the same flag that gates the feature, so it goes and returns in step with it rather than drifting again.

### Fixed: A Link That Came Back Through The Back Door

- `EntityInfoPanel` labelled a link "Spotify" when the URL looked like one, and those links arrive from MusicBrainz at runtime under the generic type `streaming`. Dropping the label alone would have left the link on the page under a different name. The destinations are filtered out instead, so the panel is quiet about it rather than coy.
- `/spotify-callback` rendered "Connecting to Spotify…" to anyone who typed it, long after the OAuth flow that redirects there stopped running. With the flag off it redirects home.
- The invite email offered to "import shows from Spotify listening history" — a feature that was never built.

### Fixed: Every Modal In The App Threw On Open

- `components/ui/Modal.jsx` lost its `useSheetDrag()` call in 5.36.0 while the four values it returns — `sheetRef`, `backdropRef`, `scrollRef` and `dragHandleProps` — stayed in the markup. They became free variables, so **opening any Modal threw a `ReferenceError` before it painted**: the delete-account confirmation in `profile/ProfileView.js`, the block-user and bulk-action confirmations in `FriendsView.jsx`, and the photo directory. `if (!open) return null` meant a closed Modal rendered fine, which is why it survived a release — the crash needed someone to actually open one.
- Nothing caught it. There is no ESLint config in the repo, so `no-undef` never ran, and a free variable is not a build error. The bundle proves it: at the grabber `<div>`, the broken build emits `{...dragHandleProps,` verbatim while the fixed build emits `{...j,`. A minifier renames locals and cannot rename frees, so a name surviving intact there is a global lookup — and spreading an undeclared identifier throws.

### Changed: The Three Swipe Gestures Are Off

- Edge-swipe-back, sheet swipe-down and drawer swipe-close are disabled behind one constant, `TOUCH_GESTURES_ENABLED` in `lib/platform.js`. None of the three had run on a device, and each fires a haptic through `impact`, **which `lib/capacitor.js` has never exported** — so all three threw a `TypeError` partway through their commit handler, before the navigate, the dismiss or the close that followed. A gesture that strands an overlay on the deletion or moderation flow is the one failure this build cannot carry.
- Each gesture was already built with its own switch, so this is three guards and no restructuring. Every caller passes `enabled: isMobileViewport`, so the master switch is ANDed inside `useSheetDrag` and `useDrawerSwipeClose` rather than changed as a default, which would have had no effect.
- **Nothing else from the navigation work is affected** — the back control on every screen, the safe-area insets, 16px inputs and 44pt targets all stay. Each gesture was an enhancement over a control that still works by tap: `Modal` still closes by Escape, by its backdrop and by its close button, and the drawer by its own control. The release notes no longer promise a swipe the build does not do.
- To re-enable: export a real `impact`, flip the constant, and do the device pass.

### Note

- Nothing was deleted to achieve any of this. The token functions, the `spotify.com` entry in the moderation link allowlist and the reserved `spotify-callback` handle are all untouched; the allowlist in particular is what keeps a user's comment containing a Spotify link from being flagged as spam. Historical release notes are filtered at render, not edited — flipping the flag back on restores every entry word for word.

---

## [5.36.0] — 2026-09-13

### Added: Navigation Built For A Phone

- The navigation was designed for the web and shipped to a handset. On device there was no back gesture at all, and **nineteen routes had no back affordance of any kind** — `/activity`, `/friends`, `/notifications`, `/wishlist`, `/bucket-list`, `/setlist-photos`, `/scan-import`, `/meetups`, `/community`, `/advanced-search`, `/roadmap`, `/feedback`, `/how-to-use`, the four `/stats` sub-pages and more. In a browser the back button covered for that. In the Capacitor shell there is no browser chrome, so the only way off those screens was to open the drawer and pick somewhere else.
- **Swipe from the left edge to go back.** The content follows the finger, an iOS-style parallax shim trails behind it, and reversing mid-drag cancels. Committing fires a light haptic on native.
- **Swipe down to dismiss a bottom sheet**, and swipe left to close the nav drawer.
- **Every screen now has a header with a back control**, labelled with the parent screen's name where it fits. One component (`components/layout/MobileHeader.jsx`), mounted once, deriving what to show from the route — which is why nineteen screens gained a back control without being edited one at a time.
- Desktop and tablet are untouched. Verified rather than assumed: the six main routes were captured from `main` and from this branch at 1440×900 and compared at `maxDiffPixels: 0`. Pixel-identical.

### Added: A Gesture That Knows What Is On Screen

- **We deliberately did not enable `webView.allowsBackForwardNavigationGestures`.** It is the five-line version and it is the wrong one. It walks WKWebView history rather than app state, so its interactive preview animates a snapshot of the previous route — which, for a client-rendered static export, is stale or blank. iOS 17.5+ lands the gesture on the first history entry rather than the previous one. And fatally, it has no idea a modal is open: swiping with a sheet up navigates the page underneath and strands the sheet. Nothing in `ios/` sets it, and nothing should.
- Instead the gesture reads app state, through a new **dismiss stack** (`context/DismissStackContext.jsx`). Every overlay registers while it is open — one registration inside `components/ui/Modal.jsx` covers its fifteen call sites, and each of the fourteen ad-hoc `fixed inset-0` overlays registers for itself. On release the gesture closes the topmost overlay if there is one, and only then navigates.
- **"Can we go back?" does not come from `window.history.length`**, which in a Capacitor SPA is never zero and counts entries that are not ours — it would report "yes" on a cold deep link where going back leaves the app. The provider keeps its own stack of visited paths instead. It counts query-string navigations too, because `/songs?song=x` renders a song rather than the song list and `usePathname` cannot see the difference.
- **The five tab-bar roots plus `/` are floors.** You can never go back out of one; the gesture rubber-bands instead. There are no dead-end swipes off the app.
- On a cold deep link with no in-app history, the back control routes to a parent **derived statically from the route** (`lib/navRoutes.js`) rather than calling `router.back()` into nothing. `/venues/[venueKey]` was doing exactly that.
- The recognizer aborts inside a text field, inside `[data-no-swipe]`, inside a genuinely horizontally-scrollable ancestor, and whenever the keyboard is up. The scroller check tests `scrollWidth > clientWidth` as well as `overflow-x`, because several of this app's chip strips declare `overflow-x: auto` and fit anyway on a wide phone.
- `touch-action: pan-y` is applied only while a drag is claimed, never as a standing rule on the content wrapper. `touch-action` is intersected down the ancestor chain and a descendant cannot opt back in, so a permanent `pan-y` there would have disabled horizontal panning for the `Tabs` strip and every other scroller in the app.

### Added: Safe-Area Tokens, And One Inset That Was Counted Twice

- `env(safe-area-inset-*)` is now defined once in `app/globals.css` and consumed through the Tailwind spacing scale (`pt-safe-top`, `pb-safe-bottom`, `pt-header`), rather than being spelled out in each component.
- **The top inset was being applied twice.** `body` padded down by `env(safe-area-inset-top)`, and the content column then offset by `inset + 56px` on top of that — leaving roughly one notch of dead space under the header on a Dynamic Island device. `body` no longer pads the vertical insets; the header and the content column own them. The horizontal insets stay on `body`, because in landscape the notch genuinely eats into the content column.
- `100vh` and `h-screen` are `100dvh`/`h-dscreen` where the intent was "fills the visible viewport" — the sheet height calc in `ui/Modal.jsx` and the drawer in `Sidebar.jsx`. Not a blind find-and-replace: the eleven `min-h-screen` uses genuinely mean "at least a screen tall" and are unchanged.

### Fixed: A Delete Button You Could Not Reach On A Phone

- The per-show delete in `components/StatsView.jsx` was `opacity-0 group-hover:opacity-100`. On a touchscreen there is no hover, so it was invisible and unreachable — the control simply did not exist on a phone. It is visible by default below `md:` now, and stays hover-revealed on desktop where a pointer exists.

### Fixed: Focusing Any Input Zoomed The Whole Page

- `ui/Input`, `ui/Textarea` and `ui/Select` all set `text-[15px]`. Safari zooms the page whenever a focused field's font size is under 16px, so **every form in the app** — search, auth, ratings, notes, the setlist editor — jolted the layout on focus. They are 16px below `md:` and keep 15px from `md:` up, where the rule does not apply.
- `inputMode`, `enterKeyHint`, `autoComplete` and `autoCapitalize` appeared **zero times in the codebase**. An email field got the same alphabetic keyboard and the same capitalised first letter as a comment box. They are derived from the input's `type` in `ui/Input.jsx` — one table, ~60 call sites, each overridable — and set explicitly on the `/search` fields, which submit on Enter without being `type="search"`.

### Fixed: Controls Under 44pt

- `ui/Button` `sm` was ~32px tall and `md` ~42px; `ui/Tag` — the `/stats` period selector and every filter chip — was ~26px. All meet 44pt below `md:` via `min-h-touch`, with the padding, and therefore the desktop height, untouched. `Tag`'s remove button was a 16px target nested inside another one and now has a 44pt hit area without its 12px glyph changing size.
- Also raised: the setlist chip buttons in `ShowDetailView` (~30px, and 6px apart, under the 8pt minimum), the `SearchView` text buttons (~16px), the `/stats/songs` sort headers, the `ArtistAIChat` header controls, and the sort/clear controls that had no vertical padding at all.
- Tap delay and the iOS grey tap flash are gone globally, and interactive elements have a pressed state — on touch, press feedback is the only confirmation a tap registered.

### Fixed: The Empty Library Scrolled Sideways On A Phone

- The `animate-ping` halo on the "Search for a Show" button in the `/shows` empty state scales to 2× its element. The button is near full-width when that row stacks, so the ring's bounding box ran past a 390px viewport and gave the page a horizontal scroll. Kept from `sm:` up, where the button is narrow enough for the halo to fit.

### Changed: One Definition Of "This Is A Phone", And One Of The Keyboard Height

- There was no JS notion of a small screen at all — no `useIsMobile`, no `matchMedia`, no UA sniffing. Everything was Tailwind's `md:`. The gesture layer needs a JS answer, and two sources of truth that can drift is how a header ends up thinking it is on mobile while a gesture thinks it is not. `hooks/useIsMobile.js` is the one definition, derived from the same 768px `md:` uses.
- **`--keyboard-height` was written and never read.** `lib/capacitor.js` maintained it from the Capacitor Keyboard plugin and nothing in the app consumed it, while `ui/Modal.jsx` kept a second, unrelated `visualViewport` implementation that was the only one that actually worked — and only inside that one component. Both now live in `lib/keyboardInset.js`: the plugin on native, `visualViewport` on web, one custom property and one subscriber list.
- Standalone-PWA detection (`display-mode: standalone`) did not exist anywhere. It does now, and an installed PWA gets the full gesture set: there is no browser chrome, so the user has no back affordance of their own either.
- `@capacitor/haptics` had been a dependency since the iOS target was set up and was never called. It is now, once per committed gesture — never per frame, never on cancel.

### Note: Edge-Swipe-Back Is Off In A Mobile Browser Tab

- Native and installed-PWA get the left-edge gesture. An ordinary mobile browser tab does not, because iOS Safari and Chrome both own the left edge and a JS gesture competing with the browser's own back gesture is a fight the user always loses. Everything else — swipe-down sheets, drawer swipe-to-close, the headers, the safe-area and touch-target work — is on everywhere.
- It is one constant, `EDGE_SWIPE_BACK_IN_BROWSER_TAB` in `lib/platform.js`, so it is a one-line change if device testing says otherwise.

### Note: The Tab Bar Is Still Not Mounted

- `components/layout/MobileTabBar.jsx` has existed for some time and **nothing imports it**. The app has never shipped a bottom tab bar; the live shell is the inline `AppShell` in `app/AppProviderWrapper.jsx`, which renders the header and the drawer and no tab bar.
- Left dormant on purpose. Mounting it changes the app's information architecture, which is a product decision rather than part of a navigation fix. Its five routes are still treated as navigation floors, so the hierarchy it describes is real even though the bar is not rendered. Its safe-area and touch-target handling is now correct for whenever it is mounted, but page-level padding to keep content clear of it would still have to be added at that point.
- `components/layout/AppShell.jsx` is unused too, and is the only remaining importer of the stale `components/MobileHeader.jsx` duplicate. Both are labelled rather than deleted; removing them is unrelated to this work.

### Note: One Desktop Pixel Difference, And The Bug Behind It

- Desktop was verified rather than assumed: six routes captured from `main` and from this branch at 1440x920 and compared at `maxDiffPixels: 0`. Four are pixel-identical. **Two — `/stats/songs` and `/how-to-use` — differ by ~380 pixels in a 20x26 box**, which is the sidebar's 32px logo.
- The cause is a pre-existing bug rather than a layout change. `components/brand/Pick.jsx` hard-codes its gradient id, so two `<Pick>`s on one page both declare `mys-pick-g` and every reference resolves to whichever is first in document order. The gradient is `gradientUnits="userSpaceOnUse"`, so a 32px Pick borrowing a 24px Pick's gradient renders a subtly different fill — and that is what happened on **every** screen, because the old mobile header rendered a 24px Pick above the sidebar's 32px one.
- The new header shows a screen title instead of the wordmark on pushed routes, so on those the sidebar is now alone and uses its own, correctly-scaled gradient. **The new rendering is the correct one.** Tab roots still render both and are unchanged.
- Fixing the id properly (a per-instance id via React's `useId`) would alter the logo's rendering slightly on every route, desktop included, so it is deliberately not bundled into a navigation change. It is noted in the component.

### Note: What Is Tested, And What Needs A Device

- Playwright cannot drive a native-feeling pointer gesture, so the decidable half — both commit thresholds, the direction lock, every abort condition — is a pure function in `lib/swipeGesture.js` with 31 unit tests, and the route table has 21 more. `hooks/useEdgeSwipeBack.js` is then only plumbing.
- 16 Playwright tests cover what is driveable at a 390px viewport: the header's back control on pushed routes and its absence on tab roots, back from a cold deep link landing on the parent, no horizontal overflow, the sticky header not covering the content, and input font sizes.
- The feel of the gesture is still a physical-device check, and so is every overlay's swipe-down, a notched device against one without, and a sheet with the keyboard up.

---

## [5.35.0] — 2026-09-13

### Added: Delete A Song From A Setlist

- The setlist editor could move a song between sets and reorder it within one, but not remove it. An archive occasionally lists a song that wasn't played, a soundcheck creeps in, or you add one by hand and change your mind — and the only way out was to leave it there.
- The **Edit** button on a show's setlist now gives every song a delete control, alongside the existing up/down and set controls.
- **It asks twice.** The first tap arms the row — the icon becomes a red *Delete?* button, wider and explicitly labelled rather than the same icon again, so confirming is a deliberate act rather than a double-tap that happened to land twice. An armed row disarms itself after five seconds, because a delete button left armed on screen is a trap.
- **And it can be undone.** A deleted song takes its rating and its comment with it, and nothing else in the app holds a copy — an archive can supply the song again, never the 9/10 and the note that said why. So the removed song is offered back for twelve seconds, and restoring it puts it at the index it came from with its id, set, rating, comment and *added by you* flag intact. The banner names the rating that went with it, so the cost of the deletion is visible before the undo expires.

### Changed: One Rule For Removing A Song

- `deleteSong` in the app context already existed, used by the older Shows Together setlist editor. Rather than adding a second removal path beside it, that one now runs on a shared `removeSongFromSetlist` helper and reports what it removed and from where — so both screens delete a song the same way, and the new undo is possible at all.
- It no longer writes when there is nothing to remove. The save is a whole-array replace, so a no-op write from a double-tap or a stale view could stamp an old setlist over a newer one; a missing id now returns null and writes nothing.
- The removal splices rather than round-tripping through `groupSongsBySet`, which infers set membership from the `set` label *and array order*. Grouping on the way through could re-file a song's neighbours across a set boundary, and removing one song must change exactly one thing.

---

## [5.34.4] — 2026-09-12

### Fixed: Half A Library Worked, Split By Which Screen Added The Show

- **Show documents do not all store dates the same way.** setlist.fm's API returns `eventDate` as `28-05-2025` (DD-MM-YYYY). Every add path reverses that into `2025-05-28` before saving — except the **ticket scanner**, which stored it verbatim (`components/TicketScanner.jsx:202`). So a library contains both spellings, split by which screen added each show.
- That difference was invisible, because `parseDate` in `lib/utils.js` accepts both: such a show sorts correctly, renders correctly, and reads correctly everywhere in the app. And then the band-source lookup asked elgoose.net for `/setlists/showdate/28-05-2025`, which is not a date it has — or, after 5.33.0's validation, got a 400 from our own function for a date not in ISO form. Either way the show quietly kept its setlist.fm setlist, with no error to see.
- **Same artist, same archive, same button, two outcomes decided by which screen had added the show.** That is the "works on some of my Goose shows but not others" report, exactly.
- Fixed in four places, so it is closed from every direction: a `toIsoDate` helper in `lib/utils.js` built **on** `parseDate` rather than beside it (whatever date the app displays is the date it asks the archive about); the ticket scanner now saves ISO like everything else; the client normalizes before building the request; and `/api/band-setlist` accepts DD-MM-YYYY from any caller and works in ISO from there down — which fixes every already-deployed client, including an installed app version that cannot be updated.
- A date that cannot be read at all is now its own reported reason (`bad-date`) rather than an empty result, and the admin re-sync reports the conversion it made per show (`askedDate`) rather than hiding it.

### Note: The Stored Dates Are Not Migrated

- Shows added by the ticket scanner still hold `DD-MM-YYYY` in Firestore. Nothing needs them converted for setlists to work now — every lookup normalizes — and rewriting dates across a live library is a data migration that deserves its own dry run rather than riding along with a bug fix.
- Worth knowing while it stands: `admin-cleanup-duplicates` keys on the raw `date` string, so the same show saved once by the scanner and once by search would not be seen as a duplicate, and the My Shows date filter compares raw strings too.

---

## [5.34.3] — 2026-09-12

### Fixed: A Corrected Field Mapping Was Served Stale For Up To A Day

- The cache key was source + artist + date + venue, and a cached response is a snapshot of what the **adapter** produced rather than of what the archive sent. So every correction to a field mapping changed the meaning of every entry already stored — and those entries kept being served for up to 24 hours after the fix shipped.
- This feature shipped four adapter corrections in one afternoon (5.33.4's permalink fix, then 5.33.5's `jamchart_notes`, `song_id`, `original_artist` and `shownotes`). Any date fetched between them is cached against the old mapping, and whether a given show looks fixed depends on nothing more than whether anyone happened to ask for that date before the deploy. **That is exactly the shape of "it works on some shows and not others."**
- The key now carries a `CACHE_VERSION`, bumped whenever the adapters' output changes meaning. It costs one re-fetch per date and it is the difference between a fix being live and a fix being live eventually.

### Fixed: One Date, Two Bands

- `/setlists/showdate/<date>` is addressed by **date, not by artist**, and elgoose.net's Songfish instance carries Goose-adjacent projects alongside Goose itself. The adapter never filtered by artist, so a date where two of them played returned both, and the caller picked between them on venue alone — a coin flip between two different bands' setlists whenever the venue didn't disambiguate.
- Rows carry the artist, so the filter sits in the adapter, before grouping. It **fails open**: if it recognizes nothing, every row is kept and the result is exactly what it was before. The archive's `artist` and `artist_id` values aren't verified against a live response, and a filter that can't recognize its own artist must not turn a working lookup into an empty one.
- The artist filter is part of the cache key too, since it is now part of what the response contains.

### Fixed: Venue Spellings That Are Not Differences

- Disambiguating two shows on one date compared venue strings exactly. The stored venue comes from setlist.fm or from whatever the user typed; the candidate's comes from the archive. `Ascend Amphitheater` against `Ascend Amphitheatre`, `The Capitol Theatre` against `Capitol Theatre`, `Barclays Center` against `Barclays Centre` — all failures, and a failed venue match on a two-show date means the wrong setlist.
- British and American spellings are folded now, with punctuation and articles dropped. Not fuzzy beyond that: two genuinely different venues must still not match.
- And when no venue matches, the **fullest** setlist is returned rather than whichever the archive listed first. A festival day is usually one full set plus a sit-in, and returning the three-song guest spot over the sixteen-song set because of array order is the worse of the two wrong answers. It is still reported as ambiguous with every candidate attached, because it is still a guess.

---

## [5.34.2] — 2026-09-12

### Fixed: An Artist Name With A Qualifier On It Never Reached El Goose

- The registry matched artist names **exactly**, and that is the most likely reason three releases of El Goose work have produced nothing visible. A show stored as `Goose (US)` normalizes to the key `goose-us`, matches no entry, and resolves to setlist.fm — after which every part of the band-source path correctly does nothing. No button on the show, no rows in the admin re-sync, and **no error anywhere**, because resolving to setlist.fm is a legitimate answer rather than a failure. The same is true of `The Goose`.
- Artist strings pick up qualifiers by entirely ordinary means: setlist.fm disambiguates same-named acts with a parenthetical, imports and ticket scans carry "The" inconsistently, and a hand-typed show carries whatever was typed. So a second, looser key is tried **after** the exact one fails — bracketed qualifiers and a leading article removed, `Goose (US)` → `goose` — and it reports itself as `name-loose` rather than passing as an exact hit.
- Deliberately narrow. It strips qualifiers; it does not go fuzzy. `Goose Island`, `Mother Goose`, `Gooseberry`, `Goose & Friends` and `Phish Food` all still resolve to setlist.fm, and a **denied mbid still overrules a loose name match** — the loosening applies to the name heuristic only, never to the one piece of evidence that is trustworthy.
- One existing test changed: `The Phish` used to be asserted as a non-match. A leading article is a spelling difference rather than a different band — `scanForMissingSetlists` has always retried setlist.fm under both `X` and `The X` for exactly that reason — so it now matches, and the test says why it moved.

### Added: The Admin Re-Sync Names The Artist Strings It Scanned

- 5.34.1 made the re-sync distinguish "no Goose shows found" from "already in sync". That was the right distinction and still left the useful half unsaid: *which* artist strings were scanned, and what did each one normalize to?
- The report now carries every distinct artist string the walk saw, with its exact key, its loose key, whether it reached a band source and how it matched. When no show resolves, the panel prints that list — so `Goose (US) → goose-us / goose · setlist.fm · 7 shows` is a diagnosis you can read in one click instead of a zero you have to guess at.
- Capped at 40 distinct artists, so a large account reports its spellings rather than its whole library.

---

## [5.34.1] — 2026-09-12

### Added: A Re-Fetch Button On The Show Itself

- A Goose show logged before 5.33.0 keeps its setlist.fm setlist **forever**, and until now there was nothing in the app that would change that. *Find Missing Setlists* only looks at shows where the setlist is empty — which is correct, since it is a backfill for gaps and re-running it must never rewrite setlists people have been rating for months — and the admin re-sync added in 5.34.0 works an entire account at a time from a panel only an admin sees. Neither answers "this one show is showing the wrong source; fix it."
- So the setlist on a show page now carries a **Re-fetch from El Goose** button, for any show whose *artist* has a band source, whether or not that show's setlist came from one. Where the setlist is still setlist.fm's it reads *Get setlist from El Goose* and says what the swap gains — segues, footnotes, jam charts — and that ratings and hand-added songs are kept.
- It goes through the same merge rule as every other write, so pressing it cannot cost a rating, a note or a song added by hand. Re-fetching a setlist that is *already* from El Goose is worth doing too: these are reviewed archives that correct setlists after the fact, which is why the cache is capped at 24 hours.

### Fixed: "Nothing Happened" Now Says Which Nothing

- The re-fetch reports its outcome inline, and the outcomes that matter are the ones where nothing changed. `fetchBandSetlist` collapses every failure onto `null`, which is exactly right for the add paths — a volunteer archive having a bad night must never turn into a failed show add — and exactly wrong for a button someone pressed on purpose. There is now a `fetchBandSetlistWithReason` alongside it, and the reasons are distinct: the archive has no show on that date, it has the show but returned no songs, the request failed, the service answered with an error, or the setlist already matches.
- **"A show but no songs" is kept apart from "no show" on purpose.** The first means a field mapping in this app is wrong — it is the exact shape of the bug 5.33.5 fixed four of — and reporting it as the archive having a gap sends you to elgoose.net to look for a show that is sitting right there. The message says so: *that's a problem on our end, not theirs.*
- The admin panel's re-sync had the same flaw one level up. It reported every zero as "already in sync with elgoose.net", which is true for exactly one of the three ways to get a zero and actively misleading for the case where **no show ever resolved to El Goose at all** — a plan of zero changes over zero Goose shows looked identical to a plan of zero changes over a synced account. It now distinguishes them, shows how many shows were scanned, prints the endpoint's own error messages verbatim instead of only counting them, and keeps the whole report behind a *Raw report* disclosure.

---

## [5.34.0] — 2026-09-12

### Added: A Re-sync From El Goose Button In The Admin Panel

- `admin-resync-setlists` was only reachable by `curl`, which meant getting a Firebase ID token out of IndexedDB by hand and pasting a uid alongside it. That is how the endpoint returned `{"error":"Forbidden"}` on its first real use — an unset shell variable, not a permissions problem — and tokens expire after an hour, so the whole dance had to be repeated. Every other admin function in this app is a button that calls `auth.currentUser.getIdToken()` for itself; this one now is too.
- It sits beside the existing **Find Missing Setlists** tool on the user detail panel and reuses that view's selected user, so there is no uid to copy and no console to open.
- **Two steps, deliberately.** *Preview Changes* runs the dry run — which writes nothing, because the endpoint defaults to `dryRun: true` and the button relies on that default rather than restating it — and the *Apply* button only appears once a plan has come back and only when there is something to change. A migration over other people's setlists should make "show me first" the path of least resistance rather than an extra step to remember.
- The per-show plan shows the count going in and out, songs added, songs removed, how many of the user's own hand-added songs were kept, and **how many ratings and notes carried over**. That last number is the one to read: a rating survives only when the normalized song title matches, and setlist.fm and elgoose.net do not always spell a song the same way — `Seekers on the Ridge pt I` against `Seekers on the Ridge, Pt. 1`, or `Mas Que Nada` against `Más Que Nada`, whose accent the app's normalizer does not fold. A show with songs removed and nothing carried over is flagged inline, because that is the shape of a lost rating.
- Scoped to `source: 'elgoose'`. Phish.net has no API key configured, so including it would make every Phish show return a 503 and bury the El Goose results among them.
- A partial run says so — the endpoint stops on its own 8-second budget well inside Netlify's 10-second window — and previewing again continues from where it stopped.

### Note: Two Things This Button Does Not Solve

- **The user walk is still unbounded.** `admin-resync-setlists` reads every user document with no limit when no `userId` is given, and its time budget is only checked inside the per-show loop, so a large user base could exhaust the window before a single show is processed. Running per user — which is all this button does — is unaffected, since that path reads one document. Sweeping every account still wants the user query paged first.
- **`normalizeSongTitle` does not fold accents**, so `Más Que Nada` and `Mas Que Nada` are different songs to it. That normalizer is shared with the song index, the wishlist and bust-out detection, so changing it would silently merge entries those features currently keep apart — a deliberate change with its own migration, not a side effect of this one.

---

## [5.33.5] — 2026-09-12

### Fixed: Four Guessed El Goose Field Names, Now Read Off The Archive Itself

The `?debug=1` diagnostic added in 5.33.4 did its job on its first real use. Pointed at Goose at Ascend Amphitheater, 2024-10-24, it reported every key elgoose.net actually puts on a setlist row — and four of the guessed mappings were wrong. The El Goose test fixtures now use those real key names, so the adapter tests check the mapping instead of merely confirming the guess they were written from.

- **`jamchart_description` → `jamchart_notes`.** The flag was arriving and the text was not, so a jam-charted song rendered a badge with nothing behind it — visible in the live response, where "Into the Myst" came back flagged but with no note.
- **`songId` now reads `song_id`, not `uniqueid`.** `uniqueid` identifies one *rendition*: on that show "Echo of a Rose" and "Time to Flee" were each played twice and came back with two different values apiece, while `slug` was identical. `song_id` is the song. The field claiming to be "the source's stable song identifier" was the one that could never be.
- **Covers are real data, not a guess.** The adapter used to set `cover: null` and state that elgoose does not name the covered artist on a setlist row. It does, in `original_artist`. Goose plays a lot of covers — that one show had Creedence, Sergio Mendes and Bob Marley in it — so this is a visible gain: they render with the existing cover badge now. Guarded on `isoriginal` so a Goose original is never labelled a cover of itself.
- **Show notes are real data too.** The adapter hardcoded `setlistNotes: ''` and called show-level prose a phish.net-only field. elgoose sends `shownotes`. Both archives write HTML in that field, so it is stripped to plain text — block tags becoming newlines so paragraph breaks survive — rather than rendered as literal `<a href=…>` markup. Applied to phish.net's `setlistnotes` as well.

### Note: There Is No Gap Data On This Endpoint At All

- `sourceGap` was absent from every song, and the reason is not a misspelling. `/setlists/showdate/` sends no gap field of any kind — confirmed against the complete key list. The former `gap: 'gap'` entry mapped a key that has never existed, which is exactly why the feature looked wired up and silently produced nothing. **A mapping that cannot resolve is worse than no mapping**, so the entry is gone and a test asserts the absence, to stop it being re-added on the strength of the documentation that suggested it.
- Getting the archive's official gap count therefore needs a different Songfish endpoint and a second request per show or per song — how to batch and cache that is a real design decision rather than a field rename, and it is deliberately not attempted here. The "what this unlocks" note from 5.33.0 stands, but the prerequisite is larger than a one-line fix.
- Everything else checked out: song titles, set and encore structure, transition marks with `>` and `->` staying distinct, footnotes, venue, city, state, country, tour name, show id, slug, soundcheck handling and the response envelope — all confirmed correct against the live response. The envelope's `error` node also turned out to be a boolean `false` rather than the numeric `0` the docs implied, which the existing explicit check already handled.

---

## [5.33.4] — 2026-09-12

### Fixed: The El Goose Attribution Link Pointed At Our Own Site

- The first successful live lookup (Goose at Frost Amphitheater, 2026-08-15 — 15 songs, two sets) confirmed most of the field mapping: song titles, set structure, transition marks with `>` and `->` staying distinct, footnotes, venue, city, state, country, tour name, show id and song slug all came through correctly.
- It also showed that elgoose.net returns `permalink` as a **bare filename** rather than a URL — `goose-august-15-2026-frost-amphitheater-stanford-ca-usa.html`, no scheme and no host. Stored and rendered as-is that is a *relative* href, so the "Setlist from El Goose" credit on a show page resolved against mysetlists.net and 404'd on our own site instead of reaching the archive. These are volunteer-run archives and the link back is the least the app owes them, so a broken one is worse than none.
- Resolved in the adapter now, at the edge of the system, so nothing downstream needs to know: a relative permalink is joined to the archive's setlist path, and an already-absolute one (which is what phish.net sends) passes through untouched.

### Added: A Way To Check A Field Mapping Against What The Archive Actually Sends

- 5.33.3 made a lookup that returned *nothing* explain itself. The same live response showed the other half of the problem: songs came back fine and yet **every one of them was missing `sourceGap`**, along with the jam-chart flag and the opener flag. Songs present but one field absent throughout is invisible to a diagnostic that only fires on an empty result.
- `?debug=1` now attaches the same upstream report to a **successful** fetch — the envelope's top-level keys, the type of `data`, the row count, and the first row's key names. That last one is the answer to "which key is this actually called", and it reports key names and counts only, never row values; everything it exposes is already public on the archive's own API.
- It **bypasses the cache in both directions**. The cache key is source + artist + date + venue and deliberately not `debug`, so without the bypass the flag would return a stored body with no diagnostics on exactly the date you were investigating — and a debug-shaped response would then be served to every other caller for the rest of the TTL.

### Note: `sourceGap` Is Not Arriving, And Two Things Were Mislabelled

- **`sourceGap` is absent on every song** the live response returned. Either `gap`, `isjamchart` and `opener` are spelled differently on the showdate endpoint, or that endpoint does not carry them at all and they live on another one. This is a headline feature — the archive's own gap count is the number that needs no backfill — so the adapter's header now states plainly that it is unresolved rather than assumed, and names the `debug=1` call that will settle it. A jam chart being absent on a four-week-old show may simply mean nobody has charted it yet, so an older date is the better test.
- **`uniqueid` is a per-performance id, not a stable song id.** On that response "Hot Love & The Lazy Poet" was played twice in one set and came back as `80312` and `80319`, while `slug` was `"hot-love"` both times. So `songSlug` is the field that can address the archive's song page and `songId` identifies one rendition; the comment claiming otherwise is corrected, and both fields are kept, now labelled for what they really are.

---

## [5.33.3] — 2026-09-12

### Fixed: Two Error Messages That Sent You Looking In The Wrong Place

Both of these are the same mistake in different files — several genuinely different causes collapsed into one message, so the message told you nothing. Both turned up while actually trying to use 5.33.2.

**A band-source lookup that found nothing could not say why.** Verifying the El Goose field mapping against production returned `{ "ok": true, "message": "No show on 2023-12-30", "songs": [], "shows": [] }`. That proves the URL, the `/api/` rewrite and the envelope check all work — elgoose returned a 200 and its error node was not 1 — and then stops being useful, because `readEnvelope` did `Array.isArray(payload.data) ? payload.data : []`. "The archive has no show on that date" and "the `data` node is not shaped the way this adapter assumes" produced byte-identical output, which is precisely the distinction that matters while the field names are unverified.
- A 200 whose `data` is not a list is now a **shape failure**, not an empty result. The merge rules treat that identically to an empty setlist, so it is no less safe — just no longer silent.
- Any response that comes back with no songs now carries what the upstream actually sent: the envelope's top-level keys, the type of `data`, the row count, the error value and message, and the keys of the first row. **That last field is the whole diagnosis** — rows present but none of them carrying the keys the adapter reads means the mapping is wrong, and it names the spelling that is really there. A row count above zero with no songs produced also logs a warning naming the adapter file to check.

**The admin backfill said "Forbidden" when it meant "you have no token".** Running the dry run with an unset `$ID_TOKEN` shell variable returned `{"error": "Forbidden"}`, which reads as a permissions problem and is not one. `curl` sent `Authorization: Bearer` with the trailing space trimmed; the parser was `.replace('Bearer ', '')`, which only strips the prefix when exactly one space follows it, so nothing was stripped and **the literal string `"Bearer"` became the token** — non-empty, so it passed the missing-token check and failed verification instead.
- Parsed with a regex now, accepting a lowercase scheme and extra whitespace, both of which are legal. The unset-variable case yields an empty token and a **401** that says to check whether the shell variable is actually set.
- `verifyAdmin`'s bare `catch` reported all three of its failure modes as "Forbidden", including a missing `FIREBASE_*` env var. Now: **500** for a server misconfiguration (naming the variables, and saying it is not an authorization problem), **403** only when a verified account genuinely is not on `ADMIN_EMAILS`, and **401** for a malformed or expired token — with the reminder that Firebase ID tokens last an hour, which is the usual answer.
- `admin-populate-setlist.js` has the same bare-catch pattern; it is shipped working code and is left alone, but it will mislead the same way.

---

## [5.33.2] — 2026-09-12

### Fixed: The Setlist Backfill Could Never Have Finished a Single Run

- Going to run the 5.33.0 dry run for the first time turned up the reason it would not have worked. `admin-resync-setlists.js` shipped with a 1200ms delay between requests and a default limit of 50 shows — **60 seconds of sleeping alone**, inside a Netlify function that is killed at 10 seconds. Nothing in `netlify.toml` raises that limit.
- So every invocation would have been killed at 10s having processed about eight shows, and because the report is only assembled and returned at the very end, the caller would have got a 502 and **nothing at all**. The whole point of the endpoint is a plan you can read; it could not produce one. Worse, a real run (`dryRun: false`) would have written a partial set of changes and then died without reporting which ones — the single worst failure mode available to a migration.
- The 1200ms was chosen on politeness grounds, and that reasoning was weaker than it looked. The real protection against hammering elgoose.net is the cache in `band-setlist.js`, which fetches each distinct date once however many users attended that night, and the delay only applies on a cache miss at all. It is now **300ms**, which is what every other admin function in this repo already uses, and the default limit is 25.
- The walk now stops on **its own time budget** (8s, leaving headroom under Netlify's 10s) rather than being killed, so a truncated run still returns its report with everything it managed to look at.
- **`nextCursor` was a dead field.** The header comment said a full backfill "runs as several `limit`-bounded invocations — that is what `limit` and the returned `nextCursor` are for", but the handler never accepted a cursor as input, so there was no way to resume. It does now: `cursor` takes the previous run's `nextCursor` and picks up at the exact show it stopped on, users and shows both walked in document-id order so the paging is deterministic.
- The cursor also had to handle stopping on a user's *first* show, where nothing has been looked at yet. Reporting no cursor there would have restarted the whole walk — an infinite loop for any user with more band-source shows than one invocation's budget, which on a Phish tracker is an ordinary user. That case now returns a "start at this user, from the beginning" cursor.
- Verified by running the real handler against a mocked Firestore and a mocked `/api/band-setlist`: paging through the whole fixture database one show at a time covers exactly the same shows as a single unbounded run, with no gaps and no duplicates. The `limit`, `userId`, `source` and `budgetMs` filters and the dry run's write-nothing guarantee were all exercised the same way.
- If several invocations ever becomes tedious, the real fix is a background function — Netlify allows those 15 minutes instead of 10 seconds. Not done here, because a background function returns 202 immediately and puts its results only in the logs, and a dry run you can read the output of is the entire purpose of this endpoint.

---

## [5.33.1] — 2026-09-12

### Fixed: A Mis-Mapped Field Name Could Have Blanked a Setlist and Taken the Ratings With It

- 5.33.0 shipped the El Goose and Phish.net adapters with their upstream field names transcribed from documentation rather than read off a live response — the branch had no network route to either API, and the PR said so. The mapping being unverified was a known, accepted risk. What was not understood at the time is that **one particular way of getting it wrong destroyed data**, and this fixes that.
- Get the song-title key wrong — `song_name` where the archive says `songname` — and nothing else looks wrong at all. Every row still carries a valid `settype`, `setnumber`, `position` and `gap`, so the setlist comes out structurally perfect, correctly ordered, correctly split into sets, and **entirely nameless**.
- That case walked straight past every guard. The merge rule refuses to write an *empty* incoming setlist, which is the rule that makes a failed fetch and an artist-name false positive both harmless — but this array is full. The blank titles then normalize to `''`, so nothing matched any existing song, so every existing song counted as removed. The result written to the document was a setlist of blank rows, with the user's per-song ratings and comments gone. Precisely the data loss the merge rules exist to prevent, arriving through the one door they were not watching.
- **Untitled rows are now dropped in the adapter**, which turns a mapping error back into the empty result the merge already refuses to write. A song with no title is not a song; it is either corrupt upstream data or a wrong key. Verified by simulating exactly that mis-transcription: before, a rated two-song setlist came back as two blank rows; after, the fetch yields no songs and the existing setlist is left untouched, ratings and comments intact.
- The merge rule gained the same check as a second line of defence — an incoming setlist with no usable title in it anywhere is treated as empty. Unreachable today because the adapter drops those rows first, and deliberately kept anyway so a future adapter that builds its songs some other way still cannot write nameless rows over a good setlist. It fires only when *nothing* incoming has a title, so one bad row among real ones is not grounds for discarding a fetch.
- The dropped-row count rides on the response as `droppedUntitledCount` and gets a `console.warn` naming the likely culprit file, because the symptom otherwise is just "the feature quietly does nothing" — which is a much harder thing to notice than a setlist that has visibly gone blank.
- No user-facing change and no Release Notes entry: nobody's setlist was actually harmed, since a wrong key would have had to ship *and* be exercised before anyone saw it. This is the guard that was missing from 5.33.0, added before the mapping is verified rather than after.

---

## [5.33.0] — 2026-09-12

### Added: The Setlist Source Is Now a Function of the Artist

- For Goose and Phish, setlists now come from the archives the people who care about those bands actually maintain — [elgoose.net](https://elgoose.net) and [phish.net](https://phish.net) — instead of from setlist.fm's lossier mirror of them. Every other artist is untouched: setlist.fm stays the default, and a source is opt-in per artist rather than ever inferred.
- What those archives carry that setlist.fm does not: **per-song transition marks**, so a segue renders as the actual `>` or `->` rather than a generic "segue" line; **footnotes** ("with a Tom Sawyer tease", "guest: Marcus King on guitar"); **jam-chart flags with descriptions**; and **official band-wide gap counts** — the real number of shows since a song was last played, from the archive, rather than a figure reconstructed from a ~200-show setlist.fm window or from your own logged shows. Phish.net also carries show-level setlist notes, which now render under the setlist.
- The registry lives in `lib/setlistSources.js` and is **data, not a switch statement**. Adding Grateful Dead later is one new entry plus one new adapter file under `netlify/functions/lib/`, not a refactor. That was the point of building it this way, since dead.net publishes HTML rather than JSON and needs a parser and caching strategy of its own — deliberately not in this release. Dead shows keep using setlist.fm.
- One new function, `netlify/functions/band-setlist.js`, with one adapter per source. It mirrors `search-setlists.js` exactly — Firestore-backed cache, `X-Cache: HIT|MISS|STALE`, stale-on-upstream-failure fallback, hit counting, the same lazy Firebase init that degrades to "works, just uncached" when the env vars are missing — in a separate `bandSetlistCache` collection so it cannot collide with `setlistCache`.
- **Both APIs are addressable by show date, which is the whole win.** `scanForMissingSetlists` currently finds one night on setlist.fm by walking up to three pages of twenty results under up to three artist-name variants, reversing setlist.fm's `DD-MM-YYYY` into `YYYY-MM-DD` to compare each candidate — up to nine requests to answer one question. For a Goose or Phish show it is now a single request. That loop exists for no reason other than setlist.fm's search having no date endpoint, and every other artist keeps it unchanged.
- Cache TTL is capped at **24 hours** for both sources rather than reusing the 7-day tier `determineTtlHours` gives old setlist.fm shows. Phish.net's docs are explicit about this: cache locally, but not longer than a day, because setlists get corrected after review. A corrected Phish setlist should reach the app the next day, not the next week. The only thing ever served older than that is the explicit `STALE` fallback when the upstream is down, and it says so in the header.

### Added: A Re-Fetch Can No Longer Discard Your Ratings

- A show's setlist array was never purely source data — your per-song ratings and comments live in it, so do songs you added by hand, and so do set and order edits from the setlist editor. Re-fetching a setlist had to be taught the difference, because a re-fetch that silently dropped any of that would be worse than not re-fetching at all: there is no undo and no way to notice.
- So the new merge rule in `lib/bandSetlistMerge.js` is conservative in one direction only. The incoming setlist decides **what was played and in what structure**; the existing setlist decides **everything you authored about it**. Ratings, comments and your hand-added songs are carried across; a song you added that the archive has never heard of is kept and stays in the set you put it in, rather than being deleted because the source disagrees.
- **An empty or failed fetch writes nothing at all.** That single rule is what makes the rest of this safe, including the artist-name matching described below — a source with no data for a date, a mistyped date and a wrong-band false positive are all indistinguishable to the app, and all three leave the existing setlist exactly where it was.
- A matched song also keeps its existing `id`, because the id is identity everywhere downstream — `groupSongsBySet`, the song index's per-song set lookup, and the editor's reorder and rating controls all address songs by it. Minting a fresh one for a song that is demonstrably the same performance would invalidate all of that for nothing.

### Added: A Backfill for Existing Shows, Which Dry-Runs by Default

- `netlify/functions/admin-resync-setlists.js` walks every user's shows, finds the ones whose artist resolves to a band source, and re-fetches them. Admin-only and shaped after `admin-populate-setlist.js`.
- **`dryRun` defaults to true**, and only the literal `dryRun: false` turns writing on — a missing field, a null, or the string `"false"` all leave it a dry run. This is a migration over show documents people care about, so the default has to be the harmless one; forgetting a parameter reports a plan instead of rewriting a few thousand setlists. The plan is generated by the same merge rule a real run uses, so it is not an approximation of what would happen.
- It reports the shows where **the source returned nothing** as their own list rather than lumping them in with "unchanged", because those are the interesting ones: a bad date, a side project the registry doesn't cover, or an artist-name false positive. Dates carrying more than one show are reported too, with every candidate.
- Requests are spaced 1200ms apart — under one per second sustained, slower than correctness requires and deliberately so. These are small volunteer-run projects and there is no deadline on a backfill. The cache means each distinct date is fetched upstream once however many users attended that night, and the delay is skipped entirely on a cache hit since that never touches the archive.

### Note: `tape` Still Means "Segue", and Still Should Not

- Worth writing down since this release touches every consumer of it. setlist.fm's `tape` flag means "played over the PA, not performed". This codebase has never used it that way — since the transitions work it has meant "this song segues into the next one", `lib/songIndex.js` derives `segueOut: !!song.tape` from it, and `lib/__tests__/songIndex.test.js` asserts exactly that.
- Band sources keep writing `tape` with the codebase's meaning, and add `transitionMark` alongside it carrying the literal `>` or `->`. So the boolean every existing consumer reads is unchanged, and the UI can render the real mark where there is one.
- **Renaming `tape` to `segue` is the right end state and is not in this release.** It touches seven files and every stored show document, and it deserves its own change rather than riding along inside a data-source migration.

### Fixed: A Rules Denial Told You To "Try Again", Which Could Never Work
- Blocking an account failed with "Failed to block that account. Please try again." Retrying a Firestore rules denial never clears it, and v5.30.1 already fixed exactly this wording for festival creation and wrote down why. `blockUser`/`unblockUser` now name what was actually refused when `error.code` is `permission-denied`, matching `createFestival`.
- **The underlying cause is not in this repo's code.** `userBlocks` is a new collection in v5.32.0, and Firestore denies any path it has no matching rule for, so a correct rule that has not been *deployed* looks exactly like this from the UI.

### Note: The Rules Auto-Deploy Workflow Has Never Actually Run
- v5.30.1 added `.github/workflows/deploy-firestore-rules.yml` and its release note claimed "security rules now publish themselves whenever they change, so a feature can no longer ship with the permission it needs still missing." **That claim is not yet true.** The workflow has run twice — on v5.30.1 and on v5.32.0 — and failed both times, in about seven seconds, at its own credentials guard:

      ##[error]FIREBASE_SERVICE_ACCOUNT_JSON is not set.

- The guard is doing its job; the secret was simply never added, so the workflow has never deployed anything. Production runs whatever ruleset was last pushed by hand. That is why `userBlocks` has no rule, and it means the v5.32.0 `reports`, `moderationHidden` and `moderationCounters` rules, the closed `allow create` on the comment and photo collections, and the fix stopping a banned user lifting their own ban are all merged but **not live**.
- To fix it, once: add `FIREBASE_SERVICE_ACCOUNT_JSON` under Settings → Secrets and variables → Actions (the service account needs `roles/firebaserules.admin` and `roles/datastore.indexAdmin`, as v5.30.1 noted), then run the workflow from the Actions tab — it has a `workflow_dispatch` trigger for exactly this. `npm run deploy:rules` does the same thing from a machine already logged into the Firebase CLI.
- Worth saying plainly: a green release and a red deploy workflow sitting next to each other is the failure mode this note exists to make visible. The workflow fails loudly in its own run and silently everywhere else.


### Fixed: The Cookie Banner Never Unmounts, and the Authenticated Tests Hung on It
- With sign-in finally working, all 8 `smoke-auth` tests failed in `beforeEach` with a 30s timeout in `dismissCookieBanner`. The call log shows it waiting on `…filter({ hasText: /cookie|accept/i }).getByRole('button').first()` — the container matched, the button never resolved.
- `CookieConsentBanner` stays mounted by design (a freshly-inserted fixed element counts toward Cumulative Layout Shift; a transform on an existing one does not). Dismissed, it keeps its `fixed bottom-0` classes and slides away with `translate-y-full pointer-events-none`, setting `aria-hidden="true"`.
- Playwright's two notions of "there" then disagree. `isVisible()` is layout-based: a translated element still has a non-empty bounding box, so the dismissed banner answers **true**. `getByRole()` reads the accessibility tree, where an `aria-hidden` subtree has no buttons. The guard passed and the click waited out the whole test timeout for a button that could not appear.
- Only the authenticated specs were affected, which is why #287 didn't catch it: they restore the storage state `auth.setup.js` captures *after* accepting the banner, so they start with `cookie-consent` already set and the banner already hidden. A signed-out test gets a fresh context and sees the real banner.
- The helper now anchors on the button rather than the container, so both halves agree — no accessible button means dismissed, and it falls through in 2s. The click is bounded to 5s so any future variant costs seconds rather than the full timeout, and the post-click wait watches the button leave the accessibility tree instead of waiting for a container that never goes away.
- With the hangs gone, two assertions underneath them turned out to be stale in the same way the `/roadmap/i` one was — they had simply never run before. `session.smoke.spec.js` asserted sidebar links named `/friends/i` and `/search/i`; `Sidebar.jsx` has neither (`/friends` is a real page, but nothing links to it, and "Search for a Show" is a control on the Shows page). It now checks My Shows, Stats, Tours, Festivals and Upcoming. `shows.smoke.spec.js` waited for a heading `/search shows/i`; the search page's H1, from `PageHeader`, is "Search". Anchored to `level: 1` and `/^search$/i` so it cannot drift onto SearchView's "Select Artist" / "Artists Found" / "Search Results" h2s.

### Fixed: The Smoke Tests Were Rate-Limiting Themselves Out of Existence
- Every authenticated smoke test signed in for itself: four standalone calls in `auth.smoke.spec.js`, a `beforeEach` across the five tests in `shows.smoke.spec.js`, and a deliberate wrong-password attempt. Ten Firebase sign-ins per run, twenty with `retries: 1`, all from one CI IP against one account. Firebase throttles exactly that, and the block outlives the run — so the suite failed with `auth/too-many-requests` ("Too many attempts. Please try again later.") and stayed failed. The tests were not detecting a broken app or bad credentials; they were breaking themselves.
- New `e2e/auth.setup.js` signs in **once** per run as a Playwright setup project and saves the session; the authenticated specs opt into it with `test.use({ storageState })`. Only the two tests that exercise the sign-in flow itself still authenticate for real, so a run makes **2 sign-in attempts instead of 10** (4 instead of 20 with retries).
- `indexedDB: true` on `context.storageState()` is load-bearing and not optional: Firebase Auth keeps its session in IndexedDB, not cookies or localStorage, so a state captured without it restores nothing and every dependent test silently starts logged out. Playwright's own docs name Firebase for this option. Needs Playwright ≥ 1.51; the repo is on 1.58.
- The wrong-password test now uses an address that cannot exist rather than the real `TEST_EMAIL`. Firebase weighs *failed* attempts most heavily, so spending one every run against the account every other test signs in with was a meaningful part of the problem. It exercises the same rejected-credentials path at no cost to the real account.
- The authenticated specs run as their own `smoke-auth` project, which is the only thing that depends on the setup project. My first attempt made the *whole* smoke project depend on it, and CI showed exactly why that was wrong: a still-throttled account failed setup and reported `1 failed, 36 did not run` — the two dozen tests that never touch authentication (API health, email endpoints, legal pages, guest mode) stopped reporting at all. That is strictly worse signal than the problem being fixed. Now a sign-in outage costs only the nine tests that genuinely need a session; verified by forcing setup to fail and confirming the other 28 still run.
- The signed-in tests that don't exercise signing in moved into `e2e/smoke/session.smoke.spec.js`, because Playwright selects projects by file and `auth.smoke.spec.js` holds both signed-out and signed-in cases. Storage state is configured once on the `smoke-auth` project rather than per file.
- `test:smoke` / `test:all` and the workflow now run `--project=smoke --project=smoke-auth`. `e2e/.auth/` is gitignored — it holds a live session.

### Fixed: A Guest-Mode Test Asserted a Sidebar Link That Has Never Existed
- `core.smoke.spec.js` walked the guest sidebar clicking `/stats/`, "Search for a Show" and **`/roadmap/`**. There is no Roadmap link in `Sidebar.jsx`, `MobileHeader.jsx` or `Footer.jsx` — it exists only as a page and some cards — so that step could never pass. It was masked for a long time behind the sign-in failure above.
- The walk now uses links a guest actually has: Stats, "Search for a show", Upcoming and "How to Use". `Sidebar.jsx` hides Tours, Wishlist, Bucket List, Festivals, Profile and Setlist Photos behind `!isGuest`. "Support" is deliberately excluded — it is an external `<a>` to buymeacoffee.com, and clicking it would navigate the test off the site entirely.

### Fixed: The Guest-Mode Walk Still Failed, Now on the Cookie Banner
- The fix above swapped `/roadmap/` for links a guest really has, ending with "How to Use" — but that link sits at the bottom of the sidebar, underneath the cookie-consent banner. The banner is `fixed bottom-0 left-0 right-0 z-50`, so Playwright reports `<div …> intercepts pointer events`, retries for the full 30s and times out. Same test, same red, one link further along.
- Verified against a local build of `main`: `enter guest mode and navigate pages` still fails there, on `/how to use/i` rather than `/roadmap/i`.
- The banner is dismissed before the walk instead of dropping "How to Use" from it, so the link keeps its coverage. The sibling test `exit guest mode returns to landing` already had to do this — "Exit Guest Mode" is under the banner too — and its inline copy is now the same helper.
- That helper, `dismissCookieBanner`, is factored out of `dismissOverlays` in `e2e/utils/test-helpers.js` (which already contained this exact block) and exported, so there is one definition rather than a third copy. `dismissOverlays` calls it; behaviour there is unchanged. It no-ops when the banner is absent, so it is safe to call unconditionally.
- After: `enter guest mode and navigate pages` goes from a 30s timeout to passing in 4.8s, and `core.smoke.spec.js` runs 15 passed / 3 failed. The three are the API Health checks, which need Netlify functions a static local server cannot route to; they pass in CI.

The CI and test-harness fixes above this line were written when there was
nothing user-facing to ship with them, and the note here said so — no
version bump, on the grounds that a patch bump restamps the service worker
and invalidates every user's cache for a change that ships no app code.
That reasoning still holds; what changed is that there is now app code to
ship. They ride along with 5.33.0 rather than getting a bump of their own,
and they still get no Release Notes entry, because none of them is
something a user can see.

---

## [5.32.0] — 2026-09-05

### Added: Report, Block, and a Filter That Runs Before Anything Is Published
- App Store Review Guideline 1.2 requires four things of an app with user-generated content: a filter for objectionable material, a way to report it, a way to block abusive users, and published contact information. This app shipped **one** of them — the support address — while carrying comments, uploaded photos and video, meetup threads, friend tagging and a public activity feed. This is the single most likely cause of a first-submission rejection, and this release closes all four.
- **The filter** (`lib/contentFilter.js`) normalizes before it matches, which is the only part that matters: both the input and the wordlist go through the same fold — diacritics stripped, leet expanded, repeated characters collapsed, punctuation treated as a separator — so `fück`, `sh1t`, `fuuuuck` and `f.u.c.k` all land on the plain entry instead of each needing their own. Whole-word matching with a short suffix allowance, so plurals and `-ing` forms are caught without the Scunthorpe problem. It also refuses contact-harvesting spam: emails (including `bob (at) example (dot) com`), phone numbers, and links to anything outside a small allowlist of setlist sources.
- **What is deliberately NOT on the wordlist, and why.** This is a concert app, and a list that would be uncontroversial elsewhere rejects real posts here. "Cum On Feel the Noize" is a Slade song, "Ho Hey" is a Lumineers song, Dick Dale and David Lynch are artists people have seen live, "Piss Up A Rope" is Ween, and "fag" is a cigarette in half the English-speaking world. Every one of those was in the first draft and every one would have refused a legitimate comment about a real show. Mild profanity is left out for the same reason — Guideline 1.2 is about objectionable material, and a filter that fires on Ween song titles costs more trust than it earns. 23 unit tests, and the half that checks false positives is the half that matters.
- **The filter is enforced server-side, because a browser-only filter is a suggestion.** The `showComments`, `meetupComments` and `showPhotos` create rules used to allow any signed-in user to add a document, which meant anyone with the Firebase SDK could post straight past the check. Creating any of the three now goes through `netlify/functions/moderate-content.js` and their client create rules are `if false`. The function runs the identical rule from a generated CommonJS copy, and `lib/__tests__/contentFilterParity.test.js` runs both over a 408-case grid — every blocked term against every obfuscation — plus the generator's own `--check`, so the two cannot drift. Verified by removing one term from the server copy and confirming three independent assertions fail.
- The file bytes still upload straight to Cloud Storage; only the metadata document, which carries the caption, is written server-side. Routing tens of megabytes of photo through a Netlify function would be slower, costlier and no safer — `storage.rules` already enforces size and content type, and bytes are not text a wordlist can read.
- **Reporting.** A flag icon sits in the existing control row on every comment, photo, video, setlist photo and meetup message, hidden on your own content. One report per person per item, enforced by a deterministic document id (`{contentId}_{reporterId}`) rather than by a read-then-write a client could race. Reporting hides the item for the reporter immediately, rather than making them keep looking at it while an admin gets to the queue.
- **Auto-hide at three reports**, counted and applied by `netlify/functions/report-content.js` inside a transaction, so two people reporting the same comment at the same moment cannot both read a count of 2. The report's facts — who wrote the content, what it says — are read from the content document on the server, never taken from the request: a client that could supply `reportedUserId` could get someone else banned for a comment they never wrote.
- **The 24-hour SLA is a commitment, so it has machinery behind it.** Each report emails the admin through the existing Resend integration the moment it is filed, and the queue sorts oldest-first with each row aged against the 24-hour clock. Newest-first — the default everywhere else in this app — buries the report closest to breaching the commitment under every report filed since.
- **Blocking.** A blocked user's comments, media, meetup messages and activity disappear, and the friendship is removed in both directions, which is the part that actually stops them reaching you — a blocked friend would otherwise keep tagging you at shows and appearing in your tag picker. Block from the report dialog, from a friend card, or from the friends grid; undo under Profile → Blocked accounts.
- **Admin queue** as a new Moderation tab in `AdminView`, placed directly after Users because it is the only tab with a deadline attached. Dismiss (restores auto-hidden content), Delete content, or Delete + ban. Every action closes *every* open report against that content, not just the clicked one — three reports about one comment are one decision — and writes to `adminAuditLog` like the roadmap and venue-verification flows already do.

### Changed: Auto-Hidden Content Is Moved, Not Flagged
- The obvious design is `hidden: true` on the content document. It does not survive contact with Firestore, for two reasons that compound. **Rules are not filters**: a query fails outright if any document it returns fails the read rule, so an "only the author and admins may read hidden content" rule breaks the entire comment thread for everyone the moment one comment is hidden, rather than quietly omitting one row. And **adding `where('hidden', '==', false)` fixes that only for documents that have the field** — every comment, photo and caption already in production predates it, and both `== false` and `!= true` exclude documents where a field is absent, so shipping the query filter would have made every existing comment in the app vanish until a backfill caught up.
- So an auto-hidden document is copied into `moderationHidden` (admin-read-only) and deleted from its own collection. It drops out of every query because it is genuinely no longer there: no backfill, no query changes, no deploy-order hazard, and "hidden content is not readable by third parties" is enforced by one rule on one collection instead of a condition on five. Dismissing restores it under its original document id, so replies and links to it still resolve.
- The trade is that an author cannot see their own content while it is under review. That is what every report-and-review system does, and the 24-hour commitment is what bounds it.

### Fixed: The Terms, Privacy Policy and Cookie Policy Were Unreachable and Broken
- Two separate bugs, both found while checking that the new Community Guidelines could actually be read by the people Guideline 1.2 cares about — and both of which had been shipped for a long time.
- **`AppProviderWrapper` rendered the landing page for every route when signed out.** Following the footer link to the Terms while logged out put you back on the landing page. So the Terms, the Privacy Policy and the Cookie Policy were unreachable without an account — a problem on its own, and a blocking one for Guideline 1.2, which wants contact information and community guidelines findable by someone who has not signed up. A small allowlist of those three static, self-contained pages now renders its own content when signed out; every other route still needs the signed-in shell.
- **All three pages crashed anyway.** They used `<Link to="/">` — react-router's prop, not `next/link`'s `href` — so `/terms` rendered "Application error: a client-side exception has occurred" for everyone, signed in or out. This went unnoticed because the existing smoke test asserted `getByText(/terms/i)`, which matched the *landing page's* "Terms" footer link, so the check passed against a page that had never rendered. Seven replacements across the three files.
- The new smoke tests follow the link from the landing page for real rather than navigating to the anchor directly, so what they assert is the thing that was broken.

### Added: Community Guidelines, and Contact Information Without an Account
- A Community Guidelines section in the Terms stating zero tolerance, that content is filtered before publication, the report and block mechanisms, the 24-hour review commitment, and what a ban does. Linked by its own anchor from both footers.
- The support address is now on the signed-out landing page, in the app footer, and in a Help & support card on the Profile page, rather than only in the body of the Terms.

### Security
- **A banned user could have lifted their own ban with one write.** `banned` lives on `userProfiles`, which the user owns, and the rule was `allow write: if request.auth.uid == userId`. Split into create/update rules that pin `banned` to its existing value, so only the admin flow (through the Admin SDK, which bypasses rules) can set it. Uses `.get('banned', false)` rather than a bare field read — a bare read of a missing field fails rule evaluation outright, which would have locked every existing user out of editing their own profile.
- Block lists are stored in a private `userBlocks/{uid}` document, **not** on `userProfiles`. That document is readable by every signed-in user, so a block list on it would tell the person you blocked that you blocked them — the one thing a block must never do. (The Guideline 1.2 brief called for `users/{uid}.blockedUserIds`; `users/{uid}` has no root document in this app, and `userProfiles` would leak it.) Keyed by uid with the docId pinned to the caller, like `favoriteTours` — matching on the `userId` field alone would let anyone overwrite someone else's block list.
- `reports` are readable only by an admin. A report names its reporter, and a reporter whose name is visible to the person they reported is a reporter who stops reporting.
- Banned accounts cannot like, upload, or create or join meetups. 21 rules tests against the Firestore emulator (`npm run test:rules`) cover all of it: create closed on all three collections, banned writes refused, self-unban refused, ordinary users unaffected, reports and hidden content unreadable by non-admins, and block lists private and unforgeable.

## [5.31.0] — 2026-09-04

### Added: Admin Tooling to Merge Duplicate Shared Festivals
- Dedup at create time is advisory by design — it surfaces matches inline and never blocks creation, because a wrong auto-join is worse than a duplicate. So duplicates accumulate, and until now nothing could clear them: the client cannot delete a canonical festival (`allow delete: if false`), and there was no admin path either, so every un-merge needed a one-off function. This is the tool the note in `context/AppContext.jsx` said would go here, in the place it said it would go.
- `netlify/functions/admin-merge-festivals.js` has two actions. `scan` clusters the whole canonical catalog by the shared match rule and returns every group of 2+ with attendee counts, a suggested survivor and any users already on more than one member; it writes nothing, ever. `merge` repoints every attendance record from the duplicates onto the survivor and then deletes the duplicate canonicals. `dryRun` defaults to **true**.
- Never touches a show, a note or a rating. Shows link to a festival by the *attendance record's* id, and only that record's `festivalId` pointer is ever rewritten — so every attached show stays attached, and no show document is read or written at all. The survivor is never edited either: disagreements with the duplicates are reported for a human, not merged in.
- Repoint happens before delete, so an interrupted merge leaves records pointing at a festival that still exists rather than at a dangling id. Re-running finishes the job.
- **The edition guard.** The one thing this must never do is collapse Bonnaroo 2025 into Bonnaroo 2026 — the failure the match rule's date gate exists to prevent, now reachable by hand. Pairs the rule matches are allowed; pairs it refuses that start more than 60 days apart, or whose start date is too malformed to measure, are refused outright with **no override flag**; pairs it refuses that start close together are allowed only with an explicit `confirmUnmatched`. The gap is measured in days rather than by comparing calendar years, which would be the obvious way and is wrong: a festival running 30 Dec to 2 Jan starts in a different year from a duplicate recorded as starting 1 Jan, and a year comparison would call that an edition collapse and refuse a plainly correct merge.
- **Shared attendees.** If someone holds a record on both the survivor and a duplicate, repointing leaves them with two cards on one festival. Combining those records is not safe to automate — each carries its own notes, rating and attached shows, and shows hang off the record id — so the merge refuses by default and names the users affected, proceeding only with an explicit `allowSharedAttendees`.
- Cluster membership is anchored rather than transitive. A matching B and B matching C does not put A and C together when the rule itself would refuse A and C; without that, the tool would offer a merge the rule forbids.
- Admin UI beside the migration tool in `components/AdminView.jsx`: scan, pick which copy to keep per group, preview, merge. Each row shows its document id, because the migration's original conflict list omitted ids and that made a real incident materially harder to fix.

### Changed: The Match Rule Is Now Shared Between Netlify Functions
- `netlify/functions/lib/festivalMatchRule.js` is one CommonJS copy of the rule that functions require, following the arrangement three public-page functions already use for `netlify/functions/lib/publicPageHtml.js`. Previously every function that needed the rule re-implemented it inline.
- That scaled badly, and the cost was real: the bound that stops a mistyped year absorbing unrelated festivals had to be applied by hand to each copy, and a copy that missed it would have gone on mis-merging silently.
- `lib/__tests__/festivalMatchParity.test.js` runs both the ESM module and the CommonJS one over the same inputs — a 4,608-case name x window grid, plus the exact production pair behind the 2011-into-2008 mis-merge and the Bonnaroo 2025/2026 case — and asserts identical answers, so the two definitions cannot drift silently. Verified by reintroducing the original year bug into the shared copy and confirming the test fails.
- The older inline ports in `admin-migrate-festivals.js` and `admin-repair-festival-split.js` are deliberately left alone: they are shipped, working code, and rewriting them is a larger change than the one that introduced the shared module. New functions should require the shared module.
- No security rules changed. Deleting a canonical festival is done with the admin SDK, which bypasses rules; the client-facing `allow delete: if false` stays exactly as it is.

---

## [5.30.4] — 2026-09-04

### Fixed: A Mistyped Year Could Merge Two Different Festival Editions
- Found in production, by the shared-festival migration itself. One record's `startDate` had been typed `0011-08-12` instead of `2011-08-12`. Year 11 AD parses perfectly well — four digits is four digits — so that record carried a **~2001-year-wide** date window that overlapped every festival in the catalog. Its name ("Outside Lands") is contained by another edition's ("Outside Lands Music & Arts Festival"), so the name gate passed too, and a 2011 festival was merged into a 2008 one. That is precisely the edition collapse the date gate exists to prevent.
- `lib/festivalMatch.js` now bounds both ends of the problem: a year outside `MIN_FESTIVAL_YEAR`–`MAX_FESTIVAL_YEAR` (1900–2100) is not a date, and a window wider than `MAX_FESTIVAL_DAYS` (30) is a mistyped year rather than a range. Either way the record matches **nothing** instead of everything — the worst outcome here is a wrong merge, so a record that can't be dated confidently is left to stand alone. The same bounds are mirrored into the rule ported inside `admin-migrate-festivals.js`.
- Five regression tests, including the exact production pair, both corruption directions (bad start, bad end), the range boundaries, and a check that the record still matches its own true edition once the date is corrected.

### Added: `admin-repair-festival-split`
- The rule fix prevents recurrence but cannot undo a merge that already happened — the migration is idempotent and re-running it will not un-merge anything. This admin-only function moves one user's attendance record off a canonical festival it was wrongly merged into and onto the right one, reusing a matching canonical if one exists.
- `action: "inspect"` lists a user's attendance records joined to their canonical festivals (read-only). `action: "split"` does the repair, dry-run by default.
- It never touches a show (shows link by attendance id, which never changes), never deletes notes or a rating, and never edits the canonical being left, since other users are still attending it. Corrected dates are validated against the same bounds the match rule uses, so the typo that caused the problem cannot be re-entered through the repair.
- This is the admin moderation tooling previously noted as "where it would go, but not built" — built now because it was needed, not for tidiness.

### Fixed: The Migration's Conflict List Omitted the Document Id
- `AdminView` rendered conflicts as `festival · uid`, dropping the `docId` the function already returns. That is the one field a repair needs to address the record, which made a real mis-merge materially harder to fix. Conflicts now read `users/{uid}/festivals/{docId}`.

### Fixed: Smoke Tests on a Pull Request Tested Production, Not the Pull Request
- `TEST_BASE_URL` was `${{ inputs.base_url || 'https://mysetlists.net' }}` for every event. `inputs` only exists on `workflow_dispatch`, so both `push` and `pull_request` fell through to production — a PR run exercised the live site and said nothing whatsoever about the branch under review. This is why the v5.30.0 tour-browse crash (fixed in v5.30.2) shipped past a workflow that had "run" on its PR.
- A pull request now runs against its own Netlify deploy preview; `push` still targets production; `workflow_dispatch` still honours its input.
- The run waits for **this commit's** deploy rather than sleeping. On a PR it polls the Netlify check runs posted against the head SHA, because the deploy-preview URL keeps serving the *previous* build until the new one is ready — polling for HTTP 200 alone would cheerfully test stale code on any re-push. Netlify posts those checks only for previews, not for production, so a push to main instead waits until `/service-worker.js` names the version being released (`scripts/stamp-service-worker.js` writes it on every build). Not every push bumps the version, so that one warns rather than fails. Replaces a blind `sleep 90`/`sleep 120`.
- Added a `concurrency` group so a second push to a PR cancels the superseded run instead of racing it and reporting on a preview that has already been replaced.
- `ENVIRONMENT` is reported as `deploy-preview` for PR runs so results logged to Notion aren't mistaken for production runs.
- `integration-tests.yml` is deliberately unchanged: it already skips pull requests and is *supposed* to exercise the live site's Netlify functions with real secrets.

### Fixed: A Failed Sign-in in the Smoke Tests Gave No Reason
- Every authenticated smoke test funnels through `loginUser`, so when sign-in breaks, ten tests fail on one line with `expect(locator).toBeVisible() failed ... element(s) not found`. Bad credentials, a disabled account, Firebase being unreachable and a real app regression all produced that identical, undiagnosable output.
- The wait now races the signed-in sidebar against the login form's own error message and reports whichever arrives, so a rejected sign-in fails with Firebase's actual reason. Verified by driving the built export in Chromium with deliberately bad credentials.

---

## [5.30.3] — 2026-09-04

### Added: Expand a Song on Stats → Songs to See Every Show You Heard It At
- Clicking a song row on `/stats/songs` now expands it in place, listing every performance of that song in the user's own logged shows — date, venue and city, set label and position within the set, segue markers, and the user's rating of that specific performance. Clicking again collapses it. No navigation, no modal, no drawer.
- Toggles are **independent**, not an accordion: comparing two songs' histories side by side is the obvious next thing to do on this page, and nothing about the list makes several open panels awkward.
- Each expanded row is itself a link to that show, opening it the same way every other list in the app does (`setSelectedShow` + `/shows/`) rather than a per-id URL, which static export can't serve.
- The row is a real `<button>`: it takes focus, toggles on Enter and Space, shows the same focus ring the rest of the page uses, and carries `aria-expanded` plus an `aria-controls` pointing at the panel. The chevron is the same `ChevronDown` + `rotate-180` affordance already used for expandable rows on My Shows and the legacy Stats tables.
- The row previously navigated straight to the song page; that link is preserved as a "Song page →" link inside the expansion, so nothing that was reachable before became unreachable.

### Technical
- `components/songs/SongPerformanceRow.jsx` is the performance row, extracted verbatim from `components/songs/SongDetailView.jsx` where it was inlined. Both the song page and the new expansion render it; a `compact` prop swaps only the wrapper's padding and chrome, never the content, so the two can't drift into two implementations of the same timeline. The song page's rendering is byte-for-byte what it was.
- Both use the same `lib/songIndex.js` — one normalizer (`normalizeSongTitle`), keyed `artistSlug:normalizedTitle`, so `"Ashes//Dust"`, `"Ashes // Dust"` and `"ASHES//DUST"` collapse into one expansion while a title two different artists both play stays on two.
- Expansion causes **no Firestore reads**. It renders from `hooks/useSongIndex`, which is memoized on the `shows` array already in `AppContext`. Verified in a real browser with 550 shows / 12,100 setlist entries: the index is built exactly once and stays at one build across 22 expand/collapse toggles and a sort change; zero backend requests are issued while toggling; expand latency stayed under 100ms including the test driver's own round-trip.
- `segueIn` added to each indexed performance. Segues are stored one-directionally (`tape` on a song means it ran into the next one, which is what the show detail setlist renders as its `> segue` line), so a song's segue-*in* is the previous song's flag. Rendered with the same `>` and "segue" vocabulary the show detail view uses.
- Missing set data still degrades to no set label rather than `Set undefined`/`Set null`, and a manually-added song renders identically to a setlist.fm-sourced one (with the existing "added by you" badge). Both are covered by tests.
- Six new cases in `lib/__tests__/songIndex.test.js` cover performance ordering, completeness and de-duplication, the single-performance case, the "no song can have zero performances" invariant, a song played twice in one show, and segue in/out direction. 14 tests pass.
- Fixed in passing: the numeric columns on this page were fixed-width `w-24` at every breakpoint, which left the song title roughly 20px wide on a 390px phone — unreadable before this change and worse with a chevron added. They are now `w-16 sm:w-24`, restoring a readable title column on mobile.

---

## [5.30.2] — 2026-09-04

### Fixed: Opening a Tour from "Add shows from a tour" Crashed the Page
- Picking any tour with a dozen or more shows blanked the page with "Application error: a client-side exception has occurred". Since most real tours are longer than that, the feature was effectively unusable.
- Root cause: `components/tours/TourBrowseModal.jsx` imported lucide-react's icon named `Map`. That import shadows the global `Map` constructor for the whole module, so the `new Map()` that groups a long tour's shows by month threw `Map is not a constructor`. The icon is now imported as `MapIcon`.
- Why nothing caught it: the shadowing is valid JavaScript, so it built cleanly and the deploy preview rendered fine — the throw only happens once a tour's show list crosses the twelve-show month-grouping threshold, which no build-time or unit check ever reached. Reproduced in a real browser against the built export before fixing.
- Also fixed in the same flow: when a setlist.fm function returned HTML instead of JSON (what the SPA catch-all serves if a function isn't deployed), the raw parser error `Unexpected token '<', "<!DOCTYPE "...` was shown to the user as though it were an explanation. All three lookups now report a readable message.

### Technical
- New `lib/__tests__/iconShadowing.test.js` scans `app/`, `components/`, `lib/` and `hooks/` for any module that imports a lucide icon whose name shadows a global constructor (`Map`, `Set`, `Image`, `Text`, `File`, …) *and* calls `new <Name>(`. lucide exports a lot of these names, and this repo's icon imports span multiple lines, so the scan is multi-line aware and strips comments from the whole import block before splitting on commas — doing that in the other order lets a comma inside a comment glue prose onto the next name, which made the first version of this scan pass on the very bug it was written for. It carries self-checks so it fails loudly rather than vacuously.

---

## [5.30.1] — 2026-09-02

### Fixed: Creating a Festival Failed With a Permission Error
- 5.30.0 split a festival into a shared canonical record (`festivals/{id}`) plus a private attendance record. `firestore.rules` gained a rule for that new collection — but **rules are not deployed by any build**, so in production the new collection had no rule at all, and Firestore denies every path it has no matching rule for. Creation died on its very first write.
- The rule itself was correct all along. **The fix is to deploy it** (`npm run deploy:rules`, or the workflow in #280); the changes below stop this class of failure from being invisible next time.
- A permission denial no longer says "Please try again" — retrying can never clear a rules denial. It now names what was actually refused.
- Festival names are validated against the same 120-character limit the rule enforces, as a form error naming the field. `normalizeFestivalName` expands `&` into ` and `, so a name comfortably under the limit could produce a normalized form over it and be rejected by Firestore with nothing pointing at the cause.
- Create now writes the user's own attendance record before the shared canonical one. Both writes can't be atomic (different collections, one of them shared), so one must fail second — and the orders are not equivalent. Canonical-first stranded a festival in the shared catalog that nobody attends, and `festivals` has `allow delete: if false`, so no client could ever remove it and it would surface forever in other users' join suggestions. Failing the other way leaves a record private to that user, already rendered as "Unavailable festival", which they can simply leave.

### Fixed: Security Rules Now Deploy Themselves
- The root cause above is not specific to festivals: security rules live in this repo but nothing deployed them. Netlify's build runs `test:pre-deploy && next build` and never touches Firebase, so `firestore.rules` only reached production when someone remembered `npm run deploy:rules` by hand. It broke favoriting a tour in 5.29.0 and creating a festival in 5.30.0, and would have broken the next rule change too.
- New `.github/workflows/deploy-firestore-rules.yml` deploys the same three targets as the local script (`firestore:rules`, `firestore:indexes`, `storage`) on any push to `main` that touches them, plus a manual trigger for deploying rules already on main.
- Authenticates with the `FIREBASE_SERVICE_ACCOUNT_JSON` repo secret the integration-test workflow already uses — no new credential to mint. The credentials file is written to the runner's temp directory rather than the workspace so it can't be swept into an artifact upload, and is removed even when the deploy fails.
- **Requires the service account to hold `roles/firebaserules.admin` and `roles/datastore.indexAdmin`.** The existing account was provisioned for Admin SDK reads and may not have them; the workflow fails with the IAM error naming the missing role if so.

### Technical
- `lib/festivalMatch.js` gains `FESTIVAL_NAME_MAX` and `festivalNameProblem`, so the form and the security rule state the same limit in one place.
- Unit tests: 5 new cases in `lib/__tests__/festivalMatch.test.js` covering the raw limit, the normalized-longer-than-raw case, and whitespace.

---

## [5.30.0] — 2026-09-02

### New: Add Every Show You Caught on a Tour, in One Go
- People don't remember their history one show at a time — they remember "I did five stops on Goose's Summer Tour 2025". **Add shows from a tour** on the Tours page does exactly that: pick the artist, pick the tour, tick the nights you were at, add them all in one action.
- Typing the whole thing at once works too — `Goose Summer Tour 2025` in the search box goes straight to that tour's show list. If it can't tell for certain where the artist name ends or which tour you meant, it drops you on the picker with what it did work out already filled in, rather than guessing and opening the wrong tour.
- Every show on the tour is listed in date order with its venue, city and whether a setlist exists yet — grouped by month for a long tour, filterable by city or venue, with select all / clear all and a live count on the button.
- **Shows you already have are marked and can't be re-added**, so this can't duplicate your history. A night at the same venue on the same date that you'd added by hand is caught even if you spelled the venue differently; one that's close but not certain is flagged as "may already have" and left for you to decide.
- A night with no setlist filed yet is still addable, flagged as setlist pending.
- Adding shows the progress as it goes. If some fail, the ones that worked are kept, the ones that didn't are named with the reason, and you can retry just those — it never claims success for a batch that partly failed, and never rolls the successes back. You can close the modal and it keeps going.
- Bulk-added shows are ordinary shows: full setlist, venue, artist, tour name, the lot. They appear on Tours, in runs, and in festivals exactly as hand-added ones do.
- A tour you already have shows from gets **Add more shows** on its own page, jumping straight to that tour's list with the nights you have already ticked off.

### Changed: Festivals Are Shared Now
- Festivals used to be private to whoever created them, so two friends who both went to Bonnaroo 2026 kept two unrelated copies. Now there's one festival, and each of you keeps your own shows and notes against it.
- **If someone's already added the festival you went to, you'll see it while you're typing** — name, dates, location — and joining it is one tap. Creating your own anyway is still one click, with the match still on screen; nothing is ever joined on your behalf, and nothing blocks you from creating.
- Different years never match each other. Bonnaroo 2025 and Bonnaroo 2026 are different festivals however identically they're spelled.
- Two festivals with the same name in different cities are both offered rather than one being picked for you.
- **Joining creates only your own record.** Your notes, your rating and the shows you attach are yours — invisible to everyone else at the same festival.
- The person who created a festival can edit its name, dates and location, and their changes show up for everyone. Everyone else edits their own notes, and the form says so plainly instead of showing greyed-out boxes.
- **Leaving** replaces deleting. It removes the festival from your list and keeps every show you'd attached — they go back to being ordinary shows in your history. It never affects anyone else's copy, not even if you're the one who created the festival.

### Fixed
- Firestore rules for starred tours (added in 5.29.0) checked only the `userId` field and not the document id, so a signed-in user could overwrite another user's starred tours. Landed on `main` after the 5.29.1 notes went out; documented here.

### Technical
- **setlist.fm still has no tours endpoint** — verified against the current 1.0 resource list (artist, setlist, venue, city, country, search, user; `tour` is a filter on `/search/setlists`, not a resource). Tour discovery therefore aggregates distinct `tour.name` values off an artist's setlists. `netlify/functions/get-artist-tours.js` is reworked for it: the 8 most recent pages walked *serially* with a 200 ms gap and an 8 s budget (the old version fired 3 pages in parallel, exactly the burst that earns a 429), results cached 24 h in the existing `setlistCache` collection under a `tours_` prefix, and 404 / 429 / timeout each surfaced distinctly — a failed request never renders as an empty tour list. Tour groups are keyed by normalized name *plus year*, so a name reused across years stays two entries.
- New `netlify/functions/get-tour-shows.js` pages `/search/setlists?artistMbid=&tourName=` for one tour's full show list, same paging discipline, cached 12 h under `tourshows_`.
- New `lib/tourBrowse.js` (+ 24 unit tests): tour-name normalization, the conservative free-text parse (leading tokens tried as an artist name, capped at three, resolved only on an exact name match), and the already-added rule — `setlistfmId` first, then artist + date + `venuesFuzzyMatch`, with a same-artist-same-date-different-venue case reported as a weaker signal rather than folded into either answer.
- `addShow` was not safe to call in a loop: it derives its doc id from `Date.now()` and closes over the render's `shows` array. Its document construction and Firestore write are now `buildShowDoc`/`writeShowDoc`, ids come from a monotonic counter, and the new `addShowsFromTour` writes through the same pair — so there is one add path, not two. It writes one document at a time rather than as a batch, because a batch is all-or-nothing and partial failure is the normal case here. Aggregates (profile, community stats, rank, artist image) run once at the end instead of per show.
- **Festivals are now two documents.** `festivals/{id}` is the shared canonical record (`name`, `nameNormalized`, `startDate`, `endDate`, `location`, `edition`, `createdBy`, timestamps) and holds nothing personal; `users/{uid}/festivals/{id}` keeps its existing path and id and now holds `festivalId` plus the user's own notes and rating. No canonical field is copied onto the attendance record — that duplication is exactly the drift being removed, and it's why a creator's date correction is immediately visible to everyone who joined. `loadFestivals` joins the two at read time.
- A show's `festivalId` still points at the **attendance** record, not the canonical festival, so no show document had to be rewritten and pre-5.30.0 `/festivals/?festival=<id>` links still resolve.
- New `lib/festivalMatch.js` (+ 24 unit tests) holds the match rule with named constants, the way the run rule is defined: `MAX_START_DATE_GAP_DAYS = 3`, `MIN_NAME_SIMILARITY = 0.6` (token-overlap/Jaccard, chosen over edit distance because festival names differ by whole words), `MIN_NAME_LENGTH = 3`. Names are normalized (lowercase, punctuation and leading articles stripped, whitespace collapsed, trailing year dropped); the date test is a hard gate that no name similarity can override, which is what keeps Bonnaroo 2025 and Bonnaroo 2026 apart; location is a ranking tiebreaker and never rejects a candidate on its own.
- The dedup lookup is two bounded queries, both single-field ranges served by Firestore's automatic single-field indexes — a `nameNormalized` prefix range and a `startDate` window — unioned and then run through the real rule client-side. No composite index is needed, so `firestore.indexes.json` is unchanged.
- `firestore.rules` gains one collection, `festivals`, modelled on the existing `venues` block: readable by any signed-in user, creatable by any signed-in user with field validation (required keys present, no extra keys, name 1–120 chars, both dates `yyyy-MM-dd`, end not before start), updatable only by `createdBy` or the admin account with `createdBy` pinned, and **never deletable by a client**. The per-user rule is unchanged. This is the only place anything became readable to more people — festival names, dates and locations, which is the entire point of the change; no personal field did.
- New `netlify/functions/admin-migrate-festivals.js`, dry-run by default, following the `admin-cleanup-duplicates` conventions. Groups every user's existing festivals by the same match rule (ported into the function, since it's CommonJS with no `@/lib` resolution), creates one canonical per group with the earliest-created record winning every field, and repoints each user's record in place. It reads and writes no shows, deletes no notes or ratings, logs every disagreement between group members instead of silently picking, and leaves any record that fails to write exactly as it was — which still renders on that user's Festivals page. Idempotent in both directions: it seeds its grouping from the canonical festivals already in the catalog, so a rerun reuses them and a record that failed the first time joins the canonical the first run created. `scripts/festival-migration-dryrun.js` exercises the planner offline against fixtures covering the merge, the edition guard, same-name-different-city, single-day, and year-boundary cases.
- `DeleteFestivalModal` becomes `LeaveFestivalModal`.

---

## [5.29.1] — 2026-09-02

### Changed: Festival Lineup Search Uses the Festival's Own City and Dates
- The lineup search no longer asks you to type anything. A festival already knows its name, location and date range, so the search just uses them — the modal shows what it's searching and you press one button.
- **How it finds a lineup now:** setlist.fm has no festival entity *and no date-range parameter* — only an exact `date` and a `year`. A festival is therefore reconstructed as "everything logged in this city on these days", querying one exact date per festival day. This matters: a year-scoped city query returns that city's whole year newest-first, so for anywhere busier than a small town the festival's dates fall off the end long before the page cap. The per-day query returns the festival and nothing else.
- City is now the primary key rather than the venue, because a festival's setlist.fm venue is its grounds, not its name — BottleRock is logged at "Napa Valley Expo", Bonnaroo at "Great Stage Park". Searching the city on the right days finds those without having to know either. Venue-name resolution, and a year-scoped venue/tour-name search, remain as fallbacks when a festival has no location set.
- **New "By artist" mode** — for a festival setlist.fm covers thinly, type just the band you saw; the dates and city are already filled in from the festival. Same bulk-select, same dedup, same one-action add.
- A festival with no location gets a note explaining that adding its city sharpens the search, rather than silently returning worse results.

### Technical
- `netlify/functions/search-festival-lineup.js` reworked around day-scoped queries: `daysInWindow` enumerates the festival's days in UTC (so month/year boundaries are exact and no local timezone shifts a day, capped at 10), and each day's query is issued in parallel rather than in series. Strategy order is now city+date → venue+date → venue+year → tour/venue-name, with the chosen one reported back as `strategy` for debugging. New `artist` parameter drives the single-artist mode.
- Unit tests: 11 new cases in `lib/__tests__/festivalLineup.test.js` covering day enumeration (multi-day, single-day, month and year boundaries, the cap, malformed and reversed windows) and location parsing.

---

## [5.29.0] — 2026-09-02

### Fixed: Festivals You'd Already Created Didn't Open
- Root cause: 5.28.0 moved a festival's detail page onto a `/festivals/<id>` dynamic route. This app is a static export (`output: 'export'`), where a dynamic segment only ever serves the exact paths listed in `generateStaticParams` — in practice just the `_` placeholder. Every real festival id fell through `netlify.toml`'s `/* → /index.html` catch-all, which boots the app on the My Shows page: clicking one of your festivals silently dumped you somewhere else, so festivals you'd created looked like they'd vanished. (The same constraint is why `/songs`, `/runs` and `/tours` all use query params.)
- Festival detail now lives at `/festivals/?festival=<id>`, the form 5.28.0 had been *redirecting away from*. Old `/festivals/<id>` links 301 to the new URL.
- The list also shows a loading state on first paint instead of the "no festivals yet" empty state, and a festival read that Firestore rejects now says so rather than looking like an empty account.
- Fixed a related crash: every error path in the app calls `setToast({ message, type })`, but the toast rendered its value directly as a React child — an object, which throws and takes the whole page down. So a failed festival write showed a blank screen instead of an error. Toasts now render the message (in red for errors).
- The create/edit festival form no longer keeps the previous festival's values the next time it's opened.

### New: Search a Festival's Lineup and Bulk-Add the Bands You Saw
- Adding shows to a festival no longer means picking one at a time from shows you'd already logged. "Search lineup" on a festival looks the event up on setlist.fm and returns every band that played it inside the festival's own dates, as one checkbox list — tick everyone you actually saw, add them all in one action.
- Each pick does double duty: it's logged as one of your shows (with its full setlist, same as a normal setlist.fm import) *and* attached to the festival.
- Anything you'd already logged is detected and attached rather than duplicated, using the same artist + venue + date check the manual add and setlist.fm import already run. Already-logged results are labelled as such in the list.
- A set that's already in a *different* festival is reported instead of being moved silently, with a "move it here anyway" confirmation — same behaviour as the existing picker.
- If setlist.fm has no lineup for what you typed, the search says so and points you back at the "pick from my own shows" flow. Festival creation never depends on the search succeeding.

### New: Tours Filtering, Favorites, and First-Timers
- The Tours list gains filters for year, artist, and favorites, plus a text filter, and now sorts by the number of stops you caught by default (the tour you followed hardest first) — with Recent / Artist / Rating as alternatives.
- Tours can be starred as favorites, from either the list or a tour's page. Same star convention as the Wishlist.
- A tour's page gains "New songs on this tour": every song whose first-ever performance in *your* logged history landed on one of that tour's stops, with the date and venue you first heard it and a link to the song's page. A tour with no first-timers gets a proper empty state.
- Everything on a tour's page that represents something else now links to it: each stop opens that show, the artist and each stop's venue drill into your shows there, and every new song opens its song page — with the same chevrons and hover states as the rest of the app.
- A show's tour name is now a link to that tour, on both the show detail header and the Show Stats card. Shows whose tour name doesn't resolve to a tour in your history stay plain text rather than linking somewhere empty.

### Changed: Wishlist Page Order
- The per-artist Wishlist now reads, top to bottom: **Songs I want to see** (your starred songs), **All songs**, then **The songs I've seen** — stacked full-width rather than side-by-side columns, so it reads the same way on a phone.
- "All songs" is new: setlist.fm's full live catalog for that artist unioned with everything you've logged, so seen, unseen and starred songs are all in one list, all starrable, with play counts and a "you've seen this N×" marker. It replaces the old "songs you haven't seen" list rather than adding a fourth section.
- Star toggles, play counts and persistence are unchanged.

### Technical
- New `lib/favoriteTours.js` + `hooks/useFavoriteTours.js` — one `favoriteTours/{uid}` doc holding a map of starred tour keys. Top-level collection + owner-uid field, the same shape (and for the same security-rule reason) as `wishlists`; `firestore.rules` gains a matching owner-only block including the `resource == null` read clause.
- New `netlify/functions/search-festival-lineup.js`. setlist.fm has no festival entity and no date-range parameter, so a festival lookup resolves the typed name to venues via `/search/venues`, pages that venue's `/search/setlists` for the year, filters to the festival's window client-side, and collapses to one entry per artist/date (keeping the fuller setlist when an artist played twice in a day). Caches into the existing `setlistCache` collection under a `festival_` key prefix.
- New `importShowsToFestival` in `context/AppContext.jsx`: one batched Firestore write for the new shows, then the existing `attachShowsToFestival` for all of them, so there's still only one attach path. It doesn't loop `addShow`, which derives its doc id from `Date.now()` and closes over the current `shows` array — N calls in a row would collide ids and clobber state.
- `lib/runIndex.js` gains `tourHref`, per-tour `years`, and `newSongsOnTour` (cross-references a tour's stops against `lib/songIndex.js`'s existing `firstSeen`, rather than aggregating performances a second time). `lib/festivalGrouping.js` gains `festivalHref`, now the single source for festival links.
- Removed `app/festivals/[festivalId]/`; `app/festivals/page.jsx` serves both list and detail.
- Unit tests: 7 new cases in `lib/__tests__/runIndex.test.js`, new `lib/__tests__/festivalLineup.test.js` (8 cases).

---

## [5.28.0] — 2026-09-01

### New: Create & Manage Festivals
- Festivals are now something you create, not something the app guesses at: give one a name, a date range, an optional location and notes, then attach any of your existing shows to it from a searchable picker (defaults to shows within the festival's dates, but you can search outside that range too).
- The Festival detail page groups your attached shows by day, lists every artist you caught (each linking to that artist's shows), and shows attended / distinct artists / days / your average rating across the festival.
- Shows attached to a festival get a small badge on the Shows list and on the show detail page (alongside the "Night N of M" run badge when both apply — a show can be part of a run and a festival at the same time).
- A show can only belong to one festival at a time — trying to attach a show that's already in a different one surfaces that instead of silently double-attaching, so you can choose to move it.
- Deleting a festival only removes the grouping — the shows in it are never touched.
- **Known limitation:** festivals are private to the account that creates them (same per-user storage as the rest of your data) — they aren't shared or deduplicated across users yet. Two friends at the same festival each create and maintain their own copy. A cross-user festival directory is a possible future migration, not part of this release.

### Changed: Tours Get Their Own Page; Notifications & Activity Move Under Profile
- Tours moves out from a tab on the Shows page into its own sidebar entry at `/tours`, with a proper landing list (sorted most-recent-first) in addition to the existing per-tour detail view.
- Notifications and Activity are no longer top-level sidebar entries — they're now reached from the Profile page (same pattern as the existing Friends link), at their same URLs (`/notifications`, `/activity`). Profile's sidebar badge now combines pending friend requests/invites and unread notifications, since it's the one place that count surfaces now.

### Removed: Auto-Detected Festivals
- The 5.27.0 "Tag a Show as a Festival" auto-detection/tagging feature (`lib/festivalIndex.js`, the `isFestival`/`festivalName` fields on Show, the "Tag as festival" control on the show detail page) is fully replaced by the explicit model above. Old tagged shows keep their `isFestival`/`festivalName` fields in Firestore as harmless orphaned data — the app simply no longer reads them.

### Technical
- New per-user Firestore subcollection `users/{uid}/festivals/{festivalId}` — `{ name, startDate, endDate, location, notes, createdAt, updatedAt }`. The link to a show is `festivalId` on the Show doc (not `showIds` on the Festival) since shows are already loaded in full into `AppContext`, making a client-side filter by festivalId cheap and always in sync.
- `context/AppContext.jsx` gains Festival CRUD (`createFestival`, `updateFestivalData`, `deleteFestival`) plus `attachShowsToFestival` (single batch write, enforces one-festival-per-show) and `detachShowsFromFestival`.
- New `lib/festivalGrouping.js` (pure day-grouping/stats over a festival's attached shows, reusing `formatDate`/`parseDate` so a festival spanning a year boundary groups correctly) wrapped by `hooks/useFestivalShows.js`, mirroring the existing `lib/runIndex.js` / `hooks/useRunIndex.js` pattern.
- New dynamic route `app/festivals/[festivalId]/`, following the same pattern as `app/shows/[id]/`; the old `/festivals/?festival=` query-param form now redirects to it.
- `firestore.rules` gains an owner-only rule for the new `festivals` subcollection; no new composite index was needed since all festival reads run client-side against the already-loaded `shows` array.
- Also includes the one-time changelog popup shown after login, shipped just after 5.27.0 but not previously called out here.

---

## [5.27.0] — 2026-08-31

### New: Tag a Show as a Festival
- Show detail pages get a "Tag as festival" control — name it (e.g. "Bonnaroo 2023") and it now shows up under the Festivals tab, even if you only logged one artist's set there.
- Festival grouping (`lib/festivalIndex.js`) previously only auto-detected a festival when 2+ distinct artists shared the same tour name — the common case of logging just your own artist's set at a festival was invisible to it. A manually tagged show now forms (or merges into) a festival group on its own.
- Tagged and auto-detected shows for the same event name merge into a single festival rather than splitting into two.

### Technical
- `Show` documents gain optional `isFestival` (boolean) and `festivalName` (string) fields, written via the existing generic `updateShowData`.
- Unit tests: 4 new cases in `lib/__tests__/festivalIndex.test.js`.

---

## [5.26.0] — 2026-08-31

### Changed: Bust-Out Severity
- Severity now weighs both shows and time since a song was last played, taking whichever band it clears first: minor at 50+ shows or 1+ year, major at 100+ shows or 2+ years, epic at 5+ years (no show-count band for epic).
- `netlify/functions/get-artist-song-stats.js` now also returns `showDates` (every distinct date the artist played across the fetched setlists) so "shows since" can be counted, not just days elapsed.
- The Profile setting is now a Sensitivity multiplier (`userProfiles/{uid}.bustOutSensitivity`, replacing `bustOutThresholdDays`) that scales both dimensions of every band together.

### New: Wishlist Last-Played
- The Wishlist column on `/wishlist` now shows how long it's been since each starred song was last played live, computed from the same setlist.fm catalog data already fetched for that page — no new call.

### Technical
- `lib/utils.js` gains `humanizeGapDuration` (moved out of `SongDetailView.jsx`, now shared with `WishlistView.jsx`).
- `hooks/useBustOutThreshold.js` replaced by `hooks/useBustOutSensitivity.js`.

---

## [5.25.0] — 2026-08-31

### New: Bust-Out Detection
- Setlists automatically flag bust-outs — songs returning after a significant absence — directly on the song name, no manual tagging required.
- Severity bands: 🔥 minor (90–180 days), 🔥🔥 major (180–365 days), 🔥🔥🔥 epic (1+ year). Tapping a badge expands the previous performance's date/venue with a link to it.
- User-configurable threshold (30/60/90/180/365 days) at Profile → Bust-Out Threshold, stored on `userProfiles/{uid}.bustOutThresholdDays`.
- Show detail pages get a "This show featured N bust-outs" sidebar card; song pages show the user's own personal bust-out status via their existing gap data.

### Technical
- `lib/bustOuts.js` computes bust-outs on demand from an artist's setlist.fm play history (reuses `get-artist-song-stats`, sharing its existing `song_stats_${mbid}` cache) merged with the user's own logged performances — no new Firestore collection, Cloud Function, or background job. This also means historical shows get bust-out flags immediately on first view, with no batch backfill needed.
- New: `hooks/useBustOutAnalysis.js`, `hooks/useBustOutThreshold.js`, `components/profile/BustOutSettings.jsx`.
- Unit tests: `lib/__tests__/bustOuts.test.js`.

---

## [5.24.0] — 2026-08-31

### New: Venue Bucket List
- Add a venue (not a specific show) to your Bucket List — a new "Venues" tab on `/bucket-list`, and an "Add to Bucket List" button on every venue page.
- Daily scheduled job (`netlify/functions/venue-bucket-list-notifications.js`) cross-references favorite artists' upcoming Ticketmaster listings against every user's bucket-list venues and sends a `venue_bucket_list_match` notification (push/email/both, configurable in Profile → Notifications) on a hit.
- New Firestore collection: `bucketListVenues`. Requires `npm run deploy:rules`.

---

## [5.23.0] — 2026-08-31

### New: Venue Verification
- Venue owners/managers apply to verify a venue (proof of ownership/management upload); reviewed in a new admin dashboard at `/admin/venue-verifications`.
- Verified venues show a blue checkmark, get a Venue Management Dashboard (`/venue-dashboard/[venueKey]`) to edit info, upload official photos, and post announcements.
- Users can report unverified venues claiming to be official, duplicates, or inaccurate listings.
- Introduces the app's first real Venue entity (`venues` collection + `/venues/[venueKey]` page) — previously venues only existed as denormalized text on each show.

### New: Year in Review
- Automatic annual concert recap (top artist, favorite venue, most-heard song, top-rated shows, achievements/milestones) at `/year-in-review/[userId]/[year]`, surfaced via a home-page banner mid-December through February.
- Shareable as a downloadable image (canvas-rendered), native share sheet, Twitter, email, or a public link with a per-year privacy toggle.

### Technical
- New Firestore collections: `venues`, `venueVerificationApplications`, `venueAnnouncements`, `venuePhotos`, `venueReports`, `yearInReviews`.
- New Storage paths: `venueVerificationDocs/`, `venuePhotos/`.
- Requires `npm run deploy:rules` before these features work in production.

---

## [4.0.0] — 2026-04-20

### Overview
Version 4.0 is a full design-system overhaul. Every screen has been rebuilt on a unified set of UI primitives, a consistent token-based Tailwind theme, and a new layout shell — while preserving all live data fetching, Firebase auth, and routing behaviour from v3.

---

### New: UI Primitive Library (`components/ui/`)

17 composable primitives replace one-off inline patterns throughout the codebase:

| Component | Purpose |
|-----------|---------|
| `Avatar` | User/artist avatar with fallback initials |
| `Badge` | Status and count badges |
| `Button` | Primary / secondary / ghost / danger variants |
| `Card` | Surface card with hover and active states |
| `Divider` | Horizontal rule with optional label |
| `EmptyState` | Illustrated empty-list placeholder |
| `Input` | Text input with label, error, and icon slots |
| `Modal` | Accessible dialog with backdrop dismiss |
| `PageHeader` | Page title + subtitle + action slot |
| `RatingStars` | Interactive 1–5 star rating |
| `SearchField` | Debounced search input |
| `SectionHeader` | Section heading with optional action |
| `Select` | Styled native select |
| `Skeleton` | Loading placeholder blocks |
| `Spinner` | Animated loading indicator |
| `StatTile` | KPI tile (value + label + trend) |
| `Tabs` | Horizontal tab bar |
| `Tag` | Pill label for genres/tags |
| `Textarea` | Multi-line input |
| `Tooltip` | Hover tooltip |

All primitives are exported from `components/ui/index.js` for single-import convenience.

---

### New: App Shell & Layout (`components/layout/`)

- **`AppShell`** — Root layout wrapper; wires sidebar (desktop) and mobile header/tab-bar together
- **`Sidebar`** — Collapsible desktop navigation with brand mark, nav links, and user avatar
- **`MobileHeader`** — Top bar for mobile with logo and notification slot
- **`MobileTabBar`** — Bottom tab bar for mobile (Shows / Stats / Search / Friends / Profile)
- **`AppFooter`** — Minimal footer with version and links

---

### New: Feature Components

**Shows**
- `ShowCard` — Grid card with cover art, artist, venue, date, and rating
- `ShowRow` — Compact list row variant
- `ShowHero` — Full-bleed hero for the show detail view
- `ShowCover` — Responsive cover image with gradient overlay
- `SetlistView` — Segmented setlist display with song numbers and encore marker
- `SideCard` — Sidebar related-show card

**Stats**
- `TopList` — Ranked list with bar-chart visualisation
- `YearHeatmap` — GitHub-style activity heatmap by year

**Profile**
- `ProfileHero` — User cover + avatar + display name header
- `AchievementCard` — Badge/milestone card

**Friends**
- `FriendCard` — Friend avatar, name, mutual-shows count, and action buttons

**Search**
- `SearchBox` — Full search UI with instant results
- `ResultRow` — Unified result row for artists, venues, and shows

**Upcoming**
- `UpcomingItem` — Upcoming-show list item with ticket-link CTA

---

### New: Brand Components (`components/brand/`)

- `LogoMark` — SVG pin icon, scalable
- `Wordmark` — "mysetlists.net" lockup (green + orange + gray)
- `Pick` — Standalone location-pin icon component

---

### Updated: App Pages

All pages in `app/` now import from the design system instead of ad-hoc markup:

- `app/shows/page.jsx` — Rebuilt with `ShowCard`, `PageHeader`, `AppShell`
- `app/stats/page.jsx` — Rebuilt with `StatTile`, `TopList`, `YearHeatmap`, `Tabs`
- `app/friends/page.jsx` — Rebuilt with `FriendCard`, `EmptyState`
- `app/profile/page.jsx` — Rebuilt with `ProfileHero`, `AchievementCard`, `StatTile`
- `app/search/page.jsx` — Rebuilt with `SearchBox`, `ResultRow`
- `app/upcoming/page.jsx` — Rebuilt with `UpcomingItem`, `EmptyState`

Real Firebase/API data fetching is **unchanged** — only presentation layer swapped.

---

### Updated: Tailwind Design Tokens

`tailwind.config.js` now maps CSS custom properties to semantic token names:

```
brand.DEFAULT / brand.light / brand.subtle   → green palette
amber.DEFAULT / amber.light / amber.subtle   → orange palette
base / surface / elevated / hover / sidebar  → background layers
subtle / active                              → border strengths
primary / secondary / muted                  → text hierarchy
success / danger                             → semantic states
theme-sm / theme-md / theme-lg / theme-xl   → shadow scale
```

---

### Updated: Streaming Links

- New `components/StreamingLinks.jsx` — renders Spotify, Apple Music, YouTube, and Bandcamp links from `lib/streamingPlatforms.js`
- `lib/streamingPlatforms.js` — platform metadata and deep-link helpers

---

### Other Changes

- `components/LandingPage.jsx` — Refreshed with new brand components and design tokens
- `components/SetlistEditor.jsx`, `ShowForm.jsx`, `TagFriendsModal.jsx` — Refactored to use UI primitives
- `components/WhatsNewModal.jsx` — Updated to surface v4.0 release notes in-app
- `e2e/` smoke tests updated for new component selectors

---

## [3.17.0] and earlier

See git history for previous release details.
