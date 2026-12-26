import Core
import DesignSystem
import SwiftUI

/// Add or edit an upcoming show: written straight to
/// `users/{uid}/upcomingShows`, field by field, with the web's rules
/// (`UpcomingShowRules`, fixtures/upcoming-shows/).
struct UpcomingForm: View {
    @Environment(ShowsStore.self) private var store
    @Environment(SessionStore.self) private var session
    @Environment(\.dismiss) private var dismiss
    let editing: UpcomingShow?
    /// Where to start typing: the city, from the page's "Add city".
    var startAt: Field?
    /// A listed date to fill the form from ("I'm going"), in a sheet of its own.
    var listing: UpcomingInput?
    var onSaved: (String) -> Void = { _ in }

    @State private var band = ""
    @State private var venue = ""
    @State private var city = ""
    @State private var date = Date()
    @State private var time = ""
    @State private var notes = ""
    @State private var problem: String?
    @State private var duplicateId: String?
    @State private var loaded = false
    @State private var saving = false
    @State private var bucketList: [BucketListVenue] = []
    @State private var cities: [String] = []
    @FocusState private var focus: Field?

    enum Field { case band, venue, city, time, notes }

    private var canSave: Bool {
        !band.trimmingCharacters(in: .whitespaces).isEmpty && !venue.trimmingCharacters(in: .whitespaces).isEmpty
    }

    var body: some View {
        Form {
            Section {
                TextField("Band", text: $band).textInputAutocapitalization(.words)
                    .focused($focus, equals: .band).submitLabel(.next).onSubmit { focus = .venue }
                TextField("Venue", text: $venue).textInputAutocapitalization(.words)
                    .focused($focus, equals: .venue).submitLabel(.next).onSubmit { focus = .city }
                TextField("City", text: $city).textInputAutocapitalization(.words)
                    .focused($focus, equals: .city).submitLabel(.next).onSubmit { focus = .time }
                if city.trimmingCharacters(in: .whitespaces).isEmpty {
                    ForEach(cities, id: \.self) { place in
                        Button { city = place } label: { Label("Use \(place)", systemImage: "mappin.and.ellipse") }
                            .buttonStyle(.brandTertiary)
                            .accessibilityHint("Fills in the city")
                    }
                }
                DatePicker("Date", selection: $date, in: Calendar.current.startOfDay(for: Date())..., displayedComponents: .date)
                TextField("Time (optional)", text: $time)
                    .focused($focus, equals: .time).submitLabel(.done).onSubmit { Task { await save() } }
            } footer: {
                SectionFooter { Text("The city brings the map and what's nearby.") }
            }
            .brandRow()
            Section {
                TextField("Notes (seats, who's going)", text: $notes, axis: .vertical).lineLimit(2...5)
                    .focused($focus, equals: .notes)
            }
            .brandRow()
        }
        .brandScreen()
        .navigationTitle(editing == nil ? "Upcoming show" : "Edit upcoming show")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ConfirmToolbarItem {
                Button { Task { await save() } } label: {
                    if saving { ProgressView() } else { Text(editing == nil ? "Add" : "Save") }
                }
                .disabled(saving || !canSave)
            }
            if editing != nil || listing != nil {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
            }
        }
        .alert("Not saved", isPresented: Binding(get: { problem != nil }, set: { if !$0 { problem = nil } })) {
            Button("OK", role: .cancel) {}
        } message: { Text(problem ?? "") }
        .alert("Already on your list", isPresented: Binding(get: { duplicateId != nil }, set: { if !$0 { duplicateId = nil } })) {
            Button("Open it") { if let id = duplicateId { onSaved(id) } }
            Button("OK", role: .cancel) {}
        } message: { Text("You already have this band on this day as an upcoming show.") }
        .onAppear(perform: load)
        .task(id: session.user?.uid) {
            guard let uid = session.user?.uid else { return }
            bucketList = (try? await BucketListService.venues(uid: uid)) ?? []
        }
        .task(id: Suggesting(venue: venue, venues: bucketList.count, shows: store.shows.count)) {
            // A pause in the typing.
            try? await Task.sleep(for: .milliseconds(250))
            guard !Task.isCancelled else { return }
            cities = VenueCities.suggestions(for: venue, in: VenueCities.known(shows: store.shows, bucketList: bucketList))
        }
        .task {
            guard let startAt else { return }
            // A field in a sheet takes the keyboard once the sheet is up.
            try? await Task.sleep(for: .milliseconds(500))
            focus = startAt
        }
    }

    private struct Suggesting: Hashable { var venue: String; var venues: Int; var shows: Int }

    private func load() {
        guard !loaded else { return }
        loaded = true
        guard let show = editing.map(UpcomingInput.init) ?? listing else { return }
        band = show.artist; venue = show.venue; city = show.city; time = show.time; notes = show.notes
        if let d = ShowDateText.date(show.date) { date = d }
    }

    private func save() async {
        guard !saving, canSave else { return }
        saving = true
        defer { saving = false }
        focus = nil
        let day = ManualShowForm.isoDay(date)
        var input = editing.map(UpcomingInput.init) ?? UpcomingInput()
        if let listing {
            input = listing.reviewed(artist: band, venue: venue, city: city, date: day, time: time, notes: notes)
        } else {
            input.artist = band; input.venue = venue; input.city = city
            input.date = day; input.time = time; input.notes = notes
        }
        let outcome = editing == nil ? await store.addUpcoming(input) : await store.updateUpcoming(id: editing!.id, input)
        switch outcome {
        case .saved(let id):
            if editing != nil { dismiss() }
            onSaved(id)
        case .problem(let text): problem = text
        case .duplicate(let id): duplicateId = id
        }
    }
}

