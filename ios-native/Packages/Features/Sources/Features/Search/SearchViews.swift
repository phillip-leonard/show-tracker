import Core
import DesignSystem
import SwiftUI

// The Search tab (Stage 4, 4-12; PARITY F-2): search over your own shows.
// The search field finds a band, venue, city or song at once; Advanced
// search is the web's /advanced-search (every filter, presets, sort, saved
// and recent searches); By artist is the Shows page's "By artist" view; and
// "Add shows from a tour" is the web's tour browser. Searching setlist.fm
// to add one show stays under + on Shows. It all reads the shows on this
// device, so it works offline, and guests can use it on their own shows.

/// The Search tab's root.
struct SearchHome: View {
    @Environment(ShowsStore.self) private var store
    @Environment(SessionStore.self) private var session
    @Environment(SavedSearchesStore.self) private var savedSearches
    @Environment(AppRouter.self) private var router
    @State private var query = ""
    @State private var scope: QuickSearch.Scope = .all
    @State private var recent: [RecentSearch] = []
    @State private var browsingTours = false
    /// Whether the search field is active. A result closes it before
    /// opening (4.0.86): left active, the field stayed in front and the
    /// show opened behind it.
    @State private var searchActive = false
    /// The text to put back when you come back from a result, since closing
    /// the search clears it.
    @State private var returnQuery: String?

    private var uid: String? { session.user?.uid }
    private var today: String { ShowDate.today() }

