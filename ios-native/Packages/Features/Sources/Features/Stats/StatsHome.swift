import Charts
import Core
import DesignSystem
import SwiftUI

/// The Stats tab (Stage 2; by period since Stage 4, 4-8): the server's
/// `userStats/{uid}` for all time or one year (`years`, F-15): totals, the
/// average show rating, shows by month, and the top 10 bands, songs and
/// venues, with rank as "#N" (C-5) and shows by year for all time. The full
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
            .sheet(isPresented: $upgrading) { GuestUpgradeView() }
            .sheet(isPresented: $adding) { AddShowSheet() }
    }

    @ViewBuilder private var content: some View {
        if let stats = store.stats, stats.showCount > 0 || hasShows {
            list(stats)
        } else if !store.showsLoaded || !store.statsLoaded {
            ProgressView("Loading your stats")
        } else if !hasShows {
            ContentUnavailableView {
                Label("No stats yet", systemImage: "chart.bar")
            } description: {
                Text("Add the shows you've been to, and your bands, songs and venues add up here.")
            } actions: {
                Button { adding = true } label: { Label("Add a show", systemImage: "plus") }
                    .buttonStyle(.borderedProminent)
                    .tint(.brand)
                NavigationLink("See the community", value: AppRoute.community)
                    .tint(.brand)
            }
        } else {
            // Shows, but no numbers yet: the server hasn't counted them (a
            // new account), or this phone has never been online with them.
            ContentUnavailableView {
                Label(Connectivity.shared.isOnline ? "Counting your shows" : "You're offline",
                      systemImage: Connectivity.shared.isOnline ? "hourglass" : "wifi.slash")
            } description: {
                Text(Connectivity.shared.isOnline
                     ? "Your stats appear here in a moment."
                     : "Your stats load the next time you're online, and stay on this iPhone after that.")
            }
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
                SectionHeader(year.map { "Your \($0)" } ?? "All time").textCase(nil)
            } footer: {
                statusNote(stats, numbers: numbers, period: period)
            }

            if year == nil {
                rankSection(stats)
            }

            if !stats.showsByYear.isEmpty {
                Section {
                    ShowsByYearChart(byYear: stats.showsByYear, pickedYear: year.flatMap(Int.init)) { picked in
                        let y = String(picked)
                        if stats.years[y] != nil { self.period = .year(y) }
                    }
                    .padding(.vertical, Space.x2)
                } header: {
                    SectionHeader("Shows by year").textCase(nil)
                } footer: {
                    Text("Touch and drag to read a year. Tap a bar to see that year.")
                }
                .brandRow()
            }

            if numbers.showsByMonth.contains(where: { $0 > 0 }) {
                Section {
                    MonthHeatmap(counts: numbers.showsByMonth)
                        .padding(.vertical, Space.x2)
                } header: {
                    SectionHeader("Shows by month").textCase(nil)
                } footer: {
                    Text(year == nil ? "Every year added up." : "\(numbers.showCount.formatted()) show\(numbers.showCount == 1 ? "" : "s") in \(year!).")
                }
                .brandRow()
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
                Section { HeardToolCard() }.brandRow()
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
        HStack(spacing: Space.x3) {
            Image(systemName: "sparkles")
                .font(.system(size: 18, weight: .semibold))
                .foregroundStyle(Color.brand)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.jakarta(size: 16, weight: .bold, relativeTo: .body))
                    .foregroundStyle(Color.textPrimary)
                Text(detail)
                    .font(.jakarta(size: 13, relativeTo: .footnote))
                    .foregroundStyle(Color.textSecondary)
            }
            Spacer(minLength: 0)
        }
        .padding(.vertical, Space.x1)
        .contentShape(Rectangle())
    }

    /// Top-rated shows (the web's "Top Shows"), runs (all time) and the
    /// community: where Stats goes next.
    @ViewBuilder private func moreSection(_ shows: [Show], year: String?) -> some View {
        let topRated = StatsLists.topRated(shows).count
        Section {
            if topRated > 0 {
                NavigationLink(value: AppRoute.statsList(.topShows, year: year)) {
                    linkLabel("Top-rated shows", systemImage: "star", count: topRated)
                }
            }
            if year == nil, !store.runs.isEmpty {
                NavigationLink(value: AppRoute.runs) {
                    linkLabel("Your runs", systemImage: "calendar.day.timeline.left", count: store.runs.count)
                }
            }
            if year == nil {
                LibraryRow(item: .community)
            }
        } header: {
            SectionHeader("More").textCase(nil)
        } footer: {
            if year == nil, !store.runs.isEmpty {
                Text("A run is two or more nights of one band at one venue.")
            }
        }
        .brandRow()
    }

    private func linkLabel(_ title: String, systemImage: String, count: Int) -> some View {
        HStack(spacing: Space.x3) {
            Image(systemName: systemImage).foregroundStyle(Color.brand).frame(width: 24)
            Text(title)
                .font(.jakarta(size: 16, weight: .semibold, relativeTo: .body))
                .foregroundStyle(Color.textPrimary)
            Spacer(minLength: Space.x2)
            Text(count.formatted())
                .font(.mono(.footnote, weight: .medium))
                .foregroundStyle(Color.textSecondary)
        }
        .accessibilityElement(children: .combine)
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
                    LabeledContent {
                        Text("#\(rank)")
                            .font(.monoCount)
                            .foregroundStyle(Color.brand)
                    } label: {
                        Label("Rank by shows", systemImage: "trophy")
                            .font(.jakarta(size: 15, relativeTo: .body))
                            .foregroundStyle(Color.textPrimary)
                    }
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
                SectionHeader(title).textCase(nil)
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
            average = StatTile.Model(value: rating, label: "Avg rating", accent: true,
                                     spoken: "Average show rating \(rating) out of 10, from \(numbers.ratedShowCount) rated show\(numbers.ratedShowCount == 1 ? "" : "s")",
                                     key: Key.rating.rawValue, hint: hint("top-rated shows"))
        }
        return [
            .count(numbers.showCount, one: "Show", many: "Shows", key: Key.shows.rawValue, hint: hint("shows")),
            .count(numbers.bandCount, one: "Band", many: "Bands", key: Key.bands.rawValue, hint: hint("bands")),
            .count(numbers.venueCount, one: "Venue", many: "Venues", key: Key.venues.rawValue, hint: hint("venues")),
            .count(numbers.songCount, one: "Song heard", many: "Songs heard", key: Key.songsHeard.rawValue, hint: hint("songs")),
            // Song titles, whatever the band (lib/stats): "Arcadia" by two
            // bands is one. The song list has a row per band, so it shows
            // no total of its own (Stage 4, 4-4).
            .count(numbers.uniqueSongCount, one: "Song title", many: "Song titles", key: Key.songTitles.rawValue, hint: hint("songs")),
            yearsActive.flatMap { .count($0, one: "Year", many: "Years", key: Key.years.rawValue, hint: "Opens your shows by year") },
            average,
        ]
    }

    var body: some View {
        StatGrid(tiles, columns: 3, action: open)
            .padding(.vertical, Space.x1)
    }
}

