# Native app: menus, dialogs and sheets audit

Read-only audit of `ios-native/Packages/Features/Sources/Features` (paths below are relative to that folder unless they start with `DesignSystem/`). Line numbers are from the `claude/design-polish-layout` worktree.

The DesignSystem package presents no menus, dialogs or sheets. `brandScreen()` is `containerBackground(.bgBase, for: .navigation)` plus `scrollContentBackground(.hidden)` (DesignSystem/Surfaces.swift:22). It only takes effect inside a NavigationStack. `brandBackground()` puts `.bgBase` behind the view (Surfaces.swift:15). The app sets a global `.tint(.brand)` (Shell/AppShell.swift:96).

---

## 1. Menus, context menus and dialogs

### 1a. Context menus (long press)

| Where | file:line | Items in order (icon) | Destructive | Flags |
|---|---|---|---|---|
| Show card (Past list and elsewhere) | Shows/ShowCards.swift:138 → `ShowQuickActionsMenu` Shows/QuickActions.swift:63 | **Rate show** / "Rate show (8)" submenu (star / star.fill), containing an inline Picker of 10…1 plus "No rating" (no icons); **Follow {band}** / **Unfollow {band}** (bell / bell.slash); **Tag friends** (person.badge.plus) | none | Unfollow isn't destructive here but is destructive in Bands you follow (Alerts/BandAlertViews.swift:152) |
| Band row on Stats (Top bands, list) | Stats/StatsHome.swift:277, Stats/StatsListScreen.swift:62 → `BandQuickActionsMenu` Shows/QuickActions.swift:105 | Follow/Unfollow {name} (bell / bell.slash); **Open band page** (guitars) | none | ok |
| Setlist song row (show detail) | Shows/ShowDetail.swift:843 → `songMenu` :937 | "Rate and comment" / "Change rating or comment" (star); "Your history with this song" (music.note); "{Band} stats for this song" (chart.bar); Move up (arrow.up); Move down (arrow.down); **Move to set** submenu (arrow.left.arrow.right), whose items are set names with no icons; `Divider()`; **Delete song** (trash) | Delete song is last, after a Divider (:959-960) ✓. No confirmation, an Undo bar instead | This is the model to copy |
| Comment row | Comments/CommentsSection.swift:229 (same `actions` as the "…" menu :198) | Copy (doc.on.doc); then if it's yours, **Delete comment** (trash, destructive); otherwise Report comment (flag) and "{name}'s profile" (person) | Delete is last but has no Divider | Report isn't the last item: the profile item comes after it |
| Activity feed row | Friends/ActivityViews.swift:218 | "{name}'s profile" (person); "Their page for this show" (globe) | none | ok |
| Friend row (Friends list) | Friends/FriendsHome.swift:158 | **Remove friend** (person.badge.minus, destructive); **Block** (hand.raised, not destructive) | ✗ The destructive item comes **first** and Block isn't marked destructive. "Block" doesn't name the person, while the swipe action (:153) also just says "Remove" | Reorder to Block, then Divider, then Remove friend, and mark Block destructive too |
| Followed band row | Alerts/BandAlertViews.swift:151 | **Unfollow {band}** (bell.slash, destructive) | only item | Role differs from the show card's Unfollow |
| Festival show row | Festivals/FestivalViews.swift:418 | **Remove from festival** (minus.circle, destructive) | only item | ok |
| Bucket list show / venue row | BucketList/BucketListViews.swift:206, :247 | **Remove from bucket list** (trash, destructive) | only item | Its swipe action is labeled "Remove" (:203, :244). No confirmation |

### 1b. Toolbar and inline `Menu`s

