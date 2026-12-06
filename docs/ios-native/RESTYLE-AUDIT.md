# Setlist-First restyle: Part 1 audit (2026-12-05)

**Answered by Phillip (2026-12-05), Part 1 approved:**
- **Light mode:** ship dark now, light palette later (option b). Colors stay in the asset catalog; no screen hard-codes a color.
- **Saved searches:** move to Firestore, shared by web and app (option b), in its own web + rules + native PR before the Shows-tab toggles.
- **Advanced-search contract:** shared `fixtures/advanced-search/` run by JS and Swift; that PR bumps web, Capacitor and native and wires `advancedSearch.test.js` into `test:unit`.
- **Gap, debut and bustout data:** Phish-only (`sourceGap`) for now; tags stay hidden where there's no data. "New for you" and the Chase list are computed on the device. No server change.

Read-only audit for the native restyle (Setlist-First look, web-parity filters, segmented Me). Native is at **4.0.59** on `main`; no open PRs. Sources: the brief, the Setlist-First canvas (artboards SF01–SF30), `DECISIONS.md`, and the code. `claude/design-direction-setlist-first.md` is not in the repo (nor anywhere on this Mac); this audit works from the brief and the mockups.

---

## 1. Design system

### What `Packages/DesignSystem` defines today

| Area | Today | File |
|---|---|---|
| Colors | `BrandColor` enum, 17 named colors in `Colors.xcassets` (any + dark appearances, identical values): `brand #10B981`, `brandLight`, `brandSubtle` (12%), `amber #FFB700`, `amberLight`, `amberSubtle`, `accentPurple`, `bgBase #2A2A4E`, `surface #1F1F3A`, `surfaceHover #35355E`, `textPrimary #F5F5F5`, `textSecondary #B0B0B0`, `textMuted #82829C`, `borderSubtle`/`borderActive` (green at 15%/40%), `success`, `danger #E05555` | `Colors.swift` |
| Color contract | `fixtures/design/tokens.json` is checked against the catalog (`TokenTests`) **and** against the web's `app/globals.css` (`lib/__tests__/designTokens.test.js`). D-5: "the colors are the web's" | `TokenTests.swift`, `DECISIONS.md:65, 142` |
| Spacing | `Space.x1…x8` (4–32) | `Metrics.swift` |
| Radii | `Radius.lg 8`, `xl 12` (default card), `xl2 16`, `xl3 24`; `RoundedRectangle.brand(_:)` continuous | `Metrics.swift` |
| Touch | `TouchTarget.minimum 44` | `Metrics.swift` |
| Type | `TypeScale xs…xl4` (12–36) mapped to text styles; `Font.brand(_:weight:)`, `Font.jakarta(size:weight:relativeTo:)`; Plus Jakarta Sans variable TTFs registered from the bundle | `Typography.swift`, `Fonts.swift` |
| Surfaces | `brandCard(radius:)` (Liquid Glass on iOS 26, `surface` + `borderSubtle` on 18), `brandScreen()` (navigation container background + hidden list background), `brandRow()` (`listRowBackground(surface)`), `brandBackground()` | `Surfaces.swift` |
| Mono | **Nothing.** 55 ad hoc `.monospaced` and 51 `.monospacedDigit` call sites in Features | — |

Usage in Features: `brandRow` 228, `brandScreen` 61, `brandCard` 33, `.jakarta(` 376, `Font.brand` ~150, `Space.x*` 484, `Radius.*` 75. Color tokens by use: `brand` ~366 (includes `.brand(` font calls), `textSecondary` 146, `textPrimary` 127, `textMuted` 110, `amber` 105, `surface` 25, `borderSubtle` 23, `success` 18, `brandLight` 18, `surfaceHover` 16, `danger` 14, `accentPurple` **0**.

### Proposal: keep the semantic names, re-point the values

Nearly every screen already draws through `BrandColor`, so changing what the names resolve to restyles the whole app in one step. Part 2 then adds the few roles the mockups need.

| Role (existing name) | New value | Note |
|---|---|---|
| `bgBase` | `#0D1B26` | background |
| `surface` | `#132634` | raised surface, cards, rows |
| `surfaceHover` | `#1C3242` | pressed/selected; used in the mockups |
| `borderSubtle` | `#23394A` | separators |
| `borderActive` | `#2E4A5E` | strong borders, outlined tags |
| `textPrimary` | `#E8EEF2` | |
| `textSecondary` | `#9FB3C2` | |
| `textMuted` | `#8A9FAF` (new, not in the mockups) | the mockups have two text levels; the app uses a third 110 times. `#8A9FAF` passes 4.5:1 on bg, surface and surfaceHover |
| `brand` | mint `#34D399` | primary actions, set labels, debuts, ratings (the mockups color ratings mint) |
| `brandSubtle` | mint at 12% | |
| `danger` | `#F87171` | the mockups' destructive red |
| new `bustout` | orange `#FB923C` | bustouts and gaps |
| new `onAccent` / `onBustout` | `#062A1D` / `#2A1300` | text on filled mint / orange tags |
| retire | `amber*`, `brandLight`, `success`, `accentPurple` | `amber` (ratings, highlights) folds into mint; `success` into mint; `accentPurple` is unused |

**Contrast (WCAG, text):** every text pair passes 4.5:1 on bg, surface and surfaceHover. The lowest: `danger` on surfaceHover 4.79, `bustout` on surfaceHover 5.86, `textSecondary` on surfaceHover 6.12. On filled tags: `onAccent` on mint 8.05, `onBustout` on orange 7.79. Mint and orange are close in lightness (0.50 vs 0.41), so they can't be told apart without color vision: the "gap N" / "debut" label is required, as the brief says. Borders `#2E4A5E` on surface are 1.67:1, fine for decoration; the outlined "+N friends" tag carries its meaning in text.

