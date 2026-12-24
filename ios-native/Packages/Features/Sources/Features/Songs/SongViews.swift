import Charts
import Core
import DesignSystem
import SwiftUI

// Songs (Stage 4, 4-4): every song you've seen, and one song's history,
// both from the shows on this phone (`ShowsStore.songIndex`, the Swift copy
// of `lib/songIndex.js`). Guests too: it's their own data.

/// Every song you've seen: times seen, the average of your ratings and
/// when you last heard it. The same search, Filter & sort and chips as every
/// list (4.0.78, `FilterSort.swift`): search by song, band, venue or city;
/// filter by year, band and originals; sort by times seen, rating, gap or
/// name. Each row is one song page (the strict artist slug and the title,
/// Stage 4 call C), so the same title by two bands is two rows.
struct SongListView: View {
    @Environment(ShowsStore.self) private var store
    @State private var query = ""
    @State private var sort: SongList.Sort = .timesSeen
    @State private var year: String?
    @State private var band: String?
    @State private var originalsOnly = false
    @State private var filtering = false

    /// One year's songs (Stats' year picker, 4-8), one band's (the band
    /// page, 4.0.78, by strict artist slug), or everything.
    init(year: String? = nil, band: String? = nil) {
        _year = State(initialValue: year)
        _band = State(initialValue: band)
    }

    /// "Longest since seen" counts gaps across every show, so it's for all time only.
    private var sorts: [SongList.Sort] { year == nil ? SongList.Sort.allCases : SongList.Sort.allCases.filter { $0 != .gap } }

    private var years: [String] {
        Array(Set(store.shows.map { ShowDate.year($0.date) }.filter { !$0.isEmpty })).sorted(by: >)
    }

    private func allRows(year: String?) -> [SongList.Row] {
        year.map { SongList.rows(SongIndex.build(StatsLists.shows(store.shows, in: .year($0)))) } ?? SongList.rows(store.songIndex)
    }

    /// Year, band and originals: what the badge counts (the search is a chip too).
    private var filterCount: Int { (year == nil ? 0 : 1) + (band == nil ? 0 : 1) + (originalsOnly ? 1 : 0) }

