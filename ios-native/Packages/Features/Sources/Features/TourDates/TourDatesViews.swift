import Core
import DesignSystem
import SwiftUI

// Tour dates (4.2.7): upcoming shows from the bands you follow, in Me →
// Library and on each followed band's page. "Tours" beside it is something
// else: the past tours in your own shows.

/// Me → Library → Tour dates: every date by month, from the bands you follow
/// or (4.2.20) at the venues on your bucket list, for one of them or near home.
struct TourDatesScreen: View {
    enum Part: String, CaseIterable, Identifiable {
        case bands = "Bands", venues = "Venues"
        var id: String { rawValue }
    }

    @Environment(SessionStore.self) private var session
    @Environment(AppRouter.self) private var router
    @State private var part: Part
    @State private var answer: TourDatesAnswer?
    @State private var problem: String?
    @State private var band: String?
    @State private var venueAnswer: VenueDatesAnswer?
    @State private var venueProblem: String?
    @State private var venue: String?
    @State private var nearOnly = false
    @State private var flow = TourDateFlow()

    init(part: Part = .bands) { _part = State(initialValue: part) }

    private var follows: [FollowedBand] { session.profile?.favoriteArtists ?? [] }
    private var service: VenueDatesService { .shared }

    var body: some View {
        List {
            Section {
                Picker("Dates from", selection: $part) {
                    ForEach(Part.allCases) { Text($0.rawValue).tag($0) }
                }
                .pickerStyle(.segmented)
            }
            .listRowInsets(EdgeInsets())
            .listRowBackground(Color.clear)
            .listSectionSpacing(Space.x3)
            switch part {
            case .bands: bandContent
            case .venues: venueContent
            }
        }
        .contentMargins(.top, Space.x2, for: .scrollContent)
        .refreshable {
            switch part {
            case .bands: await load(fresh: true)
            case .venues: await loadVenues(fresh: true)
            }
        }
        .navigationTitle("Tour dates")
        .navigationBarTitleDisplayMode(.inline)
        .task(id: follows.map(\.name)) { await load() }
        .task(id: "\(part.rawValue)|\(service.revision)") { if part == .venues { await loadVenues() } }
        .tourDateList(flow)
    }

    /// An empty, loading or failed state as a row, so the switch stays above it.
    private func state(@ViewBuilder _ content: () -> some View) -> some View {
        Section { content().frame(maxWidth: .infinity, minHeight: 320) }
            .listRowBackground(Color.clear)
            .listRowSeparator(.hidden)
    }

    // MARK: Bands

    @ViewBuilder
    private var bandContent: some View {
        if follows.isEmpty {
            state {
                EmptyState("No bands followed yet", systemImage: "calendar",
                           message: "Follow a band and its upcoming shows appear here.",
                           actionTitle: "Follow bands") { router.push(.followedBands) }
            }
        } else if let answer {
            bandList(answer)
        } else if let problem {
            state {
                EmptyState("Tour dates couldn't load", systemImage: "wifi.exclamationmark", message: problem,
                           actionTitle: "Try again") { self.problem = nil; Task { await load(fresh: true) } }
            }
        } else {
            state { LoadingState("Loading tour dates") }
        }
    }

    @ViewBuilder
    private func bandList(_ answer: TourDatesAnswer) -> some View {
        let near = nearOnly && answer.nearMiles != nil
        let quiet = near ? [] : answer.bands.filter { $0.dates.isEmpty && (band == nil || $0.name == band) }
        filters("Band", all: "All bands", options: answer.bands.map { ($0.name, $0.name) }, selection: $band, nearMiles: answer.nearMiles)
        months(answer.months(band: band, nearOnly: near),
               empty: near ? "No upcoming dates near home." : "No upcoming dates found right now.", marksFollows: false)
        if !quiet.isEmpty {
            Section {
                ForEach(quiet) { b in
                    HStack {
                        BrandRow(b.name, subtitle: b.emptyReason, titleColor: .amber)
                        if let page = b.tourPageURL {
                            Button("Tour page") { router.show(page) }
                                .buttonStyle(.brandTertiary)
                                .accessibilityLabel("\(b.name)'s tour page")
                        }
                    }
                }
            } header: {
                SectionHeader("No dates listed")
            }
            .brandRow()
        }
        footer("Tap a date for its map and what's nearby. Checked once a day with Ticketmaster, the emails bands send, and a few bands' own websites. Shows sold elsewhere can be missing, so check the band's site before you make plans.")
    }

