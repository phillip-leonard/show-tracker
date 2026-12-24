import Core
import DesignSystem
import SwiftUI

// Community (Stage 4, 4-11), as the web's /community
// (components/CommunityStatsView.jsx): top show-goers, top raters, top
// rated songs and top venues from `communityStats/global`, then the totals.
// The user count shows only from 1,000 users (`UserCount.shouldShow`); below
// that it isn't there at all. Guests can look; their "Add" asks them to make
// an account, as on the web.

/// `/community`, from Stats.
struct CommunityScreen: View {
    @Environment(SessionStore.self) private var session
    @Environment(FriendsStore.self) private var friends
    @State private var stats: CommunityStats? = CommunityService.last
    @State private var loaded = CommunityService.last != nil
    @State private var missing = false
    @State private var problem: String?
    @State private var person: PersonRef?
    @State private var upgrading = false
    @State private var notice: String?

    private var isGuest: Bool { session.user?.isAnonymous == true }
    private var me: String? { session.user?.uid }

    var body: some View {
        content
            .navigationTitle("Community")
            .navigationBarTitleDisplayMode(.inline)
            .task { await load() }
            .refreshable { await load() }
            .sheet(item: $person) { PersonSheet(person: $0) }
            .sheet(isPresented: $upgrading) { GuestUpgradeView() }
            .notice($notice)
    }

    @ViewBuilder private var content: some View {
        if let stats {
            boards(stats)
        } else if !loaded {
            LoadingState("Loading community stats")
                .frame(maxHeight: .infinity)
        } else if missing {
            EmptyState("No boards yet", systemImage: "person.3",
                       message: "The community boards are rebuilt every six hours. Check back soon.")
        } else {
            ContentUnavailableView {
                Label(Connectivity.shared.isOnline ? "Couldn't load the community" : "You're offline",
                      systemImage: Connectivity.shared.isOnline ? "exclamationmark.triangle" : "wifi.slash")
            } description: {
                Text(problem ?? "Try again in a moment.")
            } actions: {
                Button("Try again") { Task { await load() } }
                    .buttonStyle(.brandSecondary)
            }
        }
    }

    private func load() async {
        do {
            let fresh = try await CommunityService.load()
            stats = fresh ?? stats
            missing = fresh == nil && stats == nil
            problem = nil
        } catch {
            problem = "The community boards didn't load. Pull to try again."
        }
        loaded = true
    }

    // MARK: The boards

    private func boards(_ stats: CommunityStats) -> some View {
        let blocked = Set(friends.blockedUids)
        let friendUids = Set(friends.friends.map(\.friendUid))
        return List {
            Section {
                people(Community.showGoers(stats, blocked: blocked), friends: friendUids, one: "show", many: "shows")
            } header: {
                header("Top show-goers")
            }
            .brandRow()

            Section {
                people(Community.raters(stats, blocked: blocked), friends: friendUids, one: "rating", many: "ratings")
            } header: {
                header("Top raters")
            }
            .brandRow()

            Section {
                let songs = Community.songs(stats)
                if songs.isEmpty {
                    empty("Not enough ratings yet", systemImage: "star",
                          message: "Songs need at least 2 ratings to appear.")
                }
                ForEach(songs.indices, id: \.self) { i in
                    let song = songs[i]
                    let ratings = Community.count(song.ratingCount, "rating", "ratings")
                    BrandRow(song.songName,
                             subtitle: (song.artists.isEmpty ? [ratings] : [song.artists.joined(separator: ", "), ratings])
                                 .joined(separator: " · "),
                             rank: i + 1, value: RatingFormat.text(song.avgRating),
                             spokenValue: "\(RatingFormat.spoken(song.avgRating)), \(ratings)")
                }
            } header: {
                header("Top-rated songs")
            }
            .brandRow()

            Section {
                let venues = Community.venues(stats)
                if venues.isEmpty { empty("No venues on the board yet", systemImage: "building.2") }
                ForEach(venues.indices, id: \.self) { i in
                    let venue = venues[i]
                    BrandRow(venue.venueName, subtitle: Community.count(venue.artistCount, "artist", "artists"),
                             rank: i + 1, value: Community.count(venue.showCount, "show", "shows"))
                }
            } header: {
                header("Top venues")
            }
            .brandRow()

            Section {
                // The user total is in this list only from 1,000 users
                // (`UserCount.shouldShow`, Community.totals).
                StatGrid(Community.totals(stats).map { StatTile.Model(value: $0.value.formatted(), label: $0.label) })
                    .listRowInsets(EdgeInsets())
                    .listRowBackground(Color.clear)
            } header: {
                header("Everyone on MySetlists")
            } footer: {
                SectionFooter {
                    if let updated = Community.updatedLabel(stats.updatedAt) {
                        Text("\(updated). Your own numbers update as you log shows.")
                    }
                }
            }
            .brandRow()
        }
        .brandScreen()
    }

