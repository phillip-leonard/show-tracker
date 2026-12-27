import Core
import DesignSystem
import SwiftUI

/// The Shows tab (Setlist-First, Part 3a): Past | Upcoming with counts,
/// the web's filters (band or venue text, a year or one day) behind a
/// Filter & sort sheet, saved searches as toggles (Part 3d), tiles over
/// every show, the Chase list, and the shows as cards by year, in one list,
/// or by artist. Pull to refresh.
struct ShowsHome: View {
    enum Segment: String, CaseIterable { case past = "Past", upcoming = "Upcoming" }

    @Environment(ShowsStore.self) private var store
    @Environment(SessionStore.self) private var session
    @Environment(AppRouter.self) private var router
    @Environment(SavedSearchesStore.self) private var savedSearches
    @State private var segment = Segment.past
    /// The Past list's filter; its text is the search field.
    @State private var filter = ShowList.Filter()
    @State private var sort = ShowList.Sort.newest
    @State private var viewMode = ShowsViewMode.timeline
    /// The saved search turned on, by name (the web's `activeSavedSearch`).
    /// Read through `activeSaved`, so an edit on another device shows and a
    /// deleted search turns off.
    @State private var activeSavedName: String?
    @State private var upcomingQuery = ""
    @State private var filtering = false
    @State private var expandedArtists: Set<String> = []
    @State private var chase: Chase?
    @State private var adding = false
    @State private var upgrading = false
    /// The list has come from the cache for a while: say it's offline.
    @State private var showOfflineNote = false
    /// "Relive this night" dismissed (also kept for the app's run by `ReliveThisNight`).
    @State private var reliveDismissed = false
    /// Shows the Internet Archive may have setlists for (the backfill card).
    @State private var backfill: [Show] = []
    @State private var backfillChecked: Set<String> = []
    @State private var backfillReview: ArchiveBackfillSection.ReviewList?
    /// Goes up by one to scroll the Past list to its top.
    @State private var scrollToTop = 0
    /// The router's last `showsListReset` this tab has acted on.
    @State private var handledReset = 0
    /// The dates under "At your venues", and its pulls to refresh.
    @State private var venueFlow = TourDateFlow()
    @State private var venueRefreshes = 0

    struct Chase: Equatable {
        let band: PublicBand
        let songs: [ShowCardFacts.ChaseSong]
        let songPages: Bool
    }

    private var isGuest: Bool { session.user?.isAnonymous == true }
    private static let topID = "shows.top"
    private var activeSaved: SavedSearch? {
        activeSavedName.flatMap { name in savedSearches.saved.first { $0.name == name } }
    }
    /// Nothing narrows the Past list: no filter and no saved search.
    private var unfiltered: Bool { filter.isEmpty && activeSaved == nil }
    private var today: String { ShowDate.today() }

    var body: some View {
        Group {
            switch segment {
            case .past: pastList
            case .upcoming: upcomingList
            }
        }
        .navigationTitle("Shows")
        .brandNavLogo()
        .searchable(text: segment == .past ? $filter.text : $upcomingQuery,
                    prompt: segment == .past ? ListSearch.pastPrompt : ListSearch.upcomingPrompt)
        .refreshable {
            if segment == .upcoming { venueRefreshes += 1 }
            await store.refresh()
        }
        .toolbar {
            if segment == .past {
                ToolbarItem(placement: .topBarLeading) { filterButton }
            }
            ToolbarItem(placement: .primaryAction) {
                Button { adding = true } label: { Label("Add a show", systemImage: "plus") }
                    .buttonStyle(.borderedProminent)
                    .buttonBorderShape(.circle)
                    .tint(.brand)
            }
        }
        .sheet(isPresented: $adding) { AddShowSheet(ticketsFirst: segment == .upcoming) }
        .sheet(isPresented: $upgrading) { GuestUpgradeView() }
        .sheet(isPresented: $filtering) {
            ShowsFilterSheet(filter: $filter, sort: $sort, view: $viewMode,
                             years: ShowList.years(store.shows),
                             matching: pastShows.count,
                             savedSearch: activeSaved?.name,
                             clearSavedSearch: { activeSavedName = nil }) {
                router.paths[.shows, default: []].append(.advancedSearch)
            }
        }
        // A saved search replaces the text, year and day filter (the web's
        // toggleSavedSearch clears them); setting one of those turns the
        // saved search off, rather than being ignored as on the web.
        .onChange(of: filter) { _, value in if !value.isEmpty { activeSavedName = nil } }
        // Stats' Shows and Years tiles: every show, or one year's, as a timeline.
        .onChange(of: router.showsListReset, initial: true) { _, reset in
            guard reset > 0, reset != handledReset else { return }
            handledReset = reset
            showTimeline(year: router.showsListYear)
        }
        .task(id: store.fromCache) {
            // A launch's first snapshot is often the cache for a moment; only
            // a cache that lasts means the phone is offline.
            showOfflineNote = false
            guard store.fromCache else { return }
            try? await Task.sleep(for: .seconds(3))
            if !Task.isCancelled { showOfflineNote = store.fromCache }
        }
    }

