import Core
import DesignSystem
import SwiftUI

// Tour dates (4.2.7): upcoming shows from the bands you follow, in Me →
// Library and on each followed band's page. "Tours" beside it is something
// else: the past tours in your own shows.

/// Me → Library → Tour dates: every date by month, for one band or near home.
struct TourDatesScreen: View {
    @Environment(SessionStore.self) private var session
    @Environment(AppRouter.self) private var router
    @State private var answer: TourDatesAnswer?
    @State private var problem: String?
    @State private var band: String?
    @State private var nearOnly = false
    @State private var flow = TourDateFlow()

    private var follows: [FollowedBand] { session.profile?.favoriteArtists ?? [] }

    var body: some View {
        content
            .navigationTitle("Tour dates")
            .navigationBarTitleDisplayMode(.inline)
            .task(id: follows.map(\.name)) { await load() }
            .tourDateList(flow)
    }

    @ViewBuilder
    private var content: some View {
        if follows.isEmpty {
            EmptyState("No bands followed yet", systemImage: "calendar",
                       message: "Follow a band and its upcoming shows appear here.",
                       actionTitle: "Follow bands") { router.push(.followedBands) }
        } else if let answer {
            list(answer)
        } else if let problem {
            EmptyState("Tour dates couldn't load", systemImage: "wifi.exclamationmark", message: problem,
                       actionTitle: "Try again") { self.problem = nil; Task { await load(fresh: true) } }
        } else {
            LoadingState("Loading tour dates")
        }
    }

    private func list(_ answer: TourDatesAnswer) -> some View {
        let near = nearOnly && answer.nearMiles != nil
        let months = answer.months(band: band, nearOnly: near)
        let quiet = near ? [] : answer.bands.filter { $0.dates.isEmpty && (band == nil || $0.name == band) }
        return List {
            Section {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: Space.x2) {
                        Menu {
                            Picker("Band", selection: $band) {
                                Text("All bands").tag(String?.none)
                                ForEach(answer.bands) { Text($0.name).tag(String?.some($0.name)) }
                            }
                        } label: {
                            ChipLabel(band ?? "All bands", systemImage: "chevron.down", state: band == nil ? .unselected : .selected)
                                .frame(minHeight: TouchTarget.minimum)
                        }
                        if let miles = answer.nearMiles {
                            Chip("Within \(miles) miles of home", state: near ? .selected : .unselected) { nearOnly.toggle() }
                        }
                    }
                }
                .listRowInsets(EdgeInsets())
            }
            .listRowBackground(Color.clear)

            if months.isEmpty {
                Text(near ? "No upcoming dates near home." : "No upcoming dates found right now.")
                    .foregroundStyle(Color.textSecondary)
                    .brandRow()
            }
            ForEach(months) { month in
                Section {
                    ForEach(month.rows) { row in
                        TourDateRow(picked: PickedTourDate(band: row.band, date: row.date), flow: flow)
                    }
                } header: {
                    SectionHeader(month.title)
                }
                .brandRow()
            }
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
            Section {
            } footer: {
                SectionFooter {
                    Text("Tap a date for its map and what's nearby. Checked once a day with Ticketmaster, the emails bands send, and a few bands' own websites. Shows sold elsewhere can be missing, so check the band's site before you make plans.")
                }
            }
        }
        .contentMargins(.top, Space.x2, for: .scrollContent)
        .refreshable { await load(fresh: true) }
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
}

/// One upcoming date: the day, the band (left out on that band's own page),
/// the venue and city, where it came from, its link and "I'm going".
/// Tapping the date opens it (`UpcomingDateSheet`).
struct TourDateRow: View {
    @Environment(AppRouter.self) private var router
    @Environment(\.dynamicTypeSize) private var typeSize
    let picked: PickedTourDate
    var namesBand = true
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
        [band == nil ? nil : date.venue, date.place.isEmpty ? nil : date.place].compactMap { $0 }.joined(separator: " · ")
    }

    private var spoken: String {
        [band, date.venue, date.place, ShowDateFormat.spoken(date.date), date.isPostponed ? "postponed" : nil,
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
