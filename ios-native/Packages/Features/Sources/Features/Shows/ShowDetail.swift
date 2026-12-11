import Core
import DesignSystem
import SwiftUI

/// Where `/shows/?show=<id>` and a row lead (Stage 1, Part 3a): the show
/// page, a show still waiting to sync, or "Show not found". Waits for the
/// shows to load, which always ends (`ShowsStore`).
struct ShowDetailScreen: View {
    @Environment(ShowsStore.self) private var store
    let id: String
    /// Deleted from this screen: it is closing, so don't say "not found".
    @State private var deleted = false

    var body: some View {
        Group {
            if let show = store.show(id: id) {
                ShowDetailView(show: show) { deleted = true }
            } else if let queued = store.queuedShow(id: id) {
                QueuedShowDetail(entry: queued)
            } else if store.isAwaitingNewShow(id: id) {
                ProgressView("Saving the show")
            } else if deleted {
                Color.clear
            } else if !store.showsLoaded {
                ProgressView("Loading the show")
            } else {
                ContentUnavailableView {
                    Label("Show not found", systemImage: "music.mic")
                } description: {
                    Text("It may have been deleted, or it belongs to another account.")
                }
            }
        }
        .navigationBarTitleDisplayMode(.inline)
    }
}

// MARK: - The show page

/// The show page (Setlist-First SF06, Part 4): the header with tour, run
/// and follow chips; tiles (your rating, songs, new for you, bustouts,
/// debuts, venue rating; a tile with no data is left out); the setlist by
/// set with its source and Re-sync under it; "Listen to this night" when
/// there are recordings; then friends, your note, photos, comments and
/// your other shows at the venue.
/// The ratings and the note are each one field written on its own
/// (`ShowFieldEdit`). Song edits (Part 3b) run as transactions on the
/// setlist as stored (`ShowsStore.editSetlist`). Re-sync, the Archive
/// review and a waiting proposal go through the server's setlist
/// operations (`SetlistOps`); the app writes nothing to `setlist` after
/// one, and the listener brings the result.
struct ShowDetailView: View {
    @Environment(ShowsStore.self) private var store
    @Environment(SessionStore.self) private var session
    @Environment(AppRouter.self) private var router
    @Environment(\.dismiss) private var dismiss
    @Environment(NotificationsStore.self) private var inbox
    let show: Show
    let onDelete: () -> Void

    @State private var source: SetlistSourceAnswer?
    /// The band archive's fans' score (5.60.60), only for a band source.
    @State private var communityRating: CommunityRating?
    @State private var festival: String?
    @State private var editingNote = false
    @State private var confirmingDelete = false
    /// A setlist operation is running (its busy label shows).
    @State private var opBusy = false
    /// What an operation did, said once.
    @State private var opMessage: String?
    @State private var review: ProposalReview?
    /// The song just deleted, for 12 s of Undo.
    @State private var undo: DeletedSong?
    @State private var tagging = false
    @State private var socialNotice: String?
    @State private var follow = FollowFlow()
    @State private var shareNeedsPublicProfile = false
    /// Recordings and streaming links (Stage 4, 4-4); nil until answered,
    /// or when the server can't be reached.
    @State private var listening: Listening?
    /// The band's song pages, for a public band that has them (4-5).
    @State private var bandSongs: (band: PublicBand, slugs: BandSongSlugs)?

    private var isGuest: Bool { session.user?.isAnonymous == true }

    var body: some View {
        ScrollViewReader { proxy in
            page
                // Opened from a friend's comment in the activity feed:
                // straight to the thread (TestFlight 2026-11-30).
                .task {
                    guard router.commentsFor == show.id else { return }
                    router.commentsFor = nil
                    // Again once the sections that load (recordings, streaming)
                    // have pushed the thread further down.
                    for delay in [350, 900] {
                        try? await Task.sleep(for: .milliseconds(delay))
                        withAnimation { proxy.scrollTo(Self.commentsAnchor, anchor: .top) }
                    }
                }
        }
    }

    static let commentsAnchor = "comments"

