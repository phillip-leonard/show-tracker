import Core
import DesignSystem
import SwiftUI

// Festivals (Stage 5, 5-3), as the web's FestivalListView and
// FestivalDetailView: your festivals, and one festival's tiles, notes,
// artists, lineup and shows by day, with "Pick from my shows", remove and
// leave. Creating, joining, editing details, entering the lineup, the
// lineup search and your picks (5-4) are in FestivalEditing.swift.
// Accounts only (DECISIONS.md "Guests"): a guest gets the account prompt.

/// "Jun 13 – 16, 2024" (`ShowDateFormat.range`), "Jun 13, 2024", "2024", or "".
func festivalWhen(_ f: Festival) -> String {
    if let start = f.startDate, !start.isEmpty {
        let end = f.endDate.flatMap { $0.isEmpty ? nil : $0 } ?? start
        return RunText.range(start, end)
    }
    return FestivalDates.year(f).map(String.init) ?? ""
}

/// The account prompt in place of Festivals for a guest.
private struct FestivalsNeedAnAccount: View {
    @State private var upgrading = false

    var body: some View {
        EmptyState("Create an account to use Festivals", systemImage: "tent",
                   message: "Group the shows you caught at a festival, and join festivals other people have added. Your shows come with you.",
                   actionTitle: "Create your account") { upgrading = true }
        .sheet(isPresented: $upgrading) { GuestUpgradeView() }
    }
}

// MARK: - The list

/// `/festivals`: your festivals, newest first, with the shared show filter.
struct FestivalsScreen: View {
    @Environment(SessionStore.self) private var session
    @Environment(FestivalsStore.self) private var store
    @Environment(ShowsStore.self) private var shows
    @Environment(AppRouter.self) private var router
    @State private var query = ""
    @State private var year: String?
    @State private var creating = false

    var body: some View {
        Group {
            if session.user?.isAnonymous == true {
                FestivalsNeedAnAccount()
            } else {
                list
            }
        }
        .navigationTitle("Festivals")
        .navigationBarTitleDisplayMode(.inline)
    }

    private var list: some View {
        let all = store.festivals ?? []
        let rows = FestivalList.rows(all, shows: shows.shows, query: query, year: year)
        let filtering = !query.trimmingCharacters(in: .whitespaces).isEmpty || year != nil
        return List {
            if store.fromCache, store.festivals != nil {
                Section {
                    Label("Offline. Showing the festivals saved on this device.", systemImage: "wifi.slash")
                        .font(.jakarta(size: 13, relativeTo: .footnote))
                        .foregroundStyle(Color.attention)
                }
                .brandRow()
            }
            if store.festivals == nil {
                Section {
                    if let problem = store.loadProblem {
                        HStack {
                            Text(problem).foregroundStyle(Color.danger)
                            Spacer()
                            Button("Try again") { store.reload() }.buttonStyle(.brandSecondary)
                        }
                    } else {
                        LoadingState("Loading your festivals")
                    }
                }
                .brandRow()
            } else if all.isEmpty {
                Section {
                    EmptyState("No festivals yet", systemImage: "tent",
                               message: "Create a festival and attach the shows you caught there: multiple artists, one event, all grouped together. If someone's already added the one you went to, you can join theirs instead.",
                               actionTitle: "New festival") { creating = true }
                }
                .listRowBackground(Color.clear)
            } else if rows.isEmpty {
                Section {
                    EmptyState("No festivals match those filters", systemImage: "line.3.horizontal.decrease.circle",
                               message: "Only festivals with a show that matches the filter are listed. Try clearing a filter to see more.",
                               actionTitle: "Clear filters") { query = ""; year = nil }
                }
                .listRowBackground(Color.clear)
            } else {
                Section {
                    ForEach(rows) { row in
                        NavigationLink(value: AppRoute.festival(id: row.festival.id)) { FestivalRow(row: row) }
                    }
                } footer: {
                    SectionFooter {
                        if filtering { Text("Counting the shows that match.") }
                    }
                }
                .brandRow()
            }
        }
        .searchable(text: $query, prompt: "Filter by band, venue or festival")
        .refreshable { await store.refresh() }
        .sheet(isPresented: $creating) {
            FestivalFormSheet(editing: nil) { festival in router.push(.festival(id: festival.id)) }
        }
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                Button { creating = true } label: { Label("New festival", systemImage: "plus") }
            }
            ToolbarItem(placement: .topBarTrailing) {
                let years = FestivalList.years(shows: shows.shows)
                if !years.isEmpty {
                    Menu {
                        Picker("Year", selection: $year) {
                            Text("Every year").tag(String?.none)
                            ForEach(years, id: \.self) { Text($0).tag(String?.some($0)) }
                        }
                    } label: {
                        Label(year ?? "Year", systemImage: year == nil ? "line.3.horizontal.decrease.circle" : "line.3.horizontal.decrease.circle.fill")
                    }
                }
            }
        }
    }
}