    @ViewBuilder
    private func people(_ entries: [CommunityStats.LeaderboardEntry], friends friendUids: Set<String>,
                        one: String, many: String) -> some View {
        if entries.isEmpty {
            empty("No one on the board yet", systemImage: "person.3", message: "Log your shows to be the first.")
        }
        ForEach(entries.indices, id: \.self) { i in
            let entry = entries[i]
            let name = entry.firstName ?? "Someone"
            HStack(spacing: Space.x3) {
                BoardRank(rank: i + 1)
                PersonAvatar(name: name, photoURL: entry.photoURL, size: 32)
                // A name opens their card, with Report and Block (Guideline
                // 1.2), as on comments and photos. Plain text for guests and
                // for your own name.
                if !isGuest, entry.userId != me {
                    Button { person = PersonRef(uid: entry.userId, name: name) } label: {
                        Text(name)
                            .font(.jakarta(size: 15, weight: .medium, relativeTo: .body))
                            .foregroundStyle(Color.textPrimary)
                            .lineLimit(1)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityHint("Shows their profile")
                } else {
                    Text(entry.userId == me ? "\(name) (you)" : name)
                        .font(.jakarta(size: 15, weight: .medium, relativeTo: .body))
                        .foregroundStyle(Color.textPrimary)
                        .lineLimit(1)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                if Community.offersAdd(entry.userId, me: me, friends: friendUids) {
                    addButton(entry, name: name)
                }
                Tag(Community.count(entry.count, one, many), style: .tint)
            }
        }
    }

    @ViewBuilder
    private func addButton(_ entry: CommunityStats.LeaderboardEntry, name: String) -> some View {
        if !isGuest, friends.hasSentRequest(to: entry.userId) {
            Text("Sent")
                .font(.jakarta(size: 12, weight: .medium, relativeTo: .caption))
                .foregroundStyle(Color.textSecondary)
        } else {
            Button {
                if isGuest {
                    upgrading = true
                } else {
                    Task { notice = await friends.sendRequest(to: entry.userId, name: name) }
                }
            } label: {
                Label("Add", systemImage: "person.badge.plus")
                    .font(.jakarta(size: 12, weight: .semibold, relativeTo: .caption))
            }
            .buttonStyle(.brandSecondary)
            .disabled(friends.busy.contains(entry.userId))
            .accessibilityLabel("Add \(name) as a friend")
        }
    }

    private func header(_ title: String) -> some View {
        SectionHeader(title)
    }

    /// A board with no one on it yet.
    private func empty(_ title: String, systemImage: String, message: String? = nil) -> some View {
        EmptyState(title, systemImage: systemImage, message: message)
    }
}

/// The place on a board, as `BrandRow` draws a rank: amber for #1.
private struct BoardRank: View {
    let rank: Int

    var body: some View {
        Text("\(rank)")
            .font(.number(.subheadline, weight: .bold))
            .foregroundStyle(rank == 1 ? Color.amber : Color.textMuted)
            .frame(minWidth: 22, alignment: .leading)
            .accessibilityLabel("Number \(rank)")
    }
}
