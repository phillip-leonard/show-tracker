# One consistent look: Part 1 audit (2026-12-10)

The audit for "one consistent look across every screen, plus Stats and Me polish". It was taken on top of polish PRs A (#531, merged, native 4.0.100) and B (#532, native 4.0.101), on the iPhone 18 Pro Max simulator with the emulator accounts.

- **Screenshots:** the extra before set is in `../screenshots/design-polish/before/` (57 files). Contact sheets are in this folder.
- **Full inventories, with file:line for every item:** [screens.md](screens.md) (screens, components, song views, Stats, Me) and [menus-and-sheets.md](menus-and-sheets.md) (every menu, dialog, alert, sheet and button style).
- **Missing prompt files:** neither `claude/swift-design-polish-prompt.md` nor `claude/swift-tap-targets-and-stats-fixes-prompt.md` is in the repo or on the Mac mini. I went by what the brief says about them.
- **Data I added:** the emulator's Phish shows were given setlist.fm tour names, so the tour page has data.
- **Expected errors on screen:** "Sign in required" and "Your session has expired" on Friends and the person sheet. The production functions refuse emulator sign-ins, so the app isn't broken.

---

## 1. What's already right (keep these as the models)

- **Tab roots:** all five (Shows, Friends, Stats, Me, Search) already use the system large title that collapses on scroll. The inline Stats and Me titles from the 4.0.0 screenshots are gone.
- **Sheets:** every sheet title is inline, and none uses a large title. Add Show, Tag friends, the song rating, Report and the festival forms already have Cancel on the left and a verb on the right.
- **Delete show:** "Delete this show?", a message that names the show, and a red "Delete show" button. This is the dialog model.
- **Setlist song long-press menu:** icons on every item, the main actions first, then a divider and "Delete song" last. This is the menu model.
- **`SectionHeader`:** already uppercase `textSecondary` with a mono count. It's the right component; it just isn't used everywhere.
- **Library rows on Me:** these are the model for `BrandRow`, as the brief says.

## 2. Consistency table (summary)

One row per kind of screen. The per-screen detail is in [screens.md §2](screens.md).

| Pattern | What's in the app today | Count of variants |
|---|---|---|
| Nav title | Large on tab roots. Pushed lists mix "no mode" (inherits large: Tours, Runs, Festivals, Wishlist, Bucket List, Setlist Photos, Community, Activity, Songs) with `.inline` (Stats lists, Your notes, Bands you follow, Help). Detail pages use the inline-on-scroll title (PR B). | 3 |
| Number tile | `StatGrid`, with labels in whatever case the caller passes: **lowercase** on show detail and the person sheet, **Title Case** on Stats, Year in Review, Festival and Community ("Total Shows"). `FigureGrid` and `StatCards` on band, venue, tour and run, a private `StatGrid` on the song page, and `YearComparisonCard` all use **UPPERCASE**. | 4 components, 3 cases |
| List row | About 12 one-off "icon + title + count + chevron" rows (MeLibraryLabel, StatsHome.linkLabel, SearchHome.row, SearchResultRow, OpenRow, FriendRow, StatsListRow, TopRow, RankRow, band "most heard", Wishlist, OtherShowsAtVenue). Band "Still chasing" rows have no chevron. | ~12 |
| Section header | `SectionHeader`; `SectionTitle` (a wrapper used on band, song, tour and venue); plain system `Section("…")` headers on Me, Settings and Festival; icon + 16pt bold card titles (Listen, Stream, Media, Comments); monoLabel strings on Year in Review; hand-rolled set labels in 4 files. | 7 |
| Buttons | 12 style combinations. "Try again" comes in 4 styles. The account call to action comes in 4 styles with 3 wordings. There are custom capsules: the rating "Rate/Change" and "Make my poster". | 12 |
| Chips and segmented controls | `ToggleChip`, `FilterChip`, `HeaderChip`, festival badge, Stats period capsules, Chase chips, `Pill`, `ThereBadge`, `CountChip`, the count capsule on By artist. Segmented controls are all the system Picker (Shows, Me, Notifications, Bucket list), and their labels don't grow at accessibility sizes. | ~10 chip shapes |
| Dates | ISO "2026-08-19" (tiles, rows, stops, run nights, search results, setlist photos); "Nov 15, 2026" (`ShowDateText.display`: tour "First stop", song sentences, notifications in green); card "Sat · Nov 22, 2026"; header "SUN 2026-11-22"; bucket list "Sat, Nov 22, 2026"; `.abbreviated` on venue announcements. The tour page mixes two formats on one screen. | 6 |
| Ratings | "★ 9" (cards), "★ 9/10" (song history, tour stops, run nights), "9/10" (show tiles, other shows at venue), "★ 8.7" (lists), "9.5/10" (Community), "N/5" (venue), "--" (By artist), "★ 4.5 (N)" (recordings). The star is amber in some places and green in others. | 8 |
| Gap / debut | `Tag` "gap N" and "debut" on setlists. Plain orange mono "gap N" on band rows. Prose "Longest gap ever, ISO → ISO". "last show" on the song tile. | 3 |
| Side margin | 16pt everywhere since PR B, except Year in Review and Setlist Photos (20pt). | 2 |
| Card radius / section spacing | Radius 16 cards, 12 tiles, 8 chips. Section spacing is x5 (20) on show detail and x6 (24) on band, venue and Year in Review. | 2 |
| Empty / loading / offline | `ContentUnavailableView` in ~49 places, plus ~12 custom empty cards or texts. Loading is `ProgressView("Loading …")` with and without "…", plus an inline "text + spinner" row in 5 files. There is one offline note (Shows). | 3+ |
| Avatars / name | 56 (Me), 72 (person sheet), 40 (rows), 32 (Community). The name is semibold on Me and bold on the person sheet. | 4 |

## 3. Every inconsistency the brief named, checked

| From the 4.0.0 screenshots | Verdict |
|---|---|
| Tile labels "shows" / "Shows" / "TIMES PLAYED" / "STOPS YOU CAUGHT" | **Confirmed**, with a correction: Shows home has no tiles since PR B. Lowercase remains on show detail and the person sheet. |
| Two song screens | **Confirmed. They are two separate views**, not two modes of one: `SongPage` (personal, `AppRoute.song`, SongViews.swift:213) and `BandSongPage` (band-wide, `AppRoute.bandSong`, BandViews.swift:399). Setlist, Stats, Search, Year in Review, tour, run, Wishlist and the Songs list open the **personal** view. The band page (most played, gaps, bust-outs, still chasing, most heard), the Shows "Still chasing" strip and the setlist long-press "Phish stats for this song" open the **band-wide** view. Fluffhead from the band page is a different screen from Fluffhead anywhere else. |
| ISO in tiles and rows, "Aug 6, 2016" on tour, "Aug 19, 2026" on song | **Confirmed.** The tour page shows "Jun 20, 2025" in a tile above ISO stop rows. |
| "8/10" tiles, "★ 8" setlist rows, "★ 8/10" stop rows | **Confirmed**, plus five more forms (above). |
| "Change show rating" outlined, "Add more shows" / "Tour info" tinted pills, "Get setlist from Internet Archive" large tinted | **Confirmed** (custom capsule; `.bordered` + brand; `.borderedProminent` + large). |
| "Bucket List", "Setlist Photos" vs "Your notes", "Bands you follow" | **Confirmed.** Also "Add to Bucket List", "Rate This Venue", "Edit Your Rating", "Report this Venue", "Verify this Venue…", "Manage Venue", "Add a Show", "Add a Venue", "Add Photos", "Add Setlist Photos", "Add to Calendar", "Official Website", "Total Shows/Songs/Users", "My Bucket List". The Setlist Photos screen is titled "Setlist Photos" but its header says "Setlist photos". |
| Shows large custom title vs Stats and Me inline centered | **Already fixed.** All tab roots are large now. |
| Person header vs Me header built differently | **Confirmed.** `MeHeader` is a left-aligned row card with a 56pt avatar, a semibold name and "@handle · Signed in with email". The person sheet is centered, with a 72pt avatar, a bold name, a mono handle and a "Friend" tag. |

**Also found:**
- **Band-wide song page shows a 0:** "0 YOUR GAP (SHOWS)", which breaks the "never 0" rule. The personal view says "last show" for the same fact.
- **Venue page:** a single lone tile ("9 YOUR SHOWS HERE") at half width, and a "Rate This Venue" card.
- **Tour stops:** the venue name is right-aligned in green; everywhere else a venue is secondary text under the band.
- **Me header:** when Me scrolls, the header card slides under the nav bar and shows as a blurred name (`me-library-scrolled.png`).
- **At AX3:**
  - ISO dates in song tiles truncate ("2022-03-…").
  - The Me and Notifications segment labels stay tiny, because the system Picker doesn't scale them.
  - Library subtitles truncate to one line.
- **Show card long-press:** Rate show, Follow, Tag friends. It has no Share and no "Open band page"; the band row's menu has "Open band page".
- **The "…" menu:**
  - It comes in three spellings, in two toolbar placements.
  - Band, run and tour pages have no "…" menu.
  - The comment "…" button is 32×24, under 44pt.
- **Friend row long-press:** "Remove friend" (destructive) comes first, and "Block" isn't marked destructive.
- **Vague dialog titles:** "Delete this?" for media and setlist photos. The unsynced sign-out alert puts the whole message in the title. The guest sign-out dialog puts its destructive button first.
- **Done on the leading side:** Add friend, tour browse, tour info. Password reset uses "Done" where it needs Cancel plus "Send link".
- **System gray sheets:** Create your account (`GuestUpgradeView`), adoption ("You already have an account") and Delete account. The first-show prompt probably too (it uses `brandScreen` with no NavigationStack).
- **Detents:** only 7 sheets set them, and only one shows a drag indicator.
- **Three filter patterns:** the Filter & sort sheet (Shows, Songs, Advanced search), a menu (Tours), and section-header menus (Festivals, Bucket list).
- **Upcoming date block:** the month is amber on upcoming shows and green on past ones, and the two blocks have different sizes and radii.
- **Band name style:** amber 30 heavy on a show, but primary text at 28 on the band page, 26 on song, 24 on tour and run.

## 4. Proposed component set (for approval)

The smallest set that covers every row in §2. ✚ = new, ✎ = existing and extended.

| Component | Where | Replaces | Notes |
|---|---|---|---|
| ✎ **`StatTile` / `StatGrid`** | DesignSystem | `FigureGrid`, `StatCards`, the private song `StatGrid`, `YearComparisonCard`'s grid | Labels lowercased by the component (callers pass any case), an optional one-line subtitle, `columns: 2 or 3`, and no 0 or empty tile. **Decision 1** below. |
| ✎ **`SectionHeader`** | DesignSystem | `SectionTitle`, plain `Section("…")` headers on Me, Settings and Festival, card titles (Listen, Stream, Media, Comments), Year in Review monoLabels, hand-rolled set labels (set labels become a `SetLabel` variant) | Adds the vertical rhythm (x6 above, x2 below) and an optional leading SF Symbol for the card titles. |
| ✚ **`BrandRow`** | DesignSystem | the ~12 row types in §2 | Leading SF Symbol in a fixed 28pt column (mint, hierarchical), title, subtitle, trailing mono count (hidden at 0/nil), chevron when it navigates, and an optional **bar** for Stats tops and lists. |
| ✚ **`Chip`** | DesignSystem | `ToggleChip`, `FilterChip`, `HeaderChip`, festival badge, Stats period capsules, `CountChip`, the By-artist count capsule, Chase chips | Three states: selected (filled mint, `onAccent` text), unselected (outlined `borderActive`), info (tinted `brandSubtle`). An optional "×" to remove. `Tag` stays separate as the non-interactive label ("gap 97", "debut", "Friend"). |
| ✚ **Button styles** `.brandPrimary` / `.brandSecondary` / `.brandTertiary` | DesignSystem | the 12 combinations in [menus-and-sheets.md §3](menus-and-sheets.md) | Primary = filled mint (at most one per screen). Secondary = `brandSubtle` capsule with mint text, one size. Tertiary = mint text. Destructive = `role: .destructive` red text in its own section. The custom rating "Rate/Change" capsule and "Make my poster" move to Secondary. |
| ✚ **`EmptyState`, `LoadingState`, `OfflineNote`** | DesignSystem | ~12 custom empty cards, 5 inline loading rows, "Loading…" with and without the ellipsis | `EmptyState` wraps `ContentUnavailableView`: icon, title, one line, optional action. |
| ✚ **`ProfileHeader`** | DesignSystem | `MeHeader`, the person sheet header, the public-profile preview | Avatar (one size), name, handle line, optional tag, and optional stat tiles. **Decision 5.** |
| ✎ **Date and rating formatting** in Core: `ShowDateText` gains `.withinYear`, `.full`, `.short`, `.detailHeader` (the card's `cardDate` moves here); a `RatingText` gives `★ 8`, `★ 6.9` and the spoken "rated 8 out of 10" | Core | ISO in tiles and rows, `BucketList.longDate`, `RunText`, the ad-hoc `DateFormatter`/`.formatted`, the 8 rating forms | Core rather than DesignSystem, because the Stats and Community models build strings too. |
| (unchanged) **Segmented control** | system `Picker(.segmented)` | — | It is already one style. At accessibility sizes the system doesn't grow its labels; the only fix would be a custom control, which I'd leave alone. |

`DESIGN-RULES.md` will write these down with one example each, linked from CLAUDE.md.

## 5. Stats inventory (StatsHome, top to bottom)

| # | Section | Styling today | Tap-targets prompt? |
|---|---|---|---|
| 1 | Period chips "All time · 2026 · 2025 …" | Custom capsules: brand fill when picked, `surface` + hairline otherwise | Look only → `Chip` |
| 2 | Year in Review card | `brandSubtle` card with sparkles; text "Opens on mysetlists.net" | Look only → the shared promo card (with Relive this night and the Internet Archive card on Shows) |
| 3 | Totals: "ALL TIME" + 7 tiles (Shows, Bands, Venues, Songs heard, Song titles, Years, Avg rating) | `StatGrid` 3 columns, **Title Case**, balanced rows 3+2+2 (the "3-up then 2-up" look), chevrons (already tappable) | Tile taps are that prompt's. Look → lowercase, one layout, "★ 8.7" |
| 4 | Rank: "Rank by shows #N" (guests get a Notice) | `LabeledContent`, monoCount brand | → Community is that prompt's. Look → `BrandRow` with a trophy |
| 5 | "2026 vs 2025" comparison card | Own grid with uppercase labels and green/gray bars | Probably that prompt's "new chart"? **Decision 6** |
| 6 | Top bands / songs / venues | `TopRow`: rank (1 in amber), name, "×N", green bar on `surfaceHover`; links "All N bands", "All your songs" | Long-press menus are that prompt's. Look → `BrandRow` with a bar |
| 7 | "How many Phish songs have you heard?" card | Own card with band chips | Look → promo card and `Chip` |
| 8 | "MORE": Top-rated shows, Your runs, Community | `linkLabel` rows | Look → `BrandRow` |

- **Not present today:** a Shows-by-month chart. Either it has already been removed, or it never shipped natively.
- **Stats lists:** Songs is a large-title list with a search field. Bands, Venues and Top-rated shows are inline. Rows are "×N" with "last 2026-11-22" in ISO, which becomes `.short`.

## 6. Me inventory and proposals

**Today (account):**
- **Header:** the `MeHeader` card. It blurs under the bar on scroll.
- **Library (8 rows, all with icons):** Tours (count), Runs (count), Festivals (count), Wishlist, **Bucket List**, **Setlist Photos**, Your notes (count), Bands you follow. Wishlist, Bucket List and Setlist Photos show no count.
- **Profile (9 rows across 4 sections, no icons, plain system headers):** Name, Handle, Photo; Make my profile public, link, Share your page, Preview what strangers see; Show my activity to friends; Show me on the community leaderboard. The footers are 136 to 199 characters (the activity footer is 199).
- **Settings:**
  - Push section (footers of 131 and 109 characters).
  - Band alerts → Alert settings.
  - Email: Product news, All emails (183-character footer).
  - Signed in with.
  - Account: Blocked accounts, Request a copy of your data.
  - Help (9 rows): How to use MySetlists, What's new, Roadmap, Send feedback, Release notes (website), Community Guidelines, Terms of Service, Privacy Policy, Contact support.
  - Sign out and Delete my account (in one section; Sign out is mint, Delete is red).
  - Version.
- **Guest:** Library without Festivals and Setlist Photos; "Create your account" in place of Profile; Settings.
- **Deep links:**
  - `/runs`, `/tours`, `/wishlist`, `/bucket-list`, `/festivals` and `/setlist-photos` open Library.
  - `/how-to-use`, `/feedback` and `/roadmap` open Settings.
  - `/profile` opens Profile.
  - (`MeSegment.home(for:)`, Core/Navigation/MeSegment.swift:23. Any move below keeps these.)

**Proposals.** These are merges and moves only; no setting is removed and none changes what it does. Each needs Phillip's yes.

| # | Proposal | Why |
|---|---|---|
| M1 | **Header:** `ProfileHeader`, pinned above the segments. It scrolls away cleanly instead of blurring under the bar. | It's the visible "broken" bit today, and it matches the friend screen. |
| M2 | **Library:** sentence case ("Bucket list", "Setlist photos"). Show counts for Wishlist (songs), Bucket list (items) and Setlist photos (photos) when there are any; hide a 0. | Every other row has a count; these three look empty. |
| M3 | **Profile:** a leading icon on every row (person, at, photo, globe, link, square.and.arrow.up, eye, person.2, trophy) and `SectionHeader`s "Profile", "Public page", "Privacy". Footers cut to one line each; the full explanation moves into the row's info sheet or the public-page preview. | Profile is the densest screen: 4 footers of 136 to 199 characters. |
| M4 | **Settings → "Notifications" section:** the push toggles, "Alert settings" and a new **"Email notifications" sub-screen** that holds the two email switches (with their current footer). | It collapses 3 sections into one and moves the 183-character footer off the main screen. |
| M5 | **Settings → "Account" section:** Signed in with, Blocked accounts, Request a copy of your data. | No change in rows, only one header. |
| M6 | **Settings → "Help"** keeps How to use, What's new, Roadmap, Send feedback, Contact support. A new **"About" sub-screen** holds Release notes, Community Guidelines, Terms of Service, Privacy Policy and the Version row (mono, with the five-tap debug rows). | Help drops from 9 rows to 5, and the legal links are one tap further away, where people expect them. |
| M7 | **Sign out and Delete my account** in their own last section, both red text. | Sign out is mint today, which reads as a link. |

The guest variant keeps its current rows and gets the same section headers.

## 7. Menus and sheets (summary)

The full lists are in [menus-and-sheets.md](menus-and-sheets.md).

- **Menus to fix:**
  - Show "…": add a divider before Delete show.
  - Upcoming "…": "Edit show", "Delete show".
  - Venue "…": sentence case.
  - Friend row long-press: Block, divider, Remove friend; both marked destructive.
  - Comment long-press: Report last.
  - Media "…": "Delete photo" and "Report photo".
  - Band, run and tour pages: a "…" menu (Share, Follow, Open band page) only where there's something to put in it. **Decision 7.**
  - One spelling: Label "More" + `ellipsis` in `.primaryAction`.
- **Dialogs to fix:**
  - "Delete this?" → "Delete this photo?"
  - Upcoming → "Delete show".
  - The unsynced sign-out title becomes a question, with a message.
  - Guest sign-out puts the safe action first.
  - The two festival-conflict alerts get the same wording.
- **Sheets to fix:**
  - Done moves to the trailing side (Add friend, tour browse, tour info).
  - Password reset: Cancel plus "Send link".
  - The brand background on Create your account, adoption, Delete account and the first-show prompt.
  - Title case on venue rating, venue report ("Send" instead of "Submit"), bucket list add, and media upload.
  - Detents and a drag indicator on short sheets.
  - The festival note matches the show note editor.

## 8. Decisions for Phillip

1. **Tile grid with 7 tiles (Stats totals).** "Always 2-up or 3-up, don't mix" leaves 3+3+1 or 2+2+2+1. I'd use **3 columns with the last tile at normal width, left-aligned** (not stretched). The other option is 2 columns.
2. **Viewer sheets** (person sheet, What's new, tour info, public preview, venue photos) have nothing to cancel. I'd keep **only "Done", on the trailing side**, which is the iOS convention, instead of a Cancel/confirm pair.
3. **Filter & sort sheets apply live.** I'd keep **"Clear all" on the leading side and "Done" on the trailing side**, and drop the duplicate bottom "Show N shows" button, since Done does the same. Or keep the bottom button and drop Done.
4. **One song screen.** The band-wide half needs the band's public snapshot, so for a band without one (a local band, or one setlist.fm doesn't cover) the merged `SongView` would show only "Your stats" and the lists. Both routes (`.song`, `.bandSong`) and both deep links would open it. OK?
5. **`ProfileHeader` stat tiles.** The friend screen has "together / shows / songs / venues". For Me, I'd show the same four as your own totals (without "together"), using the same numbers as Stats. Or no tiles on Me.
6. **Tap-targets prompt.** There's no open or merged PR for it, and its prompt file isn't here. Stats has no Shows-by-month chart today, and tiles already open lists. Is that prompt still running, and does its "new chart" replace the "2026 vs 2025" card? PR D (Stats) waits on that answer.
7. **Band, run and tour "…" menus.** Add them (Share, Follow, Open band page), or leave those pages without one?
8. **Me proposals M1 to M7**: which ones?
9. **PR split.** C is large (about 40 screens). I'd split it now into **C1** (components, formatting, screens moved over, DESIGN-RULES.md) and **C2** (menus, sheets, copy, one song screen).