/// A festival: its name, when and where, and how many of your shows (none at 0).
private struct FestivalRow: View {
    let row: FestivalList.Row

    var body: some View {
        let f = row.festival
        BrandRow(f.name,
                 subtitle: [festivalWhen(f), f.location].filter { !$0.isEmpty }.joined(separator: " · "),
                 value: row.showCount > 0 ? (row.showCount == 1 ? "1 show" : "\(row.showCount) shows") : nil)
    }
}

// MARK: - One festival

/// `/festivals/?festival=<attendance id>`.
struct FestivalScreen: View {
    @Environment(SessionStore.self) private var session
    @Environment(FestivalsStore.self) private var store
    let id: String

    var body: some View {
        Group {
            if session.user?.isAnonymous == true {
                FestivalsNeedAnAccount()
            } else if let festival = store.festival(id: id) {
                FestivalPage(festival: festival)
            } else if store.festivals == nil, store.loadProblem == nil {
                LoadingState("Loading festival")
            } else {
                EmptyState("Festival not found", systemImage: "tent",
                           message: "It isn't one of your festivals. A festival link only opens for the person it belongs to.",
                           actionTitle: "Try again") { store.reload() }
            }
        }
        .navigationTitle(store.festival(id: id)?.name ?? "Festival")
        .navigationBarTitleDisplayMode(.inline)
    }
}

private struct FestivalPage: View {
    @Environment(FestivalsStore.self) private var store
    @Environment(ShowsStore.self) private var showsStore
    @Environment(AppRouter.self) private var router
    @Environment(\.dismiss) private var dismiss
    let festival: Festival

    @State private var editingNotes = false
    @State private var attaching = false
    @State private var confirmLeave = false
    @State private var leaving = false
    @State private var notice: String?
    @State private var lineupLoading = false
    @State private var editingDetails = false
    @State private var editingLineup = false
    @State private var searchingLineup = false

    private var attached: [Show] { showsStore.shows.filter { $0.festivalId == festival.id } }