    var body: some View {
        let all = allRows(year: year)
        let bands = SongList.bands(all)
        let narrowed = SongList.narrowed(all, band: band, originalsOnly: originalsOnly)
        let rows = SongList.sorted(SongList.filtered(narrowed, query: query), by: sort == .gap && year != nil ? .timesSeen : sort)
        let bandName = band.flatMap { b in bands.first { $0.slug == b }?.name }
        let active = activeFilters(bandName: bandName)
        List {
            if !active.isEmpty {
                Section {
                    ActiveFilterChips(filters: active) { clearFilters() }
                }
                .listRowInsets(EdgeInsets())
                .listRowBackground(Color.clear)
            }

            Section {
                ForEach(rows) { row in
                    NavigationLink(value: AppRoute.song(artist: row.artistSlug, song: row.songSlug)) {
                        SongListRow(row: row, sort: sort)
                    }
                }
            } footer: {
                SectionFooter {
                    // No total: rows are per band, and Stats' "Different song titles"
                    // counts a title once, so two numbers would disagree (4-4).
                    if originalsOnly { Text("Originals: songs you've never heard played as a cover.") }
                }
            }
            .brandRow()
        }
        .overlay {
            if !store.showsLoaded {
                LoadingState("Loading your songs")
            } else if all.isEmpty {
                EmptyState("No songs yet", systemImage: "music.note",
                           message: year.map { "None of your \($0) shows has a setlist yet." }
                               ?? "Add a show with a setlist, and every song you heard lands here.")
            } else if rows.isEmpty {
                if ListSearch.term(query) == nil {
                    EmptyState("No songs match", systemImage: "line.3.horizontal.decrease.circle",
                               message: "Remove a filter or two.")
                } else {
                    ContentUnavailableView.search(text: query)
                }
            }
        }
        .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: ListSearch.prompt)
        .navigationTitle(title(bandName: bandName))
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                FilterSortButton(count: filterCount) { filtering = true }
                    .disabled(!store.showsLoaded || store.songIndex.isEmpty)
            }
        }
        .sheet(isPresented: $filtering) {
            FilterSortSheet(showLabel: showCountLabel(rows.count, "song", "songs"),
                            canClear: filterCount > 0 || sort != .timesSeen,
                            clear: { clearFilters(); sort = .timesSeen }) {
                SortSection(selection: $sort, options: sorts, title: \.label)
                Section {
                    Picker("Year", selection: $year) {
                        Text("All years").tag(String?.none)
                        ForEach(years, id: \.self) { Text($0).tag(Optional($0)) }
                    }
                    if bands.count > 1 || band != nil {
                        Picker("Band", selection: $band) {
                            Text("All bands").tag(String?.none)
                            ForEach(bands, id: \.slug) { Text($0.name).tag(Optional($0.slug)) }
                        }
                    }
                    Toggle("Originals only", isOn: $originalsOnly)
                } header: {
                    SectionHeader("Filter")
                } footer: {
                    SectionFooter {
                        Text("Originals: songs you've never heard played as a cover.")
                            .foregroundStyle(Color.textMuted)
                    }
                }
                .brandRow()
            }
        }
        .onChange(of: year) {
            if year != nil, sort == .gap { sort = .timesSeen }
            if let band, !SongList.bands(allRows(year: year)).contains(where: { $0.slug == band }) {
                self.band = nil
            }
        }
    }

    private func title(bandName: String?) -> String {
        switch (bandName, year) {
        case let (name?, year?): "\(name) · \(year)"
        case let (name?, nil): name
        case let (nil, year?): "Songs · \(year)"
        case (nil, nil): "Songs"
        }
    }

    private func activeFilters(bandName: String?) -> [ActiveFilter] {
        [
            ActiveFilter.search(query) { query = "" },
            year.map { ActiveFilter(id: "year", title: $0) { year = nil } },
            bandName.map { ActiveFilter(id: "band", title: $0) { band = nil } },
            originalsOnly ? ActiveFilter(id: "originals", title: "Originals") { originalsOnly = false } : nil,
        ].compactMap { $0 }
    }

    private func clearFilters() {
        query = ""
        year = nil
        band = nil
        originalsOnly = false
    }
}

struct SongListRow: View {
    let row: SongList.Row
    let sort: SongList.Sort

    var body: some View {
        HStack(spacing: Space.x3) {
            VStack(alignment: .leading, spacing: 2) {
                Text(row.title)
                    .font(.jakarta(size: 15, weight: .medium, relativeTo: .body))
                    .foregroundStyle(Color.textPrimary)
                    .lineLimit(2)
                HStack(spacing: Space.x1) {
                    Text(row.artistName)
                        .font(.jakarta(size: 13, relativeTo: .footnote))
                        .foregroundStyle(Color.textSecondary)
                        .lineLimit(1)
                    if !lastHeard.isEmpty {
                        Text("· last \(lastHeard)")
                            .font(.number(.caption))
                            .foregroundStyle(Color.textMuted)
                            .lineLimit(1)
                    }
                }
            }
            Spacer(minLength: Space.x2)
            VStack(alignment: .trailing, spacing: 2) {
                Text(sort == .gap ? gapText : "×\(row.timesSeen)")
                    .font(.number(.subheadline, weight: .semibold))
                    .foregroundStyle(sort == .gap && row.currentGap > 0 ? Color.attention : Color.textPrimary)
                if let rating = row.averageRating {
                    RatingLabel(rating, font: .number(.caption, weight: .semibold))
                }
            }
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel(accessibilityText)
    }

    private var lastHeard: String { ShowDateText.short(row.lastSeen) }

    private var gapText: String { row.currentGap == 0 ? "last show" : "gap \(row.currentGap)" }

    private var accessibilityText: String {
        var parts = [row.title, row.artistName, row.timesSeen == 1 ? "seen once" : "seen \(row.timesSeen) times"]
        if !lastHeard.isEmpty { parts.append("last heard \(ShowDateText.spoken(row.lastSeen))") }
        if let rating = row.averageRating { parts.append("average rating \(rating.formatted(.number.precision(.fractionLength(1))))") }
        if sort == .gap { parts.append(row.currentGap == 0 ? "at your last show" : "\(row.currentGap) shows since") }
        return parts.joined(separator: ", ")
    }
}

/// One song, wherever you open it (consistency C2): your history with it,
/// from the shows on this phone, then the band's own stats for it when the
/// band has a public snapshot with song pages (`/api/artist-song`).
/// `AppRoute.song` (`/songs/?artist=&song=`, your strict artist slug) and
/// `AppRoute.bandSong` (`/bands/?band=&song=`, the band's slugs) both land
/// here, so a song opens the same screen from everywhere.
///
/// Never heard it: the band's part and a line saying so. A band without
/// public data: only your part.
struct SongView: View {
    @Environment(SessionStore.self) private var session
    @Environment(ShowsStore.self) private var store
    @Environment(AppRouter.self) private var router
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    /// `.song`: the strict artist slug your shows give the band.
    private let artist: String?
    /// `.bandSong`: the public band's slug.
    private let band: String?
    /// The song's slug in the route that opened it.
    private let song: String
    @State private var bandSide: SnapshotState<BandSongSnapshot> = .loading
    @State private var attempt = 0