    private var page: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Space.x5) {
                VStack(alignment: .leading, spacing: Space.x3) {
                    ShowHeader(date: show.date, artist: show.artist, venue: show.venue,
                               city: show.city, state: show.state, festival: festival,
                               bandSlug: show.artist.isEmpty ? nil : BandDirectory.slug(forArtist: show.artist),
                               festivalId: isGuest ? nil : show.festivalId,
                               venueKey: VenueNames.venueKey(name: show.venue, city: show.city))
                    ShowHeaderChips(show: show, following: following) {
                        Task { await follow.toggle(show.artist, session: session) }
                    }
                }
                // The setlist first, right under the header (4.0.101), then
                // the numbers and your rating.
                SetlistSection(show: show, source: source, undo: $undo, reviewStoredProposal: { review = .stored },
                               bandSongs: bandSongs, resync: resyncButton)
                ShowTiles(show: show, newForYou: store.newForYou[show.id])
                ShowRatingButtons(show: show)
                if let communityRating { CommunityRatingLink(rating: communityRating) }
                if let listening {
                    ListenSection(show: show, listening: listening)
                    StreamingSection(platforms: listening.streaming)
                }
                if !isGuest {
                    // Friends who were there (Stage 3, Part 3b): accounts only.
                    TaggedWithCard(taggedUids: show.taggedFriendUids, taggedBy: show.taggedBy, upcoming: false) { tagging = true }
                }
                ShowNoteCard(note: show.comment) { editingNote = true }
                // Everyone who logged this night shares the photos (6-4)
                // and the thread (6-3); guests see a prompt instead (D-1).
                ShowMediaSection(show: show)
                CommentsSection(show: show)
                    .id(Self.commentsAnchor)
                OtherShowsAtVenue(show: show)
            }
            .padding(.horizontal, Space.x4)
            .padding(.top, Space.x2)
            .padding(.bottom, Space.x8)
            // A readable column on a wide iPad window (layout follows width).
            .frame(maxWidth: 720, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
        .navigationTitle(show.artist)
        // The header carries the band; the bar shows it once the header scrolls away.
        .scrollingTitle(show.artist)
        .toolbar {
            ToolbarItem(placement: .primaryAction) { moreMenu }
        }
        .sheet(isPresented: $editingNote) {
            NoteEditor(note: show.comment ?? "") { text in
                store.update(ShowFieldEdit.comment(text), showId: show.id)
            }
        }
        .safeAreaInset(edge: .bottom) {
            if let undo {
                UndoBar(deleted: undo) {
                    self.undo = nil
                    Task { await store.editSetlist(showId: show.id, .restore(song: undo.song, index: undo.index)) }
                }
                .padding(.horizontal, Space.x4)
                .padding(.bottom, Space.x2)
                .transition(.move(edge: .bottom).combined(with: .opacity))
            }
        }
        .animation(.default, value: undo?.id)
        .task(id: undo?.id) {
            guard undo != nil else { return }
            try? await Task.sleep(for: .seconds(12))
            if !Task.isCancelled { undo = nil }
        }
        .sheet(isPresented: $tagging) {
            TagFriendsSheet(target: .show(show.id), band: show.artist, alreadyTagged: show.taggedFriendUids) { socialNotice = $0 }
        }
        .notice($socialNotice)
        .followFlow(follow, session: session)
        .alert("Make your profile public to share", isPresented: $shareNeedsPublicProfile) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("A show has a page anyone can open only while your profile is public. Turn it on in Me → Profile → Public profile (it needs a handle).")
        }
        .sheet(item: $review) { item in
            ProposalReviewSheet(review: item, show: show, sourceName: sourceName) { message in
                opMessage = message
            }
        }
        .alert(source?.resync.label ?? "Setlist", isPresented: Binding(get: { opMessage != nil }, set: { if !$0 { opMessage = nil } })) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(opMessage ?? "")
        }
        .alert("Not saved", isPresented: Binding(get: { store.writeProblem != nil }, set: { if !$0 { store.writeProblem = nil } })) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(store.writeProblem ?? "")
        }
        .task(id: SetlistSourceAnswer.query(for: show)) {
            source = await store.setlistSource(for: show)
            communityRating = source?.source.isBandSource == true ? await store.communityRating(for: show) : nil
        }
        .task(id: show.festivalId) { festival = await store.festivalName(for: show) }
        // Opening a show clears its anniversary reminder (5.60.57). Keyed on
        // the unread count too: a push that launched the app opens the show
        // before the inbox has loaded.
        .task(id: "\(show.id)|\(inbox.unreadCount)") { inbox.markAnniversariesRead(showId: show.id) }
        // The ISO day, so a legacy stored date asks the same question.
        // Which setlist songs have a band song page (a public band with song
        // pages only; the band's JSON is CDN-cached and kept for the session).
        .task(id: show.artist) {
            guard let band = await BandService.shared.showableBand(forArtist: show.artist, api: session.api), band.songPages,
                  let snapshot = try? await BandService.shared.band(band.slug, api: session.api) else { bandSongs = nil; return }
            let slugs = BandSongSlugs(snapshot, band: band)
            bandSongs = slugs.isEmpty ? nil : (band, slugs)
        }
        .task(id: "\(show.artist)|\(show.isoDate)") {
            listening = await Listening.lookup(artist: show.artist, date: show.date, api: session.api)
        }
    }

    private var moreMenu: some View {
        Menu {
            if !isGuest {
                // The show's public page (STAGE3-AUDIT §7), which exists only
                // while the profile is public; otherwise, how to get one.
                if session.profile?.publicProfile == true, let handle = session.profile?.handle,
                   let url = ProfileSettings.publicShowURL(handle: handle, showId: show.id) {
                    ShareLink(item: url, subject: Text(show.artist), message: Text(describe(show))) {
                        Label("Share", systemImage: "square.and.arrow.up")
                    }
                } else {
                    Button { shareNeedsPublicProfile = true } label: { Label("Share", systemImage: "square.and.arrow.up") }
                }
            }
            if !show.artist.isEmpty {
                let following = BandFollows.isFollowing(show.artist, in: session.profile?.favoriteArtists ?? [])
                Button { Task { await follow.toggle(show.artist, session: session) } } label: {
                    Label(following ? "Unfollow \(show.artist)" : "Follow \(show.artist)", systemImage: following ? "bell.slash" : "bell")
                }
            }
            if !isGuest {
                Button { tagging = true } label: { Label("Tag friends", systemImage: "person.badge.plus") }
            }
            Button(role: .destructive) { confirmingDelete = true } label: {
                Label("Delete show", systemImage: "trash")
            }
        } label: {
            Label("More", systemImage: "ellipsis")
        }
        // Anchored to the button it came from (a popover on iPad and iOS 26).
        .confirmationDialog("Delete this show?", isPresented: $confirmingDelete, titleVisibility: .visible) {
            Button("Delete show", role: .destructive) {
                onDelete()
                dismiss()
                store.delete(showId: show.id)
            }
        } message: {
            Text("\(describe(show)), with its setlist, ratings and note. This can't be undone.")
        }
    }

    private var sourceName: String { source?.source.label ?? "the band's archive" }

    private var following: Bool {
        !show.artist.isEmpty && BandFollows.isFollowing(show.artist, in: session.profile?.favoriteArtists ?? [])
    }

    /// Re-sync under the setlist (SF06), when the source offers it.
    private var resyncButton: SetlistSection.Resync? {
        guard let resync = source?.resync, resync.offered, let label = resync.label else { return nil }
        return SetlistSection.Resync(label: label, busy: opBusy, busyLabel: resync.busyLabel ?? "Working") {
            Task { await runResync() }
        }
    }

    /// The ⟳ button: `resync-show` for a band source; for `review` (the
    /// Internet Archive), `propose-setlist` and the review sheet first.
    private func runResync() async {
        guard let ops = store.setlistOps, let resync = source?.resync, resync.offered else { return }
        opBusy = true
        defer { opBusy = false }
        let date = ShowDateText.display(show.date)
        do {
            if resync.action == .review {
                let answer = try await ops.propose(showId: show.id)
                if answer.ok, answer.result != nil { review = .proposed(answer) } else { opMessage = answer.describe(sourceName: sourceName, date: date) }
            } else {
                let answer = try await ops.resync(showId: show.id)
                if answer.ok { store.noteSetlistChangedOnServer() }
                opMessage = answer.describe(sourceName: sourceName, date: date)
            }
        } catch {
            opMessage = error.message ?? "Couldn't reach the server. Nothing was changed."
        }
    }

    private func describe(_ show: Show) -> String {
        let band = show.artist.isEmpty ? "This show" : show.artist
        let at = show.venue.isEmpty ? "" : " at \(show.venue)"
        return "\(band)\(at), \(ShowDateText.display(show.date))"
    }
}

// MARK: - Header