    // MARK: Venues

    @ViewBuilder
    private var venueContent: some View {
        if let venueAnswer {
            if venueAnswer.venues.isEmpty {
                state {
                    EmptyState("No venues on your bucket list", systemImage: "building.columns",
                               message: "Add a venue and every upcoming concert there appears here, by any band.",
                               actionTitle: "Add venues") { router.push(.bucketListVenues) }
                }
            } else {
                venueList(venueAnswer)
            }
        } else if let venueProblem {
            state {
                EmptyState("Your venues' shows couldn't load", systemImage: "wifi.exclamationmark", message: venueProblem,
                           actionTitle: "Try again") { self.venueProblem = nil; Task { await loadVenues(fresh: true) } }
            }
        } else {
            state { LoadingState("Loading your venues' shows") }
        }
    }

    @ViewBuilder
    private func venueList(_ answer: VenueDatesAnswer) -> some View {
        let near = nearOnly && answer.nearMiles != nil
        let quiet = near ? [] : answer.venues.filter { $0.dates.isEmpty && (venue == nil || $0.id == venue) }
        let partial = answer.venues.filter { $0.partialNote != nil && (venue == nil || $0.id == venue) }
        filters("Venue", all: "All venues", options: answer.venues.map { ($0.id, $0.name) }, selection: $venue, nearMiles: answer.nearMiles)
        months(answer.months(venue: venue, nearOnly: near),
               empty: near ? "No upcoming shows near home." : "No upcoming shows found right now.", marksFollows: true)
        if !quiet.isEmpty {
            Section {
                ForEach(quiet) { venueRow($0, note: $0.emptyReason) }
            } header: {
                SectionHeader("No shows listed")
            }
            .brandRow()
        }
        if !partial.isEmpty {
            Section {
                ForEach(partial) { venueRow($0, note: $0.partialNote ?? "") }
            } header: {
                SectionHeader("May be missing shows")
            }
            .brandRow()
        }
        footer(VenueDatesCopy.source)
    }

    @ViewBuilder
    private func venueRow(_ v: VenueDates, note: String) -> some View {
        if let key = v.key {
            NavigationLink(value: AppRoute.venue(key: key)) { BrandRow(v.name, subtitle: note, wrapsSubtitle: true) }
        } else {
            BrandRow(v.name, subtitle: note, wrapsSubtitle: true)
        }
    }

    // MARK: Shared

