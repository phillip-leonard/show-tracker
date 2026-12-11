# Native app visual consistency audit (read-only)

Branch `claude/design-polish-layout`. Paths are relative to `ios-native/Packages/`. Unless a path says otherwise, it is under `Features/Sources/Features/` (shortened to `F/`).

Tokens used below:
- `Space` x1–x8: 4, 8, 12, 16, 20, 24, 32.
- `Radius`: tag 6, lg 8, tile/xl 12, card/xl2 16.
- `TouchTarget.minimum` = 44.

---

## 1. Shared DesignSystem components

| Component | API | What it draws | Call sites |
|---|---|---|---|
| `StatTile` / `StatGrid` (DesignSystem/StatTile.swift) | `StatTile.Model(value:label:accent:spoken:key:hint:)`, `.count(_:one:many:…)`; `StatGrid(_ tiles:[Model?], columns: = 4, action:)` | Value in `.monoCount` (brand when `accent`). Label in jakarta 12 medium textSecondary, **using whatever case the caller passes**. Radius.tile, padding 10, chevron when tappable. Rows are balanced; 2 columns at accessibility sizes. The preview itself mixes "shows" and "Shows". | 6 real: PersonSheet:44, CommunityScreen:160, ShowDetail:516, YearInReviewViews:194, FestivalViews:342, StatsHome:357. **SongViews:250 uses a private `StatGrid` that shadows this one.** |
| `SectionHeader` (SectionHeader.swift) | `(_ title, count:, actionTitle:, action:)` | Title uppercased, jakarta 12 bold, tracking 0.8, textSecondary. Count in monoCaption muted. Action in brand 13 semibold. | About 46. Many add `.textCase(nil)`, which has no effect because it uppercases itself. |
| `FilterChip` / `ToggleChip` (FilterChip.swift) | `FilterChip(title, remove:)`, `ToggleChip(title, isOn:)` | Radius.lg pill. brandSubtle fill, or brand fill when on. | 1 each: Search/FilterSort:58, Shows/ShowsHome:208 |
| `Tag` (Tag.swift) | `Tag(_, style: .accent/.bustout/.outline/.tint/.plain)`, `Tag.counted` (nil at 0) | Jakarta 11, Radius.tag | 16 in 7 files: BucketList:166; BandViews:187,480,821,850; ShowSocialViews:36,37,83,84; PersonSheet:139; ShowDetail:1049,1117,1118; ShowCards:369; YIR:265; Wishlist:277 |
| `ShowCard` + `SetlistSummary` (ShowCard.swift) | `ShowCard(Model(show,newForYou:,festival:,today:), setLineLimit:)` | Band in amber 17 bold. Date as `cardDate` "Sat · Nov 22, 2026" (no year for `.withinYear`, :84-94). venue · city, sets, tags, "★ N" mono, `.brandCard()`. SetlistSummary shows the set label in monoLabel brand and bustouts as "gap N". | 5: VenueViews:345, ShowSocialViews:209, ShowCards:125, PersonSheet:185, FestivalViews:408 |
| `.scrollingTitle` / `.scrollingTitleAnchor` (ScrollingTitle.swift) | modifier | Principal toolbar title that appears once the anchor scrolls off | 9 / 8: SongViews:272, BandViews:55,510, VenueViews:75, ShowDetail:151,1280, UpcomingShows:168, TourViews:269, RunViews:132 |
| `FlowLayout` | Layout | wrapping row | ShowDetail:438, 1046 |
| Surfaces | `.brandCard(radius:)` (padding 16, surface, borderSubtle); `.brandRow()`; `.brandScreen()`; `.brandBackground()` | — | 34 / 225 / 60 / 3 (AccountViews:232, SetlistEditing:293, ShowDetail:752) |
| System | `ContentUnavailableView`, `ProgressView` | — | about 49 and about 130 |

### Look-alikes in Features that bypass the shared components

