# MySetlists — Native iOS feature roadmap (post-Swift)

**Status:** Plan. Starts after the SwiftUI app replaces the Capacitor app (v1 parity).
**Depends on:** `docs/ios-native/SCOPING.md`, the audit that sizes v1 and decides which calculations move server-side.
**Updated 2026-12-08:** Phillip moved the show-day Live Activity (doors, set-time estimate, ticket shortcut, invite link) and photo matching into Phase 2 alongside widgets and App Intents. See "Phase 2 decisions" below.

## Principles

1. **Parity first.** Nothing here starts until v1 has shipped and is stable. v1 must include the free platform behavior: Liquid Glass, native navigation, Dynamic Type, VoiceOver, and the offline Firestore cache.
2. **One headline per release.** Each update leads with one visible native feature, so the App Store "What's New" text, the announcement email and an App Store in-app event each have a story to tell.
3. **Build the data plumbing once.** Widgets, Siri, Spotlight and Live Activities all show MySetlists data outside the app. Build one shared data layer for them early, then reuse it for every feature.
4. **Show night is the differentiator.** No competitor is native on show night. Prioritize features used at the venue.
5. **Privacy-sensitive features come last and are opt-in.** That means location, the full photo library and the microphone.

---

## Phase 0 — Foundations (with or right after v1)

These have no headline value on their own, but every later phase depends on them.

| Item | What | Size | Notes |
|---|---|---|---|
| App Group + shared data container | Stores a small copy of user data (next show, recent shows, key stats) that widgets, intents and Live Activities can read | M | The prerequisite for Phases 2 and 3 |
| Server-side stats | Stats, gaps, and runs/tours computed server-side (from the scoping audit). The leaderboard / `userProfiles` counts come first (§7.2) | M–L | Widgets and Siri answers must match the app and the website |
| Deep-link router | Every show, band, song and tour has a URL that opens the right screen | S | Widgets, Spotlight, push and App Clips all land through this |
| Offline logging UI | "Pending sync" state on shows logged without signal | S | The Firestore cache does the syncing; this is just the indicator |
| Analytics events | Track usage of each native surface (widget taps, intent runs, Live Activity starts) | S | Without this you can't tell which features to keep investing in |

---

## Phase 1 — Native polish and scanner (first update after v1)

**Headline:** "A faster, smarter ticket scanner"

| Feature | User value | Size | Notes |
|---|---|---|---|
| VisionKit ticket scanner | Auto-crops and straightens stubs; better input to the Claude extraction | S | Uses Apple's built-in scanner screen; keep the photo-picker path too |
| Live Text pre-pass | Reads the date, venue and band from the image before calling Claude; faster, and cheaper when it's confident | S–M | Fall back to Claude when text is unclear |
| Context menus | Long-press a show to share, edit, tag friends or delete | S | Add per screen. Native 4.0.87 shipped the show card's menu with rate, follow band and tag friends; share, edit and delete remain |
| Rich push actions | "Accept tag" and "View setlist" straight from the notification | S | Builds on the existing push setup |
| Poster export via ImageRenderer | Higher-quality posters and year-in-review images, straight to Instagram Stories | S | Only if the posters are built as SwiftUI views |

---

## Phase 2 — Ambient and show day: widgets, Siri, Live Activity, photos

**Headline:** "MySetlists on your Home Screen" (show-day Live Activity can carry a second release if Phase 2 is split)

| Feature | User value | Size | Notes |
|---|---|---|---|
| "Next show" widget | Countdown to the next upcoming show; tap to open it | M | First widget carries the setup cost: widget target, refresh timeline |
| "On this day" widget | "3 years ago today: Goose, Red Rocks" | S | Extends the "Relive this night" card. The anniversary helpers are already fixed, and so are B-02 (UTC "today" elsewhere) and B-06–B-08 (DD-MM-YYYY shows) from the scoping audit (5.59.10). Read dates through `lib/showDate.js` rules |
| Stats widget | Shows, bands, songs this year | S | Reads server-side stats from the shared container |
| Lock-screen / Control Center button | One tap to "Log a show" or "Scan ticket" | S | Reuses the intents below |
| Spotlight indexing | Search "Red Rocks 2024" on the iPhone and land on that show | S | Index on save; remove from the index on delete and on account deletion |
| App Intents, set 1 | "Log tonight's show", "Scan a ticket", "How many times have I seen [song]?" (e.g. Arcadia, Tweezer), "When's my next show?" | M | Each intent is small and written individually; together they feed Siri, Shortcuts, Spotlight and Apple Intelligence |
| Show-day Live Activity | On the day of an upcoming show the user has added: venue, door time, estimated band start, a ticket button and an invite link, on the lock screen and Dynamic Island | M | **Only fires for upcoming shows the user has added.** Local (no server push). See decisions below |
| Photo matching (picker-based) | User picks photos; the app matches each photo's date and location to a show and suggests attaching it | S–M | Uses the limited photo picker, so no full-library permission. Proactive "we found photos from Red Rocks" needs full Photos access and stays in "Later" |