**The web parity contract has to split.** The new palette is native-only, so `fixtures/design/tokens.json` can no longer describe both. Plan: add `fixtures/design/native-tokens.json`, point `TokenTests` (and the `DesignTokens.json` symlink) at it, leave the web's table and test alone, and amend D-5 in `DECISIONS.md` ("native uses the Setlist-First palette; the web keeps its own"). That stays a native-only PR (`fixtures/`, `docs/`, `ios-native/`).

**New pieces in Part 2:**
- Mono: `Font.mono(_ step: TypeScale, weight:)` = `.system(size:weight:design: .monospaced)` relative to the step's text style, plus named styles `monoDate`, `monoLabel` (set labels, uppercase), `monoCount`, `monoCaption`. Then the 106 ad hoc call sites move to them over Parts 3–8.
- Radii: `Radius.card 16`, `Radius.tile 12` (tiles and buttons), `Radius.tag 6`; the card default moves 12 → 16.
- Cards: the mockups draw flat raised cards with a hairline border. **Recommendation:** content cards become solid `surface` + `borderSubtle` on both iOS 18 and 26, and glass stays on the system chrome (bars, tab bar, sheets, toolbars), which is where Apple puts it. Today `brandCard()` is glass on 26; this changes that.

### Screens that hard-code a color

Outside DesignSystem (tests excluded):

| File | What |
|---|---|
| `Media/MediaViewer.swift` | 9: black backdrop, white text/controls, `.white.opacity(0.7)`, `.tint(.red)`. A full-screen photo viewer; black/white is right here, but they should become named tokens (`mediaBackdrop`, `onMedia`) so the grep is clean |
| `Auth/AccountViews.swift` (3), `Auth/EmailSignInView.swift` (2), `Auth/SignInView.swift` (1), `Auth/GateViews.swift` (2) | `.foregroundStyle(.red)` for errors → `danger` |
| `Auth/SignInView.swift:183` | `ASAuthorizationAppleIDButton` `.white` style: Apple's required button, stays |
| `Stats/StatsHome.swift:582, 591` | heatmap top level `Color(red: 0x8A…)` and `Color(white: 0.96)` |
| `Stats/YearInReviewViews.swift:183` | gradient of two RGB colors |
| `Venues/VenueViews.swift:710` | `Color.verified` blue `#3B82F6` |
| `Friends/FriendsHome.swift:154` | `.tint(.gray)` |

Also off-palette: **116 uses of the system `.secondary`** (and 2 `.tertiary`, 3 `.primary`) in 25 files, which render iOS's gray, not `#9FB3C2`: `Comments/CommentsSection`, `Auth/SignInView`, `Auth/AccountViews`, `Auth/GateViews`, `Bands/PosterViews`, `Alerts/BandAlertViews`, `Me/ProfileExtrasViews`, `Me/HelpViews`, `Me/MeView`, `Me/BlockedAccountsView`, `Me/PushViews`, `Venues/VenueViews`, `Friends/ShowSocialViews`, `Friends/PersonSheet`, `Friends/ActivityViews`, `Friends/FriendsHome`, `Friends/AddFriendSheet`, `Friends/TagFriendsSheet`, `Shows/ShowExtrasViews`, `Shows/ImportShows`, `Stats/YearInReviewViews`, `Notifications/NotificationsView`, `Media/MediaUploadSheet`, `Media/ShowMediaSection`, `Media/SetlistPhotosScreen`. Part 2 converts these and the table above, so the acceptance grep is clean from Part 2 on.

---

## 2. Light mode

**The app is dark only today**, forced twice: `UIUserInterfaceStyle = Dark` in `Config/Info.plist:70` and `.preferredColorScheme(.dark)` in `App/MySetlistsApp.swift:19` ("dark only in v1", D-5). Every color set's "any" and "dark" appearances are identical, so nothing has a light value.

Options (your call):
- **(a) Force dark permanently.** No extra work. The mockups are dark only. Risk: none for the restyle; some users want light.
- **(b) Ship dark now, light palette later.** Also no extra work now, provided tokens stay in the asset catalog (they will) and no screen hard-codes a color (the Part 2 sweep). A light palette later is a catalog change, a mockup pass for contrast, and removing the two overrides; roughly 2–3 days plus design time.

**Recommendation: (b).** It costs nothing extra in these PRs: the catalog already has an appearance slot per color, and the sweep is required anyway.

---

## 3. Setlist data on cards, by source

All sources go through `normalize-show` (`lib/normalizeShow.js`); `sanitizeSong` keeps what the adapter wrote. Swift decodes `set`, `setBreak`, `tape`, `transitionMark`, `footnote`, `jamchart`, `jamchartNote`, `sourceGap`, `debut`, `songId`, `songSlug`, `rating`, `comment` (`Core/Models/Show.swift:132-186`); it does **not** decode `duration` or the song's `tags`.

| Field | elgoose | phish.net | Internet Archive | setlist.fm |
|---|---|---|---|---|
| Set / encore | yes (`set`) | yes | partial: only when the tape description has set headers; tracks-only tapes aren't written | yes |
| Segues | yes (`transitionMark` `>`/`->`) | yes | yes (parsed from the description) | **no** (see the bug below) |
| Durations | no (upstream `tracktime` not mapped) | no | no (stripped) | no |
| Gap | no | yes, `sourceGap` (field names marked unverified against live phish.net) | no | no |
| Debut | no (hard-coded `false`) | no (hard-coded `false`) | no | no |
| Jam chart | yes (`jamchart`, `jamchartNote`) | yes | no | no |

Relisten is a recordings source only; it never writes a setlist.