| Pattern | Shared version | One-offs |
|---|---|---|
| Number tiles | `StatGrid` (label as passed) | **`FigureGrid`** BandViews:737-769: 2 columns, label `uppercased()` jakarta 11 semibold, tracking 0.4, minHeight 64, drops ""/"–". **`StatCards`** RunViews:325-331 wraps FigureGrid. **Private `StatGrid`/`figure()`** SongViews:385-428 (label `uppercased()` :410). **`YearComparisonCard`** own grid, uppercase :82. |
| Section headers | `SectionHeader` | `SectionTitle` SongViews:374-382, a thin wrapper used on Band, Tour, Venue and Song. Hand-rolled set labels at ShowDetail:831, SetlistEditing:277, ShowExtrasViews:210, RunViews:256 (`uppercased()`, tracking 0.6–0.8). `YearHeader` ShowCards:192-213 (mono title3). "MEMBERS" BandViews:666. YIR "YEAR IN REVIEW" (tracking 2) :168, "RAREST CATCH" :243, "BUST-OUTS WITNESSED" :254, highlight labels :337. "Saved" monoLabel ShowsHome:203. "MOST REQUESTED" HelpViews:334. Card titles as Label 16 bold with TintedIconLabel plus a count: Listening "Listen to this night" ListeningViews:23, "Where to stream this show" :157, MediaTitle ShowMediaSection:66-84, CommentsTitle CommentsSection:40. "Who was there"/"Going with" brand sm semibold ShowSocialViews:136. Plain `Section("…")` / `Text` headers in Me, Settings ("Email", "Signed in with", "Help", "Band alerts") and Festival ("Notes", "Artists", "Shows", FestivalViews:353,368,381). |
| Chips and capsules | `ToggleChip` (Radius.lg), `Tag` (Radius.tag) | `HeaderChip` ShowDetail:470-504 (Radius.lg). festivalBadge Capsule :390-403. RatingMenu outlined Capsule :597-623. PeriodPicker Capsule StatsHome:386-402. ChaseStrip chips ShowCards:260-278. `Pill`/`NoRepeatsBadge` RunViews:298-321. `ThereBadge` BandViews:827-842. ArtistGroups count capsule SearchViews ~790. `CountChip` CommunityScreen:266-279 (Radius.tag, tinted). MakePosterButton Capsule stroke PosterViews:31-34. FilterSortButton badge Capsule FilterSort:27. |
| Icon + title + count + chevron rows | none shared | `MeLibraryLabel` LibraryViews:45-84. `StatsHome.linkLabel` :221-233. `SearchHome.row` SearchViews:142-159. `SearchResultRow` :265-299. `OpenRow` (own chevron) :245-263. `FriendRow` FriendsHome:228-256. YIR `RankRow` ~510-530. `TopRow`+`Bar` StatsHome:407-467. `StatsListRow` StatsListScreen:118-161. YouAndBand rows BandViews:309-329. Wishlist rows WishlistViews:63-73. Notifications request row :44-55. OtherShowsAtVenue rows ShowDetail:700-718. Community board rows CommunityScreen:178-207. |
| Profile header | none | `MeHeader` MeView:258-323: HStack, avatar 56 (guest SF Symbol 48), name brand .lg semibold, "@handle · Signed in with X", ShareLink. `PersonSheet` header :126-145: centered, avatar 72, name brand .lg **bold**, mono "@handle", Tag("Friend"). |
| Empty states | `ContentUnavailableView` | Notifications `emptyState` :108-117. FestivalsScreen inline :91-101. Festival detail "No shows attached yet." :383. YIR `card()`. Band "You haven't logged…" brandCard :282. VenueShowsSection :334. Setlist "No setlist yet" brandCard ShowDetail:816-826. Friends text row FriendsHome:141. Comments text CommentsSection:~88. Media per-category text ShowMediaSection:60-62. Bucket list `emptyText` BucketList:~223. Wishlist hint text :~100. Community `empty()` :245. |
| Loading | `ProgressView("Loading …")` | Inline `HStack{Text; Spacer; ProgressView}` in BucketList:111,258, Wishlist:26,84,196,217, ProfileSettings:405, FestivalViews:84. Bare `ProgressView()` in Comments:80. |

