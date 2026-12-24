import Core
import DesignSystem
import SwiftUI

/// The Stats tab (Stage 2; by period since Stage 4, 4-8): the server's
/// `userStats/{uid}` for all time or one year (`years`, F-15): totals, the
/// average show rating, the year against the year before (4.2; it replaced
/// Shows by year and Shows by month), and the top 10 bands, songs and
/// venues, with rank as "#N" (C-5). The full
/// lists and top-rated shows, which the server doesn't store, come from the
/// shows on this phone with the server's keys (`StatsLists`).
struct StatsHome: View {
    @Environment(ShowsStore.self) private var store
    @Environment(SessionStore.self) private var session
    @Environment(AppRouter.self) private var router
    @State private var upgrading = false
    @State private var adding = false
    @State private var period: StatsPeriod = .allTime

    private var isGuest: Bool { session.user?.isAnonymous == true }
    private var hasShows: Bool { !store.shows.isEmpty || !store.waitingShows.isEmpty }

    var body: some View {
        content
            .navigationTitle("Stats")
            .brandNavLogo()
            .sheet(isPresented: $upgrading) { GuestUpgradeView() }
            .sheet(isPresented: $adding) { AddShowSheet() }
    }

    @ViewBuilder private var content: some View {
        if let stats = store.stats, stats.showCount > 0 || hasShows {
            list(stats)
        } else if !store.showsLoaded || !store.statsLoaded {
            LoadingState("Loading your stats")
        } else if !hasShows {
            ContentUnavailableView {
                Label("No stats yet", systemImage: "chart.bar")
            } description: {
                Text("Add the shows you've been to, and your bands, songs and venues add up here.")
            } actions: {
                Button { adding = true } label: { Label("Add a show", systemImage: "plus") }
                    .buttonStyle(.brandPrimary)
                NavigationLink("See the community", value: AppRoute.community)
                    .buttonStyle(.brandTertiary)
            }
        } else {
            // Shows, but no numbers yet: the server hasn't counted them (a
            // new account), or this phone has never been online with them.
            EmptyState(Connectivity.shared.isOnline ? "Counting your shows" : "You're offline",
                       systemImage: Connectivity.shared.isOnline ? "hourglass" : "wifi.slash",
                       message: Connectivity.shared.isOnline
                           ? "Your stats appear here in a moment."
                           : "Your stats load the next time you're online, and stay on this iPhone after that.")
        }
    }

    // MARK: The numbers

    /// A totals tile (3.2): the list behind the number, for the period.
    private func openTotal(_ key: String, year: String?) {
        switch TotalsGrid.Key(rawValue: key) {
        case .shows: router.openShowsList(year: year)
        case .years: router.openShowsList()
        case .bands: router.push(.statsList(.bands, year: year))
        case .venues: router.push(.statsList(.venues, year: year))
        case .songsHeard, .songTitles: router.push(year == nil ? .songs : .statsList(.songs, year: year))
        case .rating: router.push(.statsList(.topShows, year: year))
        case nil: break
        }
    }

    private var follows: [FollowedBand] { session.profile?.favoriteArtists ?? [] }

    /// The picked period, or all time when that year has gone (its shows deleted).
    private func current(_ stats: UserStats) -> StatsPeriod {
        if let year = period.year, stats.years[year] == nil { return .allTime }
        return period
    }

