import Core
import DesignSystem
import SwiftUI

/// One of the period's full lists (Stage 4, 4-8): every band or venue with
/// its shows, average show rating and a detail, or the ten best-rated
/// shows. Built from the shows on this phone with the server's keys
/// (`StatsLists`), so a row here is the band or venue the headline counts
/// count. Songs are the song list for the year (`SongListView`).
struct StatsListScreen: View {
    let kind: StatsLists.Kind
    let year: String?

    var body: some View {
        if kind == .songs {
            SongListView(year: year)
                .navigationBarTitleDisplayMode(.inline)
        } else {
            StatsRowsList(kind: kind, year: year)
        }
    }
}

private struct StatsRowsList: View {
    @Environment(ShowsStore.self) private var store
    @Environment(SessionStore.self) private var session
    let kind: StatsLists.Kind
    let year: String?
    @State private var query = ""

    var body: some View {
        let shows = StatsLists.shows(store.shows, in: year.map(StatsPeriod.year) ?? .allTime)
        List {
            if kind == .topShows {
                let today = ShowDate.today()
                Section {
                    ForEach(Array(StatsLists.topRated(shows).enumerated()), id: \.element.id) { i, show in
                        NavigationLink(value: AppRoute.show(id: show.id)) {
                            HStack(spacing: Space.x3) {
                                Text("\(i + 1)")
                                    .font(.number(.footnote, weight: .semibold))
                                    .foregroundStyle(Color.textMuted)
                                    .frame(minWidth: 20, alignment: .trailing)
                                ShowRow(show: show, today: today)
                            }
                        }
                    }
                } footer: {
                    SectionFooter {
                        Text("Your best-rated shows, then the newest.")
                    }
                }
                .brandRow()
            } else {
                let all = kind == .bands ? StatsLists.bands(shows) : StatsLists.venues(shows)
                let rows = filtered(all)
                Section {
                    let follows = session.profile?.favoriteArtists ?? []
                    ForEach(Array(rows.enumerated()), id: \.element.id) { i, row in
                        NavigationLink(value: AppRoute.myShows(row.filter)) {
                            StatsListRow(place: i + 1, row: row,
                                         following: kind == .bands && BandFollows.isFollowing(row.name, in: follows))
                        }
                        // Long-press a band (3.4): follow or unfollow, its page.
                        .contextMenu {
                            if kind == .bands { BandQuickActionsMenu(band: row.name) }
                        }
                    }
                } footer: {
                    SectionFooter {
                        if query.isEmpty {
                            Text("\(all.count.formatted()) \(kind == .bands ? (all.count == 1 ? "band" : "bands") : (all.count == 1 ? "venue" : "venues")), from the shows on this iPhone.")
                        }
                    }
                }
                .brandRow()
            }
        }
        .overlay { emptyState(shows) }
        .modifier(SearchIf(enabled: kind != .topShows, query: $query, prompt: kind == .bands ? "Bands" : "Venues or cities"))
        .navigationTitle(year.map { "\(kind.title) · \($0)" } ?? kind.title)
        .navigationBarTitleDisplayMode(.inline)
    }

    private func filtered(_ rows: [StatsLists.Row]) -> [StatsLists.Row] {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else { return rows }
        return rows.filter { $0.name.range(of: q, options: [.caseInsensitive, .diacriticInsensitive]) != nil }
    }

    @ViewBuilder private func emptyState(_ shows: [Show]) -> some View {
        if !store.showsLoaded {
            LoadingState("Loading your shows")
        } else if kind == .topShows, StatsLists.topRated(shows).isEmpty {
            EmptyState("No rated shows yet", systemImage: "star",
                       message: "Rate a show out of 10 on its page, and your best ones land here.")
        } else if kind != .topShows, shows.isEmpty {
            EmptyState("No shows here yet", systemImage: "music.note.list",
                       message: year.map { "You haven't logged a show in \($0)." } ?? "Add a show and it counts here.")
        } else if kind != .topShows, !query.isEmpty,
                  filtered(kind == .bands ? StatsLists.bands(shows) : StatsLists.venues(shows)).isEmpty {
            EmptyState.search(query)
        }
    }
}

/// Searchable only where there's something to search.
private struct SearchIf: ViewModifier {
    let enabled: Bool
    @Binding var query: String
    let prompt: String

    func body(content: Content) -> some View {
        if enabled {
            content.searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: prompt)
        } else {
            content
        }
    }
}

/// A band or venue: its place, name, detail and average rating, and its
/// shows (`BrandRow`).
struct StatsListRow: View {
    let place: Int
    let row: StatsLists.Row
    /// A band you follow: a bell on the row.
    var following = false

    private var rating: String? {
        row.averageRating.flatMap { Double($0) }.map { RatingFormat.text($0) }
    }

    var body: some View {
        let shows = row.count == 1 ? "1 show" : "\(row.count) shows"
        HStack(spacing: Space.x2) {
            BrandRow(row.name, subtitle: [row.detail, rating].compactMap { $0 }.joined(separator: " · "),
                     rank: place, value: "×\(row.count.formatted())", monoNumbers: true,
                     titleColor: row.filter.kind == .band ? .amber : .textPrimary)
            if following { FollowingMark() }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel([row.name, following ? "Following" : nil, row.detail, shows,
                             row.averageRating.map { "average rating \($0) out of 10" }]
            .compactMap { $0 }.joined(separator: ", "))
    }
}