/// "All time" and each year with shows, newest first, as chips in one
/// scrolling row. The picked chip scrolls into view, so tapping a bar in
/// the shows-by-year chart shows its chip.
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
        let picked = value == period
        return Button { period = value } label: {
            Text(value.label)
                .font(.jakarta(size: 14, weight: picked ? .bold : .medium, relativeTo: .subheadline))
                .monospacedDigit()
                .foregroundStyle(picked ? Color.bgBase : Color.textPrimary)
                .padding(.horizontal, Space.x3)
                .frame(minHeight: TouchTarget.minimum)
                .background(picked ? Color.brand : Color.surface, in: Capsule())
                .overlay(Capsule().stroke(picked ? Color.clear : Color.borderSubtle))
                .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .id(value.label)
        .accessibilityAddTraits(picked ? .isSelected : [])
    }
}

/// `showsByYear` as bars, every year from the first, zeros included. Labels
/// every five years plus the first and last (`StatsYears.labeledYears`).
/// A fixed readout above the chart says "2024 · 12 shows" for the year
/// under your finger, else the picked year, else the busiest; it never sits
/// among the bars, where a taller neighbor hid it. A tap picks that year.
/// The current year is mint, and the busiest year carries its count.
struct ShowsByYearChart: View {
    let byYear: [String: Int]
    /// The year the picker shows, drawn at full strength while others fade.
    let pickedYear: Int?
    let pick: (Int) -> Void
    @State private var scrubbed: String?
    @State private var plot: CGRect = .zero

    private var currentYear: Int { Int(ShowDate.year(ShowDate.today())) ?? Calendar.current.component(.year, from: Date()) }

    var body: some View {
        let bars = StatsYears.timeline(byYear, currentYear: currentYear)
        let peak = StatsYears.peak(bars)
        let scrubbedBar = scrubbed.flatMap { y in bars.first { String($0.year) == y } }
        let pickedBar = pickedYear.flatMap { y in bars.first { $0.year == y } }
        VStack(alignment: .leading, spacing: Space.x2) {
            readout(scrubbed: scrubbedBar, picked: pickedBar, peak: peak)
            chart(bars, peak: peak, highlighted: scrubbedBar?.year ?? pickedYear, scrubbing: scrubbedBar != nil)
        }
    }

