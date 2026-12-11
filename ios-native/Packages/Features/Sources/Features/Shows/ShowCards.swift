import Core
import DesignSystem
import SwiftUI

// The Shows tab's Setlist-First pieces (Part 3a): a show as a `ShowCard`,
// the tiles, the Chase list strip, By artist rows and the upcoming card.

extension ShowCard.Model {
    /// A stored show as a card. Tags come only from data the show has:
    /// "new for you" from your own shows (`ShowCardFacts.newForYou`),
    /// bust-outs from phish.net's gap, friends you tagged. `dateStyle` is
    /// `.withinYear` only under a year header (4.0.100).
    init(_ show: Show, newForYou: Int?, festival: String?, today: String, dateStyle: DateStyle = .full) {
        let sets: [SetlistSummary.Set]
        if show.setlist.contains(where: { $0.set != nil || $0.setBreak != nil }) {
            sets = SetGroups.group(show.setlist).map { SetlistSummary.Set(label: Self.shortLabel($0.label), songs: $0.songs.map(Self.song)) }
        } else if !show.setlist.isEmpty {
            // No set structure: one unlabeled line, never a made-up "Set I".
            sets = [SetlistSummary.Set(label: "", songs: show.setlist.map(Self.song))]
        } else {
            sets = []
        }
        var caption: [String] = []
        if let festival, !festival.isEmpty { caption.append(festival) }
        var flag: String?
        switch ShowList.setlistStatus(show) {
        case .songs: break
        case .missing: caption.append("No setlist yet")
        case .proposalWaiting: flag = "Proposal waiting"
        }
        if ShowList.isFutureDated(show, today: today) { flag = flag.map { "Upcoming · \($0)" } ?? "Upcoming" }
        self.init(
            band: show.artist.isEmpty ? "Unknown band" : show.artist,
            date: show.isoDate.isEmpty ? (show.date.isEmpty ? "No date" : show.date) : show.isoDate,
            spokenDate: ShowDateText.spoken(show.date),
            venue: show.venue,
            city: show.city.isEmpty ? nil : show.city,
            sets: sets,
            songCount: show.setlist.isEmpty ? nil : show.setlist.count,
            newForYou: newForYou,
            bustouts: ShowCardFacts.bustoutCount(show),
            friends: show.taggedFriendUids.isEmpty ? nil : show.taggedFriendUids.count,
            rating: show.rating.map { "\($0)" },
            caption: caption.isEmpty ? nil : caption.joined(separator: " · "),
            flag: flag,
            dateStyle: dateStyle)
    }

    static func song(_ song: Song) -> SetlistSummary.Song {
        let bustout = ShowCardFacts.isBustout(song)
        // `tape` on a stored song means it runs into the next one (ShowDetail).
        return SetlistSummary.Song(song.name, segue: song.tape == true, gap: bustout ? song.sourceGap : nil,
                                   bustout: bustout, debut: song.debut == true)
    }

    /// "Set II" → "II", "Encore" → "E", "Encore II" → "E2"; a source's own
    /// label as it is.
    static func shortLabel(_ label: String) -> String {
        let words = label.split(separator: " ").map(String.init)
        if words.count == 2, words[0].lowercased() == "set" { return words[1] }
        if words.first?.lowercased() == "encore" {
            guard words.count == 2 else { return "E" }
            let n = Int(words[1]) ?? romanValue(words[1])
            return n.map { $0 <= 1 ? "E" : "E\($0)" } ?? label
        }
        return label
    }

    static func romanValue(_ text: String) -> Int? {
        let values: [Character: Int] = ["I": 1, "V": 5, "X": 10, "L": 50, "C": 100]
        var total = 0, previous = 0
        for ch in text.uppercased().reversed() {
            guard let v = values[ch] else { return nil }
            total += v < previous ? -v : v
            previous = max(previous, v)
        }
        return total > 0 ? total : nil
    }
}

extension ShowDateText {
    /// "November 22, 2026" for VoiceOver.
    static func spoken(_ value: String) -> String {
        guard let date = date(value) else { return value.isEmpty ? "no date" : value }
        return date.formatted(.dateTime.month(.wide).day().year())
    }
}

/// A card that fills a list row and opens a route. The whole card is the
/// link, with no disclosure chevron.
struct CardRow<Content: View>: View {
    let route: AppRoute
    @ViewBuilder let content: Content

    var body: some View {
        content
            .background {
                NavigationLink(value: route) { EmptyView() }
                    .opacity(0)
                    .accessibilityHidden(true)
            }
            .accessibilityAddTraits(.isButton)
            .listRowInsets(EdgeInsets(top: Space.x1 + 2, leading: Space.x4, bottom: Space.x1 + 2, trailing: Space.x4))
            .listRowBackground(Color.clear)
            .listRowSeparator(.hidden)
    }
}