    private func list(_ stats: UserStats) -> some View {
        let period = current(stats)
        let numbers = stats.numbers(for: period) ?? stats.numbers(for: .allTime)!
        let periodShows = StatsLists.shows(store.shows, in: period)
        let year = period.year
        return List {
            if !stats.pickerYears.isEmpty {
                Section {
                    PeriodPicker(years: stats.pickerYears, period: self.$period)
                }
                .listRowInsets(EdgeInsets())
                .listRowBackground(Color.clear)
            }

            // Year in Review first, under the year chips (Part 6, SF11).
            yearInReviewCard(year: year)

            Section {
                TotalsGrid(numbers: numbers, yearsActive: year == nil ? stats.yearsActive : nil, year: year) { openTotal($0, year: year) }
                    .listRowInsets(EdgeInsets())
                    .listRowBackground(Color.clear)
            } header: {
                SectionHeader(year.map { "Your \($0)" } ?? "All time")
            } footer: {
                SectionFooter {
                    statusNote(stats, numbers: numbers, period: period)
                }
            }

            if year == nil {
                Section {
                    NavigationLink(value: AppRoute.showMap) {
                        BrandRow("Your show map", subtitle: stats.places.map { $0.counts.cities == 1 ? "1 city" : "\($0.counts.cities) cities" },
                                 systemImage: "map")
                    }
                }
                .brandRow()
                rankSection(stats)
            }

            // This year against last year, or the picked year against the
            // year before (4.2, option B).
            if let comparison = YearComparison.make(stats, period: period, today: ShowDate.today()) {
                Section {
                    YearComparisonCard(comparison: comparison)
                        .listRowInsets(EdgeInsets())
                        .listRowBackground(Color.clear)
                } header: {
                    SectionHeader(comparison.title)
                } footer: {
                    SectionFooter {
                        Text(comparison.isThisYear ? "So far this year, against all of last year." : "\(comparison.year) against \(comparison.previous).")
                    }
                }
            }

            topSection("Top bands", numbers.topBands.map { TopEntry(filter: ShowsFilter(kind: .band, title: $0.name), detail: nil, count: $0.count) },
                       all: numbers.bandCount > numbers.topBands.count ? (AppRoute.statsList(.bands, year: year), "All \(numbers.bandCount.formatted()) bands") : nil)
            // Every song (Stage 4, 4-4), from the shows on this phone.
            let songList: (AppRoute, String)? = !numbers.topSongs.isEmpty || periodShows.contains(where: { !$0.setlist.isEmpty })
                ? (year == nil ? AppRoute.songs : AppRoute.statsList(.songs, year: year), year.map { "All your songs in \($0)" } ?? "All your songs")
                : nil
            topSection("Top songs", numbers.topSongs.map {
                // A song opens your history with it, as it does everywhere
                // else (the song page); one with no band, the shows list.
                TopEntry(filter: ShowsFilter(kind: .song, title: $0.name, artist: $0.artist), detail: $0.artist.isEmpty ? nil : $0.artist, count: $0.count,
                         route: $0.artist.isEmpty ? nil : .song(artist: SongIndex.artistSlug($0.artist), song: SongIndex.songSlug($0.name)))
            }, all: songList)
            topSection("Top venues", numbers.topVenues.map { TopEntry(filter: ShowsFilter(kind: .venue, title: $0.name), detail: nil, count: $0.count) },
                       all: numbers.venueCount > numbers.topVenues.count ? (AppRoute.statsList(.venues, year: year), "All \(numbers.venueCount.formatted()) venues") : nil)
            // The Songs I've heard tool for the archive bands you've seen (F-11, 6-9).
            if year == nil, !HeardTool.bandsFor(store.shows).isEmpty {
                Section { HeardToolCard() }.listRowBackground(Color.brandSubtle)
            }

            moreSection(periodShows, year: year)
        }
        .refreshable { await store.refresh() }
    }

    /// The year's review: the web's recap card for 2026 in its window, or
    /// the native Year in Review (6-10) for the year picked.
    @ViewBuilder private func yearInReviewCard(year: String?) -> some View {
        if year == nil, RecapWindow.shown(isAccount: !isGuest) {
            Section {
                Button { router.show(RecapWindow.url) } label: {
                    reviewLabel("Your \(String(RecapWindow.year)) in review", detail: "Opens on mysetlists.net. Sign in there the first time.")
                }
                .buttonStyle(.plain)
            }
            .listRowBackground(Color.brandSubtle)
        } else if let picked = year.flatMap(Int.init), !isGuest, YearReview.isNative(year: picked) {
            Section {
                NavigationLink(value: AppRoute.yearInReview(user: "", year: String(picked))) {
                    reviewLabel("Your \(String(picked)) in review", detail: "Top bands and songs, rare ones, your show buddy and a card to share")
                }
            }
            .listRowBackground(Color.brandSubtle)
        }
    }