    // MARK: Tiles

    /// Every show, or one year's, newest first in year sections: no search,
    /// saved search or day, the Timeline, scrolled to the top.
    private func showTimeline(year: String? = nil) {
        activeSavedName = nil
        var cleared = ShowList.Filter()
        cleared.setYear(year)
        filter = cleared
        sort = .newest
        viewMode = .timeline
        segment = .past
        scrollToTop += 1
    }

    /// The backfill card's ×: these shows count as looked at, so the card
    /// stays away until another show without a setlist turns up.
    private func dismissBackfill(_ shows: [Show]) {
        guard let uid = session.user?.uid else { return }
        for show in shows {
            ArchiveBackfill.remember(show.id, uid: uid)
            backfillChecked.insert(show.id)
        }
    }

    // MARK: Toolbar

    /// Filter & sort, with how many filters are on (search, year and day,
    /// and a saved search as one more).
    private var filterButton: some View {
        FilterSortButton(count: filter.activeCount + (activeSaved == nil ? 0 : 1)) { filtering = true }
            .disabled(store.shows.isEmpty)
    }

    // MARK: Header

    /// The switch and active filters as the list's first row, so a pull to
    /// refresh moves them with the list and the spinner shows above them.
    private var headerSection: some View {
        Section { header.id(Self.topID) }
            .listRowInsets(EdgeInsets())
            .listRowBackground(Color.clear)
            .listRowSeparator(.hidden)
    }

    /// An empty, loading or no-results state as a row under the switch, so
    /// the switch stays reachable (an overlay would cover it).
    private func stateSection<V: View>(@ViewBuilder _ content: () -> V) -> some View {
        Section {
            content()
                .frame(maxWidth: .infinity, minHeight: 320)
        }
        .listRowBackground(Color.clear)
        .listRowSeparator(.hidden)
    }

    private var header: some View {
        VStack(alignment: .leading, spacing: Space.x2) {
            UpdateBanner()
            Picker("Shows", selection: $segment) {
                // "Past · 214" | "Upcoming · 6", once loaded.
                Text(store.showsLoaded ? "Past · \(store.shows.count)" : "Past").tag(Segment.past)
                Text(store.upcomingLoaded ? "Upcoming · \(store.upcoming.count)" : "Upcoming").tag(Segment.upcoming)
            }
            .pickerStyle(.segmented)
            .padding(.horizontal, Space.x4)
            if segment == .past, !store.shows.isEmpty {
                ShowsSummaryLine(showCount: store.shows.count, stats: store.stats) { router.tab = .stats }
                    .padding(.horizontal, Space.x4)
            }
            if segment == .past, !store.shows.isEmpty, !savedSearches.saved.isEmpty { savedToggles }
            if segment == .past, !filter.isEmpty { activeFilters }
        }
        .padding(.vertical, Space.x1)
    }

    /// The filters in force, each a tap to remove (`ActiveFilterChips`).
    private var activeFilters: some View {
        ActiveFilterChips(filters: [
            ActiveFilter.search(filter.text) { filter.text = "" },
            filter.year.map { ActiveFilter(id: "year", title: $0) { filter.setYear(nil) } },
            filter.date.map { ActiveFilter(id: "day", title: ShowDateText.display($0)) { filter.setDate(nil) } },
        ].compactMap { $0 }) { filter = ShowList.Filter() }
    }