    /// `AppRoute.song(artist:song:)`.
    init(artist: String?, song: String) {
        self.artist = artist
        self.band = nil
        self.song = song
    }

    /// `AppRoute.bandSong(band:song:)`.
    init(band: String, song: String) {
        self.artist = nil
        self.band = band
        self.song = song
    }

    private var route: AppRoute { band.map { .bandSong(band: $0, song: song) } ?? .song(artist: artist, song: song) }

    /// The public band either route names, if any.
    private var publicBand: PublicBand? {
        if let band { return BandDirectory.band(forSlug: band) }
        return artist.flatMap { BandDirectory.band(forSlug: $0) }
    }

    private var ready: BandSongSnapshot? {
        if case .ready(let s) = bandSide { return s }
        return nil
    }

    /// Your entry for the song: by your slugs on `.song`; on `.bandSong`, by
    /// the band's title for it once loaded (through its aliases), else by slug.
    private func entry(_ publicBand: PublicBand?, personal: BandPersonal?) -> SongIndex.Entry? {
        guard band != nil else { return store.song(key: SongIndex.key(artistSlug: artist, songSlug: song)) }
        if let ready, let personal { return personal.song(titled: ready.song.name) }
        return publicBand.flatMap { store.song(key: SongIndex.key(artistSlug: SongIndex.artistSlug($0.name), songSlug: song)) }
    }

    var body: some View {
        let publicBand = self.publicBand
        let personal = publicBand.map { BandPersonal(shows: store.shows, name: $0.name, key: $0.key) }
        let mine = entry(publicBand, personal: personal)
        Group {
            if let mine {
                page(mine: mine, publicBand: publicBand, personal: personal)
            } else if ready != nil {
                page(mine: nil, publicBand: publicBand, personal: personal)
            } else if !store.showsLoaded || isLoading {
                LoadingState("Loading the song")
            } else if band != nil, case .failed(let error) = bandSide {
                BandLoadErrorView(error: error, name: publicBand?.name ?? "Song") { attempt += 1 }
                    .padding(Space.x4)
            } else {
                EmptyState("Song not found", systemImage: "music.note",
                           message: band == nil ? "None of your shows has this song in its setlist."
                               : "We don't have stats for this song, and none of your shows has it.",
                           actionTitle: "Open on mysetlists.net") { router.show(route.webURL) }
            }
        }
        .navigationBarTitleDisplayMode(.inline)
        // `.song` finds the band's page by your title, so it reloads once that's known.
        .task(id: "\(artist ?? "")|\(band ?? "")|\(song)|\(band == nil ? mine?.title ?? "" : "")|\(store.showsLoaded)|\(attempt)") {
            await load(publicBand, title: mine?.title)
        }
    }