---

## 2. Per-screen table

Key:
- **L** = large title (no display mode set), **I** = `.inline`, **A** = no mode on a pushed screen (inherits, so effectively large).
- "ISO" means a raw `2026-08-19`. **disp** = `ShowDateText.display` "Nov 15, 2026". **card** = `ShowCard.cardDate`.

### 2a. Tabs, show detail, band, song

| Screen | Nav title / mode | Number tiles | List rows | Section headers | Buttons | Chips |
|---|---|---|---|---|---|---|
| Shows home (ShowsHome) | "Shows" L, searchable :67 | none (ShowsSummaryLine mono "N shows · N artists · N venues", ShowCards:150-189) | ShowCardRow→ShowCard; upcoming CardRow→UpcomingCard ShowCards:328-389 | YearHeader; SectionHeader "By artist name"/"By rating"/"Artists"/"Waiting to sync"; ArtistGroupHeader | Add: `.borderedProminent` circle brand :75-80 | ToggleChip saved searches, FilterChip, FilterSortButton |
| Show detail (ShowDetail) | artist, I :34 + scrolling :149-151 | StatGrid 3 columns, **lowercase** "your rating","song(s)","new for you","bustout(s)","debut(s)","venue rating" :519-529 | SongRow :1011-1129; OtherShowsAtVenue :700-718 | SectionHeader "Setlist","Your notes","Other shows at X"; Label cards (Listen, Stream, Media, Comments); set labels hand-rolled :831 | RatingMenu outlined Capsule :597-623; setlist tools `.bordered` brand :874-880,917-927; resync `.bordered` 14 semibold minH 36 :892-908; notice `.borderedProminent` :1225; Listen `.borderedProminent .large` ListeningViews:61-68; "Show all N recordings" plain text button :48-53; Tag friends plain :139 | HeaderChip, festivalBadge, Tag gap/debut/seen |
| Upcoming detail (UpcomingShows) | artist, I :133 + scrolling :168 | none | — | none | "I went" in Notice :156-159; More menu | — |
| Band (BandViews) | I + scrolling :53-55 | FigureGrid UPPER "Shows","Songs","First show","Last show"; "Your shows","Songs heard","Your first","Your last" | most heard (×N brand + chevron), still chasing (×N secondary, **no chevron**), BandSection lists, NightRow | SectionTitle; "MEMBERS" :666 | Follow `.bordered`, tint secondary/brand BandAlertViews:100-106; Make my poster Capsule stroke PosterViews:31; "Try again" `.bordered` brand; About links | Tag gap/heard/cover, ThereBadge |
| Song, personal (SongPage) | I :213-237 + scrolling :272 | private StatGrid UPPER "TIMES SEEN","CURRENT GAP","FIRST SEEN","LAST SEEN" :250 | PerformanceRow | SectionTitle "Every time you've seen it","By year","Where it lands","Your best versions" | — | — |
| Song, band (BandSongPage) | I :399-447 + scrolling :510 | FigureGrid UPPER "Times played","First played","Last played","Shows since played","Longest gap (shows)","Song"; YourSongStats "Times heard","First heard","Last heard","Your gap (shows)" :529-571 | PerformanceRow, NightRow | SectionTitle "Your stats"; SectionHeader "Your shows with X" | — | Tag gap |
| Stats home (StatsHome) | "Stats" L :25 | StatGrid 3 columns **Title Case** "Shows","Bands","Venues","Songs heard","Song titles","Years","Avg rating" :321-360 | TopRow+Bar; linkLabel; LibraryRow(.community) | SectionHeader "All time"/"Your YYYY","Top bands/songs/venues","More"; YearComparisonCard uppercase labels | links brand text; empty `.borderedProminent` | PeriodPicker capsules :386-402 |
| Stats list (StatsListScreen) | .songs→"Songs" A; others I "Bands"/"Venues"/"Top-rated shows · year" | none | StatsListRow :118-161; topShows rank + ShowRow | — | — | — |
| Year in Review | "YYYY in Review" I; year menu | StatGrid 3 columns Title Case "Show(s)","Band(s)","Venue(s)","Song(s) heard","New band(s)","New venue(s)" :194-201 | RankRow | SectionHeader + monoLabel "YEAR IN REVIEW","RAREST CATCH","BUST-OUTS WITNESSED" | `.borderedProminent` brand; "Try again" `.bordered` **no tint**; "Add it" `.bordered` | — |
| Community | "Community" A :29 | StatGrid 3 columns, Core labels **Title Case "Total Shows","Total Songs","Total Users"** (Core/Community/Community.swift:53-55) :160 | board rows: BoardRank (1 = brand) + avatar 32 + CountChip | SectionHeader (`header()` :241) | Add `.bordered` brand `.small` :223-235; Try again `.borderedProminent` | CountChip |
| Friends (FriendsHome) | "Friends" L | none | FriendRow; ActivityRow | SectionHeader + `.textCase(nil)` | Accept `.borderedProminent` brand / Decline `.bordered`; guest CTA `.borderedProminent` **no tint** | — |
| Person sheet (PersonSheet) | name I, Done | StatGrid 4 columns **lowercase** "together","show(s)","song(s)","venue(s)" :28-35 | ShowCard | — | — | Tag("Friend") |
| Notifications | "Notifications" I | none | custom rows | segmented Picker used as header :80 | "Mark all read", "Alert settings" | — |
| Activity | "Activity" A :89 | none | ActivityRow | segmented filter :101 | — | — |
| Search (SearchViews) | "Search" L, drawer, scopes :50 | none | SearchHome.row, SearchResultRow, OpenRow | SectionHeader "Saved searches","Recent searches" | Advanced: "Choose filters" `.borderedProminent`, presets `.bordered` | FilterChip |
| Advanced search / ArtistGroups | I / I | none | ShowCardRow / DisclosureGroup + ShowRow | mono count / plain Text "N bands" ~812 | — | count capsule |
| Venue (VenueViews) | I + scrolling :75 | FigureGrid UPPER "Your shows here","Community ratings","Avg. rating","Capacity" | ShowCard | SectionTitle "Venue info","Your shows here" | Bucket `.bordered`, tint secondary/brand; "Manage Venue" `.bordered` brand :164; sheet "Submit" | — |
| Tours list / Tour | "Tours" A / I + scrolling :269 | StatCards UPPER "Stops you caught","First stop","Venues","Countries","Unique songs","Avg rating" :251-258 | TourRow; stop rows :275-329 | SectionTitle; Label(SectionTitle) + sparkles :344 | "Add more shows","Tour info" `.bordered` brand 14 semibold :240-249 | star button |
| Runs list / Run | "Runs" A :33 / "X run" I + scrolling :131 | StatCards UPPER "Nights","Unique songs","Total songs","Avg rating" | night rows (Pill "Best night", chevron) | SectionTitle "Night by night","Combined setlist"; set labels :256 | — | Pill, NoRepeatsBadge |
| Festivals list / Festival | "Festivals" A :59 / I | — / StatGrid **Title Case** "Show(s) attended","Artist(s)","Day(s)","Avg rating" :342-346 | FestivalRow :159-180 (mono "N shows" brand) / ShowCard by day | plain `Section("Notes"/"Artists"/"Shows")` | "New festival" `.borderedProminent`; "Clear filters" `.bordered` brand; "Search the lineup" `.borderedProminent` / "Pick from my shows" `.bordered` :386-396 | — |
| Wishlist / artist | "Wishlist" A, drawer :95 / name I :178 | none | HStack name + mono "N songs" brand :63-73 | SectionHeader "Bands on setlist.fm","Your wishlists","Songs I want to see","All songs","The songs I've seen" | "Try again" `.borderless` :81 vs `.bordered` brand :229 | Tag("No setlist.fm record") |
| Bucket List | "Bucket List" A :75 | none | itemRow :156-210 (bold 16 artist, Label calendar mono date) | segmented Shows/Venues :51-54; SectionHeader "Coming up","Already happened" | row actions `.bordered` brand :198-199; "Try again" `.borderless` :64 | Tag(source) |
| Setlist Photos | "Setlist Photos" A :20 | none | LazyVGrid tiles :135-152 | SectionHeader "Setlist photos" (title says "Setlist Photos") | guest CTA `.borderedProminent` brand | — |
| Me (MeView) | "Me" L :62 | none | MeLibraryLabel; settings rows | Picker segmented :39-47; plain Text headers | — | — |

