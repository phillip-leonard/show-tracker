import Core
import DesignSystem
import SwiftUI

// Upcoming shows at the venues on your bucket list (4.2.20), by any band, on
// Shows → Upcoming and on each listed venue's page. All of them are in Tour
// dates → Venues (`TourDatesScreen`).

enum VenueDatesCopy {
    /// Said wherever these shows are listed.
    static let source = "Checked once a day with Ticketmaster. Shows sold elsewhere can be missing."
}

/// Shows → Upcoming, under your own shows: the next five and "See all". None
/// of them count as yours. Nothing while loading: your own shows come first.
struct AtYourVenuesSection: View {
    @Environment(SessionStore.self) private var session
    @Environment(AppRouter.self) private var router
    let flow: TourDateFlow
    /// Goes up by one on pull to refresh.
    let refreshes: Int
    @State private var answer: VenueDatesAnswer?
    @State private var failed = false
    @State private var refreshed = 0
    private static let first = 5

    private var follows: [FollowedBand] { session.profile?.favoriteArtists ?? [] }

    var body: some View {
        Section {
            if let answer {
                let rows = answer.next(Self.first)
                if answer.venues.isEmpty {
                    line("Add venues to your bucket list to see every concert coming up there.", action: "Add venues") { router.push(.bucketListVenues) }
                } else if rows.isEmpty {
                    line(answer.emptyReason)
                } else {
                    ForEach(rows) { row in
                        TourDateRow(picked: PickedTourDate(band: row.band, date: row.date), followNote: row.followNote(follows), flow: flow)
                            .homeBackgroundRow(Color.surface)
                    }
                }
            } else if failed {
                line("Shows at your venues couldn't load.", action: "Try again") { failed = false; Task { await load() } }
            } else {
                // A row for `task` to hang on: an empty section has none.
                Color.clear.frame(height: 1)
                    .listRowBackground(Color.clear)
                    .listRowSeparator(.hidden)
                    .accessibilityHidden(true)
            }
        } header: {
            if answer != nil || failed { header }
        } footer: {
            SectionFooter {
                if let answer, !answer.next(1).isEmpty { Text(VenueDatesCopy.source).foregroundStyle(Color.textMuted) }
            }
        }
        .task(id: "\(session.user?.uid ?? "")|\(VenueDatesService.shared.revision)|\(refreshes)") { await load() }
    }

    private var header: some View {
        let some = answer?.venues.isEmpty == false
        return SectionHeader("At your venues", actionTitle: some ? "See all" : nil, action: some ? { router.push(.venueDates) } : nil)
            .listRowInsets(EdgeInsets(top: Space.x2, leading: Space.x4, bottom: Space.x1, trailing: Space.x4))
    }

    private func line(_ text: String, action: String? = nil, perform: @escaping () -> Void = {}) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(text)
                .font(.jakarta(size: 14, relativeTo: .subheadline))
                .foregroundStyle(Color.textSecondary)
            if let action { Button(action, action: perform).buttonStyle(.brandTertiary) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .listRowInsets(EdgeInsets(top: 0, leading: Space.x4, bottom: 0, trailing: Space.x4))
        .listRowBackground(Color.clear)
        .listRowSeparator(.hidden)
    }

    private func load() async {
        guard let uid = session.user?.uid else { return }
        let fresh = refreshes != refreshed
        refreshed = refreshes
        do {
            answer = try await VenueDatesService.shared.load(uid: uid, api: session.api, fresh: fresh)
            failed = false
        } catch {
            if !error.isCancellation { failed = answer == nil }
        }
    }
}

/// A venue's page: "Upcoming shows here" when it's on your bucket list (being
/// listed is what gets it checked), else a line saying that adding it does.
struct VenueUpcomingSection: View {
    @Environment(SessionStore.self) private var session
    let key: String
    let name: String
    let listed: Bool
    /// The page's reload count: pull to refresh and "Try again".
    let attempt: Int
    @State private var venue: VenueDates?
    @State private var failed = false
    @State private var showAll = false
    @State private var flow = TourDateFlow()
    @State private var loadedAttempt = 0
    private static let first = 5

    private var follows: [FollowedBand] { session.profile?.favoriteArtists ?? [] }

    var body: some View {
        VStack(alignment: .leading, spacing: Space.x2) {
            if !listed {
                SectionHeader("Upcoming shows here")
                note("Add \(name) to your bucket list to see its upcoming shows, by any band.")
            } else if let venue {
                let rows = venue.rows
                SectionHeader("Upcoming shows here", count: rows.isEmpty ? nil : "\(rows.count)")
                if rows.isEmpty {
                    note("\(venue.emptyReason).")
                } else {
                    let shown = showAll ? rows : Array(rows.prefix(Self.first))
                    VStack(spacing: 0) {
                        ForEach(shown) { row in
                            TourDateRow(picked: PickedTourDate(band: row.band, date: row.date), namesVenue: false,
                                        followNote: row.followNote(follows), flow: flow)
                                .padding(.vertical, Space.x2)
                            if row.id != shown.last?.id { Divider() }
                        }
                    }
                    .padding(.horizontal, Space.x4)
                    .background(Color.surface, in: RoundedRectangle.brand(Radius.card))
                    if rows.count > shown.count {
                        Button("Show all \(rows.count)") { showAll = true }.buttonStyle(.brandTertiary)
                    }
                    note(venue.partialNote ?? VenueDatesCopy.source, small: true)
                }
            } else if failed {
                SectionHeader("Upcoming shows here")
                note("Its upcoming shows couldn't load. Pull down to try again.")
            }
        }
        .tourDateList(flow)
        .task(id: "\(listed)|\(VenueDatesService.shared.revision)|\(attempt)") { await load() }
    }

    private func note(_ text: String, small: Bool = false) -> some View {
        Text(text)
            .font(.jakarta(size: small ? 12 : 14, relativeTo: small ? .caption : .subheadline))
            .foregroundStyle(small ? Color.textMuted : Color.textSecondary)
            .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func load() async {
        guard listed, let uid = session.user?.uid else { venue = nil; return }
        let fresh = attempt != loadedAttempt
        loadedAttempt = attempt
        do {
            let answer = try await VenueDatesService.shared.load(uid: uid, api: session.api, fresh: fresh)
            // Added a moment ago, on another device: the answer may not have it yet.
            venue = answer.venue(key) ?? VenueDates(key: key, name: name, status: "pending")
            failed = false
        } catch {
            if !error.isCancellation { failed = venue == nil }
        }
    }
}