    var body: some View {
        List {
            if query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                home
            } else {
                quickResults
            }
        }
        .brandScreen()
        .navigationTitle("Search")
        // Always shown: left automatic, iOS 26 tucked the field under the
        // large title until you pulled the list down, so the Search tab
        // opened with nothing to type in.
        .searchable(text: $query, isPresented: $searchActive,
                    placement: .navigationBarDrawer(displayMode: .always),
                    prompt: "Bands, venues, cities, songs")
        .searchScopes($scope, activation: .onSearchPresentation) {
            ForEach(QuickSearch.Scope.allCases) { Text($0.label).tag($0) }
        }
        .sheet(isPresented: $browsingTours) { TourBrowseSheet(start: .search) }
        .onAppear {
            reload()
            if let kept = returnQuery, query.isEmpty { query = kept }
            returnQuery = nil
        }
    }

    /// Closes the search, then opens the screen on the Search tab's stack.
    private func open(_ route: AppRoute) {
        let kept = query.trimmingCharacters(in: .whitespacesAndNewlines)
        returnQuery = kept.isEmpty ? nil : query
        searchActive = false
        router.push(route)
    }

    /// Saved searches come from Firestore (`SavedSearchesStore`), shared
    /// with the web; recent ones are this device's.
    private var saved: [SavedSearch] { savedSearches.saved }

    private func reload() {
        guard let uid else { recent = []; return }
        recent = SavedSearches(uid: uid).recent
    }

    // MARK: Home

    @ViewBuilder private var home: some View {
        Section {
            OpenRow(action: { open(AppRoute.advancedSearch) }) {
                row("Advanced search", detail: "Filter by band, place, dates, tour, rating, notes or song", symbol: "line.3.horizontal.decrease.circle")
            }
            OpenRow(action: { open(AppRoute.artistGroups) }) {
                row("By artist", detail: "Every band you've seen, with your shows of each", symbol: "music.mic")
            }
            Button { browsingTours = true } label: {
                row("Add shows from a tour", detail: "Pick a tour and tick the nights you were at", symbol: "map")
            }
            .buttonStyle(.plain)
        }
        .brandRow()

        if !saved.isEmpty {
            Section {
                ForEach(saved) { search in
                    OpenRow(action: { open(AppRoute.advancedSearchWith(search.filters)) }) {
                        Label(search.name, systemImage: "bookmark")
                            .foregroundStyle(Color.textPrimary)
                    }
                }
                .onDelete { offsets in
                    for name in offsets.map({ saved[$0].name }) { savedSearches.delete(name: name) }
                }
            } header: {
                SectionHeader("Saved searches", count: "\(saved.count)").textCase(nil)
            }
            .brandRow()
        }

        if !recent.isEmpty {
            Section {
                ForEach(recent) { item in
                    if let filters = item.filters {
                        OpenRow(action: { open(AppRoute.advancedSearchWith(filters)) }) {
                            recentLabel(item.summary)
                        }
                    } else {
                        recentLabel(item.summary)
                    }
                }
            } header: {
                SectionHeader("Recent searches", actionTitle: "Clear") {
                    if let uid { SavedSearches(uid: uid).clearRecent() }
                    recent = []
                }
                .textCase(nil)
            }
            .brandRow()
        }
    }

    private func recentLabel(_ summary: String) -> some View {
        Label {
            Text(summary).lineLimit(2).foregroundStyle(Color.textPrimary)
        } icon: {
            Image(systemName: "clock").foregroundStyle(Color.textSecondary)
        }
    }

    private func row(_ title: String, detail: String, symbol: String) -> some View {
        HStack(spacing: Space.x3) {
            Image(systemName: symbol)
                .foregroundStyle(Color.brand)
                .frame(width: 24)
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.jakarta(size: 16, weight: .semibold, relativeTo: .body))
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

    // MARK: Quick search

    /// Bands, songs, venues and your shows that match, grouped by kind
    /// (Part 6, SF15). "All" lists the first few of each with "See all";
    /// a scope lists every match of its kind.
    @ViewBuilder private var quickResults: some View {
        let r = QuickSearch.run(query, shows: store.shows, songIndex: store.songIndex)
        if !store.showsLoaded {
            Section { ProgressView("Loading your shows").frame(maxWidth: .infinity) }
                .listRowBackground(Color.clear)
        } else if nothing(in: r) {
            Section { ContentUnavailableView.search(text: query) }
                .listRowBackground(Color.clear)
        } else {
            group(.bands, r.bands) { row in
                OpenRow(action: { open(AppRoute.band(slug: BandDirectory.slug(forArtist: row.name))) }) {
                    SearchResultRow(symbol: "guitars", title: row.name, detail: row.detail, trailing: Self.shows(row.count))
                }
            }
            group(.songs, r.songs) { row in
                OpenRow(action: { open(AppRoute.song(artist: row.artistSlug, song: row.songSlug)) }) {
                    SearchResultRow(symbol: "music.note", title: row.title, detail: row.artistName, trailing: "×\(row.timesSeen)")
                }
            }
            group(.venues, r.venues) { row in
                OpenRow(action: { open(AppRoute.myShows(row.filter)) }) {
                    SearchResultRow(symbol: "mappin.and.ellipse", title: row.name, detail: row.detail, trailing: Self.shows(row.count))
                }
            }
            group(.shows, r.shows) { show in
                OpenRow(action: { open(AppRoute.show(id: show.id)) }) {
                    SearchResultRow(symbol: "ticket", title: show.artist.isEmpty ? "Unknown band" : show.artist,
                                    detail: show.venue.isEmpty ? nil : show.venue,
                                    trailing: show.isoDate.isEmpty ? show.date : show.isoDate)
                }
            }
        }
        Section {
            OpenRow(action: { open(AppRoute.advancedSearch) }) {
                Label("More filters in Advanced search", systemImage: "line.3.horizontal.decrease.circle")
                    .font(.jakarta(size: 15, weight: .semibold, relativeTo: .body))
                    .foregroundStyle(Color.brand)
            }
        }
        .brandRow()
    }

    private func nothing(in r: QuickSearch.Results) -> Bool {
        switch scope {
        case .all: r.isEmpty
        case .bands: r.bands.isEmpty
        case .songs: r.songs.isEmpty
        case .venues: r.venues.isEmpty
        case .shows: r.shows.isEmpty
        }
    }

    /// One kind's section: shown under All (the first few) or its own scope
    /// (all of them), and only when something matched.
    @ViewBuilder
    private func group<Item: Identifiable, Row: View>(_ kind: QuickSearch.Scope, _ items: [Item],
                                                       @ViewBuilder row: @escaping (Item) -> Row) -> some View {
        if (scope == .all || scope == kind), !items.isEmpty {
            let shown = scope == .all ? Array(items.prefix(QuickSearch.preview)) : items
            Section {
                ForEach(shown) { row($0) }
                if scope == .all, items.count > shown.count {
                    Button("See all \(items.count.formatted())") { scope = kind }
                        .font(.jakarta(size: 15, weight: .semibold, relativeTo: .body))
                        .foregroundStyle(Color.brand)
                }
            } header: {
                SectionHeader(kind.label, count: items.count.formatted()).textCase(nil)
            }
            .brandRow()
        }
    }

    static func shows(_ n: Int) -> String { n == 1 ? "1 show" : "\(n.formatted()) shows" }
}