    private func filters(_ title: String, all: String, options: [(id: String, name: String)], selection: Binding<String?>, nearMiles: Int?) -> some View {
        let picked = options.first { $0.id == selection.wrappedValue }?.name
        return Section {
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: Space.x2) {
                    Menu {
                        Picker(title, selection: selection) {
                            Text(all).tag(String?.none)
                            ForEach(options, id: \.id) { Text($0.name).tag(String?.some($0.id)) }
                        }
                    } label: {
                        ChipLabel(picked ?? all, systemImage: "chevron.down", state: picked == nil ? .unselected : .selected)
                            .frame(minHeight: TouchTarget.minimum)
                    }
                    if let nearMiles {
                        Chip("Within \(nearMiles) miles of home", state: nearOnly ? .selected : .unselected) { nearOnly.toggle() }
                    }
                }
            }
            .listRowInsets(EdgeInsets())
        }
        .listRowBackground(Color.clear)
    }

    @ViewBuilder
    private func months(_ months: [TourDatesAnswer.Month], empty: String, marksFollows: Bool) -> some View {
        if months.isEmpty {
            Text(empty)
                .foregroundStyle(Color.textSecondary)
                .brandRow()
        }
        ForEach(months) { month in
            Section {
                ForEach(month.rows) { row in
                    TourDateRow(picked: PickedTourDate(band: row.band, date: row.date),
                                followNote: marksFollows ? row.followNote(follows) : nil, flow: flow)
                }
            } header: {
                SectionHeader(month.title)
            }
            .brandRow()
        }
    }

    private func footer(_ text: String) -> some View {
        Section {
        } footer: {
            SectionFooter { Text(text) }
        }
    }

    private func load(fresh: Bool = false) async {
        guard let uid = session.user?.uid, !follows.isEmpty else { return }
        do {
            answer = try await TourDatesService.shared.load(uid: uid, follows: follows, api: session.api, fresh: fresh)
            problem = nil
            if let band, answer?.band(band) == nil { self.band = nil }
        } catch {
            if !error.isCancellation, answer == nil { problem = error.message ?? "Something went wrong. Try again in a moment." }
        }
    }

    private func loadVenues(fresh: Bool = false) async {
        guard let uid = session.user?.uid else { return }
        do {
            venueAnswer = try await service.load(uid: uid, api: session.api, fresh: fresh)
            venueProblem = nil
            if let venue, venueAnswer?.venues.contains(where: { $0.id == venue }) != true { self.venue = nil }
        } catch {
            if !error.isCancellation, venueAnswer == nil { venueProblem = error.message ?? "Something went wrong. Try again in a moment." }
        }
    }
}

/// One upcoming date: the day, the band (left out on that band's own page),
/// the venue and city, where it came from, its link and "I'm going".
/// Tapping the date opens it (`UpcomingDateSheet`).
struct TourDateRow: View {
    @Environment(AppRouter.self) private var router
    @Environment(\.dynamicTypeSize) private var typeSize
    let picked: PickedTourDate
    var namesBand = true
    /// False on the venue's own page.
    var namesVenue = true
    /// Which band here you follow, in a list of any band's shows.
    var followNote: String?
    let flow: TourDateFlow

    private var date: TourDate { picked.date }
    private var band: String? { namesBand ? picked.band : nil }

    var body: some View {
        VStack(alignment: .leading, spacing: Space.x2) {
            row
            if flow.offer == picked { TicketOffer(picked: picked, flow: flow, onCard: true) }
        }
    }