/// The mono date, the band (to its page), the venue and city (to the venue
/// page), and the festival it was part of.
struct ShowHeader: View {
    let date: String
    /// An upcoming show's door or start time, after the date.
    var time: String? = nil
    let artist: String
    let venue: String
    let city: String
    let state: String?
    let festival: String?
    /// The band's page (Stage 4, 4-5); the name links to it when given.
    var bandSlug: String? = nil
    /// The festival's page (Stage 5, 5-3): the attendance id the show
    /// points at. The badge opens it when given.
    var festivalId: String? = nil
    /// The venue's page (4-7); the place links to it when given.
    var venueKey: String? = nil

    var body: some View {
        VStack(alignment: .leading, spacing: Space.x1) {
            Text(dateLine)
                .font(.mono(.footnote, weight: .semibold))
                .foregroundStyle(Color.brand)
                .accessibilityLabel(ShowDateText.spoken(date) + (time.map { ", \($0)" } ?? ""))
            if let bandSlug {
                NavigationLink(value: AppRoute.band(slug: bandSlug)) {
                    HStack(alignment: .firstTextBaseline, spacing: Space.x2) {
                        Text(artist)
                            .font(.jakarta(size: 30, weight: .heavy, relativeTo: .largeTitle))
                            .foregroundStyle(Color.amber)
                            .multilineTextAlignment(.leading)
                        Image(systemName: "chevron.right")
                            .font(.system(size: 17, weight: .semibold))
                            .foregroundStyle(Color.textMuted)
                    }
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(.isHeader)
                .accessibilityHint("Opens the band's page")
                .scrollingTitleAnchor()
            } else {
                Text(artist.isEmpty ? "Unknown band" : artist)
                    .font(.jakarta(size: 30, weight: .heavy, relativeTo: .largeTitle))
                    .foregroundStyle(Color.amber)
                    .accessibilityAddTraits(.isHeader)
                    .scrollingTitleAnchor()
            }
            if !place.isEmpty {
                if let venueKey, !venue.trimmingCharacters(in: .whitespaces).isEmpty {
                    NavigationLink(value: AppRoute.venue(key: venueKey)) {
                        (Text(place) + Text(" \(Image(systemName: "chevron.right"))").font(.caption2.weight(.semibold)).foregroundStyle(Color.textMuted))
                            .font(.jakarta(size: 15, relativeTo: .subheadline))
                            .foregroundStyle(Color.textSecondary)
                            .multilineTextAlignment(.leading)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(place)
                    .accessibilityHint("Opens the venue's page")
                } else {
                    Text(place)
                        .font(.jakarta(size: 15, relativeTo: .subheadline))
                        .foregroundStyle(Color.textSecondary)
                }
            }
            if let festival {
                if let festivalId {
                    NavigationLink(value: AppRoute.festival(id: festivalId)) { festivalBadge(festival) }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Part of \(festival)")
                    .accessibilityHint("Opens the festival")
                } else {
                    festivalBadge(festival)
                        .accessibilityLabel("Part of \(festival)")
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func festivalBadge(_ name: String) -> some View {
        HStack(spacing: Space.x1) {
            Label(name, systemImage: "tent")
            if festivalId != nil {
                Image(systemName: "chevron.right").font(.system(size: 10, weight: .bold))
            }
        }
        .font(.jakarta(size: 13, weight: .semibold, relativeTo: .footnote))
        .foregroundStyle(Color.brand)
        .padding(.horizontal, Space.x3)
        .padding(.vertical, Space.x1)
        .background(Color.brandSubtle, in: Capsule())
        .padding(.top, Space.x1)
    }

    /// "SAT 2026-11-08" in mono: the day name, then the date as stored
    /// days are written everywhere else in the app.
    private var dateLine: String {
        let when = time.flatMap { $0.trimmingCharacters(in: .whitespaces).isEmpty ? nil : " · \($0)" } ?? ""
        guard let day = ShowDateText.date(date) else { return (date.isEmpty ? "NO DATE" : date) + when }
        let weekday = day.formatted(.dateTime.weekday(.abbreviated)).uppercased()
        return "\(weekday) \(ShowDate.isoDay(date))\(when)"
    }

    /// "Red Rocks Amphitheatre · Morrison, CO".
    private var place: String {
        var town = city.trimmingCharacters(in: .whitespaces)
        if let state = state?.trimmingCharacters(in: .whitespaces), !state.isEmpty, !town.hasSuffix(state) {
            town = town.isEmpty ? state : "\(town), \(state)"
        }
        return [venue.trimmingCharacters(in: .whitespaces), town].filter { !$0.isEmpty }.joined(separator: " · ")
    }
}

/// Chips under the header: the tour (to its page when it's one of yours),
/// "Night 2 of 3" when it's part of a run (to the run), and following the
/// band (a tap follows or unfollows).
struct ShowHeaderChips: View {
    @Environment(ShowsStore.self) private var store
    let show: Show
    let following: Bool
    let toggleFollow: () -> Void

    var body: some View {
        let tour = store.tour(for: show)
        let tourName = tour?.tourName ?? show.tour.flatMap { $0.trimmingCharacters(in: .whitespaces).isEmpty ? nil : $0 }
        let run = store.run(containing: show.id)
        let night = run.flatMap { r in r.nightNumber(of: show.id).map { (r, $0) } }
        FlowLayout(spacing: Space.x2) {
            if let tourName {
                if let tour {
                    NavigationLink(value: AppRoute.tour(key: tour.key)) { HeaderChip(tourName, symbol: "map", link: true) }
                        .buttonStyle(.plain)
                        .accessibilityHint("Opens the tour")
                } else {
                    HeaderChip(tourName, symbol: "map", link: false)
                }
            }
            if let (run, number) = night {
                NavigationLink(value: AppRoute.run(key: run.key)) {
                    HeaderChip("Night \(number) of \(run.nightCount)", symbol: "calendar.day.timeline.left", link: true, mono: true)
                }
                .buttonStyle(.plain)
                .accessibilityHint("Opens the run")
            }
            if !show.artist.isEmpty {
                Button(action: toggleFollow) {
                    HeaderChip(following ? "Following" : "Follow \(show.artist)",
                               symbol: following ? "bell.fill" : "bell", link: false, filled: following)
                }
                .buttonStyle(.plain)
                .accessibilityLabel(following ? "Following \(show.artist)" : "Follow \(show.artist)")
                .accessibilityHint(following ? "Unfollows the band" : "Get alerts for the band's shows")
                .accessibilityAddTraits(following ? .isSelected : [])
            }
        }
    }
}

/// One header chip: outlined, or mint-tinted when it's on.
private struct HeaderChip: View {
    let title: String
    let symbol: String
    let link: Bool
    var mono = false
    var filled = false

    init(_ title: String, symbol: String, link: Bool, mono: Bool = false, filled: Bool = false) {
        self.title = title
        self.symbol = symbol
        self.link = link
        self.mono = mono
        self.filled = filled
    }

    var body: some View {
        let shape = RoundedRectangle.brand(Radius.lg)
        HStack(spacing: Space.x1) {
            Image(systemName: symbol).imageScale(.small).accessibilityHidden(true)
            Text(title)
                .font(mono ? .mono(.footnote, weight: .semibold) : .jakarta(size: 13, weight: .semibold, relativeTo: .footnote))
                .lineLimit(1)
            if link {
                Image(systemName: "chevron.right").font(.system(size: 10, weight: .bold)).accessibilityHidden(true)
            }
        }
        .foregroundStyle(filled ? Color.brand : Color.textPrimary)
        .padding(.horizontal, Space.x3)
        .frame(minHeight: TouchTarget.minimum - 8)
        .background(filled ? Color.brandSubtle : Color.surface, in: shape)
        .overlay(shape.strokeBorder(filled ? Color.clear : Color.borderActive))
        .frame(minHeight: TouchTarget.minimum)
        .contentShape(Rectangle())
    }
}

// MARK: - Tiles and ratings

/// SF06's tiles: your rating, songs, new for you, bustouts, debuts and
/// venue rating. A tile with no data is left out, never shown as 0.
struct ShowTiles: View {
    let show: Show
    let newForYou: Int?

    var body: some View {
        let tiles = Self.models(show, newForYou: newForYou)
        if !tiles.isEmpty { StatGrid(tiles, columns: 3) }
    }

    static func models(_ show: Show, newForYou: Int?) -> [StatTile.Model] {
        let debuts = show.setlist.filter { $0.debut == true }.count
        return [
            show.rating.map { StatTile.Model(value: "\($0)/10", label: "your rating", accent: true, spoken: "Your rating, \($0) out of 10") },
            .count(show.setlist.isEmpty ? nil : show.setlist.count, one: "song", many: "songs"),
            newForYou.flatMap { $0 > 0 ? StatTile.Model(value: "\($0)", label: "new for you", accent: true) : nil },
            .count(ShowCardFacts.bustoutCount(show), one: "bustout", many: "bustouts"),
            .count(debuts, one: "debut", many: "debuts"),
            show.venueRating.map { StatTile.Model(value: "\($0)/10", label: "venue rating", spoken: "Venue rating, \($0) out of 10") },
        ].compactMap { $0 }
    }
}

/// "El Goose fans ★ 4.3/5 · 20 ratings", opening the show's page there
/// (5.60.60). Read only; your rating is the tiles' and the buttons'.
struct CommunityRatingLink: View {
    @Environment(AppRouter.self) private var router
    let rating: CommunityRating

    var body: some View {
        Button {
            if let url = URL(string: rating.url) { router.show(url) }
        } label: {
            HStack(spacing: Space.x2) {
                Text("\(rating.label) fans")
                    .foregroundStyle(Color.textSecondary)
                Text("★ \(rating.averageText)/\(rating.scale)")
                    .font(.mono(.subheadline, weight: .bold))
                    .foregroundStyle(Color.amber)
                Text("· \(rating.countText)")
                    .foregroundStyle(Color.textMuted)
                Image(systemName: "arrow.up.right")
                    .font(.caption)
                    .foregroundStyle(Color.textMuted)
            }
            .font(.jakarta(size: 14, relativeTo: .subheadline))
            .frame(minHeight: TouchTarget.minimum)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(rating.spoken)
        .accessibilityHint("Opens \(rating.site)")
    }
}

/// Rate or change the show and venue ratings: each one field
/// (`ShowFieldEdit`). The tiles show what's set; these set it.
struct ShowRatingButtons: View {
    @Environment(ShowsStore.self) private var store
    let show: Show
    /// Counts saved ratings, for the haptic (F-8).
    @State private var rated = 0

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: Space.x2) { buttons }
            VStack(alignment: .leading, spacing: Space.x2) { buttons }
        }
        .sensoryFeedback(.success, trigger: rated)
    }

    @ViewBuilder private var buttons: some View {
        RatingMenu(title: "Show rating", rating: show.rating,
                   prompt: show.rating == nil ? "Rate the show" : "Change show rating") { rate(.rating, $0) }
        RatingMenu(title: "Venue rating", rating: show.venueRating,
                   prompt: show.venueRating == nil ? "Rate the venue" : "Change venue rating") { rate(.venueRating, $0) }
    }

    private func rate(_ field: ShowField, _ value: Int?) {
        // 1–10 or nil from the menu: never refused.
        if case .success(let change) = ShowFieldEdit.rating(field, value) {
            store.update(change, showId: show.id)
            rated += 1
        }
    }
}

/// A 1–10 picker for one rating, with "No rating" to clear it.
struct RatingMenu: View {
    let title: String
    let rating: Int?
    var prompt: String? = nil
    let onChange: (Int?) -> Void

    var body: some View {
        Menu {
            Picker(title, selection: Binding(get: { rating }, set: { onChange($0) })) {
                ForEach((1...10).reversed(), id: \.self) { n in Text("\(n)").tag(Int?.some(n)) }
                Text("No rating").tag(Int?.none)
            }
            .pickerStyle(.inline)
        } label: {
            Label(prompt ?? (rating == nil ? "Rate" : "Change"), systemImage: rating == nil ? "star" : "star.fill")
                .font(.jakarta(size: 13, weight: .semibold, relativeTo: .footnote))
                .padding(.horizontal, Space.x3)
                .frame(minHeight: 36)
                .overlay(Capsule().strokeBorder(Color.borderActive))
                .contentShape(Capsule())
        }
        .frame(minHeight: TouchTarget.minimum)
        .tint(.textPrimary)
        .accessibilityLabel(title)
        .accessibilityValue(rating.map { "\($0) out of 10" } ?? "Not rated")
    }
}

/// Your note on the show (`comment`), or a prompt to add one.
struct ShowNoteCard: View {
    let note: String?
    let edit: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: Space.x2) {
            SectionHeader("Your notes")
            if let note {
                Button(action: edit) {
                    HStack(alignment: .top, spacing: Space.x2) {
                        Image(systemName: "text.bubble").foregroundStyle(Color.textMuted)
                        Text(note)
                            .italic()
                            .font(.jakarta(size: 15, relativeTo: .body))
                            .foregroundStyle(Color.textSecondary)
                            .multilineTextAlignment(.leading)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Your note: \(note)")
                .accessibilityHint("Edit your note")
            } else {
                Button(action: edit) {
                    Label("Add a note", systemImage: "square.and.pencil")
                        .font(.jakarta(size: 15, weight: .semibold, relativeTo: .body))
                        .frame(minHeight: TouchTarget.minimum)
                }
                .tint(.brand)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .brandCard(radius: Radius.xl2)
    }
}

// MARK: - Other shows at this venue

/// Your other shows at this venue, newest first (three, then "All N" to the
/// venue page). Hidden when this is your only one.
struct OtherShowsAtVenue: View {
    @Environment(ShowsStore.self) private var store
    let show: Show

    var body: some View {
        if let key = VenueNames.venueKey(name: show.venue, city: show.city), !show.venue.isEmpty {
            let others = ShowList.sorted(store.shows.filter {
                $0.id != show.id && VenueNames.venueKey(name: $0.venue, city: $0.city) == key
            }, by: .newest)
            if !others.isEmpty {
                VStack(alignment: .leading, spacing: Space.x2) {
                    SectionHeader("Other shows at \(show.venue)", count: "\(others.count)")
                    VStack(spacing: 0) {
                        ForEach(Array(others.prefix(3).enumerated()), id: \.element.id) { index, other in
                            NavigationLink(value: AppRoute.show(id: other.id)) { row(other) }
                                .buttonStyle(.plain)
                            if index < min(others.count, 3) - 1 { Divider().overlay(Color.borderSubtle) }
                        }
                    }
                    .padding(.horizontal, Space.x3)
                    .background(Color.surface, in: RoundedRectangle.brand(Radius.xl2))
                    NavigationLink(value: AppRoute.venue(key: key)) {
                        Text(others.count + 1 > 4 ? "All \(others.count + 1) shows at this venue" : "Venue page")
                            .font(.jakarta(size: 14, weight: .semibold, relativeTo: .subheadline))
                            .foregroundStyle(Color.brand)
                            .frame(minHeight: TouchTarget.minimum)
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    private func row(_ other: Show) -> some View {
        HStack(spacing: Space.x3) {
            Text(other.isoDate.isEmpty ? other.date : other.isoDate)
                .font(.monoDate)
                .foregroundStyle(Color.textSecondary)
            Text(other.artist.isEmpty ? "Unknown band" : other.artist)
                .font(.jakarta(size: 15, weight: .semibold, relativeTo: .body))
                .foregroundStyle(Color.textPrimary)
                .lineLimit(1)
            Spacer(minLength: Space.x2)
            if let rating = other.rating {
                Text("\(rating)/10").font(.mono(.footnote, weight: .semibold)).foregroundStyle(Color.amber)
            }
            Image(systemName: "chevron.right").font(.footnote).foregroundStyle(Color.textMuted).accessibilityHidden(true)
        }
        .frame(minHeight: TouchTarget.minimum + 4)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}

/// The show's note (`comment`): saved as typed, trimmed; empty removes it.
struct NoteEditor: View {
    @Environment(\.dismiss) private var dismiss
    @State private var text: String
    @FocusState private var focused: Bool
    let original: String
    let onSave: (String) -> Void

    init(note: String, onSave: @escaping (String) -> Void) {
        _text = State(initialValue: note)
        original = note
        self.onSave = onSave
    }

    var body: some View {
        NavigationStack {
            TextEditor(text: $text)
                .font(.jakarta(size: 17, relativeTo: .body))
                .focused($focused)
                .scrollContentBackground(.hidden)
                .padding(Space.x4)
                .overlay(alignment: .topLeading) {
                    if text.isEmpty {
                        Text("What do you want to remember about this show?")
                            .font(.jakarta(size: 17, relativeTo: .body))
                            .foregroundStyle(Color.textMuted)
                            .padding(.horizontal, Space.x5)
                            .padding(.vertical, Space.x6)
                            .allowsHitTesting(false)
                    }
                }
                .brandBackground()
                .navigationTitle(original.isEmpty ? "Add a note" : "Your note")
                .navigationBarTitleDisplayMode(.inline)
                .toolbar {
                    ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                    ToolbarItem(placement: .confirmationAction) {
                        Button("Save") {
                            if text.trimmingCharacters(in: .whitespacesAndNewlines) != original { onSave(text) }
                            dismiss()
                        }
                    }
                }
                .onAppear { focused = true }
        }
        .presentationDetents([.medium, .large])
    }
}

// MARK: - Setlist

/// The setlist by set and encore: tap a song to rate it, long-press to
/// edit (the Stage 1 mockup). Every change is one `SetlistEdit`. The
/// source line and Re-sync sit under it (SF06).
struct SetlistSection: View {
    /// The source's Re-sync (or Archive review), run by the show page.
    struct Resync {
        let label: String
        let busy: Bool
        let busyLabel: String
        let run: () -> Void
    }

    @Environment(ShowsStore.self) private var store
    @Environment(AppRouter.self) private var router
    let show: Show
    let source: SetlistSourceAnswer?
    @Binding var undo: DeletedSong?
    let reviewStoredProposal: () -> Void
    var bandSongs: (band: PublicBand, slugs: BandSongSlugs)? = nil
    var resync: Resync? = nil

    @State private var editingSong: Song?
    @State private var addingSong = false
    @State private var ratingUnrated = false
    /// "Seen 3×" on each song (the web's play counts toggle), remembered.
    @AppStorage("showPlayCounts") private var showPlayCounts = true

    var body: some View {
        let groups = SetGroups.group(show.setlist)
        let options = SetlistEdits.setOptions(existing: groups.map(\.label))
        VStack(alignment: .leading, spacing: Space.x4) {
            SectionHeader("Setlist", count: show.setlist.isEmpty ? nil : (show.setlist.count == 1 ? "1 song" : "\(show.setlist.count) songs"))
            if show.setlistProposal?.status == "pending" {
                Notice(title: "A setlist is waiting for your review",
                       text: "A setlist from \(sourceName(show.setlistProposal?.source)) was found for this show. Your ratings and comments are kept if you accept it.",
                       symbol: "tray.and.arrow.down", tint: .attention, action: ("Review", reviewStoredProposal))
            }
            if show.needsReview == true, show.setlistSource == "archive" {
                Notice(title: "Check this setlist",
                       text: "The Internet Archive's recordings of this show don't agree on the setlist, so one was picked. You can edit any song.",
                       symbol: "exclamationmark.bubble", tint: .attention,
                       action: ("It looks right", { store.markSetlistReviewed(showId: show.id) }))
            }

            if groups.isEmpty {
                VStack(alignment: .leading, spacing: Space.x2) {
                    Text("No setlist yet")
                        .font(.jakarta(size: 15, weight: .semibold, relativeTo: .body))
                        .foregroundStyle(Color.textPrimary)
                    if let hint = source?.resync.offered == true ? source?.resync.hint : nil {
                        Text(hint).font(.jakarta(size: 13, relativeTo: .footnote)).foregroundStyle(Color.textSecondary)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .brandCard(radius: Radius.xl2)
            } else {
                let numbers = Self.numbers(groups)
                ForEach(groups) { group in
                    VStack(alignment: .leading, spacing: Space.x2) {
                        Text(group.label.uppercased())
                            .font(.mono(.footnote, weight: .bold))
                            .tracking(0.8)
                            .foregroundStyle(Color.brand)
                            .accessibilityLabel(group.label)
                            .accessibilityAddTraits(.isHeader)
                        VStack(spacing: 0) {
                            ForEach(Array(group.songs.enumerated()), id: \.element.id) { index, song in
                                SongRow(number: numbers[song.id] ?? index + 1, song: song,
                                        seen: showPlayCounts ? timesSeen(song) : nil,
                                        opensHistory: historyRoute(song) != nil,
                                        onTap: { openHistory(song) }, onRate: { editingSong = song })
                                    .contextMenu { songMenu(song, group: group, index: index, options: options) }
                                if index < group.songs.count - 1 { Divider().overlay(Color.borderSubtle) }
                            }
                        }
                        .padding(.vertical, Space.x1)
                        .padding(.horizontal, Space.x3)
                        .background(Color.surface, in: RoundedRectangle.brand(Radius.xl2))
                    }
                }
                if store.isSavingSetlist(showId: show.id) {
                    // Until the queued edits land: online it keeps retrying;
                    // offline they wait on this phone for the connection.
                    HStack(spacing: Space.x2) {
                        if Connectivity.shared.isOnline {
                            ProgressView().controlSize(.small)
                            Text("Saving…")
                        } else {
                            Image(systemName: "icloud.and.arrow.up").foregroundStyle(Color.attention)
                            Text("Saved on this iPhone. It syncs when you're back online.")
                        }
                    }
                    .font(.jakarta(size: 12, weight: .semibold, relativeTo: .caption))
                    .foregroundStyle(Color.textSecondary)
                    .accessibilityElement(children: .combine)
                } else {
                    Text("Tap a song for your history with it · Tap its rating to rate · Touch and hold for more")
                        .font(.jakarta(size: 12, relativeTo: .caption))
                        .foregroundStyle(Color.textMuted)
                }
            }

            ViewThatFits(in: .horizontal) {
                HStack(spacing: Space.x3) { setlistButtons }
                VStack(alignment: .leading, spacing: Space.x2) { setlistButtons }
            }
            .font(.jakarta(size: 14, weight: .semibold, relativeTo: .subheadline))
            .buttonStyle(.bordered)
            .tint(.brand)

            if let notes = show.setlistNotes {
                Text(notes)
                    .font(.jakarta(size: 13, relativeTo: .footnote))
                    .foregroundStyle(Color.textSecondary)
                    .padding(Space.x3)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(Color.surfaceHover, in: RoundedRectangle.brand(Radius.lg))
            }

            SetlistCredit(show: show, source: source)
            if let resync {
                Button(action: resync.run) {
                    HStack(spacing: Space.x2) {
                        if resync.busy {
                            ProgressView().controlSize(.small)
                            Text(resync.busyLabel)
                        } else {
                            Label(resync.label, systemImage: "arrow.triangle.2.circlepath")
                        }
                    }
                    .font(.jakarta(size: 14, weight: .semibold, relativeTo: .subheadline))
                    .frame(minHeight: TouchTarget.minimum - 8)
                }
                .buttonStyle(.bordered)
                .tint(.brand)
                .disabled(resync.busy)
            }
        }
        .sheet(item: $editingSong) { song in SongSheet(showId: show.id, song: song) }
        .sheet(isPresented: $addingSong) { AddSongSheet(showId: show.id, options: options, defaultSet: groups.last?.label ?? "Set I") }
        .sheet(isPresented: $ratingUnrated) {
            RateUnratedSheet(showId: show.id, count: show.setlist.filter { $0.rating == nil }.count)
        }
    }

    @ViewBuilder private var setlistButtons: some View {
        Button { addingSong = true } label: { Label("Add a song", systemImage: "plus") }
        if show.setlist.contains(where: { $0.rating == nil }) {
            Button { ratingUnrated = true } label: { Label("Rate unrated", systemImage: "star") }
        }
        if !show.setlist.isEmpty {
            Button { showPlayCounts.toggle() } label: {
                Label(showPlayCounts ? "Hide play counts" : "Show play counts", systemImage: "number")
            }
        }
    }

    /// Shows you've seen this song at, counted as its song page counts
    /// them (`SongIndex`: one per show, with the song page's key).
    private func timesSeen(_ song: Song) -> Int? {
        guard let key = SongIndex.key(artist: show.artist, title: song.name), let entry = store.song(key: key) else { return nil }
        return entry.timesSeen > 0 ? entry.timesSeen : nil
    }

    @ViewBuilder
    private func songMenu(_ song: Song, group: SetGroups.Group, index: Int, options: [String]) -> some View {
        Button { editingSong = song } label: { Label(song.rating == nil ? "Rate and comment" : "Change rating or comment", systemImage: "star") }
        // Your history with this song (Stage 4, 4-4).
        if let route = historyRoute(song) {
            Button { router.push(route) } label: {
                Label("Your history with this song", systemImage: "music.note")
            }
        }
        if let bandSongs, let slug = bandSongs.slugs.slug(for: song.name) {
            Button { router.push(.bandSong(band: bandSongs.band.slug, song: slug)) } label: {
                Label("\(bandSongs.band.name) stats for this song", systemImage: "chart.bar")
            }
        }
        Button { move(group.label, index, -1) } label: { Label("Move up", systemImage: "arrow.up") }
            .disabled(index == 0)
        Button { move(group.label, index, 1) } label: { Label("Move down", systemImage: "arrow.down") }
            .disabled(index == group.songs.count - 1)
        Menu {
            ForEach(options.filter { $0 != group.label }, id: \.self) { label in
                Button(label) { Task { await store.editSetlist(showId: show.id) { .reorder(setlist: SetlistEdits.moveSong($0, songId: song.id, toSet: label)) } } }
            }
        } label: { Label("Move to set", systemImage: "arrow.left.arrow.right") }
        Divider()
        Button(role: .destructive) { delete(song) } label: { Label("Delete song", systemImage: "trash") }
    }

    /// Your song page for this song (every show you heard it at), when the
    /// song has a key; a song with no usable title has none.
    private func historyRoute(_ song: Song) -> AppRoute? {
        guard SongIndex.key(artist: show.artist, title: song.name) != nil else { return nil }
        return .song(artist: SongIndex.artistSlug(show.artist), song: SongIndex.songSlug(song.name))
    }

    /// A tap on a song opens your history with it; with none to open, the
    /// rating sheet.
    private func openHistory(_ song: Song) {
        if let route = historyRoute(song) { router.push(route) } else { editingSong = song }
    }

    private func move(_ label: String, _ index: Int, _ direction: Int) {
        Task { await store.editSetlist(showId: show.id) { .reorder(setlist: SetlistEdits.moveSong($0, inSet: label, at: index, by: direction)) } }
    }

    private func delete(_ song: Song) {
        Task {
            let result = await store.editSetlist(showId: show.id, .delete(songId: song.id))
            if let removed = result?.removed, let index = result?.index, index >= 0 {
                undo = DeletedSong(song: removed, index: index, name: song.name)
            }
        }
    }

    /// Songs are numbered through the whole show, in playing order.
    static func numbers(_ groups: [SetGroups.Group]) -> [String: Int] {
        var out: [String: Int] = [:]
        var n = 0
        for song in groups.flatMap(\.songs) {
            n += 1
            if out[song.id] == nil { out[song.id] = n }
        }
        return out
    }

    private func sourceName(_ id: String?) -> String {
        if id == "archive" { return "the Internet Archive" }
        return source?.source.label ?? "the band's archive"
    }
}

/// One song: its position, title and segue mark, a "gap N" (bustout) or
/// "debut" label, a cover's original artist, a band source's footnote and
/// jam chart mark, your rating, and a note marker with your comment.
/// Tapping it opens the rating sheet. No source stores a duration, so none
/// is shown.
struct SongRow: View {
    let number: Int
    let song: Song
    /// Shows you've seen it at, when play counts are on.
    var seen: Int? = nil
    /// Whether a tap opens your history with the song (it has a song page).
    var opensHistory = true
    let onTap: () -> Void
    let onRate: () -> Void

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.x2) {
            Button(action: onTap) { details }
                .buttonStyle(.plain)
                .accessibilityElement(children: .combine)
                .accessibilityHint(opensHistory ? "Opens your history with this song. Touch and hold for more." : "Rate this song. Touch and hold for more.")
            Button(action: onRate) { ratingLabel }
                .buttonStyle(.plain)
                .accessibilityLabel(song.rating.map { "Your rating, \($0) out of 10. Change it" } ?? "Rate this song")
        }
    }

    /// The position, title, tags, marks, footnote and your note.
    private var details: some View {
            HStack(alignment: .firstTextBaseline, spacing: Space.x3) {
                Text("\(number)")
                    .font(.mono(.footnote))
                    .foregroundStyle(Color.textMuted)
                    .frame(minWidth: 22, alignment: .trailing)
                VStack(alignment: .leading, spacing: 3) {
                    (Text(song.name.isEmpty ? "Untitled" : song.name).foregroundStyle(Color.textPrimary)
                     + Text(segue.map { " \($0)" } ?? "").font(.mono(.body, weight: .bold)).foregroundStyle(Color.brand))
                        .font(.jakarta(size: 15, weight: .medium, relativeTo: .body))
                    let tags = self.tags
                    if !tags.isEmpty || seen != nil {
                        FlowLayout(spacing: Space.x1, rowSpacing: Space.x1) {
                            ForEach(tags, id: \.text) { $0 }
                            if let seen {
                                Tag("seen \(seen)×", style: .outline)
                                    .accessibilityLabel(seen == 1 ? "Seen at 1 show" : "Seen at \(seen) shows")
                            }
                        }
                    }
                    let marks = self.marks
                    if !marks.isEmpty {
                        Text(marks.joined(separator: " · "))
                            .font(.jakarta(size: 12, relativeTo: .caption))
                            .foregroundStyle(Color.textMuted)
                    }
                    if let footnote = song.footnote, !footnote.isEmpty {
                        Text(footnote)
                            .font(.jakarta(size: 12, relativeTo: .caption))
                            .foregroundStyle(Color.textSecondary)
                    }
                    if let comment = song.comment {
                        Text(comment)
                            .italic()
                            .font(.jakarta(size: 12, relativeTo: .caption))
                            .foregroundStyle(Color.textSecondary)
                    }
                }
                .multilineTextAlignment(.leading)
                Spacer(minLength: 0)
                if song.comment != nil {
                    Image(systemName: "text.bubble.fill")
                        .font(.caption)
                        .foregroundStyle(Color.textMuted)
                        .accessibilityLabel("Has your note")
                }
            }
            .padding(.vertical, Space.x2)
            .frame(maxWidth: .infinity, minHeight: TouchTarget.minimum, alignment: .leading)
            .contentShape(Rectangle())
    }

    /// Your rating, or "Rate": its own button, so the row can open the
    /// song's history and rating stays one tap away.
    private var ratingLabel: some View {
        Group {
            if let rating = song.rating {
                Text("★ \(rating)")
                    .font(.mono(.footnote, weight: .bold))
                    .foregroundStyle(Color.amber)
            } else {
                Text("Rate")
                    .font(.jakarta(size: 13, relativeTo: .footnote))
                    .foregroundStyle(Color.textMuted)
            }
        }
        .padding(.horizontal, Space.x2)
        .frame(minWidth: TouchTarget.minimum, minHeight: TouchTarget.minimum)
        .contentShape(Rectangle())
    }

    /// A segue to the next song: the mark the band source recorded ('>' and
    /// '->' differ to the people who keep these archives), or '>'.
    private var segue: String? {
        guard song.tape == true else { return nil }
        if let mark = song.transitionMark, !mark.isEmpty { return mark }
        return ">"
    }

    /// "gap 112" in orange for a bustout (phish.net's gap, 50 or more) and
    /// "debut" in mint, each with its word, never color alone.
    private var tags: [Tag] {
        var out: [Tag] = []
        if ShowCardFacts.isBustout(song), let gap = song.sourceGap { out.append(Tag("gap \(gap)", style: .bustout)) }
        if song.debut == true { out.append(Tag("debut", style: .accent)) }
        return out
    }

    private var marks: [String] {
        var out: [String] = []
        if let cover = song.cover { out.append("\(cover) cover") }
        if song.jamchart == true { out.append(song.jamchartNote.map { "Jam chart: \($0)" } ?? "Jam chart") }
        if song.manuallyAdded == true { out.append("Added by you") }
        return out
    }
}

/// The setlist's source, linked: setlist.fm's terms require it wherever its
/// data is shown; band archives are volunteer-run and get the same credit.
struct SetlistCredit: View {
    let show: Show
    let source: SetlistSourceAnswer?

    static let setlistfmHome = URL(string: "https://www.setlist.fm/")!

    var body: some View {
        VStack(alignment: .leading, spacing: Space.x1) {
            if let fm = setlistfm {
                credit("Source: ", link: fm.text, url: fm.url)
            } else if let band = bandSource {
                if show.setlistSource == "archive" {
                    credit("Setlist from a tape on ", link: "the \(band.label)", url: band.url,
                           after: "\(show.sourceShowId.map { ", recording \($0)" } ?? ""). Tape setlists can be incomplete.")
                } else {
                    credit("Setlist via ", link: band.label, url: band.url)
                }
            }
            if let change = show.setlistSourceChange, show.setlistSource == "archive", change.to == "archive", change.songsChanged == false {
                let was = change.from.flatMap { $0 == "archive" ? nil : $0 }
                Text("Now sourced from the Internet Archive\(was.map { " (was \(label(for: $0)))" } ?? ""). The songs didn't change.")
                    .font(.jakarta(size: 12, relativeTo: .caption))
                    .foregroundStyle(Color.textMuted)
            }
        }
    }

    /// A sentence with the source's name linked (opened in Safari).
    private func credit(_ before: String, link: String, url: URL?, after: String = "") -> some View {
        var name = AttributedString(link)
        if let url {
            name.link = url
            name.underlineStyle = .single
        }
        return Text(AttributedString(before) + name + AttributedString(after))
            .font(.jakarta(size: 12, relativeTo: .caption))
            .foregroundStyle(Color.textMuted)
            .tint(Color.textSecondary)
    }

    /// A setlist.fm show: a setlist.fm id and no band source (an absent
    /// source means setlist.fm; shows before 5.33.0 have none).
    private var setlistfm: (text: String, url: URL)? {
        guard show.setlistfmId != nil, show.setlistSource == nil || show.setlistSource == "setlistfm" else { return nil }
        let stored = show.setlistfmUrl.flatMap(URL.init(string:))
        let url = stored.flatMap { ["setlist.fm", "www.setlist.fm"].contains($0.host?.lowercased() ?? "") && $0.scheme == "https" ? $0 : nil }
        return (show.artist.isEmpty ? "setlist on setlist.fm" : "\(show.artist) setlist on setlist.fm", url ?? Self.setlistfmHome)
    }

    /// A band source's name and the show's own page there.
    private var bandSource: (label: String, url: URL?)? {
        guard let id = show.setlistSource, id != "setlistfm", !show.setlist.isEmpty else { return nil }
        var url = show.sourcePermalink.flatMap(URL.init(string:))
        if url == nil, id == "archive", let item = show.sourceShowId,
           let encoded = item.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) {
            url = URL(string: "https://archive.org/details/\(encoded)")
        }
        if url == nil { url = source?.stored?.homeUrl.flatMap(URL.init(string:)) }
        return (label(for: id), url)
    }

    private func label(for id: String) -> String {
        if let stored = source?.stored, stored.id == id { return stored.label }
        switch id {
        case "archive": return "Internet Archive"
        case "setlistfm": return "setlist.fm"
        default: return id
        }
    }
}

/// A boxed message above the setlist.
struct Notice: View {
    let title: String
    let text: String
    let symbol: String
    let tint: Color
    var action: (label: String, run: () -> Void)?

    var body: some View {
        HStack(alignment: .top, spacing: Space.x3) {
            Image(systemName: symbol).foregroundStyle(tint).imageScale(.large).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: Space.x2) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(title)
                        .font(.jakarta(size: 15, weight: .semibold, relativeTo: .body))
                        .foregroundStyle(Color.textPrimary)
                    Text(text)
                        .font(.jakarta(size: 13, relativeTo: .footnote))
                        .foregroundStyle(Color.textSecondary)
                }
                .accessibilityElement(children: .combine)
                if let action {
                    Button(action.label, action: action.run)
                        .font(.jakarta(size: 14, weight: .semibold, relativeTo: .subheadline))
                        .buttonStyle(.borderedProminent)
                        .tint(.brand)
                }
            }
            Spacer(minLength: 0)
        }
        .padding(Space.x3)
        .background(Color.surfaceHover, in: RoundedRectangle.brand(Radius.xl))
    }
}

// MARK: - Waiting to sync

/// A show added on this device that the server hasn't built yet: what was
/// typed or picked, read-only, until it syncs (STAGE1-AUDIT §4).
struct QueuedShowDetail: View {
    @Environment(ShowsStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    let entry: QueuedShow
    @State private var flow = AddFlow()

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Space.x5) {
                ShowHeader(date: entry.display.date, artist: entry.display.artist, venue: entry.display.venue,
                           city: entry.display.city, state: nil, festival: nil)
                switch entry.state {
                case .queued:
                    Notice(title: "Waiting to sync",
                           text: "Saved on this iPhone. It finishes saving when you're back online. Then you can rate it, add a note and see its setlist.",
                           symbol: "icloud.and.arrow.up", tint: .attention)
                case .needsAnswer:
                    Notice(title: "Already logged?",
                           text: store.possibleDuplicateQuestion(entry, existingId: entry.possibleDuplicateOf),
                           symbol: "questionmark.circle", tint: .attention,
                           action: ("Add as a separate show", {
                               flow.run { await store.answerPossibleDuplicate(showId: entry.showId, addAnyway: true) ?? .refused("That show isn't waiting any more.") }
                           }))
                    Button("Don't add", role: .destructive) { store.discardQueuedShow(showId: entry.showId); dismiss() }
                case .failed:
                    Notice(title: "Couldn't be added", text: entry.problem ?? "The server didn't accept this show.",
                           symbol: "exclamationmark.triangle", tint: .danger,
                           action: ("Delete", { store.discardQueuedShow(showId: entry.showId); dismiss() }))
                }
            }
            .padding(.horizontal, Space.x4)
            .padding(.top, Space.x2)
            .padding(.bottom, Space.x8)
            .frame(maxWidth: 720, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
        .navigationTitle(entry.display.artist)
        .scrollingTitle(entry.display.artist)
        .addOutcomeHandling(flow) { _ in }
    }
}