    var body: some View {
        let shows = attached
        let byId = Dictionary(shows.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a })
        let stats = FestivalStats.build(shows: shows)
        let today = ShowDate.today()
        List {
            Section { header }.brandRow()
            Section { tiles(stats) }
                .listRowInsets(EdgeInsets(top: Space.x2, leading: Space.x4, bottom: Space.x2, trailing: Space.x4))
                .listRowBackground(Color.clear)
            notesSection
            if !stats.artists.isEmpty { artistsSection(stats.artists) }
            if festival.festivalId != nil, FestivalDates.isUpcoming(festival, today: today) || !festival.lineup.isEmpty || !festival.myLineup.isEmpty {
                FestivalPicksSection(festival: festival, answer: store.lineupAnswers[festival.id], loading: lineupLoading) { editingLineup = true }
            } else if !festival.myLineup.isEmpty {
                FestivalPicksSection(festival: festival, answer: nil, loading: false) { editingLineup = true }
            }
            showsSections(stats: stats, byId: byId, today: today)
        }
        // 16pt sides, like every detail page (4.0.101).
        .contentMargins(.horizontal, Space.x4, for: .scrollContent)
        .refreshable { await store.refresh() }
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                Button { attaching = true } label: { Label("Add shows", systemImage: "plus") }
            }
            ToolbarItem(placement: .primaryAction) {
                Menu {
                    Button { attaching = true } label: { Label("Pick from my shows", systemImage: "music.note.list") }
                    Button { searchingLineup = true } label: { Label("Search the lineup", systemImage: "magnifyingglass") }
                    if festival.lineup.isEmpty, festival.festivalId != nil {
                        Button { editingLineup = true } label: {
                            Label(festival.myLineup.isEmpty ? "Enter the lineup" : "Edit the lineup", systemImage: "list.bullet")
                        }
                    }
                    if festival.isCreator || festival.unmigrated {
                        Button { editingDetails = true } label: { Label("Edit festival", systemImage: "pencil") }
                    }
                    Button { editingNotes = true } label: { Label(festival.notes.isEmpty ? "Add a note" : "Edit your note", systemImage: "square.and.pencil") }
                    Divider()
                    Button(role: .destructive) { confirmLeave = true } label: { Label("Leave festival", systemImage: "rectangle.portrait.and.arrow.right") }
                } label: {
                    Label("More", systemImage: "ellipsis")
                }
                .disabled(leaving)
            }
        }
        .sheet(isPresented: $attaching) { AttachShowsSheet(festival: festival) }
        .sheet(isPresented: $editingNotes) { FestivalNotesSheet(festival: festival) }
        .sheet(isPresented: $editingDetails) { FestivalFormSheet(editing: festival) { _ in notice = "Saved. Everyone who added this festival sees the change." } }
        .sheet(isPresented: $editingLineup) { LineupEditorSheet(festival: festival) { Task { await askLineup() } } }
        .sheet(isPresented: $searchingLineup) { LineupSearchSheet(festival: festival) }
        .confirmationDialog("Leave this festival?", isPresented: $confirmLeave, titleVisibility: .visible) {
            Button("Leave festival", role: .destructive) { Task { await leave() } }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("This removes \(festival.name) from your festivals and takes your notes for it with it. Every show you had attached is kept: they go back to being ordinary shows in your history. "
                 + (festival.isCreator ? "You created this festival, but leaving doesn't remove it for anyone else who's added it." : "Nobody else's copy of this festival is affected."))
        }
        .notice($notice)
        .task(id: festival.id) {
            // The shared lineup (Ticketmaster's, fetched at most daily by the
            // server, for an upcoming festival) and your picks of it, or of
            // the one you typed (as the web asks).
            guard store.lineupAnswers[festival.id] == nil, festival.festivalId != nil,
                  FestivalDates.isUpcoming(festival, today: ShowDate.today()) || !festival.lineup.isEmpty || !festival.myLineup.isEmpty else { return }
            await askLineup()
        }
    }

    // MARK: Header

    private var header: some View {
        VStack(alignment: .leading, spacing: Space.x2) {
            Text(festival.name)
                .font(.pageTitle)
                .foregroundStyle(Color.textPrimary)
                .accessibilityAddTraits(.isHeader)
            let line = [festivalWhen(festival), festival.location].filter { !$0.isEmpty }.joined(separator: " · ")
            if !line.isEmpty {
                Text(line)
                    .font(.jakarta(size: 15, relativeTo: .subheadline))
                    .foregroundStyle(Color.textSecondary)
            }
            if festival.isCutShort {
                Label {
                    Text("**Cut short.** \(festival.catalogNote ?? "This edition ended early.")")
                } icon: { Image(systemName: "cloud.bolt") }
                    .font(.jakarta(size: 13, relativeTo: .footnote))
                    .foregroundStyle(Color.textSecondary)
            }
            if festival.unavailable {
                Label("This festival isn't available any more. Your shows and notes are still here, and you can leave it.", systemImage: "exclamationmark.triangle")
                    .font(.jakarta(size: 13, relativeTo: .footnote))
                    .foregroundStyle(Color.attention)
            } else if festival.festivalId != nil, !festival.isCreator {
                Label(festival.isSeeded
                      ? "From the MySetlists festival catalog, so its name, dates and location are fixed. Your shows and notes here are yours alone."
                      : "Added by another user: its name, dates and location are theirs to change. Your shows and notes here are yours alone.",
                      systemImage: festival.isSeeded ? "book" : "person.2")
                    .font(.jakarta(size: 13, relativeTo: .footnote))
                    .foregroundStyle(Color.textMuted)
            }
        }
        .padding(.vertical, Space.x1)
    }

    /// Shows, artists, days and the average rating, as `StatTile`s (Part
    /// 7b); a tile with nothing to count is left out, never shown as 0.
    private func tiles(_ stats: FestivalStats) -> some View {
        StatGrid([
            .count(stats.showCount, one: "show attended", many: "shows attended", accent: true),
            .count(stats.artistCount, one: "artist", many: "artists"),
            .count(stats.dayCount, one: "day", many: "days"),
            stats.avgRating.map { StatTile.Model(value: RatingFormat.text($0), label: "avg rating") },
        ])
    }

    // MARK: Notes and artists

    private var notesSection: some View {
        Section {
            Button { editingNotes = true } label: {
                Text(festival.notes.isEmpty ? "Add a note…" : festival.notes)
                    .font(.jakarta(size: 15, relativeTo: .body))
                    .italic(festival.notes.isEmpty)
                    .foregroundStyle(festival.notes.isEmpty ? Color.textMuted : Color.textPrimary)
                    .frame(maxWidth: .infinity, alignment: .leading)
            }
            .buttonStyle(.plain)
            .accessibilityHint("Edits your note for this festival")
        } header: {
            SectionHeader("Notes")
        }
        .brandRow()
    }

    private func artistsSection(_ artists: [String]) -> some View {
        Section {
            ForEach(artists, id: \.self) { artist in
                NavigationLink(value: AppRoute.band(slug: BandDirectory.slug(forArtist: artist))) { Text(artist) }
            }
        } header: {
            SectionHeader("Artists")
        }
        .brandRow()
    }

    // MARK: Shows

    @ViewBuilder
    private func showsSections(stats: FestivalStats, byId: [String: Show], today: String) -> some View {
        if stats.days.isEmpty {
            Section {
                VStack(alignment: .leading, spacing: Space.x3) {
                    Text("No shows attached yet.")
                        .font(.jakarta(size: 15, relativeTo: .body))
                        .foregroundStyle(Color.textSecondary)
                    VStack(spacing: Space.x2) {
                        Button { searchingLineup = true } label: {
                            Label("Search the lineup", systemImage: "magnifyingglass")
                        }
                        .buttonStyle(.brandPrimary)
                        Button { attaching = true } label: {
                            Label("Pick from my shows", systemImage: "music.note.list")
                        }
                        .buttonStyle(.brandSecondary)
                    }
                    .controlSize(.large)
                }
                .padding(.vertical, Space.x2)
            } header: {
                SectionHeader("Shows")
            }
            .brandRow()
        } else {
            ForEach(stats.days) { day in
                Section {
                    ForEach(day.showIds, id: \.self) { id in
                        if let show = byId[id] {
                            // Show cards, the setlist first (Part 7b).
                            NavigationLink(value: AppRoute.show(id: show.id)) {
                                ShowCard(ShowCard.Model(show, newForYou: nil, festival: nil, today: today), setLineLimit: 1)
                            }
                                .listRowInsets(EdgeInsets(top: Space.x1, leading: Space.x4, bottom: Space.x1, trailing: Space.x4))
                                .listRowBackground(Color.clear)
                                .listRowSeparator(.hidden)
                                .swipeActions(edge: .trailing) {
                                    Button(role: .destructive) { Task { await remove(show) } } label: {
                                        Label("Remove from festival", systemImage: "minus.circle")
                                    }
                                }
                                .contextMenu {
                                    Button(role: .destructive) { Task { await remove(show) } } label: {
                                        Label("Remove from festival", systemImage: "minus.circle")
                                    }
                                }
                                .accessibilityAction(named: "Remove from festival") { Task { await remove(show) } }
                        }
                    }
                }
                .brandRow()
            }
        }
    }

    private func askLineup() async {
        lineupLoading = true
        defer { lineupLoading = false }
        _ = await store.lineup(for: festival)
    }

    private func remove(_ show: Show) async {
        do {
            try await showsStore.setFestival(nil, showIds: [show.id])
            notice = "Removed \(show.artist) from the festival."
        } catch {
            notice = "Couldn't remove that show. Try again."
        }
    }

    private func leave() async {
        leaving = true
        defer { leaving = false }
        do {
            try await store.leave(festivalId: festival.id)
            dismiss()
        } catch {
            notice = error.message ?? "Couldn't leave the festival. Try again."
        }
    }
}