/// One search result: a type icon, the name, a detail and a mono count or date.
/// A Search row that opens a screen, drawn like a `NavigationLink` row.
/// A button, so the search can close before the screen opens.
private struct OpenRow<Content: View>: View {
    let action: () -> Void
    @ViewBuilder let content: Content

    var body: some View {
        Button(action: action) {
            HStack(spacing: Space.x2) {
                content
                Spacer(minLength: 0)
                Image(systemName: "chevron.right")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(Color.textMuted)
                    .accessibilityHidden(true)
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }
}

struct SearchResultRow: View {
    let symbol: String
    let title: String
    let detail: String?
    let trailing: String

    var body: some View {
        HStack(spacing: Space.x3) {
            Image(systemName: symbol)
                .font(.system(size: 14, weight: .semibold))
                .foregroundStyle(Color.brand)
                .frame(width: 32, height: 32)
                .background(Color.brandSubtle, in: RoundedRectangle.brand(Radius.tag))
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(title)
                    .font(.jakarta(size: 15, weight: .semibold, relativeTo: .body))
                    .foregroundStyle(Color.textPrimary)
                    .lineLimit(2)
                if let detail, !detail.isEmpty {
                    Text(detail)
                        .font(.jakarta(size: 13, relativeTo: .footnote))
                        .foregroundStyle(Color.textSecondary)
                        .lineLimit(1)
                }
            }
            Spacer(minLength: Space.x2)
            Text(trailing)
                .font(.mono(.footnote, weight: .medium))
                .foregroundStyle(Color.textSecondary)
        }
        .frame(minHeight: TouchTarget.minimum)
        .accessibilityElement(children: .combine)
    }
}

// MARK: - Advanced search

/// The web's Advanced search, results first (Stage 4 TestFlight, native
/// 4.0.43): a count and the matching shows fill the screen; "Filters" opens
/// every filter in a sheet; each active filter is a chip above the results
/// that removes it; saved and recent searches are in the toolbar menu.
/// With no filter set it lists all your shows.
struct AdvancedSearchScreen: View {
    @Environment(ShowsStore.self) private var store
    @Environment(SessionStore.self) private var session
    @Environment(FriendsStore.self) private var friendsStore
    @Environment(SavedSearchesStore.self) private var savedSearches
    @State private var filters: ShowSearchFilters
    @State private var sort = ShowSearch.Sort.newest
    /// The search field every list has (`ListSearch`), on top of the filters.
    @State private var query = ""
    @State private var editing = false
    @State private var naming = false
    @State private var saveName = ""
    @State private var notice: String?
    @State private var recent: [RecentSearch] = []

    init(initial: ShowSearchFilters) {
        _filters = State(initialValue: initial)
    }

    private var uid: String? { session.user?.uid }
    private var isGuest: Bool { session.user?.isAnonymous == true }
    private var today: String { ShowDate.today() }
    /// A filter or the search is set: there are results to show.
    private var searching: Bool { filters.isActive || ListSearch.term(query) != nil }

