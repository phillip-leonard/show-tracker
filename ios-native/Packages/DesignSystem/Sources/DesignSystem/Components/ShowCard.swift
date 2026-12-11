import SwiftUI

/// A show on a list (Setlist-First): band, mono date, venue · city, the
/// condensed setlist, and tags. The setlist is the hero. Tags with no data
/// are left out, never shown as 0. VoiceOver reads the card as one element:
/// "Goose, November 22 2026, The Anthem, 19 songs, 3 bustouts, rated 9 out of 10".
///
/// Few accents (4.0.100): amber is the band name only; the rating is
/// "★ 9" in primary text; bustouts show in the setlist ("gap N" in
/// orange) and in the spoken label, not as a tag; "new for you" is a green
/// tint and "+N friends" plain text.
///
/// The card draws no button of its own; put it in a `NavigationLink` or a
/// `Button` to open the show.
public struct ShowCard: View {
    public struct Model: Hashable, Sendable {
        /// How the date reads on the card.
        public enum DateStyle: Hashable, Sendable {
            /// "Sat · Nov 22, 2026": anywhere the year isn't already on screen.
            case full
            /// "Sat · Nov 22": under a year header, which carries the year.
            case withinYear
        }

        public var band: String
        /// The show's day, ISO "2026-11-22" (or whatever the show has, shown
        /// as it is when it isn't an ISO day).
        public var date: String
        public var dateStyle: DateStyle
        /// As spoken: "November 22 2026".
        public var spokenDate: String
        public var venue: String
        public var city: String?
        public var sets: [SetlistSummary.Set]
        public var songCount: Int?
        public var newForYou: Int?
        public var bustouts: Int?
        public var friends: Int?
        /// "9", shown as "★ 9" in mono at the top right, spoken "rated 9 out of 10".
        public var rating: String?
        /// A quiet line under the place: "Bonnaroo · No setlist yet".
        public var caption: String?
        /// Something waiting on you, in orange: "Proposal waiting".
        public var flag: String?

        public init(band: String, date: String, spokenDate: String, venue: String, city: String? = nil,
                    sets: [SetlistSummary.Set] = [], songCount: Int? = nil, newForYou: Int? = nil,
                    bustouts: Int? = nil, friends: Int? = nil, rating: String? = nil,
                    caption: String? = nil, flag: String? = nil, dateStyle: DateStyle = .full) {
            self.band = band
            self.date = date
            self.dateStyle = dateStyle
            self.spokenDate = spokenDate
            self.venue = venue
            self.city = city
            self.sets = sets
            self.songCount = songCount
            self.newForYou = newForYou
            self.bustouts = bustouts
            self.friends = friends
            self.rating = rating
            self.caption = caption
            self.flag = flag
        }

        var place: String {
            [venue, city].compactMap { $0?.isEmpty == false ? $0 : nil }.joined(separator: " · ")
        }

        /// The card's tags. Bustouts aren't one: the setlist's orange
        /// "gap N" shows them, and the spoken label counts them.
        var tags: [Tag] {
            [
                Tag.counted(newForYou, one: "new for you", many: "new for you", style: .tint),
                Tag.counted(friends, one: "friend", many: "friends", style: .plain, prefix: "+"),
            ].compactMap { $0 }
        }

        /// The date as the card shows it, by `dateStyle`.
        public var shownDate: String { Self.cardDate(date, style: dateStyle) }

        /// "Sat · Nov 22, 2026" or "Sat · Nov 22" for an ISO day; anything
        /// else as it is ("No date", a legacy date).
        public static func cardDate(_ value: String, style: DateStyle) -> String {
            let parts = value.split(separator: "-", omittingEmptySubsequences: false)
            guard parts.count == 3, parts[0].count == 4, parts[1].count == 2, parts[2].count == 2,
                  let y = Int(parts[0]), let m = Int(parts[1]), let d = Int(parts[2]),
                  let day = calendar.date(from: DateComponents(year: y, month: m, day: d)),
                  calendar.component(.month, from: day) == m, calendar.component(.day, from: day) == d else { return value }
            let weekday = calendar.shortWeekdaySymbols[calendar.component(.weekday, from: day) - 1]
            let month = calendar.shortMonthSymbols[m - 1]
            let short = "\(weekday) · \(month) \(d)"
            return style == .withinYear ? short : "\(short), \(y)"
        }

        /// A fixed calendar, so a card reads the same on every device and the
        /// day doesn't move with the time zone.
        private static let calendar: Calendar = {
            var c = Calendar(identifier: .gregorian)
            c.locale = Locale(identifier: "en_US_POSIX")
            c.timeZone = TimeZone(identifier: "UTC")!
            return c
        }()

        /// The card as one VoiceOver element.
        public var spoken: String {
            var parts = [band, spokenDate]
            if !venue.isEmpty { parts.append(venue) }
            if let songCount, songCount > 0 { parts.append(songCount == 1 ? "1 song" : "\(songCount) songs") }
            if let bustouts, bustouts > 0 { parts.append(bustouts == 1 ? "1 bustout" : "\(bustouts) bustouts") }
            if let newForYou, newForYou > 0 { parts.append("\(newForYou) new for you") }
            if let friends, friends > 0 { parts.append(friends == 1 ? "1 friend" : "\(friends) friends") }
            if let rating { parts.append("rated \(rating) out of 10") }
            if let caption, !caption.isEmpty { parts.append(caption) }
            if let flag, !flag.isEmpty { parts.append(flag) }
            return parts.joined(separator: ", ")
        }
    }