### 2b. Dates, ratings, gaps, layout, empty and loading states

| Screen | Date format | Rating format | Gap / debut | Padding / list style | Empty / loading |
|---|---|---|---|---|---|
| Shows home | card; DateBlock "NOV/08" (past month **brand**, Radius.xl 48×52, ShowRows:37-54; upcoming month **amber**, Radius.tile 52×56) | "★ N" mono | via ShowCard "gap N" | List, `homeListLayout` (contentMargins 0, sectionSpacing 12) | CUV ×3; "Loading your shows" |
| Show detail | header **"SAT 2026-08-19"** :407-412; other shows ISO | tiles "N/10"; SongRow "★ N" amber; OtherShows "N/10" amber no star; community "★ avg/scale" amber; recordings "★ 4.5 (N)" ListeningViews:105 | Tag "gap N" bustout, "debut" accent, "seen N×" outline | ScrollView VStack x5, h x4, max 720 | "No setlist yet" brandCard |
| Upcoming detail | ShowHeader (same as show) | — | — | x5 / x4 / 720 | CUV "That upcoming show isn't here any more" |
| Band | FigureGrid ISO; NightRow ISO; bust-outs "ISO → ISO" | — | "gap N" bustout mono; Tag gap | VStack x6, max 760 | custom brandCard |
| Song, personal | figures ISO; gapSentence disp; best versions "disp · venue" | PerformanceRow "★ N/10" brand; best versions "N/10" brand no star | "gap N" bustout or "last show" | ScrollView | CUV |
| Song, band | ISO | PerformanceRow "★ N/10" brand | "Longest gap ever, ISO → ISO" | ScrollView | CUV |
| Stats | — | "Avg rating" tile; TopRow "×N"; list "★ avg" brand; topShows RatingText "★ N/10" amber | — | List | CUV "No stats yet"; "Loading your stats" |
| YIR | disp | — | bust-outs section | **h x5** (20), spacing x6 | `card()`; "Putting your year together…" |
| Community | "Updated 3:50 PM" / "Updated Nov 14" | "9.5/10" (Core Community.swift:59-61) | — | List | CUV; "Loading community stats" |
| Friends | — | — | — | List | CUV; "Loading your friends…" |
| Notifications | disp + relative | — | — | List | custom; "Loading notifications…" |
| Search | show results ISO | ArtistGroups "--" when none | — | List | CUV.search |
| Venue | announcements `.formatted(date:.abbreviated)` | "N/5" | — | ScrollView | custom section |
| Tour | stops ISO; "First stop" **disp** :253; TourRow `RunText.isoRange` "a → b" | "★ N/10" brand; "★ avg" brand | — | ScrollView | CUV |
| Run | header `RunText.range` disp–disp at 24 bold; nights ISO | "★ N/10" brand | — | ScrollView | CUV |
| Festival | `ShowDateText.display` :16; FestivalRow `festivalWhen` | "Avg rating" tile | — | List, contentMargins h x4 | inline custom; HStack loading :84 |
| Wishlist | — | — | — | List | text hints; HStack loading |
| Bucket List | **`BucketList.longDate` "Sat, Nov 22, 2026"** (Core/BucketList.swift:178-188, a fourth format) | — | — | List | `emptyText`; HStack loading |
| Setlist Photos | ISO monoDate :146-150 | — | — | ScrollView **h x5** :66 | CUV; "Loading setlist photos…" |