| Screen | file:line | Placement, label | Items in order (icon) | Destructive | Flags |
|---|---|---|---|---|---|
| Show detail | Shows/ShowDetail.swift:225 (`moreMenu`) | `.primaryAction`, Label "More" + `ellipsis` | Share (square.and.arrow.up: a ShareLink, or a Button that opens an alert); Follow/Unfollow {band} (bell / bell.slash); Tag friends (person.badge.plus); **Delete show** (trash) | Last, but **no Divider** | Add a Divider before Delete show, as the festival menu has |
| Upcoming show detail | Shows/UpcomingShows.swift:171 | `.primaryAction`, "More" + `ellipsis` | Edit (pencil); **Delete** (trash) | Last, no Divider | Bare "Edit" and "Delete", where show detail says "Delete show". No Share, Tag friends or Follow here, although Tag friends has a sheet (:182) |
| Festival detail | Festivals/FestivalViews.swift:259 | `.topBarTrailing`, "More" + `ellipsis.circle` | Pick from my shows (music.note.list); Search the lineup (magnifyingglass); "Enter the lineup" / "Edit the lineup" (list.bullet); Edit festival (pencil); "Add a note" / "Edit your note" (square.and.pencil); `Divider()`; **Leave festival** (rectangle.portrait.and.arrow.right) | Last, after a Divider ✓ | "Pick from my shows" does the same as the `.primaryAction` "+" (:255). The icon is `ellipsis.circle`, where show detail uses `ellipsis` |
| Venue page | Venues/VenueViews.swift:178 | `.topBarTrailing`, a bare `Image("ellipsis.circle")` (no Label) | **"Verify this Venue on mysetlists.net"** (checkmark.seal); **"Report this Venue"** (flag) | none | **Title Case** "Venue" in both items. The placement differs from show detail's `.primaryAction` |
| Band page | Bands/BandViews.swift | **no toolbar or "…" menu at all** | — | — | Band, run and tour detail pages have no "…" menu. Tour detail uses inline bordered buttons instead (Runs/TourViews.swift:241-246) |
| Comment row "…" | Comments/CommentsSection.swift:198 | inline, `Image("ellipsis")` at 32×24 | same as its context menu | | **Tap target 32×24** is under 44pt |
| Invite row (Friends, sent invites) | Friends/FriendsHome.swift:366 | inline, `ellipsis.circle` at 44pt | Resend (arrow.clockwise); **Withdraw invite** (xmark, destructive) | Last, no Divider. No confirmation | ok |
| Tagged-friend row (show social card) | Friends/ShowSocialViews.swift:161 | inline, `ellipsis` at 44pt | **Remove {name}** (person.badge.minus, destructive) | only item | ok |
| Media viewer | Media/MediaViewer.swift:124 | inline, `ellipsis.circle` at 44pt | if it's yours, **Delete** (trash, destructive); otherwise **Report** (flag) and "{name}'s profile" (person) | only item | Bare "Delete" and "Report", where comments say "Delete comment" and "Report comment" |
| Media gallery sort | Media/ShowMediaSection.swift:184 | inline, Label(sort.label, arrow.up.arrow.down) | Picker "Sort" | — | ok |
| Rating control (show detail rating rows) | Shows/ShowDetail.swift:604 (`RatingMenu`) | inline, a custom capsule with "Rate" / "Change" (star / star.fill) | Picker of 10…1 plus "No rating" | — | The label "Change" is vague out of context (it carries an a11y label) |
| Advanced search: Saved and recent | Search/SearchViews.swift:509 | `.primaryAction`, "Saved and recent searches" + bookmark | Save search (bookmark); Section "Saved searches", each one bookmark.fill; Section "Recent searches", each one clock; `Divider()`; **Clear filters** (xmark, `role: .destructive`) | Last, after a Divider | Clearing filters is undoable, so a red destructive role overstates it. Two `.primaryAction` items sit beside each other (:393-396) |
| Advanced search field pickers | Search/SearchViews.swift:682 | inline, chevron.up.chevron.down | "Any {field}", then plain option text | — | Items have **no icons** (acceptable for value pickers) |
| By-artist sort | Search/SearchViews.swift:821 | `.primaryAction`, "Sort" + arrow.up.arrow.down | Picker | — | |
| Tours list | Runs/TourViews.swift:63 | `.primaryAction`, "Sort and filter" + line.3.horizontal.decrease.circle(.fill) | Picker "Sort by"; Picker "Band"; Toggle "Favorites only" (star) | — | **A third filter pattern.** Shows, Songs and Advanced search use `FilterSortButton` plus the `FilterSortSheet` sheet (Search/FilterSort.swift). Tours uses a Menu. Festivals uses a "Year" Menu (Festivals/FestivalViews.swift:145). Bucket list puts a sort Menu in the section header (BucketList/BucketListViews.swift:130) |
| Festivals list | Festivals/FestivalViews.swift:145 | `.topBarTrailing`, Label(year ?? "Year", line.3…circle) | Picker "Every year", years | — | see above |
| Year in Review | Stats/YearInReviewViews.swift:73 | `.topBarTrailing`, Label(year, calendar) | Picker of years | — | |

**Pattern summary:** "…" menus appear in three spellings: Label "More" with `ellipsis` (show and upcoming detail), Label "More" with `ellipsis.circle` (festival), and a bare `ellipsis.circle` image (venue, invite, media). The same menu also sits in two placements (`.primaryAction` vs `.topBarTrailing`). Only the festival, song and search menus separate the destructive item with a Divider.

### 1c. Confirmation dialogs