    /// One line, always the same height: the year under your finger, the
    /// picked year, or the busiest year.
    private func readout(scrubbed: StatsYears.Bar?, picked: StatsYears.Bar?, peak: StatsYears.Bar?) -> some View {
        let text: String
        let strong: Bool
        if let scrubbed {
            text = StatsYears.caption(scrubbed)
            strong = true
        } else if let picked {
            text = StatsYears.caption(picked)
            strong = false
        } else if let peak {
            text = "Busiest: \(StatsYears.caption(peak))"
            strong = false
        } else {
            text = " "
            strong = false
        }
        return Text(text)
            .font(.jakarta(size: 14, weight: strong ? .bold : .semibold, relativeTo: .subheadline))
            .monospacedDigit()
            .foregroundStyle(strong ? Color.textPrimary : Color.textSecondary)
            .lineLimit(1)
            .frame(maxWidth: .infinity, minHeight: 20, alignment: .leading)
            .accessibilityHidden(true) // the chart itself reads every year
    }

    private func chart(_ bars: [StatsYears.Bar], peak: StatsYears.Bar?, highlighted: Int?, scrubbing: Bool) -> some View {
        let labeled = StatsYears.labeledYears(bars)
        let top = max(peak?.count ?? 1, 1)
        return Chart(bars) { bar in
            BarMark(x: .value("Year", String(bar.year)), y: .value("Shows", bar.count),
                    width: bars.count < 6 ? .fixed(36) : .automatic)
                .foregroundStyle(bar.year == currentYear ? Color.brand : Color.brand)
                .opacity(highlighted == nil || highlighted == bar.year ? 1 : 0.4)
                .cornerRadius(3)
                .annotation(position: .top, spacing: 3) {
                    // The busiest bar is the tallest, so nothing hides its count.
                    if !scrubbing, peak?.year == bar.year {
                        Text(bar.count.formatted())
                            .font(.jakarta(size: 11, weight: .semibold, relativeTo: .caption2))
                            .monospacedDigit()
                            .foregroundStyle(Color.textSecondary)
                    }
                }
        }
        .chartYScale(domain: 0...(Double(top) * 1.2))
        .chartYAxis(.hidden)
        .chartXAxis {
            AxisMarks(values: bars.map { String($0.year) }) { value in
                if let year = value.as(String.self), let y = Int(year), labeled.contains(y) {
                    AxisValueLabel(collisionResolution: .disabled) {
                        Text(year)
                            .font(.jakarta(size: 11, weight: y == currentYear ? .bold : .regular, relativeTo: .caption2))
                            .foregroundStyle(y == currentYear ? Color.brand : Color.textMuted)
                            .fixedSize()
                    }
                }
            }
        }
        .chartXSelection(value: $scrubbed)
        .chartOverlay { proxy in
            // Where the bars are drawn, for turning a tap into a year.
            GeometryReader { geo in
                Color.clear
                    .onChange(of: geo.size, initial: true) {
                        if let anchor = proxy.plotFrame { plot = geo[anchor] }
                    }
            }
            .allowsHitTesting(false)
        }
        .onTapGesture(coordinateSpace: .local) { location in
            guard plot.width > 0, !bars.isEmpty, plot.minX...plot.maxX ~= location.x else { return }
            let index = min(bars.count - 1, max(0, Int((location.x - plot.minX) / plot.width * CGFloat(bars.count))))
            if bars[index].count > 0 { pick(bars[index].year) }
        }
        .frame(height: 170)
        .accessibilityElement()
        .accessibilityLabel("Shows by year")
        .accessibilityValue(bars.filter { $0.count > 0 }.map(StatsYears.caption).joined(separator: ", "))
        .accessibilityHint("Pick a year above to see its stats.")
    }
}

/// Shows per month for the period, shaded as the web's `YearHeatmap`: a
/// month against the busiest month shown, from none to the busiest (gold).
struct MonthHeatmap: View {
    let counts: [Int]