    private func reviewLabel(_ title: String, detail: String) -> some View {
        PromoLabel(title, detail: detail)
    }

    /// Top-rated shows (the web's "Top Shows"), runs (all time) and the
    /// community: where Stats goes next.
    @ViewBuilder private func moreSection(_ shows: [Show], year: String?) -> some View {
        let topRated = StatsLists.topRated(shows).count
        Section {
            if topRated > 0 {
                NavigationLink(value: AppRoute.statsList(.topShows, year: year)) {
                    BrandRow("Top-rated shows", systemImage: "star", count: topRated)
                }
            }
            if year == nil, !store.runs.isEmpty {
                NavigationLink(value: AppRoute.runs) {
                    BrandRow("Your runs", systemImage: "calendar.day.timeline.left", count: store.runs.count)
                }
            }
            if year == nil {
                LibraryRow(item: .community)
            }
        } header: {
            SectionHeader("More")
        } footer: {
            SectionFooter {
                if year == nil, !store.runs.isEmpty {
                    Text("A run is two or more nights of one band at one venue.")
                }
            }
        }
        .brandRow()
    }

    @ViewBuilder private func rankSection(_ stats: UserStats) -> some View {
        if isGuest {
            Section {
                Notice(title: "Create an account to see your rank",
                       text: "Your stats stay as they are. An account also lets you add friends and scan tickets.",
                       symbol: "trophy", tint: .brand,
                       action: ("Create your account", { upgrading = true }))
            }
            .brandRow()
        } else if stats.ranked, let rank = stats.rank {
            // "#N" only: never how many people are ranked (C-5, the
            // 1,000-user rule).
            // The rank opens Community, where the leaderboard is (4.0.86).
            Section {
                NavigationLink(value: AppRoute.community) {
                    BrandRow("Rank by shows", systemImage: "trophy", value: "#\(rank)",
                             spokenValue: "number \(rank)")
                }
                .accessibilityHint("Opens Community")
            }
            .brandRow()
        }
    }

    @ViewBuilder private func topSection(_ title: String, _ entries: [TopEntry], all: (AppRoute, String)?) -> some View {
        if !entries.isEmpty {
            let most = entries.map(\.count).max() ?? 1
            Section {
                ForEach(Array(entries.enumerated()), id: \.offset) { index, entry in
                    let isBand = entry.filter.kind == .band
                    NavigationLink(value: entry.route ?? AppRoute.myShows(entry.filter)) {
                        TopRow(place: index + 1, entry: entry, most: most,
                               following: isBand && BandFollows.isFollowing(entry.filter.title, in: follows))
                    }
                    // Long-press a band (3.4): follow or unfollow, its page.
                    .contextMenu {
                        if isBand { BandQuickActionsMenu(band: entry.filter.title) }
                    }
                }
                if let all {
                    NavigationLink(value: all.0) {
                        Text(all.1)
                            .font(.jakarta(size: 15, weight: .semibold, relativeTo: .body))
                            .foregroundStyle(Color.brand)
                    }
                }
            } header: {
                SectionHeader(title)
            }
            .brandRow()
        }
    }