    public let model: Model
    /// Lines a set may take before it truncates.
    public let setLineLimit: Int

    public init(_ model: Model, setLineLimit: Int = 2) {
        self.model = model
        self.setLineLimit = setLineLimit
    }

    @Environment(\.dynamicTypeSize) private var typeSize

    public var body: some View {
        VStack(alignment: .leading, spacing: Space.x2) {
            header
            if !model.place.isEmpty {
                Text(model.place)
                    .font(.jakarta(size: 13, relativeTo: .footnote))
                    .foregroundStyle(Color.textSecondary)
                    .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
                    .fixedSize(horizontal: false, vertical: typeSize.isAccessibilitySize)
            }
            if model.caption?.isEmpty == false || model.flag?.isEmpty == false {
                let layout = typeSize.isAccessibilitySize
                    ? AnyLayout(VStackLayout(alignment: .leading, spacing: 2))
                    : AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: Space.x2))
                layout {
                    if let flag = model.flag, !flag.isEmpty {
                        Text(flag)
                            .font(.jakarta(size: 12, weight: .semibold, relativeTo: .caption))
                            .foregroundStyle(Color.attention)
                    }
                    if let caption = model.caption, !caption.isEmpty {
                        Text(caption)
                            .font(.jakarta(size: 12, relativeTo: .caption))
                            .foregroundStyle(Color.textMuted)
                    }
                }
            }
            if !model.sets.isEmpty {
                SetlistSummary(sets: model.sets, lineLimit: setLineLimit)
                    .padding(.top, Space.x1)
            }
            let tags = model.tags
            if !tags.isEmpty {
                FlowLayout(spacing: Space.x2, rowSpacing: Space.x1) {
                    ForEach(Array(tags.enumerated()), id: \.offset) { $0.element }
                }
                .padding(.top, Space.x1)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .brandCard()
        .contentShape(RoundedRectangle.brand(Radius.card))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(model.spoken)
    }

    @ViewBuilder private var header: some View {
        let layout = typeSize.isAccessibilitySize
            ? AnyLayout(VStackLayout(alignment: .leading, spacing: Space.x1))
            : AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: Space.x2))
        layout {
            Text(model.band)
                .font(.jakarta(size: 17, weight: .bold, relativeTo: .headline))
                .foregroundStyle(Color.amber)
                .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
            if !typeSize.isAccessibilitySize { Spacer(minLength: Space.x2) }
            HStack(alignment: .firstTextBaseline, spacing: Space.x2) {
                Text(model.shownDate)
                    .font(.monoDate)
                    .foregroundStyle(Color.textSecondary)
                    .lineLimit(typeSize.isAccessibilitySize ? nil : 1)
                if let rating = model.rating {
                    HStack(alignment: .firstTextBaseline, spacing: 2) {
                        Image(systemName: "star.fill")
                            .font(.system(.caption2, weight: .bold))
                        Text(rating)
                            .font(.mono(.footnote, weight: .bold))
                    }
                    .foregroundStyle(Color.textPrimary)
                }
            }
            // The band truncates first; at accessibility sizes the date has
            // its own line and may wrap.
            .fixedSize(horizontal: !typeSize.isAccessibilitySize, vertical: false)
        }
    }
}

extension ShowCard.Model {
    static let preview = ShowCard.Model(
        band: "Goose", date: "2026-11-22", spokenDate: "November 22 2026",
        venue: "The Anthem", city: "Washington, DC", sets: SetlistSummary.Set.previewSets,
        songCount: 19, newForYou: 8, bustouts: 3, friends: 2, rating: "9", dateStyle: .withinYear
    )
    static let previewBare = ShowCard.Model(
        band: "Billy Strings", date: "2026-11-08", spokenDate: "November 8 2026",
        venue: "Bill Graham Civic", city: "San Francisco",
        sets: [.init(label: "I", songs: [.init("Away From the Mire"), .init("Meet Me at the Creek", segue: true, debut: true), .init("Dust in a Baggie")])],
        songCount: 3, newForYou: 0, bustouts: nil
    )
}

#Preview("Show cards") {
    ScrollView {
        VStack(spacing: Space.x3) {
            ShowCard(.preview)
            ShowCard(.previewBare)
            ShowCard(.init(band: "Phish", date: "2026-07-04", spokenDate: "July 4 2026", venue: "Alpine Valley", rating: "9",
                           caption: "No setlist yet"))
            ShowCard(.init(band: "Khruangbin", date: "2026-06-14", spokenDate: "June 14 2026", venue: "What Stage",
                           sets: [.init(label: "", songs: [.init("Maria También"), .init("August 10"), .init("Time (You and I)")])],
                           songCount: 3, caption: "Bonnaroo", flag: "Proposal waiting"))
        }
        .padding()
    }
    .background(Color.bgBase)
}

#Preview("Show card, accessibility size") {
    ScrollView {
        ShowCard(.preview).padding()
    }
    .background(Color.bgBase)
    .environment(\.dynamicTypeSize, .accessibility3)
}