### Phase 2 decisions (2026-12-08)

- **Door time and average band start:** shown only for a user's upcoming shows. Source: setlist.fm, which collects door and start times on its site. **Open check:** the setlist.fm API's setlist type documents no time fields, so confirm whether door/start times are reachable through the API (and allowed under its terms) before building. Fallbacks: door time from the ticket scan; band start computed from past start times at that venue or for that band.
- **Ticket:** the Live Activity ticket button only opens the ticketing app or Apple Wallet. MySetlists does not store or display scannable tickets (rotating barcodes can't be copied, and Wallet passes from other issuers can't be read).
- **Invite link:** a Live Activity button opens the app to the share sheet with the show's invite link.

---

## Phase 3 — Show night

**Headline:** "Built for the show"

| Feature | User value | Size | Notes |
|---|---|---|---|
| Live Activity, v1 extensions (local) | Adds songs logged so far to the Phase 2 show-day Live Activity | S–M | Updated by the app. No backend needed |
| Live setlist logging | Fast add-a-song flow built for one-handed use in the dark | M | Pairs with the Live Activity; works offline |
| ShazamKit "What song is this?" | Identify the current song and add it to tonight's setlist | M | Opt-in microphone use, show night only. Jams and segues will often miss; position it as a helper, not magic |
| Live Activity, v2 (server push) | Setlist updates in real time from band sources while the user isn't in the app | L | Push updates from a Netlify/Cloud function. Only for bands whose source updates during the show. Confirm which ones do, and their terms |

---

## Phase 4 — Social reach

**Headline:** "Share shows with friends who don't have the app"

| Feature | User value | Size | Notes |
|---|---|---|---|
| App Clip for tag links | A friend taps a tag link and sees the shared show page instantly, with no install | M–L | Separate small target, size limit, link setup. Strongest growth lever for the friend-tagging loop |
| iMessage show cards | Send a show card in Messages; friends tag themselves in | M | Rich link previews are free; an interactive iMessage app is more work, so start with link previews |
| Year-in-review share flow | Native share from year in review | S | Pairs with the year-in-review App Store event |

**Watch:** Guideline 1.2 applies to anything social, including the App Clip. The moderation, blocking and terms flows must be reachable there too.

---

## Phase 5 — Music

**Headline:** "Hear the setlist"

| Feature | User value | Size | Notes |
|---|---|---|---|
| MusicKit playlists | One tap turns a setlist into an Apple Music playlist, with no web login | M | Replaces the web Apple Music flow; keep Spotify on the server/web path |
| Previews in the setlist view | Play short preview clips per song | S–M | Song-to-catalog matching is the hard part (live versions, covers) |

---

## Later / only if users ask

| Feature | Why it's deferred |
|---|---|
| Proactive photo matching (full library) | Needs full photo library access. Review and privacy are sensitive. The picker-based version in Phase 2 covers most of the value |
| Location-aware "You're at the venue" | Needs location permission and geofences, costs battery, and is sensitive with App Review. Show-day Live Activity covers most of the same moment |
| iPad-optimized layouts | iPad works for free; optimize only if usage justifies it |
| Mac app | "Designed for iPad" works for free; the website already covers desktop |
| Apple Watch | The show-night use case is real, but adds a whole new target. Revisit after Phase 3 data |

---

## Suggested sequence

1. **v1 parity** (+ Phase 0 foundations)
2. **Phase 1:** scanner and polish (quick win; proves the native pipeline)
3. **Phase 2:** widgets, Spotlight, Siri, show-day Live Activity and photo matching. Can split into two releases if it gets large
4. **Phase 3:** show night. Time it before a big tour season (spring/summer)
5. **Phase 4:** social reach (App Clip)
6. **Phase 5:** music

Phase 0 is the only hard dependency.

## Open decisions

- Are setlist.fm door and start times available through its API, and allowed under its terms? (Decides the data source for the show-day Live Activity.)
- Which bands' setlist sources update live during shows, and do their terms allow push relays? (Decides whether Live Activity v2 happens.)
- Should the App Clip show full show pages to non-users, or a preview plus an install prompt? (Privacy plus the 1.2 implications.)
- Keep Spotify alongside MusicKit, or go Apple Music–first on iOS?

Resolved: minimum iOS version is **iOS 18** (2026-11-14), which supports interactive widgets, Live Activities and App Intents without fallbacks.

## Per-feature delivery

Each feature ships as its own Claude Code prompt in the usual format: Part 1 audit, acceptance checklist, out-of-scope items, version bump, and a check of the App Review implications before submission.