    /// Why the numbers might not match the list yet.
    @ViewBuilder private func statusNote(_ stats: UserStats, numbers: PeriodStats, period: StatsPeriod) -> some View {
        if store.statsFromCache && !Connectivity.shared.isOnline {
            Text("Offline: these are the numbers saved on this iPhone.")
        } else if stats.showCount != store.shows.count || !store.waitingShows.isEmpty
                    || numbers.showCount != StatsLists.shows(store.shows, in: period).count {
            Text("Updating: recent changes are still being counted.")
        } else if period == .allTime, stats.years.isEmpty, stats.showCount > 0 {
            // A document from before the per-year block: years appear at the next recompute.
            Text("Your years appear here once your stats next update.")
        }
    }
}

struct TopEntry: Hashable {
    let filter: ShowsFilter
    let detail: String?
    let count: Int
    /// Where the row goes instead of the filtered shows list (a song's page).
    var route: AppRoute? = nil
}

/// Shows, bands, venues, songs heard, song titles, (all time) years and
/// the average show rating, as the server counts them for the period. A
/// tile with nothing to count is left out, never shown as 0. Each tile
/// opens the list behind it (3.2, `StatsHome.openTotal`).
struct TotalsGrid: View {
    enum Key: String { case shows, bands, venues, songsHeard, songTitles, years, rating }

    let numbers: PeriodStats
    /// All time only: a year is one year.
    let yearsActive: Int?
    /// The period's year, for the hints.
    var year: String? = nil
    var open: ((String) -> Void)? = nil

    private func hint(_ what: String) -> String {
        year.map { "Opens your \(what) from \($0)" } ?? "Opens your \(what)"
    }

    var tiles: [StatTile.Model?] {
        var average: StatTile.Model?
        if let rating = NumberText.rating(numbers.avgShowRating), numbers.ratedShowCount > 0 {
            average = StatTile.Model(value: "★ \(rating)", label: "avg rating", accent: true,
                                     spoken: "Average show rating \(rating) out of 10, from \(numbers.ratedShowCount) rated show\(numbers.ratedShowCount == 1 ? "" : "s")",
                                     key: Key.rating.rawValue, hint: hint("top-rated shows"))
        }
        return [
            .count(numbers.showCount, one: "show", many: "shows", key: Key.shows.rawValue, hint: hint("shows")),
            .count(numbers.bandCount, one: "band", many: "bands", key: Key.bands.rawValue, hint: hint("bands")),
            .count(numbers.venueCount, one: "venue", many: "venues", key: Key.venues.rawValue, hint: hint("venues")),
            .count(numbers.songCount, one: "song heard", many: "songs heard", key: Key.songsHeard.rawValue, hint: hint("songs")),
            // Song titles, whatever the band (lib/stats): "Arcadia" by two
            // bands is one. The song list has a row per band, so it shows
            // no total of its own (Stage 4, 4-4).
            .count(numbers.uniqueSongCount, one: "song title", many: "song titles", key: Key.songTitles.rawValue, hint: hint("songs")),
            yearsActive.flatMap { .count($0, one: "year", many: "years", key: Key.years.rawValue, hint: "Opens your shows by year") },
            average,
        ]
    }

    var body: some View {
        StatGrid(tiles, action: open)
            .padding(.vertical, Space.x1)
    }
}

/// "All time" and each year with shows, newest first, as chips in one
/// scrolling row. The picked chip scrolls into view.
struct PeriodPicker: View {
    let years: [String]
    @Binding var period: StatsPeriod

    var body: some View {
        ScrollViewReader { reader in
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: Space.x2) {
                    chip(.allTime)
                    ForEach(years, id: \.self) { chip(.year($0)) }
                }
                .padding(.horizontal, Space.x4)
                .padding(.vertical, Space.x2)
            }
            .onChange(of: period, initial: true) {
                withAnimation { reader.scrollTo(period.label, anchor: .center) }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel("Period")
    }

    private func chip(_ value: StatsPeriod) -> some View {
        Chip(value.label, state: value == period ? .selected : .unselected) { period = value }
            .id(value.label)
    }
}