---

## 3. The two song screens

| | Personal: `SongScreen`/`SongPage` | Band-wide: `BandSongScreen`/`BandSongPage` |
|---|---|---|
| File | F/Songs/SongViews.swift:213-372 | F/Bands/BandViews.swift:399-571 |
| Route | `AppRoute.song(artist:song:)` | `AppRoute.bandSong(band:song:)` |
| Deep link | `/songs?song=&artist=` → `.open(.stats, …)` (Core/Navigation/AppRoute.swift:155-156) | `/bands?band=&song=` → `.open(.shows, …)` :150-152 |
| Tiles | private uppercase StatGrid | FigureGrid (uppercase) plus YourSongStats FigureGrid |
| Rows | PerformanceRow | PerformanceRow, NightRow |

These are two separate views, not modes of one view.

**Entry points to `.song`:**
- Setlist row tap (ShowDetail:965-974) and the context menu "Your history with this song" (:940-944).
- SongListView (SongViews:64).
- Search (SearchViews:181).
- Stats Top songs (StatsHome:137-138).
- YIR top songs (YearInReviewViews:227).
- Tour new songs (TourViews:344).
- Run songs (RunViews:182, 262).
- Wishlist seen songs (WishlistViews:288).
- Band "Your most heard" when no slug exists (BandViews:391).