So on stored shows:
- **Durations: no source stores one.** The mockups' `22:14` can't be filled; the duration slot stays hidden everywhere.
- **Debut: never true from any source.** The web shows a debut from the user's own `tags` on a song, which Swift doesn't decode.
- **Gap: Phish only** (`sourceGap`, decoded but displayed nowhere today, on web or iOS).
- **Band-wide per-performance gaps exist off the show**, in the artist snapshot's `shows/<slug>.json` (where a `null` gap means a debut), for the four full-archive bands (Goose, Phish, Umphrey's, King Gizzard). A bustout there is a gap of **50+ shows** (`BUST_OUT_MIN_GAP`). Native only reads that data for posters (`/api/artist-shows?slug=&code=`, which needs a selection code).

**Missing server function (flag, not building it):** nothing gives the app "gaps and debuts for this one show". To show "gap N", "debut" and "N bustouts" for Goose/Umphrey's/KGLW, the server would need either those fields written onto the show's setlist by `normalize-show`/resync from the snapshot, or a small read endpoint keyed by artist + date. Without it, those tags appear only for Phish gaps (and debuts only from user tags, once Swift decodes `tags`). Per the rules, the tags stay hidden when empty, so Parts 2–4 can ship without it.

**Pre-existing bug (both platforms, not in scope):** setlist.fm's `tape` means "played from tape over the PA", but `lib/setlistParser.js:45` stores it as `tape`, which the web (`lib/songIndex.js:156-161`) and native (`ShowDetail.swift:875-879`) read as "segues into the next song". A taped intro shows as a segue.

---

## 4. "New for you" and the Chase list

**No server doc has either.** `userStats/{uid}` holds counts, top-10 lists and the `years` block; `topSongs` is `{name, artist, count}` with no dates, and `computeUserStats` isn't even given show ids. Year in Review's recap counts new bands and venues, not songs.

What exists:
- **First heard per song** is computed on device: `SongIndex` (`firstSeen.showId`, Swift port of `lib/songIndex.js`), from cached shows, with keys pinned by `fixtures/song-index/keys.json`. `RunIndex` already uses it for "new songs on a tour".
- **The band's song catalog** is in `/api/artist`, which native already decodes (`BandSnapshot.swift:131-187`): `songs[]` with `isOriginal`, `timesPlayed`, `currentGap`, plus `mostPlayed` (top 25), `overdueOriginals`, `notPlayedSince`. The full `songs[]` exists only for the four full-archive bands; the 16 setlist.fm bands have only `mostPlayed`; any other band has nothing. Phish data can be shown only for 24 hours after fetch.
- **A chase list already exists on the web**: "Songs you're still chasing" in the Songs I've heard tool (`heardRecord.js:356-360`): the band's originals you haven't heard, minus Jam/Drums/Space, by times played, top 10.
- Matching your songs to the band's uses normalized titles plus `config/song-title-aliases.json`; `BandPersonal.swift:22-80` already does this.

**Trap:** the plain song index doesn't apply aliases or the loose band key ("Goose (US)" is a separate band; "SOS" and "Same Old Shenanigans" are two songs). Counting "new for you" straight from `firstSeen` over-counts; it has to go through `BandPersonal`'s normalization.

| Option | Effort | Notes |
|---|---|---|
| **On device from cached shows (recommended)** | ~1.5 days native (web out of scope) | "N new for you": songs whose normalized `firstSeen` is this show. Chase list: port of `heardRecord` 356-360 over `BandSnapshot.songs` (full for 4 bands, top 25 for 16, hidden for the rest). Shared fixture if the web adopts it later |
| New server field via `recompute-my-stats` | ~4–6 days, web + server | Needs show ids and a song → first-show map in `lib/stats` (grows with unique songs), the stats job reading Blobs snapshots for every user every 6 h, staleness between runs, and a conflict with phish.net's 24-hour display limit. The per-show join still happens on device |