    /// Saved searches from Advanced search as toggles (the web's "Saved:"
    /// row on My Shows): one on at a time; tapping it again turns it off.
    private var savedToggles: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: Space.x2) {
                Text("Saved")
                    .font(.setLabel)
                    .foregroundStyle(Color.textSecondary)
                    .accessibilityHidden(true)
                ForEach(savedSearches.saved) { search in
                    let on = activeSavedName == search.name
                    Button {
                        if !on { filter = ShowList.Filter() }
                        activeSavedName = on ? nil : search.name
                    } label: {
                        ChipLabel(search.name, state: on ? .selected : .unselected)
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Saved search: \(search.name)")
                    .accessibilityAddTraits(on ? .isSelected : [])
                }
            }
            .padding(.horizontal, Space.x4)
        }
    }

    /// The Past list as filtered: a saved search's matches, newest first,
    /// when one is on; otherwise the text, year and day filter.
    private var pastShows: [Show] {
        if let saved = activeSaved {
            let stops = saved.filters.tourKey.isEmpty ? nil : store.tours[saved.filters.tourKey].map { Set($0.stops.map(\.showId)) }
            return ShowSearch.savedSearchShows(store.shows, saved.filters, tourStops: stops)
        }
        return ShowList.filter(store.shows, filter)
    }

    // MARK: Past

    private var pastList: some View {
        let filtered = pastShows
        let saved = activeSaved
        let newForYou = store.newForYou
        return ScrollViewReader { proxy in List {
            headerSection
            // "Keep your shows" for a guest with a show (6-11).
            if isGuest {
                Section { GuestRescueBanner { upgrading = true } }
                    .listRowInsets(EdgeInsets(top: 0, leading: Space.x4, bottom: 0, trailing: Space.x4))
                    .listRowBackground(Color.clear)
                    .listRowSeparator(.hidden)
            }
            if unfiltered, store.showsLoaded, let uid = session.user?.uid {
                if !reliveDismissed, let relive = ReliveThisNight.show(for: uid, shows: store.shows, today: today) {
                    ReliveThisNightSection(show: relive, today: today) {
                        ReliveThisNight.dismiss()
                        reliveDismissed = true
                    }
                }
                if !isGuest {
                    ArchiveBackfillSection(candidates: backfill, checked: backfillChecked,
                                           lookUp: { backfillReview = .init(shows: $0) },
                                           dismiss: dismissBackfill)
                }
            }
            if store.shows.isEmpty, store.waitingShows.isEmpty {
                stateSection { pastEmptyState }
            } else if !store.shows.isEmpty, filtered.isEmpty {
                // Only a filter that hides stored shows; "Waiting to sync"
                // rows alone aren't "no results".
                stateSection { noResults }
            }
            // How many a filter leaves, and the offline note: only when
            // there's something to say (the numbers are the summary line).
            if !store.shows.isEmpty, saved != nil || !filter.isEmpty || store.refreshProblem != nil || showOfflineNote {
                Section {
                    if let saved {
                        Text("\u{201C}\(saved.name)\u{201D} · \(filtered.count) of \(store.shows.count) shows")
                            .font(.number(.footnote, weight: .medium))
                            .foregroundStyle(Color.textSecondary)
                    } else if !filter.isEmpty {
                        Text("\(filtered.count) of \(store.shows.count) shows")
                            .font(.number(.footnote, weight: .medium))
                            .foregroundStyle(Color.textSecondary)
                    }
                } footer: {
                    SectionFooter {
                        statusNote
                    }
                }
                .listRowInsets(EdgeInsets(top: 0, leading: Space.x4, bottom: 0, trailing: Space.x4))
                .listRowBackground(Color.clear)
                .listRowSeparator(.hidden)
            }
            if !store.waitingShows.isEmpty {
                Section {
                    ForEach(store.waitingShows) { entry in
                        NavigationLink(value: AppRoute.show(id: entry.showId)) { WaitingShowRow(entry: entry) }
                            .homeBackgroundRow(Color.surface)
                    }
                } header: {
                    SectionHeader("Waiting to sync")
                        .listRowInsets(EdgeInsets(top: Space.x2, leading: Space.x4, bottom: Space.x1, trailing: Space.x4))
                }
            }
            if !filtered.isEmpty, saved != nil {
                // The web draws a saved search as one date-sorted list,
                // whatever the sort and view.
                savedTimeline(filtered, newForYou: newForYou)
            } else if !filtered.isEmpty {
                switch viewMode {
                case .timeline: timeline(filtered, newForYou: newForYou, chase: unfiltered ? chase : nil)
                case .byArtist: byArtist(filtered, newForYou: newForYou)
                }
            }
        }
        .homeListLayout()
        // Again when the shows without a setlist change.
        .task(id: store.shows.filter(\.setlist.isEmpty).map(\.id)) {
            guard let user = session.user, !user.isAnonymous, store.showsLoaded else { backfill = []; return }
            backfillChecked = ArchiveBackfill.checked(uid: user.uid)
            backfill = await ArchiveBackfillSection.find(in: store, uid: user.uid)
        }
        // The Chase list: again when your most-seen band, or your shows of it, change.
        .task(id: chaseKey) { await loadChase() }
        .sheet(item: $backfillReview) { list in
            ArchiveBackfillSheet(shows: list.shows) { showId in
                if let uid = session.user?.uid { ArchiveBackfill.remember(showId, uid: uid) }
                backfillChecked.insert(showId)
            }
        }
        .onChange(of: scrollToTop) {
            withAnimation { proxy.scrollTo(Self.topID, anchor: .top) }
        }
        }
    }

    /// Year sections for Newest and Oldest; one list for Artist and Rating.
    /// The Chase list sits under the first two shows, so the shows come
    /// first on the screen (2026-12-09).
    @ViewBuilder
    private func timeline(_ shows: [Show], newForYou: [String: Int], chase: Chase?) -> some View {
        if sort.isByDate {
            let sections = ShowList.byYear(shows, sort: sort)
            ForEach(sections) { section in
                Section {
                    if let chase, section.id == sections.first?.id {
                        ForEach(section.shows.prefix(Self.showsBeforeChase)) { show in
                            ShowCardRow(show: show, newForYou: newForYou[show.id], today: today, dateStyle: .withinYear)
                        }
                        chaseRow(chase)
                        ForEach(section.shows.dropFirst(Self.showsBeforeChase)) { show in
                            ShowCardRow(show: show, newForYou: newForYou[show.id], today: today, dateStyle: .withinYear)
                        }
                    } else {
                        ForEach(section.shows) { show in
                            ShowCardRow(show: show, newForYou: newForYou[show.id], today: today, dateStyle: .withinYear)
                        }
                    }
                } header: {
                    YearHeader(year: section.year, count: section.shows.count)
                }
            }
        } else {
            Section {
                ForEach(ShowList.sorted(shows, by: sort)) { show in
                    ShowCardRow(show: show, newForYou: newForYou[show.id], today: today)
                }
            } header: {
                SectionHeader(sort == .artist ? "By artist name" : "By rating",
                              count: shows.count == 1 ? "1 show" : "\(shows.count) shows")
                    .listRowInsets(EdgeInsets(top: Space.x2, leading: Space.x4, bottom: Space.x1, trailing: Space.x4))
            }
        }
    }

    /// How many show cards come before the Chase list.
    static let showsBeforeChase = 2

    private func chaseRow(_ chase: Chase) -> some View {
        ChaseStrip(band: chase.band, songs: chase.songs, songPages: chase.songPages)
            .listRowInsets(EdgeInsets(top: Space.x3, leading: Space.x4, bottom: Space.x3, trailing: Space.x4))
            .listRowBackground(Color.clear)
            .listRowSeparator(.hidden)
    }

    /// A saved search's matches by year, in the order given (the web's,
    /// `ShowSearch.savedSearchShows`), not re-sorted.
    private func savedTimeline(_ shows: [Show], newForYou: [String: Int]) -> some View {
        ForEach(ShowList.yearSections(inOrder: shows)) { section in
            Section {
                ForEach(section.shows) { show in
                    ShowCardRow(show: show, newForYou: newForYou[show.id], today: today, dateStyle: .withinYear)
                }
            } header: {
                YearHeader(year: section.year, count: section.shows.count)
            }
        }
    }

    /// One row per band, opening to its shows as cards (SF04).
    private func byArtist(_ shows: [Show], newForYou: [String: Int]) -> some View {
        let groups = ShowList.byArtist(shows, sort: sort)
        return Section {
            ForEach(groups) { group in
                let open = expandedArtists.contains(group.artist)
                Button {
                    withAnimation(.snappy) {
                        if open { expandedArtists.remove(group.artist) } else { expandedArtists.insert(group.artist) }
                    }
                } label: {
                    ArtistGroupHeader(group: group, expanded: open)
                }
                .buttonStyle(.plain)
                .homeBackgroundRow(Color.surface)
                if open {
                    ForEach(group.shows) { show in
                        ShowCardRow(show: show, newForYou: newForYou[show.id], today: today)
                    }
                }
            }
        } header: {
            SectionHeader("Artists", count: "\(groups.count)")
                .listRowInsets(EdgeInsets(top: Space.x2, leading: Space.x4, bottom: Space.x1, trailing: Space.x4))
        }
    }

    private var chaseKey: String {
        guard let band = ShowCardFacts.chaseBand(store.shows) else { return "" }
        let key = StatsKeys.bandKey(band.name)
        return "\(band.slug)|\(store.shows.filter { StatsKeys.bandKey($0.artist) == key }.map(\.id).joined(separator: ","))"
    }

    private func loadChase() async {
        guard let band = ShowCardFacts.chaseBand(store.shows) else { chase = nil; return }
        guard await BandService.shared.isShowable(band, api: session.api),
              let snapshot = try? await BandService.shared.band(band.slug, api: session.api) else { chase = nil; return }
        let personal = BandPersonal(shows: store.shows, name: band.name, key: StatsKeys.bandKey(band.name))
        let songs = ShowCardFacts.chaseList(snapshot, personal: personal)
        chase = songs.isEmpty ? nil : Chase(band: band, songs: songs, songPages: snapshot.artist.songPages)
    }

    @ViewBuilder private var pastEmptyState: some View {
        if !store.showsLoaded {
            LoadingState("Loading your shows")
        } else if let problem = store.loadProblem {
            EmptyState("Your shows couldn't be loaded", systemImage: "wifi.exclamationmark",
                       message: "Check your connection and pull to try again. (\(problem))",
                       actionTitle: "Try again") { Task { await store.refresh() } }
        } else {
            firstShowEmptyState
        }
    }

    /// Offline, or the last refresh didn't reach the server.
    @ViewBuilder private var statusNote: some View {
        if let problem = store.refreshProblem {
            Text(problem).foregroundStyle(Color.textMuted)
        } else if showOfflineNote {
            Text("You're offline. Showing the shows saved on this device.").foregroundStyle(Color.textMuted)
        }
    }

    /// "Add a show" in an empty state. These sit in a list row, where a
    /// `Label` in a prominent button wrapped onto two lines or drew as a
    /// tall empty pill; an icon and text in a stack, at its own size, draw
    /// on one line.
    private var addShowButton: some View {
        Button { adding = true } label: {
            HStack(spacing: Space.x2) {
                Image(systemName: "plus")
                Text("Add a show")
            }
        }
        .buttonStyle(.brandPrimary)
        .fixedSize()
    }

    private var firstShowEmptyState: some View {
        UnavailableState("Your concert journey starts here", systemImage: "music.note.list",
                         message: isGuest
                 ? "Add the shows you've been to, with their setlists, ratings and notes. They stay with you when you create an account."
                 : "Add the shows you've been to, with their setlists, ratings and notes.") {
            addShowButton
            if isGuest {
                Button("Create your account") { upgrading = true }
                    .buttonStyle(.brandTertiary)
            }
        }
    }

    @ViewBuilder private var noResults: some View {
        if let saved = activeSaved {
            UnavailableState("No shows match", systemImage: "bookmark",
                             message: "None of your shows match the saved search \u{201C}\(saved.name)\u{201D}.") {
                Button("Turn off saved search") { activeSavedName = nil }
                    .buttonStyle(.brandTertiary)
            }
        } else {
            let others = filter.activeCount - (filter.text.isEmpty ? 0 : 1)
            UnavailableState("No shows match", systemImage: "magnifyingglass",
                             message: filter.text.isEmpty
                     ? "Nothing matches these filters."
                     : "No band or venue matches \u{201C}\(filter.text)\u{201D}\(others > 0 ? " with these filters" : "").") {
                Button("Clear search and filters") { filter = ShowList.Filter() }
                    .buttonStyle(.brandTertiary)
                addShowButton
            }
        }
    }

    // MARK: Upcoming

    private var upcomingList: some View {
        let shown = ShowList.upcoming(store.upcoming, matching: upcomingQuery)
        let sections = ShowList.upcomingByYear(shown)
        return List {
            headerSection
            if store.upcoming.isEmpty {
                stateSection { upcomingEmptyState }
            } else if shown.isEmpty {
                stateSection {
                    UnavailableState("No upcoming shows match", systemImage: "magnifyingglass",
                                     message: "Nothing matches \u{201C}\(upcomingQuery)\u{201D}.") {
                        Button("Clear search") { upcomingQuery = "" }
                            .buttonStyle(.brandTertiary)
                        addShowButton
                    }
                }
            }
            if !store.upcoming.isEmpty, !upcomingQuery.trimmingCharacters(in: .whitespaces).isEmpty {
                Section {
                    Text("\(shown.count) of \(store.upcoming.count) upcoming")
                        .font(.number(.footnote, weight: .medium))
                        .foregroundStyle(Color.textSecondary)
                }
                .listRowBackground(Color.clear)
                .listRowSeparator(.hidden)
            }
            ForEach(sections) { section in
                Section {
                    ForEach(section.shows) { show in
                        CardRow(route: .upcomingShow(id: show.id)) { UpcomingCard(show: show, today: today) }
                    }
                } header: {
                    YearHeader(year: section.year, count: section.shows.count)
                } footer: {
                    SectionFooter {
                        if section.id == sections.last?.id { statusNote }
                    }
                }
            }
            // Other people's shows, so not in "Upcoming · N" or its search.
            if store.upcomingLoaded, upcomingQuery.trimmingCharacters(in: .whitespaces).isEmpty {
                AtYourVenuesSection(flow: venueFlow, refreshes: venueRefreshes)
            }
        }
        .homeListLayout()
        .tourDateList(venueFlow)
    }

    @ViewBuilder private var upcomingEmptyState: some View {
        if !store.upcomingLoaded {
            LoadingState("Loading your upcoming shows")
        } else {
            EmptyState("No upcoming shows", systemImage: "calendar",
                       message: "Add the shows you have tickets for. After the night, move each one to your shows with its setlist.",
                       actionTitle: "Add an upcoming show") { adding = true }
        }
    }
}