**Entry points to `.bandSong`:**
- Setlist context menu "X stats for this song" (ShowDetail:946).
- Band most played, gaps and bust-outs (BandViews:259).
- Still chasing (:374).
- Most heard when a slug exists (:390).
- Shows ChaseStrip (ShowCards:247).

**Inconsistency:** tapping the same song opens different screens depending on where you start. From the band page "most heard" it opens the band view; from everywhere else it opens the personal view.

---

## 4. Inconsistencies from the brief, confirmed or refuted

| # | Claim | Verdict | Evidence |
|---|---|---|---|
| 1 | Tile labels mix case | **Confirmed**, with a correction: Shows home has no tiles. The lowercase tiles are on Show detail and PersonSheet. | lowercase ShowDetail:519-529, PersonSheet:28-35. Title Case StatsHome:321-360, YIR:194-201, Festival:342-346, Community "Total Shows" (Core Community.swift:54). UPPERCASE FigureGrid BandViews:750, SongViews:410, YearComparisonCard:82. |
| 2 | Dates appear in several formats | **Confirmed. Six formats:** ISO, disp, card "Sat · Nov 22, 2026", spoken, header "SAT 2026-08-19", BucketList "Sat, Nov 22, 2026". Also `.abbreviated` on Venue and Community "Updated Nov 14". | Tour "First stop" is disp (TourViews:253) while its stop rows are ISO; Song gapSentence is disp while its tiles are ISO. |
| 3 | Ratings appear in several formats | **Confirmed.** Seen: "★ N", "★ N/10", "N/10", "★ avg", "9.5/10", "N/5", "--", "★ 4.5 (N)". Star color varies: amber for SongRow and RatingText, brand for PerformanceRow, tour stops and run nights. | ShowDetail, SongViews, TourViews, RunViews, StatsListScreen, Community.swift:61 |
| 4 | Button styles vary for the same role | **Confirmed.** Secondary actions use RatingMenu outlined Capsule, `.bordered` brand, Capsule stroke (poster) and plain text ("Show all N recordings", "Tag friends"). "Try again" appears as `.borderless`, `.bordered` brand, `.bordered` untinted and `.borderedProminent`. Account CTAs use `.borderedProminent` with and without brand tint. | ShowDetail:597-623, 892-908; PosterViews:31; ListeningViews:48; YIR; Wishlist:81 vs :229; BucketList:64; Community:57; FriendsHome guest |
| 5 | Title Case in UI strings | **Confirmed.** "Bucket List", "Setlist Photos", "Add to Calendar", "My Bucket List", "Add a Show", "Add a Venue", "Manage Venue", "Report this Venue", "Rate This Venue", "Edit Your Rating", "Official Website", "Total Shows/Songs/Users". Proper nouns such as "Terms of Service" and "Community Guidelines" are probably fine. | BucketList:75,91,184,409,453; SetlistPhotos:20; VenueViews:164,184,246,292,670; Core LibraryDestination titles; Community.swift:53-55 |
| 6 | Nav title modes vary | **Confirmed.** Tab roots are L. Pushed lists (Tours, Runs, Festivals, Wishlist, Bucket List, Setlist Photos, Community, Activity, Songs) set no mode and so **inherit large**. Other pushed lists set inline (Stats lists, Your notes, Bands you follow, Alert settings, Help pages). | listed in §2a |
| 7 | Section headers have several looks | **Confirmed.** Variants: SectionHeader (uppercase), SectionTitle (wrapper), plain `Section("…")` system headers (Festival, Me), Label cards at 16 bold (Listen, Media, Comments), monoLabel strings (YIR), "MEMBERS". | §1 table |