/// A stored show as a card row.
struct ShowCardRow: View {
    let show: Show
    let newForYou: Int?
    let today: String
    /// Why a search found it, when the card doesn't show it ("matched your notes").
    var hint: String?
    /// `.withinYear` under a year header; the year otherwise.
    var dateStyle: ShowCard.Model.DateStyle = .full
    @Environment(FestivalsStore.self) private var festivals: FestivalsStore?
    /// Counts ratings saved from the long-press menu, for the haptic.
    @State private var rated = 0

    var body: some View {
        CardRow(route: .show(id: show.id)) {
            VStack(alignment: .leading, spacing: Space.x1) {
                ShowCard(ShowCard.Model(show, newForYou: newForYou, festival: festivals?.name(forAttendanceId: show.festivalId),
                                        today: today, dateStyle: dateStyle))
                if let hint {
                    Label(hint, systemImage: "text.magnifyingglass")
                        .font(.jakarta(size: 12, weight: .medium, relativeTo: .caption))
                        .foregroundStyle(Color.brand)
                        .padding(.horizontal, Space.x2)
                }
            }
            .accessibilityElement(children: .combine)
            // Long-press (3.3): rate, follow its band, tag friends. The
            // preview is the card.
            .contentShape(.contextMenuPreview, RoundedRectangle.brand(Radius.card))
            .contextMenu { ShowQuickActionsMenu(show: show) { rated += 1 } }
            .sensoryFeedback(.success, trigger: rated)
        }
    }
}

/// The Past list's numbers in one line under the switch: "212 shows ·
/// 48 artists · 73 venues ›", a tap to Stats (4.0.101; it was four tiles).
/// The show count is green. An artist or venue count that hasn't loaded,
/// or is 0, is left out. The old tiles' places: shows and artists are the
/// filter sheet's Timeline and By artist; venues and top-rated shows are
/// Stats' tiles.
struct ShowsSummaryLine: View {
    let showCount: Int
    let stats: UserStats?
    let open: () -> Void

    private static func counted(_ n: Int, _ one: String, _ many: String) -> String {
        "\(n.formatted()) \(n == 1 ? one : many)"
    }

    private var rest: [String] {
        [
            stats.flatMap { $0.bandCount > 0 ? Self.counted($0.bandCount, "artist", "artists") : nil },
            stats.flatMap { $0.venueCount > 0 ? Self.counted($0.venueCount, "venue", "venues") : nil },
        ].compactMap { $0 }
    }

    var body: some View {
        let shows = Self.counted(showCount, "show", "shows")
        let tail = rest.map { " · \($0)" }.joined()
        Button(action: open) {
            HStack(alignment: .firstTextBaseline, spacing: Space.x2) {
                Text("\(Text(shows).foregroundStyle(Color.brand))\(Text(tail).foregroundStyle(Color.textSecondary))")
                    .font(.mono(.footnote, weight: .medium))
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: 0)
                Image(systemName: "chevron.right")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(Color.textMuted)
            }
            .frame(minHeight: TouchTarget.minimum)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(([shows] + rest).joined(separator: ", "))
        .accessibilityHint("Opens Stats")
        .accessibilityAddTraits(.isButton)
    }
}

/// A year and how many shows it holds: "2026 … 38 shows".
struct YearHeader: View {
    let year: String
    let count: Int

    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Text(year.isEmpty ? "No date" : year)
                .font(.mono(.title3, weight: .bold))
                .foregroundStyle(Color.textPrimary)
                .accessibilityAddTraits(.isHeader)
            Spacer()
            Text(count == 1 ? "1 show" : "\(count) shows")
                .font(.monoCaption)
                .foregroundStyle(Color.textMuted)
        }
        .textCase(nil)
        // Close to its first card: the style's header padding left a gap
        // as tall as the card's own top line (2026-12-09).
        .listRowInsets(EdgeInsets(top: Space.x2, leading: Space.x4, bottom: Space.x1, trailing: Space.x4))
        .accessibilityElement(children: .combine)
    }
}

// MARK: Chase list

/// "Still chasing": the originals of your most-seen public band you
/// haven't heard yet, most played first. Hidden when there's nothing to
/// show (no public band, no snapshot, or you've heard them all).
struct ChaseStrip: View {
    @Environment(AppRouter.self) private var router
    let band: PublicBand
    let songs: [ShowCardFacts.ChaseSong]
    let songPages: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: Space.x2) {
            // A button, not a NavigationLink: in a list row a link draws a
            // second disclosure chevron after this one.
            Button {
                router.paths[router.tab, default: []].append(.band(slug: band.slug))
            } label: {
                HStack(alignment: .firstTextBaseline, spacing: Space.x2) {
                    SectionHeader("Still chasing", count: band.name)
                    Image(systemName: "chevron.right")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(Color.textMuted)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityHint("Opens \(band.name)'s page")
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: Space.x2) {
                    ForEach(songs) { song in
                        if songPages, let slug = song.slug {
                            NavigationLink(value: AppRoute.bandSong(band: band.slug, song: slug)) { chip(song) }
                                .buttonStyle(.plain)
                        } else {
                            chip(song)
                        }
                    }
                }
                .padding(.horizontal, Space.x4)
            }
            .padding(.horizontal, -Space.x4)
        }
    }

    private func chip(_ song: ShowCardFacts.ChaseSong) -> some View {
        let shape = RoundedRectangle.brand(Radius.tile)
        return VStack(alignment: .leading, spacing: 2) {
            Text(song.name)
                .font(.jakarta(size: 14, weight: .semibold, relativeTo: .subheadline))
                .foregroundStyle(Color.textPrimary)
                .lineLimit(1)
            Text("played \(song.timesPlayed)×")
                .font(.monoCaption)
                .foregroundStyle(Color.textSecondary)
        }
        .padding(.horizontal, Space.x3)
        .padding(.vertical, Space.x2)
        .frame(minHeight: TouchTarget.minimum)
        .background(Color.surface, in: shape)
        .overlay(shape.strokeBorder(Color.borderSubtle))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(song.name), played \(song.timesPlayed) times, not heard yet")
    }
}