// MARK: - Notes

private struct FestivalNotesSheet: View {
    @Environment(FestivalsStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    let festival: Festival
    @State private var text = ""
    @State private var saving = false
    @State private var problem: String?

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    TextEditor(text: $text)
                        .frame(minHeight: 160)
                        .accessibilityLabel("Your note")
                } footer: {
                    SectionFooter {
                        Text(problem ?? "Only you can see your notes.")
                            .foregroundStyle(problem == nil ? Color.textSecondary : Color.danger)
                    }
                }
                .brandRow()
            }
            .brandScreen()
            // Titled like the show's note editor (4.0.103).
            .navigationTitle(festival.notes.isEmpty ? "Add a note" : "Your note")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ConfirmToolbarItem {
                    Button {
                        Task {
                            saving = true
                            defer { saving = false }
                            do {
                                try await store.saveNotes(text, festivalId: festival.id)
                                dismiss()
                            } catch {
                                problem = "Couldn't save your note. Try again."
                            }
                        }
                    } label: { if saving { ProgressView() } else { Text("Save") } }
                    .disabled(saving)
                }
            }
        }
        .onAppear { text = festival.notes }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
    }
}

// MARK: - Pick from my shows

/// The question when shows being added are already in another festival, the
/// same wherever it's asked (Pick from my shows, Search the lineup).
enum FestivalMoveCopy {
    /// "Move 1 show to this festival?", "Move 3 shows to this festival?"
    static func title(_ count: Int) -> String {
        count == 1 ? "Move 1 show to this festival?" : "Move \(count) shows to this festival?"
    }