    var body: some View {
        let tours = store.tours.values.sorted { $0.tourName.localizedStandardCompare($1.tourName) == .orderedAscending }
        let festivals = ShowSearch.festivals(store.shows)
        let friendList: [FriendEdge] = isGuest ? [] : friendsStore.friends
        let results = results()
        let chips = chips(tours: tours, festivals: festivals)
        return List {
            Section {
                chipRow(chips)
            }
            .listRowBackground(Color.clear)
            .listRowInsets(EdgeInsets(top: Space.x1, leading: 0, bottom: Space.x1, trailing: 0))

            if !store.showsLoaded {
                Section {
                    ProgressView("Loading your shows").frame(maxWidth: .infinity, minHeight: 200)
                }
                .listRowBackground(Color.clear)
            } else if !searching {
                startHere
            } else {
                let newForYou = store.newForYou
                Section {
                    if results.isEmpty {
                        ContentUnavailableView {
                            Label("No shows match", systemImage: "magnifyingglass")
                        } description: {
                            Text("Remove a filter or two.")
                        } actions: {
                            Button("Edit filters") { editing = true }
                        }
                        .listRowBackground(Color.clear)
                    }
                    ForEach(results) { match in
                        ShowCardRow(show: match.show, newForYou: newForYou[match.show.id], today: today,
                                    hint: ShowSearch.hint(match.fields))
                    }
                } header: {
                    HStack(alignment: .firstTextBaseline) {
                        Text(ShowSearch.countLine(results.count))
                            .font(.mono(.subheadline, weight: .semibold))
                            .foregroundStyle(Color.textPrimary)
                            .contentTransition(.numericText())
                            .accessibilityAddTraits(.updatesFrequently)
                        Spacer()
                        Text(sort.title)
                            .font(.jakarta(size: 13, weight: .semibold, relativeTo: .footnote))
                            .foregroundStyle(Color.textSecondary)
                            .accessibilityLabel("Sorted: \(sort.title)")
                    }
                    .textCase(nil)
                }
            }
        }
        .brandScreen()
        .animation(.default, value: chips)
        .navigationTitle("Advanced search")
        .navigationBarTitleDisplayMode(.inline)
        .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: ListSearch.prompt)
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                FilterSortButton(count: chips.count) { editing = true }
            }
            ToolbarItem(placement: .primaryAction) { searchesMenu }
        }
        .sheet(isPresented: $editing) {
            SearchFiltersSheet(filters: $filters, sort: $sort, resultCount: results.count, searching: searching,
                               tours: tours, festivals: festivals, friends: friendList)
        }
        .alert("Name this search", isPresented: $naming) {
            TextField("Name", text: $saveName)
            Button("Save") { save() }
                .disabled(saveName.trimmingCharacters(in: .whitespaces).isEmpty)
            Button("Cancel", role: .cancel) {}
        } message: {
            Text(session.user?.isAnonymous == true
                 ? "Saved searches are kept with your guest account. A name you've used before replaces that search."
                 : "Saved searches are kept with your account, on the website too. A name you've used before replaces that search.")
        }
        .notice($notice)
        .onChange(of: savedSearches.problem) { _, problem in if let problem { notice = problem } }
        .onAppear(perform: reloadSearches)
        // A search you looked at goes into Recent searches when you leave it.
        .onDisappear { record(tours: tours, festivals: festivals) }
    }

    // MARK: Before a search

    /// No filter yet: what can be searched, then saved and recent searches.
    @ViewBuilder private var startHere: some View {
        Section {
            ContentUnavailableView {
                Label("Search your shows", systemImage: "line.3.horizontal.decrease.circle")
            } description: {
                Text(store.shows.isEmpty
                     ? "Shows you add are searchable here."
                     : "By band, venue, city, dates, tour, festival, rating, your notes, a friend or a song.")
            } actions: {
                if !store.shows.isEmpty {
                    Button("Choose filters") { editing = true }
                        .buttonStyle(.borderedProminent)
                        .tint(.brand)
                        .foregroundStyle(Color.onAccent)
                        .fixedSize()
                }
            }
        }
        .listRowBackground(Color.clear)
        if !saved.isEmpty {
            Section {
                ForEach(saved) { search in
                    Button { filters = search.filters } label: {
                        Label(search.name, systemImage: "bookmark.fill")
                            .foregroundStyle(Color.textPrimary)
                    }
                }
            } header: {
                SectionHeader("Saved searches", count: "\(saved.count)")
            }
            .brandRow()
        }
        let runs = recent.filter { $0.filters != nil }
        if !runs.isEmpty {
            Section {
                ForEach(runs) { item in
                    Button { if let f = item.filters { filters = f } } label: {
                        Label(item.summary, systemImage: "clock")
                            .foregroundStyle(Color.textPrimary)
                            .lineLimit(2)
                    }
                }
            } header: {
                SectionHeader("Recent searches")
            }
            .brandRow()
        }
    }

    // MARK: Chips

    private func chips(tours: [TourIndex.Tour], festivals: [ShowSearch.FestivalOption]) -> [ShowSearch.Chip] {
        ShowSearch.chips(filters,
                         tourName: tours.first { $0.key == filters.tourKey }?.tourName,
                         festivalName: festivals.first { $0.id == filters.festivalKey }?.name,
                         friendName: friendsStore.friends.first { $0.friendUid == filters.friendUid }?.friendName,
                         day: ShowDateText.display)
    }

    /// The active filters and the search, each removable
    /// (`ActiveFilterChips`); with none, the date presets.
    @ViewBuilder private func chipRow(_ chips: [ShowSearch.Chip]) -> some View {
        let active = ([ActiveFilter.search(query) { query = "" }].compactMap { $0 })
            + chips.map { chip in ActiveFilter(id: chip.id, title: chip.label) { filters = ShowSearch.clearing(chip.field, in: filters) } }
        if active.isEmpty {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: Space.x2) {
                    ForEach(ShowSearch.Preset.allCases) { preset in
                        Button(preset.title) { filters = ShowSearch.apply(preset, to: filters, today: today) }
                            .buttonStyle(.bordered)
                            .tint(.brand)
                            .controlSize(.small)
                    }
                }
                .padding(.horizontal, Space.x4)
            }
        } else {
            ActiveFilterChips(filters: active) {
                filters = ShowSearchFilters()
                query = ""
            }
        }
    }

    // MARK: Saved and recent

    private var searchesMenu: some View {
        Menu {
            Button { saveName = ""; naming = true } label: { Label("Save search", systemImage: "bookmark") }
                .disabled(!filters.isActive || uid == nil)
            if !saved.isEmpty {
                Section("Saved searches") {
                    ForEach(saved) { search in
                        Button { filters = search.filters } label: { Label(search.name, systemImage: "bookmark.fill") }
                    }
                }
            }
            let runs = recent.filter { $0.filters != nil }
            if !runs.isEmpty {
                Section("Recent searches") {
                    ForEach(runs) { item in
                        Button { if let f = item.filters { filters = f } } label: { Label(item.summary, systemImage: "clock") }
                    }
                }
            }
            if filters.isActive {
                Divider()
                Button(role: .destructive) { filters = ShowSearchFilters() } label: { Label("Clear filters", systemImage: "xmark") }
            }
        } label: {
            Label("Saved and recent searches", systemImage: "bookmark")
        }
    }

    private var saved: [SavedSearch] { savedSearches.saved }

    private func reloadSearches() {
        guard let uid else { recent = []; return }
        recent = SavedSearches(uid: uid).recent
    }

    // MARK: Results

    /// Nothing until a filter or the search is set, as on the web
    /// (`hasActiveFilters`); the search narrows what the filters leave.
    private func results() -> [ShowSearch.Match] {
        guard searching else { return [] }
        let tourIds: Set<String>? = filters.tourKey.isEmpty ? nil : Set(store.tours[filters.tourKey]?.stops.map(\.showId) ?? [])
        let festivalIds = ShowSearch.festivalShowIds(store.shows, festivalId: filters.festivalKey)
        let matches = ShowSearch.filter(store.shows, filters, tourShowIds: tourIds, festivalShowIds: festivalIds)
            .filter { ShowList.searchMatches($0.show, text: query) }
        return ShowSearch.sorted(matches, by: sort)
    }

    private func summary(tours: [TourIndex.Tour], festivals: [ShowSearch.FestivalOption]) -> String {
        ShowSearch.summary(filters,
                           tourName: tours.first { $0.key == filters.tourKey }?.tourName,
                           festivalName: festivals.first { $0.id == filters.festivalKey }?.name,
                           friendName: friendsStore.friends.first { $0.friendUid == filters.friendUid }?.friendName)
    }

    private func record(tours: [TourIndex.Tour], festivals: [ShowSearch.FestivalOption]) {
        guard let uid, filters.isActive else { return }
        SavedSearches(uid: uid).push(summary: summary(tours: tours, festivals: festivals), filters: filters)
    }

    private func save() {
        guard let name = SavedSearchDoc.cleanName(saveName) else {
            notice = "Give the search a name of up to \(SavedSearchDoc.maxName) characters."
            return
        }
        if savedSearches.save(name: name, filters: filters) { notice = "Saved “\(name)”." }
    }
}