/// A top band, song or venue: its place, name, a bar against the top
/// entry and the count (`BrandRow`).
struct TopRow: View {
    let place: Int
    let entry: TopEntry
    /// The list's highest count, for the bar's length.
    let most: Int
    /// A band you follow: a bell on the row.
    var following = false

    var body: some View {
        HStack(spacing: Space.x2) {
            let (title, subtitle) = Self.lines(entry)
            BrandRow(title, subtitle: subtitle, rank: place,
                     value: "×\(entry.count.formatted())",
                     bar: Double(entry.count) / Double(max(most, 1)),
                     titleColor: entry.filter.kind == .band ? .amber : .textPrimary)
            if following { FollowingMark() }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel([entry.filter.title, following ? "following" : nil, entry.detail, entry.count == 1 ? "1 show" : "\(entry.count) shows"]
            .compactMap { $0 }.joined(separator: ", "))
    }

    /// A venue's name on the first line and its city under it, so a long
    /// "Red Rocks Amphitheatre, Morrison, CO" isn't cut off; anything else
    /// as it is.
    static func lines(_ entry: TopEntry) -> (String, String?) {
        guard entry.filter.kind == .venue, entry.detail == nil,
              let comma = entry.filter.title.firstIndex(of: ",") else { return (entry.filter.title, entry.detail) }
        let name = String(entry.filter.title[..<comma])
        let city = entry.filter.title[entry.filter.title.index(after: comma)...].trimmingCharacters(in: .whitespaces)
        return (name, city.isEmpty ? nil : city)
    }
}

/// Your shows for one band, song or venue, newest first, from the shows
/// already on this phone. Full band, song and venue pages are Stage 4.
struct MyShowsList: View {
    @Environment(ShowsStore.self) private var store
    let filter: ShowsFilter

    /// Your shows of a band, at a venue or with a song, arriving from Stats,
    /// Year in Review, a band or venue page, or a web link (`/shows/?artist=`):
    /// matched by the same keys Stats counts with, so the numbers agree. The
    /// way back is the navigation bar's.
    var body: some View {
        let shows = filter.shows(in: store.shows)
        let today = ShowDate.today()
        let newForYou = store.newForYou
        List {
            Section {
                VStack(alignment: .leading, spacing: Space.x1) {
                    Text(filter.heading)
                        .font(.jakarta(size: 22, weight: .bold, relativeTo: .title2))
                        .foregroundStyle(Color.textPrimary)
                        .accessibilityAddTraits(.isHeader)
                    if let artist = filter.artist, !artist.isEmpty {
                        Text(artist)
                            .font(.jakarta(size: 14, relativeTo: .subheadline))
                            .foregroundStyle(Color.textSecondary)
                    }
                    if !shows.isEmpty {
                        Text(shows.count == 1 ? "1 show" : "\(shows.count) shows")
                            .font(.number(.footnote, weight: .medium))
                            .foregroundStyle(Color.textSecondary)
                    }
                }
                .padding(.vertical, Space.x1)
            }
            .listRowBackground(Color.clear)
            .listRowSeparator(.hidden)
            if filter.kind == .band, !filter.title.isEmpty {
                // The band's page (Stage 4, 4-5): the web's "Band stats" link.
                Section {
                    NavigationLink(value: AppRoute.band(slug: BandDirectory.slug(forArtist: filter.title))) {
                        BrandRow("\(filter.title)'s page", systemImage: "guitars")
                    }
                }
                .brandRow()
            }
            Section {
                ForEach(shows) { show in
                    ShowCardRow(show: show, newForYou: newForYou[show.id], today: today)
                }
            }
        }
        .overlay {
            if shows.isEmpty {
                EmptyState("No shows here yet", systemImage: "music.note.list",
                           message: "This list fills in once your shows have loaded.")
            }
        }
        .navigationTitle(filter.year.map { "\(filter.title) · \(String($0))" } ?? filter.title)
        .navigationBarTitleDisplayMode(.inline)
    }
}