**Other inconsistencies found:**
- **Date-block month color:** brand on past shows (ShowRows:44) and amber on upcoming (ShowCards:339). Their sizes and radii also differ.
- **Band name color and size:** amber 30 heavy in ShowHeader, textPrimary 28 heavy on Band and Venue, 26 bold on Song, 24 bold on Tour and Run titles.
- **Horizontal padding:** x5 on YIR and Setlist Photos (:66); x4 everywhere else (Festival notes "16pt sides, like every detail page").
- **Ellipsis in loading labels:** "Loading your friends…", "Loading notifications…" and "Loading setlist photos…" have one; "Loading your shows", "Loading your stats" and "Loading community stats" don't.
- **Two "by artist" groupings:** ShowsHome ArtistGroupHeader vs ArtistGroupsScreen DisclosureGroup (which shows "--" when there is no rating).
- **Chevrons:** OpenRow draws its own (footnote) while NavigationLink adds the system one. "Still chasing" rows have none, but "most heard" rows do.
- **Count chips:** CountChip (Radius.tag, tinted), Tag, ToggleChip (Radius.lg) and PeriodPicker (Capsule) all solve the same problem.
- **Wasted modifier:** `SectionHeader` uppercases its own title, so `.textCase(nil)` on it does nothing (Friends, Community:242, Wishlist, Activity).
- **Title and header case disagree:** the "Setlist Photos" title sits above the "Setlist photos" header (SetlistPhotosScreen:20 vs :124).
- **Avatar sizes:** 56 in MeHeader, 72 in PersonSheet, 40 by default, 32 on the Community board. Name weight is semibold in MeHeader and bold in PersonSheet.

---

## 5. Stats inventory (StatsHome, top to bottom)