    var body: some View {
        let busiest = max(1, counts.max() ?? 0)
        VStack(alignment: .leading, spacing: Space.x2) {
            HStack(spacing: 3) {
                ForEach(0..<12, id: \.self) { i in
                    let n = i < counts.count ? counts[i] : 0
                    let level = StatsHeatmap.level(n, max: busiest)
                    VStack(spacing: 4) {
                        Text("\(n)")
                            .font(.jakarta(size: 11, weight: .heavy, relativeTo: .caption2))
                            .monospacedDigit()
                            .minimumScaleFactor(0.6)
                            .lineLimit(1)
                            .foregroundStyle(Self.text(level))
                            .frame(maxWidth: .infinity)
                            .aspectRatio(1, contentMode: .fit)
                            .background(Self.fill(level), in: RoundedRectangle(cornerRadius: 4, style: .continuous))
                        Text(StatsHeatmap.months[i].prefix(1))
                            .font(.jakarta(size: 10, weight: .bold, relativeTo: .caption2))
                            .foregroundStyle(Color.textMuted)
                    }
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("\(StatsHeatmap.months[i]): \(n) show\(n == 1 ? "" : "s")")
                }
            }
            HStack(spacing: 4) {
                Spacer()
                Text("Fewer")
                ForEach(0..<5, id: \.self) { level in
                    RoundedRectangle(cornerRadius: 2).fill(Self.fill(level)).frame(width: 10, height: 10)
                }
                Text("More")
            }
            .font(.jakarta(size: 11, weight: .semibold, relativeTo: .caption2))
            .foregroundStyle(Color.textMuted)
            .accessibilityHidden(true)
        }
    }

    /// Mint by intensity; each level's text passes 4.5:1 on its fill.
    static func fill(_ level: Int) -> Color {
        switch level {
        case 0: Color.surfaceHover
        case 1: Color.brandSubtle
        case 2: Color.brand.opacity(0.35)
        case 3: Color.brand.opacity(0.75)
        default: Color.brand
        }
    }

    static func text(_ level: Int) -> Color {
        switch level {
        case 0: Color.textMuted
        case 1: Color.brand
        case 2: Color.textPrimary
        default: Color.onAccent
        }
    }
}

/// A top band, song or venue: its place, name, a bar against the top
/// entry and the count in mono.
struct TopRow: View {
    let place: Int
    let entry: TopEntry
    /// The list's highest count, for the bar's length.
    let most: Int
    /// A band you follow: a bell after its name.
    var following = false

    var body: some View {
        HStack(spacing: Space.x3) {
            Text("\(place)")
                .font(.mono(.footnote, weight: .semibold))
                .foregroundStyle(Color.textMuted)
                .frame(minWidth: 20, alignment: .trailing)
            VStack(alignment: .leading, spacing: Space.x1) {
                HStack(alignment: .firstTextBaseline, spacing: Space.x2) {
                    VStack(alignment: .leading, spacing: 2) {
                        HStack(alignment: .firstTextBaseline, spacing: Space.x1) {
                            Text(entry.filter.title)
                                .font(.jakarta(size: 15, weight: .medium, relativeTo: .body))
                                .foregroundStyle(Color.textPrimary)
                                .lineLimit(2)
                            if following { FollowingMark() }
                        }
                        if let detail = entry.detail {
                            Text(detail)
                                .font(.jakarta(size: 13, relativeTo: .footnote))
                                .foregroundStyle(Color.textSecondary)
                                .lineLimit(1)
                        }
                    }
                    Spacer(minLength: Space.x2)
                    Text("×\(entry.count.formatted())")
                        .font(.mono(.footnote, weight: .semibold))
                        .foregroundStyle(Color.textSecondary)
                }
                Bar(fraction: Double(entry.count) / Double(max(most, 1)))
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel([entry.filter.title, following ? "following" : nil, entry.detail, entry.count == 1 ? "1 show" : "\(entry.count) shows"]
            .compactMap { $0 }.joined(separator: ", "))
    }

    /// The share of the top entry, in mint on a quiet track.
    struct Bar: View {
        let fraction: Double

        var body: some View {
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Capsule().fill(Color.surfaceHover)
                    Capsule().fill(Color.brand)
                        .frame(width: max(4, geo.size.width * min(max(fraction, 0), 1)))
                }
            }
            .frame(height: 4)
            .accessibilityHidden(true)
        }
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
                            .font(.mono(.footnote, weight: .medium))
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
                        Label("\(filter.title)'s page", systemImage: "guitars")
                            .font(.jakarta(size: 15, weight: .semibold, relativeTo: .body))
                            .foregroundStyle(Color.textPrimary)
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
                ContentUnavailableView("No shows here yet", systemImage: "music.note.list",
                                       description: Text("This list fills in once your shows have loaded."))
            }
        }
        .navigationTitle(filter.year.map { "\(filter.title) · \(String($0))" } ?? filter.title)
        .navigationBarTitleDisplayMode(.inline)
    }
}
