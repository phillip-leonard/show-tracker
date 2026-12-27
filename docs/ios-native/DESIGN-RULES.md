# Native design rules

One look across every screen of the native app (`ios-native/`), decided 2026-12-10 (the consistency audit in `consistency-audit/`). A feature screen builds from these pieces. It doesn't draw its own version of one.

Every component is in `Packages/DesignSystem/Sources/DesignSystem/Components/`, with a `#Preview`.

## Colors

- Only `Color.<token>` in feature screens (`Colors.swift`): `bgBase`, `surface`, `surfaceHover`, `borderSubtle`, `borderActive`, `textPrimary`, `textSecondary`, `textMuted`, `brand`, `brandSubtle`, `brandText`, `brandOnTint`, `onAccent`, `onDanger`, `amber`, `amberSubtle`, `cover`, `seen`, `attention`, `danger`, `systemDetail`.
- **Every color has a light and a dark value** (2026-12-26). Check a new screen in both (Me → Settings → Appearance), and text at 4.5:1 or better in both. A new color goes in `native-tokens.json` with both; `TokenTests` checks them. Never hard-code a color or a mode; only the photo viewer is always dark.
- **Surfaces are the web's** (2026-12-26): in dark a card (`surface`) is darker than the screen (`bgBase`), with a green hairline (`borderSubtle`). In light it's white on a pale gray. `surfaceHover` is for pressed states, text fields and blocks inside a card, never for a card on the screen.
- **Amber** is for band names (cards, rows, the show header), a #1 rank, "Night 2 of 3", an upcoming show's month and your own initial. A rating isn't amber, except your venue rating's tile on a show (it sits beside your green show rating).
- **Green (`brand`)** is for actions, links and a screen's headline numbers. Set labels are `textMuted`.
- **Setlist marks:** `cover` for covers and jam charts, `seen` for "Seen N×". Only there. Text on a green tint is `brandText`, or `brandOnTint` where dark has always used `brand`.
- **Plain red rows** in a list ("Delete my account") take `.destructiveRow()`. Rows with a value use `LabeledContent`, footers `SectionFooter` and empty states `EmptyState`, which bring a readable gray in light.

## Type and spacing

- **Plus Jakarta Sans for all text**, bars included (2026-12-24). It's the default from the app root, so text with no `.font` already has it.
  - Words: `.brand(.caption)` in place of a system text style, `.brand(.sm)` for a step of the web's scale, `.jakarta(size:relativeTo:)` for any other size.
  - Numbers, dates, set labels and counts: `.number`, `.showDate`, `.setLabel`, `.tileCount`, `.smallNumber`. The same face with fixed-width digits.
  - SF Mono (`.mono`) only for a song's position in a setlist, the community rating, presale codes, the public profile's address, developer identifiers, and the numbers in Stats' top lists (`BrandRow(…, monoNumbers: true)`) and the song list.
  - Never `.font(.caption)`, `.font(.system(…))` or another system font on text. SF Symbols are sized with them. `SystemFontGuardTests` checks this.
  - Text UIKit draws uses `UIFont.jakarta`. The bars get theirs from `BrandBars`; don't set a bar appearance.
- **Side margin:** 16pt (`Space.x4`) on every screen. On a List, use `.contentMargins(.horizontal, Space.x4, for: .scrollContent)` where the default differs.
- **Spacing:** 24pt (`Space.x6`) between sections, 8pt (`Space.x2`) between a section's header and its content.
- **Radius:** cards 16 (`Radius.card`), tiles 12 (`Radius.tile`), tags 6 (`Radius.tag`). Chips and buttons are capsules.
- **Size:** every tap target is at least 44pt (`TouchTarget.minimum`), and text scales with Dynamic Type. At accessibility sizes rows wrap instead of truncating, and tiles go two across (an odd last one takes the whole row).

## Navigation titles

- **Tab roots** (Shows, Friends, Stats, Me, Search) use a large title, the system's, which collapses on scroll.
- **Tab roots carry the logo** in the middle of the bar: `.brandNavLogo()` (`BrandLogo`, DesignSystem), between the leading and trailing buttons. It stays there while the large title collapses, standing in for the inline title. Nowhere else: not on pushed screens, sheets, sign-in or launch.
- **Every pushed screen** uses `.navigationBarTitleDisplayMode(.inline)`.
- **Detail pages** (a show, band, song, venue, run, tour) have a header in the page and an empty bar that shows the title once the header scrolls away (`.scrollingTitle`, `.scrollingTitleAnchor()`).
- **Sheets** are inline.

## Dates: `ShowDateFormat`

| Where | Format | Example |
|---|---|---|
| Show cards and a show's header | `.card` | Sun · Nov 22, 2026 |
| Everywhere else: rows, tiles, stops, nights, lists | `.short` | Nov 22, 2026 |
| Inside a year's section | `withinYear: true` | Sun · Nov 22 / Nov 22 |
| A span of days | `ShowDateFormat.range` | Jul 4 – 5, 2025 |
| VoiceOver | `ShowDateFormat.spoken` | November 22, 2026 |

There is no ISO date ("2026-11-22") on screen, and no other date format.

## Ratings: `RatingFormat`, `RatingLabel`

| What | Shown | Spoken |
|---|---|---|
| A show's or a song's rating | ★ 8 | rated 8 out of 10 |
| An average | ★ 8.7 | rated 8.7 out of 10 |
| A venue (out of 5) | ★ 4.5/5 | rated 4.5 out of 5 |

The star and the number are both in primary text, as the show card draws them. Never "8/10" or "9.5/10".