// MARK: By artist

/// One band in the By artist view: name, show count and average rating,
/// opening to its shows (SF04).
struct ArtistGroupHeader: View {
    let group: ShowList.ArtistGroup
    let expanded: Bool

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.x3) {
            Text(group.artist.isEmpty ? "Unknown band" : group.artist)
                .font(.jakarta(size: 16, weight: .bold, relativeTo: .headline))
                .foregroundStyle(Color.textPrimary)
                .frame(maxWidth: .infinity, alignment: .leading)
            Text(group.shows.count == 1 ? "1 show" : "\(group.shows.count) shows")
                .font(.monoCaption)
                .foregroundStyle(Color.textSecondary)
            if let average = group.averageText {
                Text(average)
                    .font(.mono(.footnote, weight: .bold))
                    .foregroundStyle(Color.brand)
            }
            Image(systemName: "chevron.down")
                .font(.caption.weight(.semibold))
                .foregroundStyle(Color.textMuted)
                .rotationEffect(.degrees(expanded ? 0 : -90))
        }
        .frame(minHeight: TouchTarget.minimum)
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(spoken)
        .accessibilityAddTraits(.isButton)
        .accessibilityValue(expanded ? "Expanded" : "Collapsed")
    }

    private var spoken: String {
        var parts = [group.artist.isEmpty ? "Unknown band" : group.artist,
                     group.shows.count == 1 ? "1 show" : "\(group.shows.count) shows"]
        if let average = group.averageText { parts.append("average rating \(average)") }
        return parts.joined(separator: ", ")
    }
}

// MARK: Upcoming (SF05)

/// An upcoming show: a mono date block, band, venue, who's going and how
/// long until the night.
struct UpcomingCard: View {
    let show: UpcomingShow
    let today: String

    var body: some View {
        let block = ShowDateText.block(show.date)
        let countdown = ShowCardFacts.countdown(show.date, today: today)
        let friends = show.taggedFriendUids.count
        HStack(alignment: .top, spacing: Space.x3) {
            VStack(spacing: 0) {
                Text(block.month)
                    .font(.monoLabel)
                    .foregroundStyle(Color.amber)
                Text(block.day)
                    .font(.monoCount)
                    .foregroundStyle(Color.textPrimary)
            }
            .frame(minWidth: 52, minHeight: 56)
            .background(Color.surfaceHover, in: RoundedRectangle.brand(Radius.tile))
            VStack(alignment: .leading, spacing: 3) {
                Text(show.artist.isEmpty ? "Unknown band" : show.artist)
                    .font(.jakarta(size: 17, weight: .bold, relativeTo: .headline))
                    .foregroundStyle(Color.amber)
                let place = venueLine(show.venue, show.city)
                if !place.isEmpty {
                    Text(place)
                        .font(.jakarta(size: 13, relativeTo: .footnote))
                        .foregroundStyle(Color.textSecondary)
                }
                HStack(spacing: Space.x2) {
                    if let countdown {
                        Text(countdown)
                            .font(.mono(.caption, weight: .semibold))
                            .foregroundStyle(Color.brand)
                    }
                    if let time = show.time, !time.isEmpty {
                        Text(time)
                            .font(.monoCaption)
                            .foregroundStyle(Color.textSecondary)
                    }
                }
                if let tag = Tag.counted(friends, one: "friend going", many: "friends going", style: .outline, prefix: "+") {
                    tag.padding(.top, Space.x1)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .brandCard()
        .contentShape(RoundedRectangle.brand(Radius.card))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(spoken(countdown: countdown, friends: friends))
    }

    private func spoken(countdown: String?, friends: Int) -> String {
        var parts = [show.artist, ShowDateText.spoken(show.date)]
        if let time = show.time, !time.isEmpty { parts.append(time) }
        parts.append(venueLine(show.venue, show.city))
        if let countdown { parts.append(countdown) }
        if friends > 0 { parts.append(friends == 1 ? "1 friend going" : "\(friends) friends going") }
        return parts.filter { !$0.isEmpty }.joined(separator: ", ")
    }
}