1. PeriodPicker: "All time" plus each year as Capsule chips (:90-96, 364-403).
2. Year in Review card: brandSubtle row with sparkles (:154-191).
3. SectionHeader "All time" / "Your YYYY", then TotalsGrid. This is a StatGrid with 3 columns: Shows, Bands, Venues, Songs heard, Song titles, Years, Avg rating (accent). Tiles are tappable by key and footer status notes follow (:321-360).
4. Rank: guests get a Notice "Create an account to see your rank". Accounts get LabeledContent "Rank by shows" with "#N" in monoCount brand (:235-264).
5. YearComparisonCard "YYYY vs YYYY" (:117-126), with its own uppercase grid.
6. Top bands, Top songs, Top venues: TopRow with rank (1 in amber), "×N" and a Bar. Links "All N bands" / "All your songs" (:266-293).
7. HeardToolCard.
8. SectionHeader "More": "Top-rated shows", "Your runs" (linkLabel with count) and LibraryRow(.community) (:195-219).

- Not present: a shows-by-month chart.
- Empty: ContentUnavailableView "No stats yet" with "Add a show" (`.borderedProminent`) and "See the community". Loading: "Loading your stats".
- Sub-screens:
  - StatsListScreen: Songs → SongListView. Bands, Venues and Top-rated shows → StatsRowsList, inline.
  - MyShowsList (StatsHome:471-531), inline.
  - YIR and Community, as covered in §2.

## 6. Me inventory

- **Screen:** "Me" L (MeView:62). MeHeader (:258-323), then a segmented Picker bound to `router.meSegment` (:39-47) with Profile, Library and Settings.
- **`meSegment`:**
  - Defaults to `.library` (AppRouter.swift:23) and resets to `.library` at :90.
  - On `apply`, when tab == .me it is set to `MeSegment.home(for: route)` (AppRouter:47). nil → .profile; howToUse, feedback and roadmap → .settings; anything else → .library (Core/Navigation/MeSegment.swift:23-29).
- **Deep links into Me** (Core/Navigation/AppRoute.swift:172-193, 208-209):
  - `/runs[?run]`, `/tours[?tour]`, `/wishlist`, `/bucket-list`, `/festivals[?festival]` and `/setlist-photos` open .library.
  - `/how-to-use`, `/feedback` and `/roadmap` open .settings.
  - `/profile` opens `.open(.me, nil)`, which lands on .profile.
- **Library** (MeLibrarySection, LibraryViews/MeView:222-254):
  - `LibraryDestination.meOrder`: Tours, Runs, Festivals, Wishlist, Bucket List, Setlist Photos. Guests don't get Festivals or Setlist Photos.
  - Then "Your notes" (count from MyNotes) and "Bands you follow" (count of favoriteArtists).
  - Counts appear only for Tours, Runs and Festivals, and are hidden at 0. Wishlist, Bucket List and Setlist Photos show none.
  - Community lives on Stats instead (sidebarItems adds it for the iPad sidebar).
- **Profile, for accounts** (ProfileSection, ProfileSettingsViews:17-103):
  - Rows: Name, Handle, Photo, "Make my profile public", the mysetlists.net/u link, "Share your page", "Preview what strangers see" (pushes "What strangers would see", inline), "Show my activity to friends", "Show me on the community leaderboard".
  - Footer lengths: activity 199 characters (:88), leaderboard 167 (:99), public-off 163 (:74), public-on 136 (:72).
- **Profile, for guests:** "Create your account", footer 126 characters (MeView:69-76).
- **Settings:**
  - PushSettingsSection (PushViews:18-61; footers 131 and 109 characters).
  - "Band alerts" → "Alert settings".
  - Email (accounts): "Product news & announcements" and "All emails" (footer 183 characters, ProfileSettings:372-415).
  - "Signed in with" (:486-511).
  - Account: "Blocked accounts" (None/N) and "Request a copy of your data".
  - Help: How to use MySetlists, What's new, Roadmap, Send feedback, Release notes (website), Community Guidelines, Terms of Service, Privacy Policy, Contact support (MeView:~105-125).
  - Then Sign out, Delete my account, Version.
- **Header styles:** Profile and Settings use plain `Text`/`Section("…")` headers (system style). Library uses MeLibraryLabel rows with no SectionHeader. Neither matches the SectionHeader used across the rest of the app.