    private var row: some View {
        let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: Space.x2)) : AnyLayout(HStackLayout(spacing: Space.x3))
        return layout {
            Button { flow.opened = picked } label: { text }
                .buttonStyle(.plain)
                .accessibilityLabel(spoken)
                .accessibilityHint("Shows the map and what's nearby")
            VStack(alignment: typeSize.isAccessibilitySize ? .leading : .trailing, spacing: 0) {
                if let link = date.link {
                    Button(date.linkTitle) { flow.show(link, for: picked) }
                        .accessibilityLabel("\(date.linkTitle), \(band ?? date.venue ?? ""), \(ShowDateFormat.spoken(date.date))")
                }
                // The question has its own "I'm going".
                if flow.offer != picked { GoingButton(picked: picked, flow: flow) { router.push(.upcomingShow(id: $0)) } }
            }
            .buttonStyle(.brandTertiary)
            .fixedSize()
        }
    }

    private var text: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(ShowDateFormat.short.string(date.date))
                .font(.showDate)
                .foregroundStyle(Color.textSecondary)
            HStack(spacing: Space.x1) {
                Text(band ?? date.venue ?? (date.place.isEmpty ? "Venue not listed" : date.place))
                    .font(.jakarta(size: 16, weight: .semibold, relativeTo: .body))
                    .foregroundStyle(band == nil ? Color.textPrimary : Color.amber)
                    .multilineTextAlignment(.leading)
                Image(systemName: "chevron.right")
                    .font(.system(size: 12, weight: .semibold))
                    .foregroundStyle(Color.textMuted)
            }
            if !detail.isEmpty {
                Text(detail)
                    .multilineTextAlignment(.leading)
                    .font(.jakarta(size: 13, relativeTo: .footnote))
                    .foregroundStyle(Color.textSecondary)
            }
            if let followNote {
                HStack(alignment: .firstTextBaseline, spacing: Space.x1) {
                    Image(systemName: "bell.fill").imageScale(.small)
                    Text(followNote).multilineTextAlignment(.leading)
                }
                .font(.jakarta(size: 12, weight: .semibold, relativeTo: .caption))
                .foregroundStyle(Color.brandText)
            }
            HStack(spacing: Space.x2) {
                if date.isPostponed { Text("Postponed").foregroundStyle(Color.danger) }
                Text(date.note)
                    .foregroundStyle(Color.textMuted)
            }
            .font(.jakarta(size: 12, relativeTo: .caption))
        }
        .frame(maxWidth: .infinity, minHeight: TouchTarget.minimum, alignment: .leading)
        .contentShape(Rectangle())
    }

    private var detail: String {
        guard namesVenue else { return "" }
        return [band == nil ? nil : date.venue, date.place.isEmpty ? nil : date.place].compactMap { $0 }.joined(separator: " · ")
    }

    private var spoken: String {
        [band, followNote, namesVenue ? date.venue : nil, namesVenue ? date.place : nil, ShowDateFormat.spoken(date.date), date.isPostponed ? "postponed" : nil,
         date.miles.map { "\($0) miles from home" }, "from \(date.sourceLabel)"]
            .compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: ", ")
    }
}

/// A followed band's upcoming dates on its page. Nothing for a band you
/// don't follow (following is what gets its dates looked up), and nothing
/// while loading or when it fails: the page has plenty else.
struct BandTourDatesSection: View {
    @Environment(SessionStore.self) private var session
    @Environment(AppRouter.self) private var router
    let name: String
    @State private var dates: BandTourDates?
    @State private var showAll = false
    @State private var flow = TourDateFlow()
    private static let first = 5

    private var follows: [FollowedBand] { session.profile?.favoriteArtists ?? [] }

    var body: some View {
        VStack(alignment: .leading, spacing: Space.x2) {
            if let dates, BandFollows.isFollowing(name, in: follows) {
                SectionHeader("Upcoming tour dates", count: dates.dates.isEmpty ? nil : "\(dates.dates.count)")
                if dates.dates.isEmpty {
                    Text("\(dates.emptyReason).")
                        .font(.jakarta(size: 15, relativeTo: .subheadline))
                        .foregroundStyle(Color.textSecondary)
                } else {
                    VStack(spacing: 0) {
                        let shown = showAll ? dates.dates : Array(dates.dates.prefix(Self.first))
                        ForEach(shown, id: \.self) { d in
                            TourDateRow(picked: PickedTourDate(band: name, date: d), namesBand: false, flow: flow).padding(.vertical, Space.x2)
                            if d != shown.last { Divider() }
                        }
                    }
                    .padding(.horizontal, Space.x4)
                    .background(Color.surface, in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
                }
                HStack(spacing: Space.x4) {
                    if !showAll, dates.dates.count > Self.first {
                        Button("Show all \(dates.dates.count)") { showAll = true }.buttonStyle(.brandTertiary)
                    }
                    if let page = dates.tourPageURL {
                        Button("Official tour page") { router.show(page) }.buttonStyle(.brandTertiary)
                    }
                }
            }
        }
        .tourDateList(flow)
        .task(id: follows.map(\.name)) {
            guard let uid = session.user?.uid, BandFollows.isFollowing(name, in: follows) else { return }
            if let answer = try? await TourDatesService.shared.load(uid: uid, follows: follows, api: session.api) {
                dates = answer.band(name)
            }
        }
    }
}