    static func button(_ count: Int) -> String {
        count == 1 ? "Move it here" : "Move them here"
    }

    /// What happens, then each show and the festival it's in now.
    @MainActor static func message(_ shows: [Show], festivals: FestivalsStore) -> String {
        let lead = shows.count == 1 ? "It's part of another festival now." : "They're part of another festival now."
        let list = shows.map { "\($0.artist), \(ShowDateText.display($0.date)) (in \(festivals.name(forAttendanceId: $0.festivalId) ?? "another festival"))" }
        return ([lead] + list).joined(separator: "\n")
    }
}

/// `AttachShowsModal`: search by band, venue or date; inside the festival's
/// dates (or its year) unless asked; several at once. A show already in
/// another festival is moved only after asking.
struct AttachShowsSheet: View {
    @Environment(ShowsStore.self) private var showsStore
    @Environment(FestivalsStore.self) private var festivals
    @Environment(\.dismiss) private var dismiss
    let festival: Festival
    @State private var query = ""
    @State private var anyDate = false
    @State private var selected: Set<String> = []
    @State private var conflicts: [Show] = []
    @State private var confirmMove = false
    @State private var saving = false
    @State private var problem: String?

    var body: some View {
        let candidates = FestivalList.attachCandidates(showsStore.shows, festival: festival, query: query, anyDate: anyDate)
        let today = ShowDate.today()
        NavigationStack {
            List {
                if FestivalList.hasWindow(festival) {
                    Section {
                        Toggle("Show shows outside \(festivalWhen(festival))", isOn: $anyDate)
                    }
                    .brandRow()
                }
                if let problem {
                    Section { Text(problem).foregroundStyle(Color.danger) }.brandRow()
                }
                Section {
                    if candidates.isEmpty {
                        Text("No matching shows.")
                            .foregroundStyle(Color.textSecondary)
                    }
                    ForEach(candidates) { show in
                        Button { toggle(show.id) } label: {
                            HStack(spacing: Space.x3) {
                                Image(systemName: selected.contains(show.id) ? "checkmark.circle.fill" : "circle")
                                    .font(.title3)
                                    .foregroundStyle(selected.contains(show.id) ? Color.brand : Color.textMuted)
                                    .accessibilityHidden(true)
                                ShowRow(show: show, today: today)
                            }
                        }
                        .buttonStyle(.plain)
                        .accessibilityAddTraits(selected.contains(show.id) ? .isSelected : [])
                    }
                }
                .brandRow()
            }
            .brandScreen()
            .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Search by artist, venue, or date")
            .navigationTitle("Add shows to festival")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ConfirmToolbarItem {
                    Button {
                        Task { await submit(force: false) }
                    } label: {
                        if saving { ProgressView() } else { Text(selected.count == 1 ? "Add 1 show" : "Add \(selected.count) shows") }
                    }
                    .disabled(selected.isEmpty || saving)
                }
            }
            .alert(FestivalMoveCopy.title(conflicts.count), isPresented: $confirmMove) {
                Button(FestivalMoveCopy.button(conflicts.count), role: .destructive) { Task { await submit(force: true) } }
                Button("Cancel", role: .cancel) {}
            } message: {
                Text(FestivalMoveCopy.message(conflicts, festivals: festivals))
            }
        }
    }

    private func toggle(_ id: String) {
        if selected.contains(id) { selected.remove(id) } else { selected.insert(id) }
    }

    private func submit(force: Bool) async {
        let ids = Array(selected)
        if !force {
            conflicts = FestivalList.conflicts(ids, shows: showsStore.shows, festivalId: festival.id)
            if !conflicts.isEmpty { confirmMove = true; return }
        }
        saving = true
        defer { saving = false }
        do {
            try await showsStore.setFestival(festival.id, showIds: ids)
            dismiss()
        } catch {
            problem = "Couldn't add those shows. Try again."
        }
    }
}