| Dialog | file:line | Title | Names it? | Buttons (role) | Repeats verb? | Message | Flags |
|---|---|---|---|---|---|---|---|
| Delete show | Shows/ShowDetail.swift:255 | "Delete this show?" | generic "this show", but the message names it | "Delete show" (destructive) | ✓ | "{band, date, venue}, with its setlist, ratings and note. This can't be undone." | Model ✓ |
| Delete upcoming show | Shows/UpcomingShows.swift:175 | "Delete this upcoming show?" | message names it | "Delete" (destructive) | partly (bare "Delete") | "{artist}, {date}." | Should be "Delete show" |
| Delete comment | Comments/CommentsSection.swift:113 | "Delete this comment?" | — | "Delete" (destructive) | partly | "Replies to it will no longer show." | Doesn't say it can't be undone |
| Delete photo/video (show media) | Media/ShowMediaSection.swift:147 | **"Delete this?"** | ✗ | "Delete" (destructive) | partly | "It's removed for everyone at this show." | **Vague title.** Use "Delete this photo?" or "…video?" (`MediaThumbnail.noun`) |
| Delete setlist photo (Setlist Photos screen) | Media/SetlistPhotosScreen.swift:90 | **"Delete this?"** | ✗ | "Delete" (destructive) | partly | same | **Vague title** |
| Remove friend (person sheet) | Friends/PersonSheet.swift:102 | "Remove {name} from your friends?" | ✓ | "Remove" (destructive) | ✓ | "You'll stop seeing each other's shows…" | ok |
| Remove friend (Friends list) | Friends/FriendsHome.swift:70 | same | ✓ | "Remove" (destructive) | ✓ | same | ok |
| Block (person sheet / Friends list) | Friends/PersonSheet.swift:107, Friends/FriendsHome.swift:77 | `BlockCopy.title` = "Block {name}?" (Friends/FriendsParts.swift:87) | ✓ | "Block" (destructive) | ✓ | `BlockCopy.message` | ok |
| Unblock | Me/BlockedAccountsView.swift:47 | "Unblock {name}?" | ✓ | "Unblock" | ✓ | "They'll be able to find you…" | ok |
| Leave festival | Festivals/FestivalViews.swift:284 | "Leave this festival?" | message names it | "Leave festival" (destructive), "Cancel" (cancel, **explicit**) | ✓ | long | The explicit Cancel is unlike most dialogs, which rely on the system's |
| Guest sign out | Me/MeView.swift:136 | "Sign out of your guest account?" | ✓ | **"Sign out and lose my shows" (destructive)** then "Create an account first" | ✓ | "A guest account can't be signed back into…" | ✗ **Destructive comes first.** The safe action should lead |
| Already logged? (add flow) | Shows/AddShow.swift:177 | "Already logged?" | message carries it | "Add as a separate show", "Don't add" (cancel) | — | the duplicate question | ok |
| Already logged? (ticket scan) | Shows/ScanTicket.swift:195 | "Already logged?" | same | same | — | same | ok, identical to the above |
| Add this show? (setlist.fm) | Shows/AddShow.swift:329 | "Add this show?" | message names it | "Add {artist}", "Cancel" (explicit) | ✓ | "{artist}, {date}, {venue}" | ok |
| Add N shows? (tour browse) | Runs/TourBrowseSheet.swift:99 | "Add {n} shows?" | count | "Add {n} shows" | ✓ | "Each night is added…" | ok |
| Claim handle | Me/ProfileSettingsViews.swift:195 | "Claim @{handle}?" | ✓ | "Claim it", "Cancel" (explicit) | ✓ | "A handle can't be changed later." | ok |
| Crash (developer) | Me/DeveloperSettingsView.swift:44 | "Crash MySetlists now?" | ✓ | "Crash" (destructive) | ✓ | none | debug only |

### 1d. Alerts

| Alert | file:line | Title | Buttons | Flags |
|---|---|---|---|---|
| Share needs a public profile | Shows/ShowDetail.swift:182 | "Make your profile public to share" | OK (cancel) | Gives a path rather than a button: no "Open settings" action |
| Setlist op result | Shows/ShowDetail.swift:192 | `source?.resync.label ?? "Setlist"` | OK | **Vague or odd title:** it reuses a button label (e.g. the re-sync label) as the title |
| Not saved (show) | Shows/ShowDetail.swift:197 | "Not saved" | OK | ok |
| Add outcome | Shows/AddShow.swift:164 | "Already in your shows" / "Saved on this iPhone" / "Not added" | "Open it" + "OK", or "OK" | ok |
| Search failed | Shows/AddShow.swift:326 | "Search didn't work" | OK | ok |
| Not saved / Already on your list (upcoming) | Shows/UpcomingShows.swift:66, :69 | "Not saved"; "Already on your list" | OK; "Open it" + OK | ok |
| Scan failed | Shows/ScanTicket.swift:39 | "Couldn't scan" | OK | ok |
| Tour alerts prompt (follow flow) | Alerts/BandAlertViews.swift:70 | "Get tour alerts on this iPhone?" | "Turn on", "Not now" (cancel) | ok |
| Name this search | Search/SearchViews.swift:402 | "Name this search" | TextField, Save, Cancel (cancel) | ok |
| Unsynced sign-out | Me/MeView.swift:143 | `SignOutPrompt.unsyncedTitle`, a full two-sentence statement (Core/…/SignOutPrompt.swift:19) | "Stay signed in" (cancel, default), "Sign out anyway" (destructive) | **Title is the body text, with no message.** Use "Sign out with unsynced changes?" plus a message |
| What's New announcement | Me/HelpViews.swift:135 | announcement.title | Link "Open", OK | ok |
| Festival conflict (attach) | Festivals/FestivalViews.swift:576 | "{n} show(s) are already in another festival" | "Move it/them here" (destructive), Cancel | A statement rather than a question. Destructive comes first (system alerts reorder Cancel) |
| Festival conflict (lineup search) | Festivals/FestivalEditing.swift:492 | "{n} of these are already in another festival" | same | Wording differs from :576 for the same situation |