One rule to settle in Part 3: on your **first show of a band**, every song is "new for you". My proposal is to show the count anyway (it's true), and nothing else changes.

---

## 5. Filters

**Native already ports most of Advanced search.** `Core/Search/ShowSearch.swift` (446 lines) ports `lib/advancedSearch.js` and `lib/savedSearches.js` (same storage keys and caps), `Features/Search/SearchViews.swift` holds the screens, and `ShowSearchTests.swift` (13 tests) mirrors every web test case. The gaps are on the **Shows tab**.

### Web control → native today

| Web control | Native today | Part 3 work |
|---|---|---|
| Text filter, artist **or** venue, case-insensitive substring, not trimmed (`showFilters.js:17-22`) | `.searchable` matching artist, venue, **city and setlist songs**, trimmed, accent-insensitive (`ShowList.swift:107-126`) | Narrow to artist/venue to match; song/city search remains on the Search tab |
| Year (only with >1 year) | Picker in `filterMenu` | Move into the sheet |
| Single date, raw-string match; date clears year and year clears date (page handlers, `page.jsx:655-656`) | **missing** | Add |
| Band / Venue pickers | native-only | Remove (not on web) |
| Badge count = text + year + date + saved search (`extraActiveCount`) | counts year/band/venue, not text | Match the web's count |
| Sort | web: only "Artist" and "Rating" buttons, default date, **no way back to date** (bug); native: none | Newest / Oldest / Artist / Rating per the brief (Newest = web's default `date`; Oldest is new) |
| View: Timeline / By artist (follows filters and sort; avg `toFixed(1)`/10 or `--`) | By artist is a separate Search-tab screen, not filter-aware, own sort | Make it a view of the Shows list, filter- and sort-aware (SF04) |
| Saved-search toggles (replace the simple filters; list sorted newest, ignoring sort) | Search tab only | Add; blocked on question 6 |
| "Advanced search" link | Search tab only | Add a row in the sheet |
| Tiles (Shows / Artists / Venues / Avg rating, server numbers with a local fallback, **unfiltered even while filtering**, `--` when none, `★`) | `ShowsSummary`: Bands/Venues label, no fallback, replaced by "N of M shows" while filtered | Use the web's four, unfiltered, with "N of M shows" kept as a line under the chips |
| Past / Upcoming | native-only segmented control (web has an inline section) | Keep, with counts |
| Arriving filtered (`?artist=` / `?venue=` seed the **text filter**: substring on artist OR venue; header "Your[ YEAR] shows at X", back link) | Stats rows push `MyShowsList` with exact `bandKey` / venue-key match; `/shows?artist=` opens unfiltered | Keep native's exact-key match (counts agree with Stats; the web's substring match can over-match "Phish & Friends"), add the title and the way back |

### Can Swift reproduce `advancedSearch.js` exactly?

Yes, with these deliberate native differences to remove (each is a one-line change in `ShowSearch.swift` plus its test):
1. Whitespace-only fields count as active on web; native trims.
2. Date range: web compares the raw stored string; native normalizes legacy `DD-MM-YYYY` first (moot: all stored dates are ISO now).
3. Unreadable dates: web puts them **first** in Newest and last in Oldest; native the reverse.
4. Ratings: native decodes `Int?` 1–10; the web compares the raw number (7.5 stays 7.5). Only matters if a non-integer rating exists.
5. Text: JS `toLowerCase().includes` is UTF-16, no normalization; Swift `contains` is canonical-equivalence aware. Exact parity means comparing `lowercased().utf16` sequences.
6. Ordering of option lists: web `.sort()` / `localeCompare`; native `localizedStandardCompare`.

`matchedFields` labels are identical on both, in the same order: "matched your notes", "matched a song in the setlist", "matched tagged friend", joined with " · ".

**Contract tests:** the shared-fixture pattern already exists (`fixtures/` symlinked into CoreTests; `FixtureLoader` on Swift, `fs.readdirSync` + `UPDATE_FIXTURES=1` on JS). A `fixtures/advanced-search/*.json` (shows, filters, id sets, expected ids + `matchedFields`, sorts) fits it. **But** the JS runner means a file in `lib/__tests__/` and a `package.json` change, which makes that PR non-native-only (web + Capacitor + native bumps). Also, `lib/__tests__/advancedSearch.test.js` **isn't in `test:unit`, so it doesn't run in CI today**. See question C below.

**Recent searches:** the brief says "the web keeps 5"; the code keeps **8** (`MAX_HISTORY = 8`, `lib/savedSearches.js:10`). Native keeps 8 too. Plan: keep 8 (matches the web) unless you want both changed.

---

## 6. Saved searches

Web: `localStorage`, keys `advSearch:<uid>:saved` (max 20, `{name, filters, savedAt}`, same name replaces) and `advSearch:<uid>:history` (max 8, `{summary, at}`). Nothing on the server. Native mirrors it in UserDefaults under the same keys, so each device has its own list today.

| Option | Effort | What it touches |
|---|---|---|
| **(a) Native-only storage** | ~0.5 day (the storage exists; only the Shows-tab toggles are new) | `ios-native/` only. Web and app lists stay separate |
| **(b) Firestore, shared** | ~3 days | `users/{uid}/savedSearches/{id}` (owner-only rules, guests allowed: it's their own data) + rules tests; web `lib/savedSearches.js` goes async (Advanced search and the Shows page), with a one-time copy from localStorage on first load and a migrated flag; native reads/writes the same collection and copies its UserDefaults list once. Recent searches stay per device. A web + rules + native PR (all three versions bump). Tour and festival keys in saved filters already resolve the same way on both (shared `buildTourIndex` fixtures) |

Your lean is (b); I agree. **Decided (b); built in 3c (§14).**

---

## 7. Recordings

Native's `ListeningViews.swift` already covers nearly all of it: list, Soundboard/label, ★ rating and review count, taper and transfer credits, the chain on one truncated line, the pick (`archivalAudioPick` written by `ShowsStore.pickRecording` as a single-field `updateData`), first recording as default, the "Listen" button with `linkLabel` opening SFSafariViewController, and hidden when there's nothing. The server (`archival-audio-lookup`) has no band allow-list: any artist on Relisten gets a lookup.

Gaps for Part 4:
1. **Footnote**: native "Recordings are hosted by Relisten and its sources, not by MySetlists."; the brief's "Hosted by the Internet Archive via Relisten, not by MySetlists." wins.
2. **One recording**: web makes it selectable and writes the pick; native shows a static row and never writes. With one recording the default is already right, so I'd keep native's static row (no write needed).
3. **Show all**: native shows 3 + "Show all N" (a deliberate native choice, DECISIONS.md:272); web lists all. Keep.
4. **Offline**: when the lookup fails native also hides "Where to stream this show"; web keeps it. Fix by decoupling the two.
5. Section order: native puts recordings before streaming; web the reverse. SF06 has only recordings; keep native's order.
6. No Core tests for `Listening` decoding and selection; add them. *(Wrong: `ListeningTests` in SongIndexTests.swift already covered them. Part 4 adds only the cleaning tests.)*
7. Relisten's free-text `source.source` label can be a paragraph or HTML; neither app cleans it. Strip tags and clamp to one line in Part 4.
8. Native skips web's `requestStatsRecompute()` after the pick. The pick isn't a stat, so no change.

---

## 8. Me inventory → Library | Profile | Settings

Order in `MeView` today, with where each goes. G = guests see it, A = accounts.

| # | Row (today) | Write path / target | Goes to |
|---|---|---|---|
| 0 | Update banner (`safeAreaInset`) | App Store link | Stays on Me, above the segments |
| 1 | Identity header (name, "Signed in with …") | read-only | **Header above the segments** (SF28), plus Share my page (only with handle + public) |
| 2 | Library: Tours, Runs, Festivals (A), Wishlist, Bucket list, Setlist photos (A) | routes | **Library** |
| 3 | "Create your account" (G) | `GuestUpgradeView` | **Profile** for guests (replaces Profile) |
| 4 | Profile: Name, Handle, Photo | `moderate-content`; `userProfiles.photoURL` | **Profile** |
| 4 | Public profile toggle, link, Share, Preview | `userProfiles.publicProfile` | **Profile** |
| 4 | Show my activity to friends | `userProfiles.shareActivity` + `friends` | **Profile** |
| 4 | Community leaderboard | `userProfiles.showOnLeaderboard` + `recompute-my-stats` | **Profile** |
| 5 | Email: Product news, All emails (A with an email) | `update-email-preferences` | **Settings › Notifications** |
| 6 | Blocked accounts (A) | `friends` `unblock` | **Settings › Account** |
| 7 | Your notes (G, A) | read-only screen | **Library** |
| 8 | Push notifications (3 states) | `PushCenter` | **Settings › Notifications** |
| 9 | Bands you follow (G, A) | `userProfiles.favoriteArtists` + `resolve-artist` | **Library** |
| 9 | Alert settings | `notificationPrefs.*`, `alertSettings/{uid}` | **Settings › Notifications** ("Band alerts") |
| 10 | Signed in with | read-only | **Settings › Account** |
| 11 | How to use, Send feedback, Terms, Privacy, Guidelines, Contact support | routes / SFSafari / mailto | **Settings › Help** |
| 11 | What's new, Roadmap, Release notes (website) | three rows | **Settings › Help**, one "What's new & roadmap" row opening those three |
| 11 | Request a copy of your data (under Help today) | mailto | **Settings › Account** |
| 12 | Sign out, Delete my account | `signOutPrompt`, `delete-account` | **Settings** |
| 13 | Version + five-tap debug rows | — | **Settings** |

Rows that don't fit cleanly, and my proposal:
- **Bands you follow** leaves Alert settings' section. `FollowedBandsView` keeps a link to Alert settings; Settings' "Band alerts" row shows "N bands" as in SF29.
- **Release notes (website)** isn't in the brief's Help list; it goes under "What's new & roadmap".
- **The public profile link** opens the external browser, unlike the other web rows (SFSafari). It's the user's own page, so the external browser is fine; I'd leave it.
- **Email section** is hidden without an email, so Notifications can be just push + alerts. Fine.
- **Library counts** (mono, hidden when unknown): Tours, Runs, notes and followed bands are already in memory. Wishlist, bucket list, festivals and setlist photos need their stores loaded, so they show a count once loaded and no number until then.

Deep links and routes:
- `/runs`, `/tours`, `/wishlist`, `/bucket-list`, `/festivals`, `/setlist-photos` → Library; `/how-to-use`, `/feedback`, `/roadmap` → Settings (the roadmap push too). `DeepLinkTests` (13 `.me` assertions) and `LibraryDestinationTests` get updated.
- `/profile` opens Me's root. Server emails use it for "Open email settings", "Change your on-sale alert preferences" (both Settings) and "See the bands you follow" (Library). Without a server change, `/profile` should land on **Settings**, since two of the three are there.
- Your notes, Bands you follow, Alert settings, Blocked accounts and What's new have no `AppRoute`; Part 8 adds routes so they can be targeted.
- Copy that names old paths: `PersonSheet.swift:180`, `FriendsParts.swift:88` ("Me → Blocked accounts"), `ShowDetail.swift:177` ("Me → Public profile"), `VenueViews.swift:309`.
- **Existing bug:** on the wide-iPad sidebar, `LibraryTabRoot` (`Shell/LibraryViews.swift:84-92`) has no `.setlistPhotos` case and shows the "Coming to the app" placeholder. Fixed in Part 8.

Guests: Library without Festivals and Setlist photos; Profile replaced by "Create your account"; Settings keeps push, alerts (no email rows), Signed in with ("None yet"), Help, the "lose my shows" sign-out warning, Delete and Version. Matches the brief.

---

## 9. Where the mockups and the rules disagree (rules win)

- SF06 shows a "0 debuts" tile → hidden.
- SF06 shows a `22:14` duration → no source stores durations; never shown.
- SF06 footnote ends "Opens outside the app." → the brief's footnote.
- The mockups use JetBrains Mono → SF Mono.
- The mockups' tab bar and headers are drawn → system `TabView`, `NavigationStack`, toolbars.
- SF29 has no "Contact support" or release notes → kept, per the brief and the inventory.

---

## 10. Proposed PR split

Each from the latest `main`, native patch bump, TestFlight checks in the PR. Versions assume nothing else lands in between.

| PR | Part | Native | Contents |
|---|---|---|---|
| 1 | 2 | 4.0.60 | Tokens re-pointed, `native-tokens.json` split + D-5 amendment, mono styles, radii, solid cards, `SetlistSummary`, `ShowCard`, `StatTile`/grid, `FilterChip`, `Tag`, `SectionHeader` with previews; the hard-coded and `.secondary` sweep (whole app takes the new palette here) |
| 2 | 3a | 4.0.61 | Shows home (Past/Upcoming, chips, tiles, year sections of `ShowCard`), "new for you" + chase list on device, filter & sort sheet without saved searches, By artist view, arriving filtered, Upcoming (SF05) |
| 3 | 3b | 4.0.62 | Advanced search restyle (SF03) and the parity fixes from §5; contract fixtures (non-native-only if the JS runner is added; see question C) |
| 4 | 3c | after Q6 | (b): a web + rules + native PR for Firestore saved searches, then the Shows-tab toggles. (a): toggles only, native-only |
| 5 | 4 | next | Show detail (SF06) and recordings fixes |
| 6 | 5 | next | Friends, person, notifications |
| 7 | 6 | next | Stats, Stats lists, Year in Review, Community, Search tab |
| 8 | 7a | next | Band, song, venue |
| 9 | 7b | next | Tours, tour page, Runs, Festivals, Wishlist, Bucket list, Setlist photos |
| 10 | 8 | next | Me segmented, routes and deep links, iPad Setlist photos fix |

Part 7 is split because it's 10 screens; Part 3 because it's the biggest behavior change. Part 8 could run in parallel with 4–7 (different files) if you want it sooner.

## 11. Found in passing, not in scope

- setlist.fm `tape` shown as a segue (§3), web and native.
- Web Shows sort can't return to date order once Artist or Rating is picked.
- `lib/__tests__/advancedSearch.test.js` isn't in `test:unit`; no tests for `savedSearches`.
- `DECISIONS.md:144` says only `/?ref=` is claimed in the AASA file; the file claims many more paths.
- phish.net field names in `phishnetAdapter.js` are marked unverified against a live response.

## 12. Part 3a as built (native 4.0.61)

Calls made while building the Shows tab, for the record:

- **Text filter = the search field.** `.searchable` on Past is the web's text filter (band or venue, case-insensitive, as typed: `ShowList.Filter`). The Filter & sort sheet holds view, sort, year or one day, and Advanced search; the badge counts text + year + day, as the web's does. The old broad search (city and songs too) stays on the Search tab (`ShowList.search`).
- **One day** compares ISO days (`ShowDate.isoDay`), so a legacy `DD-MM-YYYY` show matches; the web compares raw strings.
- **Sort ties** (Artist, Rating) fall back to newest first. Rating puts unrated last (`rating || 0`). Artist and Rating draw one list; Newest and Oldest draw years.
- **By artist** groups by the stored name, as the web does ("Goose" and "Goose (US)" are two rows there and here); counts and averages follow the filter and sort.
- **New for you** (`ShowCardFacts.newForYou`, cached on `ShowsStore`): first sightings per loose band key, through the band's aliases, without Jam/Drums/Space/solos. A first show of a band counts every song.
- **Chase list**: for the public band you've seen most (ties to the most recent), from `BandService` (Phish's 24-hour rule applies). Hidden when that band has no snapshot or you've heard every original in it.
- **Bustouts**: phish.net `sourceGap` ≥ 50 only; the tag and the orange "gap N" appear on no other band's cards.
- **Tiles**: shows from the list, the rest from `userStats`; a missing or zero number is left out. Native has no local `lib/stats` fallback, so until the server's stats arrive only the shows tile shows.
- **Arriving filtered**: `/shows/?artist=…&year=…` and `/shows/?venue=…` now open `MyShowsList` (Stats' exact keys) with the web's heading ("Your 2026 shows seeing Goose"). A `?venue=` carries only the venue's name, so it matches that name in any city (`anyCity`); Stats' own venue rows keep the exact "Venue, City" key.

## 13. Part 3b as built (web 5.60.49, Capacitor 3.13.65, native 4.0.62)

- The six differences in §5 are gone: native now follows the web in every one (spaces are a filter, the date range compares the stored string, newest first puts an unreadable date first, text compares as UTF-16, suggestions sort by code unit, festivals by `localizedCompare`). Ratings stay `Int` on native; the web's raw-number compare differs only for a non-integer rating, which nothing writes.
- `fixtures/advanced-search/` is the contract; both sides run it in CI.
- Native Advanced search lists nothing until a filter is set (the web's `hasActiveFilters` gate); before that it shows saved and recent searches. Saved searches were still per device until 3c.
- Native keeps two extras the web lacks: a Country suggestion list and the date presets.

## 14. Part 3c as built (web 5.60.50, Capacitor 3.13.66, native 4.0.63)

- **Saved searches are in Firestore**: `users/{uid}/savedSearches/{id}`, `{ name, filters, savedAt }`. The id is "s_" + the name's UTF-8 bytes in hex, so saving under an existing name replaces it everywhere (the old "same name replaces"), with no read first and no query. `lib/savedSearchDoc.js` (CommonJS, no imports) is the definition; `fixtures/saved-searches/` pins it for the web, the native app and the rules test.
- **Rules**: owner-only, guests included. The shape is checked (exactly `name`, `filters`, `savedAt`; only the Advanced search's twelve filters; text fields text; `minRating` an int 0–10). Caps in the rules (name 320, field 1,000) are slack for abuse; the apps keep names to 80 characters and the list to 20 (the oldest past 20 are deleted after a save).
- **No migrated flag**: each device copies its old list (localStorage on the web, UserDefaults on native) after the first answer from the server, only the names the account lacks, each with its own `savedAt`, then deletes the local list. Its absence is the flag. A failure leaves it for the next load; the writes are idempotent.
- **Cleaning on the way in**: a migrated search keeps only the twelve filters; a non-text field becomes "any", and `minRating` must be a whole number from 0 to 10 (both apps already stored it as a number).
- **Recent searches stay per device** (localStorage, UserDefaults).
- **Deletion**: `savedSearches` joins `USER_SUBTREE` in `userDataPurge.js`.
- **Not in 3c**: the native Shows tab's saved-search toggles (the web's "Saved:" row on My Shows): 3d (§15).

## 15. Part 3d as built (native 4.0.64)

The web's "Saved:" toggles on My Shows, on the native Shows tab:

- **Where**: a row of `ToggleChip`s under Past | Upcoming, when you have shows and saved searches. One is on at a time; tapping it again turns it off. Turning one on clears the text, year and day, as the web's `toggleSavedSearch` does.
- **The list**: `ShowSearch.savedSearchShows`, the web's `savedSearchShows`: Advanced search's matching (tour and festival filters included), newest first with an unreadable date first. It's drawn by year in that order whatever the sort and view, as the web draws one date-sorted list. The count line reads "“Name” · N of M shows". Relive, the backfill card and the Chase list hide, as the web hides its extras.
- **Filter badge** counts a saved search as one more filter (the web's `extraActiveCount`). The Filter & sort sheet names it, with Turn off, and Clear filters clears it too.
- **One difference from the web, on purpose**: setting the text, a year or a day while a saved search is on turns the saved search off. The web keeps the saved search and quietly ignores what you typed.
- **Live**: the toggle is kept by name and read from `SavedSearchesStore`, so a search edited on another device updates the list, and one deleted there turns off.

## 16. Part 4 as built (native 4.0.65)

Show detail (SF06) and the recordings fixes from §7:

- **Header**: the date in mono ("SAT 1997-11-22"), the band (to its page), the venue · city (to the venue page, replacing the old link card), the festival badge. Chips under it: the tour (to its page when it's one of yours, plain text otherwise), "Night 2 of 3" (to the run), and Follow / Following (a tap toggles; guests can follow, D-2).
- **Tiles**: your rating, songs, new for you, bustouts, debuts and venue rating, 3 across, each left out when it has no data. Ratings are set with "Rate the show" / "Rate the venue" buttons under the tiles (one field each, as before), since a tile with no rating isn't shown to tap.
- **Setlist**: a "Setlist · N songs" header; set labels in mono; each song has its position (mono), the source's segue mark, "gap N" (orange, phish.net bustouts only) and "debut" (mint) as labelled tags, "seen N×", your rating (mono) and a note marker when you've commented. No duration: no source stores one (§9). The source line, then **Re-sync** as a button under it (moved from the toolbar). Edits, proposals and ratings use the same write paths.
- **Listen to this night**: the brief's footnote; source labels, taper and transfer credits and the lineage cleaned to one plain line (`Listening.oneLine`: tags stripped, entities read, whitespace collapsed); the rating and review count in mono. One recording stays a static row (§7.2).
- **Offline**: `Listening.lookup` keeps each answer for the launch, so a show opened before keeps its recordings and streaming links when the server can't be reached. A show never opened while online still has none offline: the streaming list is built on the server (Stage 4 call A, no Swift copy), so that one difference from the web remains.
- **Then**: friends at the show and Tag friends, **Your notes** (its own card now), photos, comments, and a new **Other shows at <venue>** section (your three newest there, then "All N shows at this venue" to the venue page; hidden when it's your only one). Delete stays in the ⋯ menu.
- **Not built: the playlist, by decision.** The web's playlist button is its Spotify playlist creator (`PlaylistCreatorModal`, `/spotify-callback`). Playlists are left out of native (F-9), and since 2026-12-05 there is no Spotify anywhere in the app (DECISIONS.md).

## 17. Part 5 as built (native 4.0.66)

Friends, the person page and the inbox (SF08–SF10). Restyle only: every answer, request, block and report keeps its write path.

- **Friends tab**: Shows to confirm, Requests, Activity, Friends, Sent requests, Invites and Invite, with `SectionHeader`s and mono counts. A friend's "N shows together" is mono and hidden at 0.
- **Person page**: the header (avatar, name, mono handle, a Friend tag), then tiles for Together, shows, songs and venues. The counts come from `publicUserStats/{uid}`, as the web's `UserProfileSheet` reads them; the rank is never read, since "N of M" would show a user count. A tile with no data is hidden. Then **Together**: the shows you were both at as `ShowCard`s, with both ratings on the caption line ("You 8/10 · Sam 9/10"). `showsTogether` already sent the friend's rating (`friendShow.rating`); the app now decodes it. Year in Review's show buddy list uses the same cards.
- **Not built: Their shows and Songs.** No server function returns a friend's shows or songs. `friends.js` has only `showsTogether` and the counts, and `public-profile` renders HTML for public profiles only. Since 5.60.11 the app never reads a friend's shows itself, so these two tabs need a new `friends.js` action (mutual friends only, blocks either way left out, the same fields as `friendShowView`). Flagged rather than built. The person page keeps "View public profile" for anyone with a public page.
- **Inbox**: All | Band alerts | Friends. Friends means replies, likes, mentions and meetup joins (`NotificationKind.isFromPeople`). Each segment shows its unread count, and read rows dim their icon. Alert settings is in the toolbar, as on Me (guests too).

## 18. Part 6 as built (native 4.0.67)

Stats, the stats lists, Year in Review, Community and the Search tab (SF11–SF15).

- **Stats**: the year chips, then the Year in Review card (the web's recap card for 2026 in its window, the native review for a picked year), then the tiles. Shows, bands, venues, songs heard, song titles, years (all time) and the average rating (mint) come from `userStats`, and a tile with nothing to count is hidden. Then the rank ("#N" only), shows by year (the 4-8 chart, unchanged), the month heatmap, and top bands, songs and venues, each with a bar against the top entry and "×N" in mono. A **More** section links to Top-rated shows, Your runs and Community. The top-rated preview rows moved behind the link.
- **Song list (SF12)**: chips for the year, the band, the sort and **Originals** (songs never played as a cover at your shows; `SongIndex.Performance` now keeps the song's `cover`). Rows show "×N" in mono, the band and "last YYYY-MM-DD", or the gap in orange when sorted by it. Bands and venues lists use mono ranks and "×N".
- **Year in Review**: section headers, mono ranks and counts, tiles that hide at 0, and each bust-out's "gap N" as an orange tag.
- **Community**: section headers, mono counts, and the totals as tiles. The user total stays behind `UserCount.shouldShow` (1,000), as before.
- **Search tab**: the field searches your own shows and groups what it finds: All | Bands | Songs | Venues | My shows (`.searchScopes`, `QuickSearch`). "All" lists three of each with "See all". Every row has a type icon and a mono count or date. Saved and recent searches use the same section headers. Everything still reads the shows on the device, so it works offline and for guests.

## 19. Part 7a as built (native 4.0.71)

The band page, the band's song page, your song page and the venue page (SF16–SF19), restyled through their shared pieces.

- **Shared pieces**: `FigureGrid` (band, song, venue, poster and profile figures) is now Setlist-First tiles: the value in mono, the label in caps, radius 12, a quiet border. A figure with no value (a date that can't be read, "–", "—") is left out. `SectionTitle` draws `SectionHeader`. Band lists use `SectionHeader` on 16-pt cards.
- **Band page**: the name in primary text, the band's shows line and dates in mono (ISO). Most played shows "×N". Overdue and not-played lists show "gap N" in orange with "last YYYY-MM-DD", and bust-outs an orange "gap N" tag with the span in mono. "heard N×" and "cover" are `Tag`s. Recent nights show mono ISO dates.
- **Songs heard X / Y** (You and <band>): the band's originals you've heard, out of all its originals, with jams, solos and covers left out and aliases counted (`ShowCardFacts.heardProgress`). It appears only where §4 says the data exists, the four full-archive bands; any other band keeps the plain count of songs heard.
- **Still chasing**: under Your most heard, the band's originals you haven't heard, most played first, ten at most, each opening the band's song page (`ShowCardFacts.chaseList`, the Shows tab's chase list). It shows for any public band whose snapshot marks originals (the full list or the 25 most played), once you've logged a show of the band, and is hidden when there's nothing left to chase.
- **Song pages**: mono tiles, the current gap in orange ("gap N", or "last show"), mono performance dates and marks, and the longest gap as an orange tag.
- **Venue page**: the name in primary text; "Your shows here" as `ShowCard`s; community ratings, average and capacity tiles hidden until they have a value.

## 20. Part 7b as built (native 4.0.69)

Tours, the tour page, Runs, Festivals, Wishlist, Bucket list and Setlist photos (SF20–SF25), restyled with the shared components. Restyle only: every write keeps its path (festival remove, wishlist stars, bucket list add, remove and "I went", photo like, report and delete).

- **Tours and runs**: a row is the artist, then a mono "start → end" range with "N stops" or "N nights" in brand. A run's nights are headed "Night N" with a mono ISO date. The figure tiles use `FigureGrid`, which hides a tile with nothing in it. A tour's stops show a mono index and ISO date (spoken in full for VoiceOver); new songs per stop read "×N".
- **Festivals**: tiles are a `StatGrid` (shows, artists, days, and the average rating only when there is one, instead of "—"). A festival row's show count is mono in brand and hidden at 0. The shows under each day are `ShowCard`s; swipe, the context menu and the VoiceOver action still remove a show from the festival.
- **Wishlist**: `SectionHeader`s with mono counts (hidden when empty), "×N" for times seen and played, and an outline tag for a song with no setlist.fm record.
- **Bucket list**: Coming up and Already happened carry their counts; the source becomes an outline `Tag`; the date is mono.
- **Setlist photos**: a header with the photo count; each tile shows the band, the venue and a mono ISO date.
- Tags are `RoundedRectangle.brand(Radius.tag)` instead of capsules, and cards use `Radius.card`, as elsewhere.

## 21. Part 8 as built (native 4.0.70)

Me, segmented (SF28, SF29). Every setting keeps its write path and its footer copy; only where it sits changed.

- **Header**: avatar (the profile photo, else the initial), name, then `@handle · Signed in with Apple/Google/email`. The address is no longer in the header; it is still under Settings → Signed in with for an email account. **Share my page** appears only with a handle and a public profile.
- **Library | Profile | Settings**, a segmented control. The choice is `AppRouter.meSegment`: it lasts for the app's run and resets on sign-out. A link into Me picks the segment its screen now lives under (`MeSegment.home(for:)`, tested): tours, runs, festivals, the wishlist, the bucket list and setlist photos go to Library; how to use, feedback and the roadmap go to Settings; `/profile` goes to Profile.
- **Library**: Tours, Runs, Festivals, Wishlist, Bucket list, Setlist photos, Your notes and Bands you follow. Each has a one-line description and a mono count. A count shows only where the app already has it (tours, runs and notes from your shows, festivals once loaded, followed bands from the profile) and is hidden at 0. The wishlist, bucket list and photos load on their own screens, so their rows carry no count rather than a made-up one.
- **Profile**: name, handle, photo, public profile (link, share, preview), show my activity to friends, community leaderboard, unchanged (`ProfileSection`).
- **Settings**: push notifications, band alert settings, the two email switches; signed in with, blocked accounts, request a copy of your data; help (how to use, what's new, roadmap, send feedback, release notes, guidelines, terms, privacy, contact support); sign out and delete my account; the version (mono), with the hidden five-tap rows.
- **Guests**: Library without Festivals and Setlist photos; Profile is "Create your account"; Settings keeps push, band alerts, help, data request, the guest sign-out warning and delete (no email switches, no blocked accounts).
- Copy that named old paths now names the new ones: "Me → Settings → Blocked accounts" (block confirmation, `BlockCopy`, the person sheet), "Me → Profile → Public profile" (show detail).
- Fixed: the wide-iPad sidebar's Setlist Photos item showed the "coming to the app" placeholder; `LibraryTabRoot` now opens `SetlistPhotosScreen`.