/// Every filter, in a sheet over the results; the count updates as you go.
private struct SearchFiltersSheet: View {
    @Environment(ShowsStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    @Binding var filters: ShowSearchFilters
    @Binding var sort: ShowSearch.Sort
    let resultCount: Int
    /// A filter or the search is set, so there's a count to show.
    let searching: Bool
    let tours: [TourIndex.Tour]
    let festivals: [ShowSearch.FestivalOption]
    let friends: [FriendEdge]

    private var today: String { ShowDate.today() }

    var body: some View {
        FilterSortSheet(showLabel: searching ? "Show \(ShowSearch.countLine(resultCount))" : "Done",
                        canClear: filters.isActive || sort != .newest,
                        clear: { filters = ShowSearchFilters(); sort = .newest }) {
                SortSection(selection: $sort, options: ShowSearch.Sort.allCases, title: \.title)
                Section {
                    HStack(spacing: Space.x2) {
                        ForEach(ShowSearch.Preset.allCases) { preset in
                            Button(preset.title) { filters = ShowSearch.apply(preset, to: filters, today: today) }
                                .buttonStyle(.bordered)
                                .tint(.brand)
                                .controlSize(.small)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .listRowBackground(Color.clear)
                .listRowInsets(EdgeInsets(top: 0, leading: Space.x4, bottom: 0, trailing: Space.x4))

                Section {
                    SuggestField("Band", text: $filters.artist, prompt: "Any band",
                                 options: ShowSearch.options(store.shows.map(\.artist)))
                    SuggestField("Venue", text: $filters.venue, prompt: "Any venue",
                                 options: ShowSearch.options(store.shows.map(\.venue)))
                    SuggestField("City", text: $filters.city, prompt: "Any city",
                                 options: ShowSearch.options(store.shows.map(\.city)))
                    SuggestField("Country", text: $filters.country, prompt: "Any country",
                                 options: ShowSearch.options(store.shows.compactMap(\.country)))
                } header: {
                    SectionHeader("Who and where")
                }
                .brandRow()

                Section {
                    DayField(title: "From", day: $filters.dateFrom)
                    DayField(title: "To", day: $filters.dateTo)
                } header: {
                    SectionHeader("When")
                }
                .brandRow()

                Section {
                    Picker("Tour", selection: $filters.tourKey) {
                        Text("Any tour").tag("")
                        ForEach(tours) { Text("\($0.tourName) (\($0.artistName))").tag($0.key) }
                    }
                    if !festivals.isEmpty {
                        Picker("Festival", selection: $filters.festivalKey) {
                            Text("Any festival").tag("")
                            ForEach(festivals) { Text($0.name).tag($0.id) }
                        }
                    }
                    Picker("Minimum rating", selection: $filters.minRating) {
                        Text("Any rating").tag(0)
                        ForEach(1...10, id: \.self) { Text("\($0)★ and up").tag($0) }
                    }
                    if !friends.isEmpty {
                        Picker("With friend", selection: $filters.friendUid) {
                            Text("Any friend").tag("")
                            ForEach(friends) { Text($0.friendName ?? "Friend").tag($0.friendUid) }
                        }
                    }
                    LabeledField("My notes contain", text: $filters.notes, prompt: "Search your notes")
                    LabeledField("Setlist song", text: $filters.song, prompt: "e.g. Tweezer")
                } header: {
                    SectionHeader("More")
                }
                .brandRow()
            }
    }
}

/// A text filter with a menu of the values in your shows (the web's datalist).
private struct SuggestField: View {
    let title: String
    @Binding var text: String
    let prompt: String
    let options: [String]

    init(_ title: String, text: Binding<String>, prompt: String, options: [String]) {
        self.title = title
        _text = text
        self.prompt = prompt
        self.options = options
    }

    var body: some View {
        HStack {
            LabeledField(title, text: $text, prompt: prompt)
            if !options.isEmpty {
                Menu {
                    if !text.isEmpty { Button("Any \(title.lowercased())") { text = "" } }
                    ForEach(options.prefix(200), id: \.self) { option in
                        Button(option) { text = option }
                    }
                } label: {
                    Image(systemName: "chevron.up.chevron.down")
                        .foregroundStyle(Color.brand)
                        .frame(minWidth: 32, minHeight: 32)
                }
                .accessibilityLabel("Pick a \(title.lowercased()) from your shows")
            }
        }
    }
}

private struct LabeledField: View {
    let title: String
    @Binding var text: String
    let prompt: String

    init(_ title: String, text: Binding<String>, prompt: String) {
        self.title = title
        _text = text
        self.prompt = prompt
    }

    var body: some View {
        LabeledContent(title) {
            TextField(title, text: $text, prompt: Text(prompt))
                .multilineTextAlignment(.trailing)
                .autocorrectionDisabled()
                .submitLabel(.search)
        }
    }
}

/// A `YYYY-MM-DD` filter: "Any" until set, then a date picker and a clear button.
private struct DayField: View {
    let title: String
    @Binding var day: String

    var body: some View {
        if let date = DayField.date(day) {
            HStack {
                DatePicker(title, selection: Binding(get: { date }, set: { day = DayField.day($0) }), displayedComponents: .date)
                Button { day = "" } label: { Image(systemName: "xmark.circle.fill").foregroundStyle(Color.textMuted) }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Clear \(title.lowercased()) date")
            }
        } else {
            LabeledContent(title) {
                Button("Any date") { day = ShowDate.today() }
                    .foregroundStyle(Color.brand)
            }
        }
    }

    static func date(_ day: String) -> Date? {
        let parts = day.split(separator: "-").compactMap { Int($0) }
        guard day.count == 10, parts.count == 3 else { return nil }
        return Calendar.current.date(from: DateComponents(year: parts[0], month: parts[1], day: parts[2]))
    }

    static func day(_ date: Date) -> String {
        let c = Calendar.current.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year ?? 1970, c.month ?? 1, c.day ?? 1)
    }
}

// MARK: - By artist

/// The Shows page's "By artist" view: every band, how many shows, your
/// average rating, and the shows under each.
struct ArtistGroupsScreen: View {
    @Environment(ShowsStore.self) private var store
    @State private var sort = ShowSearch.GroupSort.mostShows
    @State private var query = ""
    @State private var expanded: Set<String> = []

    private var today: String { ShowDate.today() }

    var body: some View {
        let groups = ShowSearch.artistGroups(store.shows, sort: sort).filter {
            query.isEmpty || $0.artist.localizedCaseInsensitiveContains(query.trimmingCharacters(in: .whitespaces))
        }
        List {
            if store.showsLoaded, store.shows.isEmpty {
                ContentUnavailableView("No shows yet", systemImage: "music.mic",
                                       description: Text("The bands you've seen are listed here once you add shows."))
            }
            Section {
                ForEach(groups) { group in
                    DisclosureGroup(isExpanded: Binding(
                        get: { expanded.contains(group.artist) },
                        set: { if $0 { expanded.insert(group.artist) } else { expanded.remove(group.artist) } }
                    )) {
                        ForEach(group.shows) { show in
                            NavigationLink(value: AppRoute.show(id: show.id)) { ShowRow(show: show, today: today) }
                        }
                        NavigationLink(value: AppRoute.band(slug: BandDirectory.slug(forArtist: group.artist))) {
                            Label("\(group.artist) band page", systemImage: "guitars")
                                .foregroundStyle(Color.brand)
                        }
                    } label: {
                        HStack(spacing: Space.x3) {
                            Text(group.artist)
                                .font(.jakarta(size: 16, weight: .semibold, relativeTo: .body))
                                .foregroundStyle(Color.textPrimary)
                                .lineLimit(1)
                            Spacer(minLength: Space.x2)
                            Text("\(group.shows.count)")
                                .font(.jakarta(size: 13, weight: .semibold, relativeTo: .footnote))
                                .monospacedDigit()
                                .padding(.horizontal, Space.x2)
                                .padding(.vertical, 2)
                                .background(Color.brandSubtle, in: Capsule())
                                .foregroundStyle(Color.brand)
                                .accessibilityLabel("\(group.shows.count) show\(group.shows.count == 1 ? "" : "s")")
                            Text(ShowSearch.average(group.averageRating) ?? "--")
                                .font(.jakarta(size: 13, weight: .semibold, relativeTo: .footnote))
                                .monospacedDigit()
                                .foregroundStyle(group.averageRating == nil ? Color.textMuted : Color.brand)
                                .frame(minWidth: 52, alignment: .trailing)
                                .accessibilityLabel(group.averageRating.map { String(format: "average rating %.1f", $0) } ?? "not rated")
                        }
                    }
                }
            } header: {
                if !groups.isEmpty { Text("\(groups.count) band\(groups.count == 1 ? "" : "s")") }
            }
            .brandRow()
        }
        .brandScreen()
        .navigationTitle("By artist")
        .navigationBarTitleDisplayMode(.inline)
        .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .automatic), prompt: "Bands")
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                Menu {
                    Picker("Sort", selection: $sort) {
                        ForEach(ShowSearch.GroupSort.allCases) { Text($0.title).tag($0) }
                    }
                } label: {
                    Label("Sort", systemImage: "arrow.up.arrow.down")
                }
            }
        }
    }
}