extension View {
    /// The Shows lists (2026-12-09): no margin of the list's own, so a
    /// card's 16pt inset is the only one (the inset-grouped style adds a
    /// second around every section and rounds off the outer corners of the
    /// tiles), and sections 12pt apart instead of the style's ~35pt. The
    /// first two shows fit above the tab bar on a 6.3" iPhone. A row with
    /// a background of its own uses `homeBackgroundRow`.
    func homeListLayout() -> some View {
        contentMargins(.horizontal, 0, for: .scrollContent)
            .listSectionSpacing(Space.x3)
    }

    /// A row that draws a background (Relive this night, the Archive card,
    /// Waiting to sync, By artist): the background inset 16pt like the
    /// cards, since the home lists have no margin (`homeListLayout`).
    func homeBackgroundRow<S: ShapeStyle>(_ fill: S, border: Color = .borderSubtle,
                                          verticalGap: CGFloat = Space.x1) -> some View {
        listRowInsets(EdgeInsets(top: verticalGap + Space.x2, leading: Space.x4 + Space.x3,
                                 bottom: verticalGap + Space.x2, trailing: Space.x4 + Space.x3))
            .listRowBackground(
                RoundedRectangle.brand(Radius.card).fill(fill)
                    .overlay(RoundedRectangle.brand(Radius.card).strokeBorder(border))
                    .padding(.horizontal, Space.x4)
                    .padding(.vertical, verticalGap))
            .listRowSeparator(.hidden)
    }
}

/// Title first, icon after it ("2026 ✕").
struct TrailingIconLabelStyle: LabelStyle {
    func makeBody(configuration: Configuration) -> some View {
        HStack(spacing: Space.x1) {
            configuration.title
            configuration.icon.imageScale(.small)
        }
    }
}