/// An upcoming show: when and where; the morning after, "I went", which
/// moves it to your shows with its setlist; the venue's map, what's nearby
/// and what to know; who's going; notes. Edit and Delete are in the menu.
struct UpcomingDetail: View {
    @Environment(ShowsStore.self) private var store
    @Environment(FriendsStore.self) private var friends
    @Environment(SessionStore.self) private var session
    @Environment(AppRouter.self) private var router
    @Environment(\.dismiss) private var dismiss
    let id: String
    @State private var editing: Edit?
    @State private var confirmingDelete = false
    @State private var flow = AddFlow()
    @State private var tagging = false
    @State private var statuses: [String: String] = [:]
    @State private var notice: String?

    private struct Edit: Identifiable {
        var startAt: UpcomingForm.Field?
        var id: Int { startAt.hashValue }
    }

    var body: some View {
        Group {
            if let show = store.upcomingShow(id: id) {
                content(show)
            } else if !store.upcomingLoaded {
                LoadingState("Loading the show")
            } else {
                EmptyState("That upcoming show isn't here any more", systemImage: "calendar",
                           message: "It may have been moved to your shows, or deleted.")
            }
        }
        .navigationBarTitleDisplayMode(.inline)
    }

    private func content(_ show: UpcomingShow) -> some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Space.x6) {
                ShowHeader(date: show.date, time: show.time, artist: show.artist, venue: show.venue, city: show.city, state: nil, festival: nil,
                           bandSlug: show.artist.isEmpty ? nil : BandDirectory.slug(forArtist: show.artist))
                if UpcomingShowRules.canMarkAttended(show) {
                    Notice(title: "Did you go?", text: "Move it to your shows. The setlist comes from setlist.fm or the band's archive when there is one.",
                           symbol: "checkmark.seal", tint: .brand,
                           action: ("I went", { flow.run { await store.markAttended(show) } }), prominent: true)
                }
                if show.date >= ShowDate.today() {
                    ShowVenueSections(venue: show.venue, city: show.city) { editing = Edit(startAt: .city) }
                }
                if session.user?.isAnonymous != true {
                    // Who's going (Stage 3, Part 3b): accounts only. What each
                    // friend answered comes from the caller's own tags.
                    TaggedWithCard(taggedUids: show.taggedFriendUids, taggedBy: show.taggedBy, statuses: statuses, upcoming: true,
                                   onTag: { tagging = true },
                                   onRemove: { uid, name in Task { notice = await friends.untag(upcomingId: show.id, friendUid: uid, name: name) } })
                        .task(id: show.taggedFriendUids) { statuses = await friends.sentTagStatuses(upcomingId: show.id) }
                }
                if let notes = show.notes, !notes.isEmpty {
                    Text(notes)
                        .font(.jakarta(size: 15, relativeTo: .body))
                        .foregroundStyle(Color.textSecondary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .brandCard(radius: Radius.xl2)
                }
            }
            .padding(.horizontal, Space.x4)
            .padding(.top, Space.x2)
            .frame(maxWidth: 720, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
        .navigationTitle(show.artist)
        .scrollingTitle(show.artist)
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                Menu {
                    Button { editing = Edit() } label: { Label("Edit show", systemImage: "pencil") }
                    Divider()
                    Button(role: .destructive) { confirmingDelete = true } label: { Label("Delete show", systemImage: "trash") }
                } label: { Label("More", systemImage: "ellipsis") }
                .confirmationDialog("Delete this upcoming show?", isPresented: $confirmingDelete, titleVisibility: .visible) {
                    Button("Delete show", role: .destructive) { dismiss(); store.deleteUpcoming(id: show.id) }
                } message: { Text("\(show.artist), \(ShowDateText.display(show.date)). This can't be undone.") }
            }
        }
        .overlay { if flow.busy { ProgressView("Finding the setlist").padding().background(.regularMaterial, in: RoundedRectangle.brand()) } }
        .sheet(item: $editing) { edit in NavigationStack { UpcomingForm(editing: show, startAt: edit.startAt) } }
        .sheet(isPresented: $tagging) {
            TagFriendsSheet(target: .upcoming(show.id), band: show.artist, alreadyTagged: show.taggedFriendUids) { notice = $0 }
        }
        .notice($notice)
        .addOutcomeHandling(flow) { route in
            guard let route else { return }
            router.paths[.shows] = [route]
        }
    }
}