---

## 2. Sheets and full-screen covers

Key: **NS** = owns a NavigationStack. **Mode** = title display mode. **Bg**: `bS` = brandScreen, `bB` = brandBackground, `—` = none (system background). Detents: `—` = none (full height).

| Presented from (file:line) | View (defined at) | NS | Title / mode | Leading (`.cancellationAction` unless noted) | Trailing (`.confirmationAction`) | Detents / drag | Bg | Flags |
|---|---|---|---|---|---|---|---|---|
| Shows + (Shows/ShowsHome.swift:82), YIR, Stats | **Add Show** `AddShowSheet` Shows/AddShow.swift:10 | ✓ | "Add a show" / inline | Cancel | — | — | bS | Pushed screens (search, by hand, scan, upcoming, import) lose Cancel and show only Back |
| ↳ pushed | `SetlistfmSearchView` AddShow.swift:232 | (parent) | "Search setlist.fm" / inline | Back | — | | bS | |
| ↳ pushed | `ManualShowForm` AddShow.swift:411 | (parent) | "Add by hand" / inline | Back | "Add" | | bS | |
| ↳ pushed | `ScanTicketView` Shows/ScanTicket.swift:13 → `ScanReview` :148 | (parent) | "Scan a ticket" → "Review" / inline | Back | "Add" / "Add N", then **"Done"** once added (:186) | | bS | Inline "Scan N photos" button is borderedProminent+brand (:93) |
| ↳ ↳ cover | `CameraPicker` (UIKit) ScanTicket.swift:115 | — | system | system | system | fullScreenCover | — | system UI, fine |
| ↳ pushed | `UpcomingForm` Shows/UpcomingShows.swift:8 | (parent) | "Upcoming show" / inline | Back (Cancel only when editing) | "Add" | | bS | |
| ↳ pushed | `ImportShowsView` | (parent) | — | Back | "Done" (ImportShows.swift:437) | | | |
| AddOutcomeHandling (AddShow.swift:159) | `FirstShowPrompt` Shell/LibraryViews.swift:122 | ✗ | none | inline "Maybe later" (plain, tint textSecondary) | inline "Create free account" (borderedProminent+brand, large) | **[.medium, .large] + drag indicator visible** (the only one) | bS **without NS → likely system background** | `brandScreen` needs a navigation container. Use `brandBackground()` or `.presentationBackground(Color.bgBase)` |
| Shows filter (ShowsHome.swift:84) | **Filter & sort** `ShowsFilterSheet` → `FilterSortSheet` Search/FilterSort.swift:74 | ✓ | "Filter & sort" / inline | **"Clear all"** in the cancellation slot | **"Done"** | [.medium, .large] | bS | The leading slot holds an action, not Cancel (changes apply live, so there's nothing to cancel). Done plus a bottom "Show N shows" (borderedProminent) is two buttons that both just close the sheet |
| Songs (Songs/SongViews.swift:99), Advanced search (Search/SearchViews.swift:398) | `FilterSortSheet` (Songs inline content; `SearchFiltersSheet` SearchViews.swift:578) | ✓ | same | same | same | same | bS | Search's bottom button says "Done" when not searching (:593), so Done appears twice |
| Show detail (ShowDetail.swift:177), Upcoming (UpcomingShows.swift:182), card long press (QuickActions.swift:38) | **Tag friends** `TagFriendsSheet` Friends/TagFriendsSheet.swift:9 | ✓ | "Tag friends" / inline | Cancel | "Tag" / "Tag N" | — | bS | `interactiveDismissDisabled(sending)` ✓ |
| Show detail song (ShowDetail.swift:910) | **Song rating** `SongSheet` Shows/SetlistEditing.swift:65 | ✓ | song name / inline | Cancel | "Save" | [.medium, .large] | bS | "Clear rating" is an inline destructive button inside the form |
| ShowDetail.swift:911 | `AddSongSheet` SetlistEditing.swift:127 | ✓ | "Add a song" / inline | Cancel | "Add" | [.medium] | bS | ok |
| ShowDetail.swift:912 | **Rate unrated** `RateUnratedSheet` SetlistEditing.swift:179 | ✓ | "Rate unrated songs" / inline | Cancel | "Rate N songs" | [.medium] | bS | ok |
| ShowDetail.swift:187 | **Setlist review** `ProposalReviewSheet` SetlistEditing.swift:231 | ✓ | "Review setlist" / inline | **"Keep current"** (cancellation slot, runs an action) | "Accept" | — | **bB** | ok semantically. It uses bB while the other sheets use bS |
| ShowDetail.swift:155 | **Note editor** `NoteEditor` ShowDetail.swift:722 | ✓ | "Add a note" / "Your note" / inline | Cancel | "Save" | [.medium, .large] | **bB** | Compare the festival note sheet below: different title scheme, container and detents |
| ShowsHome.swift:317 | **Archive backfill review** `ArchiveBackfillSheet` Shows/ShowExtrasViews.swift:120 | ✓ | "Setlists from the Internet Archive" / inline | — | **"Done"** | — | bS | Long title. Inline Save setlist (borderedProminent+brand) and Skip (bordered) per row (:228-233) |
| Comments (CommentsSection.swift:107), media (ShowMediaSection.swift:138, SetlistPhotosScreen.swift:81) | **Report content** `ReportContentSheet` Comments/CommentsSection.swift:321 | ✓ | "Report comment" / "Report photo" / "Report setlist photo" / inline | Cancel | "Send" | — | bS | ok |
| PersonSheet.swift:112 | **Report profile** `ReportProfileSheet` Friends/PersonSheet.swift:245 | ✓ | "Report {name}" / inline | Cancel | "Send" | — | bS | ok. Has a "Also block" toggle |
| VenueViews.swift:88 | **Report venue** `ReportVenueSheet` Venues/VenueViews.swift:631 | ✓ | **"Report this Venue"** / inline (:670) | Cancel | **"Submit"** | — | bS | **Title Case**. "Submit" where the other reports say "Send" |
| Friends list, comments, activity, community, media (FriendsHome.swift:69, CommentsSection.swift:112, ActivityViews.swift:90, CommunityScreen.swift:32, ShowMediaSection.swift:146, SetlistPhotosScreen.swift:89) | **Person sheet** `PersonSheet` Friends/PersonSheet.swift:9 | ✓ | {name} / inline | `.topBarLeading` ProgressView while busy | **"Done"** (:99) | — | bS | Done is correct for a viewer. Block is a destructive row in a section that also holds a non-destructive "Report {name}" row (:79-86), with Block first |
| FriendsHome.swift:68 | **Add friend** `AddFriendSheet` Friends/AddFriendSheet.swift:8 | ✓ | "Add a friend" / inline | **"Done" in the cancellation slot** (:59) | — | — | bS | ✗ **Done on the leading side** |
| Tours (Runs/TourViews.swift:82, :270), Search (SearchViews.swift:53) | **Tour browse** `TourBrowseSheet` Runs/TourBrowseSheet.swift:19 | ✓ | dynamic / inline | **"Done" in the cancellation slot** (:88) | "Add" / "Add N" | — | bS | ✗ **Done on the leading side** while Add is trailing. A `.principal` ProgressView while busy |
| TourViews.swift:271 | **Tour info** `TourInfoSheet` Runs/TourViews.swift:376 | ✓ | "{artist} tours" / inline | **"Done" in the cancellation slot** (:412) | — | — | bS | ✗ **Done on the leading side.** PersonSheet, VenuePhotoViewer and What's New put Done on the trailing side |
| Festival detail (FestivalViews.swift:279) | **Attach shows** `AttachShowsSheet` Festivals/FestivalViews.swift:513 | ✓ | "Add shows to festival" / inline | Cancel | "Add 1 show" / "Add N shows" | — | bS | conflict alert (1d) |
| FestivalViews.swift:280 | **Festival note** `FestivalNotesSheet` FestivalViews.swift:461 | ✓ | **{festival name}** (:483) / inline | Cancel | "Save" | **—** | bS | The show's note editor is titled "Your note" with medium/large detents; this one doesn't match |
| FestivalViews.swift:135 (create), :281 (edit) | **Festival form** `FestivalFormSheet` Festivals/FestivalEditing.swift:17 | ✓ | "New festival" / "Edit festival" / inline | Cancel | "Create" / "Create anyway" / "Save" | — | bS | ok |
| FestivalViews.swift:282 | `LineupEditorSheet` FestivalEditing.swift:191 | ✓ | "Enter the lineup" / inline | Cancel | "Save" | — | bS | ok |
| FestivalViews.swift:283 | `LineupSearchSheet` FestivalEditing.swift:378 | ✓ | "Search the lineup" / inline | Cancel | "Add 1 show" / "Add N shows" | — | bS | ok |
| Sign-in (Auth/SignInView.swift:111), upgrade (AccountViews.swift:45) | **Email sign-in** `EmailSignInView` Auth/EmailSignInView.swift:6 | ✓ | "Email" / "Create your account" / inline | Cancel | — (the submit is an inline Form button "Sign in" / "Create account", :54) | — | bS | The primary action is an inline list button, not a toolbar confirmation |
| SignInView.swift:114, EmailSignInView.swift:74 | **Password reset** `PasswordResetView` EmailSignInView.swift:101 | ✓ | "Reset password" / inline | — | **"Done"** (:150) | **—** | bS | ✗ "Done" before anything is sent reads as confirm. Use Cancel on the leading side and "Send link" as the confirmation. A short sheet that would suit `.medium` |
| Many (ShowsHome, AddShow, Comments, Stats, Festivals, Me, Help, Posters, Media, Library…) | **Upgrade / create account** `GuestUpgradeView` Auth/AccountViews.swift:8 | ✓ | "Create your account" / inline | **"Not now"** | — | **—** | **—** (VStack, no brand bg) | ✗ **System background.** A short sheet that would suit `.medium` |
| AppRootView (AccountViews.swift:238) | **Adoption** `AdoptionView` AccountViews.swift:73 | ✓ | "You already have an account" / inline | "Cancel" / "Done" | — (inline Form buttons) | — | **—** (Form, gray) | ✗ **System gray** |
| Me (MeView.swift:66), gates (GateViews.swift:86, :119) | **Delete account** `DeleteAccountView` AccountViews.swift:160 | ✓ | "Delete account" / inline | Cancel | — (inline destructive "Delete my account") | — | **—** (Form, gray) | ✗ **System gray.** No `brandRow` either |
| ShowMediaSection.swift:158 | **Photo upload** `MediaUploadSheet` Media/MediaUploadSheet.swift:18 | ✓ | **"Add Photos" / "Add Posters" / "Add Setlist Photos"** (`addLabel`, ShowMediaSection.swift:56) / inline | Cancel | "Upload" / "Add" | — | bS | ✗ **Title Case** titles |
| ↳ cover | `MediaCameraPicker` MediaUploadSheet.swift:86 | — | system | | | fullScreenCover | | ok |
| ShowMediaSection.swift:130, SetlistPhotosScreen.swift:73 | **Media viewer** `MediaViewer` Media/MediaViewer.swift:10 | ✗ | none | custom circular "Close" xmark (ultraThinMaterial) top-left (:71) | "…" menu in the info panel | fullScreenCover, dark scheme | own black | fine for a media viewer |
| VenueViews.swift:93 | `VenuePhotoViewer` VenueViews.swift:437 | ✓ | venue name / inline | — | "Done" (:466) | — | bS | It's a sheet, while the media photo viewer is a full-screen cover |
| VenueViews.swift:79 | **Venue rating** `VenueRatingSheet` VenueViews.swift:475 | ✓ | **"Rate This Venue" / "Edit Your Rating"** (:543) / inline | Cancel | "Save" / "Update" | — | bS | ✗ **Title Case** |
| BucketListViews.swift:80 | `AddBucketShowSheet` BucketListViews.swift:385 | ✓ | **"Add a Show"** (:409) / inline | Cancel | "Add" | — | bS | ✗ **Title Case** (Add Show says "Add a show") |
| BucketListViews.swift:81 | `AddBucketVenueSheet` BucketListViews.swift:431 | ✓ | **"Add a Venue"** (:453) / inline | Cancel | "Add" | **—** | bS | ✗ **Title Case.** Three fields, which would suit `.medium` |
| BucketListViews.swift:82 | `CalendarEventEditor` (EventKit UI) | — | system | system | system | — | system | ok |
| UpcomingShows.swift:181 | `UpcomingForm(editing:)` wrapped in a NavigationStack at the call site | ✓ (caller) | "Edit upcoming show" / inline | Cancel | "Save" | — | bS | ok |
| ProfileSettingsViews.swift:62 | `PublicProfilePreviewSheet` Me/ProfileExtrasViews.swift:46 | ✓ | "What strangers would see" / inline | — | "Done" (:87) | — | bS | ok |
| What's New (Me/HelpViews.swift:123) | inline NavigationStack + List | ✓ | release.title / inline | — | "Done" | [.medium, .large] | bS | ok |
| AppShell.swift:131 | `SafariView` (in-app web) | — | Safari chrome | | | sheet | | ok |
| Comment composer | `CommentComposer` CommentsSection.swift:250 | — | **not a sheet**: inline TextField plus "Post" (borderedProminent+brand) | | | | | n/a |

**Share sheets:** all of these use system `ShareLink`, and nothing is custom: show detail menu (ShowDetail.swift:232), the Bucket list toolbar `.topBarTrailing` "Share with friends" with subject **"My Bucket List"** (BucketListViews.swift:91, Title Case), the Me header share icon (MeView.swift:287), "Share your page" (ProfileSettingsViews.swift:58), the invite link row (FriendsHome.swift:390), poster and recap "Share image" (borderedProminent) and "Share link" (bordered) (PosterViews.swift:367, :373), the import template and the not-imported CSV (ImportShows.swift:70, :422).

### Sheet findings, summarized

1. **Done on the leading (cancellation) side:** AddFriendSheet (Friends/AddFriendSheet.swift:59), TourBrowseSheet (Runs/TourBrowseSheet.swift:88), TourInfoSheet (Runs/TourViews.swift:412). Every other Done is trailing.
2. **Done where a verb or Cancel belongs:** PasswordResetView (Auth/EmailSignInView.swift:150). FilterSortSheet has "Done" and a bottom button that both close the sheet, and Advanced search's bottom button also says "Done" when idle (SearchViews.swift:593).
3. **Odd leading-slot actions:** "Clear all" (FilterSort.swift:91), "Keep current" (SetlistEditing.swift:298), "Not now" (AccountViews.swift:44). The first two are deliberate but break the Cancel-left rule.
4. **System background (no brand):** GuestUpgradeView, AdoptionView, DeleteAccountView (Auth/AccountViews.swift), and FirstShowPrompt (brandScreen without a NavigationStack, Shell/LibraryViews.swift:167).
5. **bB vs bS variance:** NoteEditor (ShowDetail.swift:752) and ProposalReviewSheet (SetlistEditing.swift:293) use brandBackground. All the others use brandScreen.
6. **Title Case in titles:** "Rate This Venue" / "Edit Your Rating" (VenueViews.swift:543), "Report this Venue" (:670), "Add a Show" / "Add a Venue" (BucketListViews.swift:409, :453), "Add Photos" / "Add Posters" / "Add Setlist Photos" (ShowMediaSection.swift:56, from the category titles at :42-44), "Setlist Photos" screen (SetlistPhotosScreen.swift:20), "Bucket List" screen (BucketListViews.swift:75), "Privacy Policy" button (MeView.swift:120).
7. **Large titles:** none. Every sheet is `.inline` ✓. FirstShowPrompt and MediaViewer have no title (fine for a prompt or viewer).
8. **Detents:** only 7 sheets set them (ShowDetail.swift:766, SetlistEditing.swift:108/167/210, FilterSort.swift:111, LibraryViews.swift:165, HelpViews.swift:133). Short sheets that open full height today: GuestUpgradeView, PasswordResetView, AddBucketVenueSheet, FestivalNotesSheet (its sibling NoteEditor has detents), TourInfoSheet, PublicProfilePreviewSheet, DeleteAccountView. Only FirstShowPrompt shows a drag indicator.
9. **Confirm wording varies by kind of thing:** Send (reports) vs Submit (venue report); Save vs Update (venue rating); Add vs Upload (media). Verbs are otherwise good ("Tag N", "Rate N songs", "Add N shows").

---

## 3. Button style combinations (Features)

Counts come from a scan of the `.buttonStyle` modifier chains (`.plain` excluded: 72 uses, almost all row wrappers). Untinted buttons still get `.brand` from the global tint (AppShell.swift:96), except inside sheets that don't inherit it.

| # | Combination | Count | Examples | Proposed map |
|---|---|---|---|---|
| A | `.borderedProminent` + `.tint(.brand)` | 27 | Comments/CommentsSection.swift:283 (Post); Search/FilterSort.swift:104 ("Show N shows"); Shows/ScanTicket.swift:93 (Scan); Bands/PosterViews.swift:370 (Share image); Shows/ShowExtrasViews.swift:230 (Save setlist) | **Primary** |
| B | `.borderedProminent` (no explicit tint) | 6 | Auth/GateViews.swift:39 ("I agree"); Friends/FriendsHome.swift:21 ("Create your account"); Shows/ShowsHome.swift:444; Festivals/FestivalViews.swift:390 | Primary (add `.tint(.brand)`) |
| C | `.borderedProminent` + `.tint(.brand)` + `.controlSize(.large)` | 2 | Shell/LibraryViews.swift:155 ("Create free account"); Shows/ListeningViews.swift:66 | Primary (large) |
| D | `.borderedProminent` + `.tint(.brand)` + `.buttonBorderShape(.circle)` | 1 | Shows/ShowsHome.swift:77 (toolbar "+") | Primary (icon) |
| E | `.borderedProminent` + `.tint(Color.danger)` | 1 | Media/MediaViewer.swift:171 | Destructive (filled) |
| F | `.bordered` (no tint) | 18 | Auth/AccountViews.swift:36 ("Use email and a password"); Bands/PosterViews.swift:376 (Share link); Friends/FriendsHome.swift:221; Shows/ShowExtrasViews.swift:233 (Skip); Stats/YearInReviewViews.swift:397 ("Add it") | **Secondary** |
| G | `.bordered` + `.tint(.brand)` | 13 | Shows/ShowDetail.swift:879 (Add a song / Rate unrated / play counts); Shows/ShowDetail.swift:905 (Re-sync); Runs/TourViews.swift:242, :245 (Add more shows, Tour info); Venues/VenueViews.swift:227 ("Try again"); Comments/CommentsSection.swift:26 | **Secondary** |
| H | `.bordered` + `.tint(.brand)` + `.controlSize(.small)` | 6 | Comments/CommentsSection.swift:292 (@mention chips); Search/SearchViews.swift:491, :601 (presets); Media/ShowMediaSection.swift:200 ("Add"); Shows/ShowExtrasViews.swift:76 | Secondary (small) |
| I | `.bordered` + conditional tint (brand when on, textSecondary when off) | 2 | Alerts/BandAlertViews.swift:105 (Follow/Following); Venues/VenueViews.swift:157 (bucket list toggle) | Secondary (toggle) |
| J | `.borderless` | 17 | Comments/CommentsSection.swift:223 (Like/Reply row); Shows/ShowsHome.swift:488-536; Shows/ImportShows.swift:281-330; Media/MediaViewer.swift:143 | **Tertiary** |
| K | `.borderless` + `.tint(Color.textSecondary)` | 2 | Shows/ShowExtrasViews.swift:34, :83 | Tertiary (muted) |
| L | Plain `Button("…")` + `.foregroundStyle(Color.brand)` (text link) | ~4 | Search/FilterSort.swift:60 ("Clear all"); Shows/ShowsFilterSheet.swift:68 ("Turn off"); Search/SearchViews.swift:230, :735 | Tertiary |
| M | Plain `Button("…")` + `.tint(...)` with no style | ~4 | Bands/BandViews.swift:692, :694 (MusicBrainz, Discogs: `.tint(.brand)`); Shell/LibraryViews.swift:158-160 ("Maybe later": `.controlSize(.large).tint(textSecondary)`) | Tertiary |
| N | Custom outlined capsule (label `.overlay(Capsule().strokeBorder(...))`) | 2 | Shows/ShowDetail.swift:611-615 (`RatingMenu` "Rate"/"Change", borderActive); Bands/PosterViews.swift:30-34 ("Make my poster", borderSubtle, brand text) | Secondary (move to G) |
| O | Custom filled/outlined capsule chip (selected = brand fill) | 1 (+ DesignSystem `FilterChip`) | Stats/StatsHome.swift:388-397 (period chips) | Chip, outside the four styles |
| P | Custom rounded-rect chip (`HeaderChip`, surface + borderActive / brandSubtle) | 1 type, several uses | Shows/ShowDetail.swift:470-504 | Chip or link, outside the four styles |
| Q | `role: .destructive` text button (in Form/List/menus) | 43 role uses in all | Shows/SetlistEditing.swift:86 ("Clear rating"); Friends/PersonSheet.swift:64, :84 (Remove friend, Block); Me/MeView.swift:148 ("Delete my account"); Auth/AccountViews.swift:180 | **Destructive** |
| R | Swipe-action buttons with `.tint(Color.danger)` / `.tint(Color.textMuted)` | ~5 | Friends/FriendsHome.swift:153-156; Alerts/BandAlertViews.swift:148 | Destructive (swipe) |

Inconsistencies worth fixing in the mapping pass:
- "Try again" is G at Venues/VenueViews.swift:227, Bands/BandViews.swift:893 and Wishlist/WishlistViews.swift:229, but plain at Friends/PersonSheet.swift:197 and Media/SetlistPhotosScreen.swift:113.
- The account call to action is A ("Create your account", PosterViews.swift:114), B (FriendsHome.swift:21), C ("Create free account", LibraryViews.swift:155) and G ("Create an account to see comments", CommentsSection.swift:25). It has three different wordings.
- Primary B buttons rely on the inherited tint, which is fine inside the shell but not guaranteed in sheets.