    private var isLoading: Bool {
        if case .loading = bandSide { return true }
        return false
    }

    // MARK: Loading the band's side

    private func load(_ publicBand: PublicBand?, title: String?) async {
        guard let publicBand, publicBand.songPages else { bandSide = .none; return }
        // `.bandSong` carries the band's slug; `.song` finds it by your title
        // in the band's song list, or tries its own slug for a song you haven't heard.
        var slug: String? = band == nil ? nil : song
        if slug == nil {
            if let title {
                guard store.showsLoaded else { return }
                let snapshot: BandSnapshot
                if let hit = BandService.shared.cachedBand(publicBand.slug) {
                    snapshot = hit
                } else {
                    guard await BandService.shared.isShowable(publicBand, api: session.api) else { bandSide = .none; return }
                    do {
                        snapshot = try await BandService.shared.band(publicBand.slug, api: session.api)
                    } catch {
                        bandSide = error == .notFound ? .none : .failed(error)
                        return
                    }
                }
                slug = BandSongSlugs(snapshot, band: publicBand).slug(for: title)
            } else {
                guard store.showsLoaded else { return }
                slug = song
            }
        }
        guard let slug else { bandSide = .none; return }
        if let hit = BandService.shared.cachedSong(publicBand.slug, song: slug) { bandSide = .ready(hit); return }
        if ready == nil { bandSide = .loading }
        do {
            bandSide = .ready(try await BandService.shared.song(publicBand.slug, song: slug, api: session.api))
        } catch {
            // On your own song page, a song the band's data doesn't have just isn't there.
            bandSide = band == nil && error == .notFound ? .none : .failed(error)
        }
    }

    // MARK: The page