## Gaps and debuts

- On a setlist: `Tag("gap 97", style: .bustout)` and `Tag("debut", style: .accent)`. These two keep their wording.
- Covers and jam charts: `Tag("Eddy Grant cover", style: .cover)`, `Tag("Jam chart", style: .cover)` (the tag makes the capitals). `Tag("Seen 4×", style: .seen)`.
- In a row: "gap 97" in `.smallNumber`, orange (`Color.attention`).
- A gap of 0 is never shown.

## Pieces

| Piece | Use it for | Rules |
|---|---|---|
| `StatGrid` / `StatTile` | Every number tile. | Labels lowercase (the tile lowercases them). Every row fills the width and none holds a single tile: 4 are 2 + 2, 5 are 3 + 2, 7 are 3 + 2 + 2, 8 are 3 + 3 + 2; one tile alone is full width. The grid decides; don't pass a column count to change it. In a List, use `.statGridRow()`. A tile with no data isn't there: no 0, "–" or empty value. A tile that opens something has a `key` and a chevron. |
| `SectionHeader` | Every section title, in a ScrollView or as a List `Section` header. | Pass sentence case; it shows uppercase. An optional SF Symbol and count before an optional trailing action. |
| `SectionTitle`, `Section(titled:)` | A form's plain question or label over a section ("Reason"). | Not `Section("…")` or a bare `Text` header: the app's default font flattens those. |
| `SectionFooter` | The content of every `footer:`. | Same reason: a bare footer would draw at the body size. |
| `ConfirmToolbarItem` | A toolbar's confirm button (Save, Done, Send). | Keeps it semibold. Not `ToolbarItem(placement: .confirmationAction)`. |
| `SetLabel` | "SET I", "ENCORE" over a set's songs. | |
| `BrandRow` | Every list row that isn't a show card: icon or rank, title, subtitle, value or count, optional bar. | A count is hidden at 0. In a List the NavigationLink adds the chevron; in a ScrollView pass `chevron: true`. A subtitle that is a reason, not a detail, passes `wrapsSubtitle: true`. |
| `ShowCard` | Every past show in a list. | One VoiceOver element. |
| `Chip` / `ChipLabel` | Every chip: year pickers, saved searches, filters, links in a row. | `.selected` (filled green), `.unselected` (outlined), `.info` (green tint), `.highlight` (amber tint: a show's night in a run). An "×" when it removes something. |
| `Tag` | A label that isn't a button: "gap 97", "debut", "Friend", "new for you". | Hidden when it would say 0 (`Tag.counted`). |
| `.brandPrimary` / `.brandSecondary` / `.brandTertiary` | Every button. | Primary is filled green, at most one per screen. Secondary is a green tint. Tertiary is green text. `role: .destructive` turns any of them red. No `.bordered`, `.borderedProminent` or hand-drawn capsule. |
| `EmptyState` | Nothing to show. | Icon, short title, one line, optional primary action. |
| `UnavailableState`, `EmptyState.search(query)` | An empty or failed state with its own buttons, and a search with no results. | Not `ContentUnavailableView`, which draws its text in the system font. |
| `LoadingState` | Waiting. | "Loading your shows…", always with the ellipsis. |
| `ProfileHeader` | You on Me, a friend on their screen. | Avatar, name, @handle, optional detail line and tag, optional share button, then their tiles. |
| `Notice` | A one-off message inside a page ("Saved on this iPhone"). | `onCard` for one inside a card; `dismiss` adds an ×. |
| `TourDateRow` with `TourDateFlow` | Any listed upcoming date. | `.tourDateList(flow)` on the screen gives every row its sheet, tickets, "I'm going" and "Got tickets?". In a list of any band's shows, pass `followNote` (`Row.followNote`) so the bands you follow are marked. On a venue's own page, `namesVenue: false`. |
| `ShowVenueSections` | The map, nearby and before you go for a show that hasn't happened: an upcoming show's page and `UpcomingDateSheet`. | Always a map or a line saying why not, never a gap. A 220pt placeholder while it loads. |
| Segmented control | The system `Picker(.segmented)`, as it is (`BrandBars` gives it the font). | |

## Words

- **Sentence case** for every title, button, row and menu item: "Bucket list", "Rate this venue", "Add a show". Only names keep their capitals ("MySetlists", "Phish", "Terms of Service").
- **Buttons say what they do** ("Delete show", "Send link"), not "OK" or "Submit".
- **Dialogs:** the title asks the question and names the thing ("Delete this photo?"). The message says what happens. The destructive button repeats the verb ("Delete photo"). The safe button comes first.

## Menus and sheets

- **The "…" menu:** `Label("More", systemImage: "ellipsis")` in `.primaryAction`. Items in order: share, then the main actions, then a `Divider()`, then the destructive one last, with `role: .destructive`. Every item has an SF Symbol.
- **A sheet:** NavigationStack, inline title, `.brandScreen()`.
  - Cancel in `.cancellationAction`, the verb ("Save", "Add 3 shows") in `.confirmationAction`.
  - A sheet that only shows something has just "Done" in `.confirmationAction`.
  - A filter sheet applies as you go: "Clear all" leading, and one "Show N shows" button at the bottom that closes it.
  - Short sheets set `.presentationDetents([.medium, .large])` and show the drag indicator.

## Promo cards

A card that offers something (Year in Review, the songs-heard poster, Relive) is a `PromoLabel` (green SF Symbol, bold title, one line under it) on `Color.brandSubtle`. Use it; don't draw a card's own title row.