    private func page(mine: SongIndex.Entry?, publicBand: PublicBand?, personal: BandPersonal?) -> some View {
        let title = mine?.title ?? ready?.song.name ?? ""
        let bandName = ready?.artist.name ?? publicBand?.name ?? mine?.artistName ?? ""
        let bandSlug = publicBand?.slug ?? mine?.artistSlug ?? artist ?? ""
        return ScrollView {
            VStack(alignment: .leading, spacing: Space.x6) {
                VStack(alignment: .leading, spacing: Space.x1) {
                    header(title: title, bandName: bandName, bandSlug: bandSlug)
                    if mine == nil {
                        Text((personal?.shows.isEmpty ?? true) ? "You haven't logged a \(bandName) show yet."
                             : "You haven't heard \(title) at any of your \(bandName) shows yet.")
                            .font(.jakarta(size: 14, relativeTo: .subheadline))
                            .foregroundStyle(Color.textSecondary)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
                if let mine { yourStats(mine) }
                bandSection(bandName: bandName, personal: personal)
            }
            .padding(.horizontal, Space.x4)
            .padding(.top, Space.x2)
            .padding(.bottom, Space.x8)
            .frame(maxWidth: 900, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
        .navigationTitle(title)
        // The header carries the title; the bar shows it once the header scrolls away.
        .scrollingTitle(title)
    }

    private func header(title: String, bandName: String, bandSlug: String) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(title)
                .font(.pageTitle)
                .foregroundStyle(Color.textPrimary)
                .accessibilityAddTraits(.isHeader)
                .scrollingTitleAnchor()
            if !bandName.isEmpty, !bandSlug.isEmpty {
                NavigationLink(value: AppRoute.band(slug: bandSlug)) {
                    Text(bandName)
                        .font(.jakarta(size: 15, weight: .semibold, relativeTo: .body))
                        .foregroundStyle(Color.brand)
                        .frame(minHeight: TouchTarget.minimum)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
            }
        }
    }

    // MARK: Your stats

    @ViewBuilder
    private func yourStats(_ song: SongIndex.Entry) -> some View {
        VStack(alignment: .leading, spacing: Space.x2) {
            SectionHeader("Your stats")
            StatGrid(Self.tiles(song))
            gapText(song)
        }
        if horizontalSizeClass == .regular {
            // Side by side on a wide window, as the web's sidebar.
            HStack(alignment: .top, spacing: Space.x5) {
                performances(song)
                VStack(alignment: .leading, spacing: Space.x6) { sideCards(song) }
                    .frame(width: 280)
            }
        } else {
            sideCards(song)
            performances(song)
        }
    }

    /// The current gap (the tile says "last show" when it's 0, so no sentence
    /// then) and the longest one, when there's been one.
    @ViewBuilder
    private func gapText(_ song: SongIndex.Entry) -> some View {
        let longest = song.longestGap.flatMap { $0.shows > 0 ? $0 : nil }
        if song.currentGap.shows > 0 || longest != nil {
            VStack(alignment: .leading, spacing: Space.x1) {
                if song.currentGap.shows > 0 {
                    Text(SongHistory.gapSentence(song, date: ShowDateText.display))
                        .font(.jakarta(size: 15, relativeTo: .body))
                        .foregroundStyle(Color.textSecondary)
                }
                if let longest {
                    Text(SongHistory.longestGapLine(longest, date: ShowDateText.display))
                        .font(.jakarta(size: 12, relativeTo: .caption))
                        .foregroundStyle(Color.textMuted)
                }
            }
            .fixedSize(horizontal: false, vertical: true)
        }
    }

    private func performances(_ song: SongIndex.Entry) -> some View {
        VStack(alignment: .leading, spacing: Space.x2) {
            SectionHeader("Every time you've seen it")
            VStack(spacing: 0) {
                ForEach(Array(song.performances.enumerated()), id: \.offset) { index, perf in
                    NavigationLink(value: AppRoute.show(id: perf.showId)) { PerformanceRow(perf: perf) }
                        .buttonStyle(.plain)
                    if index < song.performances.count - 1 { Divider().overlay(Color.borderSubtle) }
                }
            }
            .padding(.horizontal, Space.x3)
            .background(Color.surface, in: RoundedRectangle.brand(Radius.xl2))
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    @ViewBuilder
    private func sideCards(_ song: SongIndex.Entry) -> some View {
        let years = SongHistory.byYear(song.performances)
        if !years.isEmpty {
            VStack(alignment: .leading, spacing: Space.x2) {
                SectionHeader("By year")
                SongByYearChart(years: years)
                    .padding(Space.x3)
                    .background(Color.surface, in: RoundedRectangle.brand(Radius.xl2))
            }
        }
        if let lands = SongHistory.whereItLands(song.performances) {
            VStack(alignment: .leading, spacing: Space.x2) {
                SectionHeader("Where it lands")
                Text(lands)
                    .font(.jakarta(size: 14, relativeTo: .subheadline))
                    .foregroundStyle(Color.textSecondary)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(Space.x3)
                    .background(Color.surface, in: RoundedRectangle.brand(Radius.xl2))
            }
        }
        let best = SongHistory.bestVersions(song.performances)
        if !best.isEmpty {
            VStack(alignment: .leading, spacing: Space.x2) {
                SectionHeader("Your best versions")
                VStack(spacing: 0) {
                    ForEach(Array(best.enumerated()), id: \.offset) { index, perf in
                        NavigationLink(value: AppRoute.show(id: perf.showId)) {
                            HStack {
                                Text("\(ShowDateText.display(perf.date)) · \(perf.venue)")
                                    .font(.jakarta(size: 14, relativeTo: .subheadline))
                                    .foregroundStyle(Color.textPrimary)
                                    .lineLimit(1)
                                Spacer(minLength: Space.x2)
                                RatingLabel(perf.rating ?? 0)
                            }
                            .frame(minHeight: TouchTarget.minimum)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        if index < best.count - 1 { Divider().overlay(Color.borderSubtle) }
                    }
                }
                .padding(.horizontal, Space.x3)
                .background(Color.surface, in: RoundedRectangle.brand(Radius.xl2))
            }
        }
    }

    // MARK: The band's side

    @ViewBuilder
    private func bandSection(bandName: String, personal: BandPersonal?) -> some View {
        switch bandSide {
        case .none:
            EmptyView()
        case .loading:
            VStack(alignment: .leading, spacing: Space.x2) {
                SectionHeader(BandSongStats.title(bandName, windowed: false))
                LoadingState("Loading \(bandName) stats")
            }
        case .failed(let error):
            VStack(alignment: .leading, spacing: Space.x2) {
                SectionHeader(BandSongStats.title(bandName, windowed: false))
                BandLoadErrorView(error: error, name: bandName) { attempt += 1 }
            }
        case .ready(let snapshot):
            BandSongStats(snapshot: snapshot, personal: personal)
        }
    }
}

extension SongView {
    /// Your tiles: times seen, the current gap ("last show" when it's 0,
    /// else orange), first and last seen.
    static func tiles(_ song: SongIndex.Entry) -> [StatTile.Model?] {
        let gap = song.currentGap.shows
        return [
            .count(song.timesSeen, one: "time seen", many: "times seen"),
            StatTile.Model(value: gap == 0 ? "last show" : "gap \(gap)", label: "current gap", gap: gap > 0),
            StatTile.Model(value: ShowDateText.short(song.firstSeen.date), label: "first seen", detail: song.firstSeen.venue),
            StatTile.Model(value: ShowDateText.short(song.lastSeen.date), label: "last seen", detail: song.lastSeen.venue),
        ]
    }
}

/// One performance (`SongPerformanceRow`): date, venue, set and place,
/// segues, "added by you", your rating.
struct PerformanceRow: View {
    let perf: SongIndex.Performance

    var body: some View {
        HStack(alignment: .top, spacing: Space.x3) {
            VStack(alignment: .leading, spacing: 2) {
                Text(ShowDateText.display(perf.date))
                    .font(.showDate)
                    .foregroundStyle(Color.textPrimary)
                    .accessibilityLabel(ShowDateText.spoken(perf.date))
                let place = venueLine(perf.venue, perf.city)
                if !place.isEmpty {
                    Text(place)
                        .font(.jakarta(size: 13, relativeTo: .footnote))
                        .foregroundStyle(Color.textSecondary)
                        .lineLimit(1)
                }
                let marks = self.marks
                if !marks.isEmpty {
                    Text(marks.joined(separator: " · "))
                        .font(.number(.caption))
                        .foregroundStyle(Color.textMuted)
                }
            }
            Spacer(minLength: Space.x2)
            if let rating = perf.rating, rating > 0 {
                RatingLabel(rating)
            }
        }
        .padding(.vertical, Space.x3)
        .frame(minHeight: TouchTarget.minimum)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }

    private var marks: [String] {
        var out: [String] = []
        if let label = perf.setLabel { out.append(perf.position.map { "\(label) · #\($0)" } ?? label) }
        // The show page's "> segue" vocabulary.
        if perf.segueIn { out.append("> segue in") }
        if perf.segueOut { out.append("segue out >") }
        if perf.manuallyAdded { out.append("Added by you") }
        return out
    }
}

/// Performances per year, as bars.
struct SongByYearChart: View {
    let years: [(year: String, count: Int)]

    var body: some View {
        Chart(years, id: \.year) { item in
            BarMark(x: .value("Year", item.year), y: .value("Times", item.count), width: years.count < 6 ? .fixed(28) : .automatic)
                .foregroundStyle(Color.brand)
                .cornerRadius(4)
                .annotation(position: .top, spacing: 2) {
                    Text("\(item.count)")
                        .font(.jakarta(size: 11, relativeTo: .caption2))
                        .foregroundStyle(Color.textSecondary)
                }
        }
        .chartYAxis(.hidden)
        .chartXAxis {
            AxisMarks(values: .automatic(desiredCount: 6)) { _ in
                AxisValueLabel().font(.jakarta(size: 11, relativeTo: .caption2)).foregroundStyle(Color.textMuted)
            }
        }
        .frame(height: 120)
        .accessibilityLabel("Times seen by year")
        .accessibilityValue(years.map { "\($0.year): \($0.count)" }.joined(separator: ", "))
    }
}
