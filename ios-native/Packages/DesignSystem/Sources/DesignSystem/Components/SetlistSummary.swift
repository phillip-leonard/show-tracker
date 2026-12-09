import SwiftUI

/// A setlist, condensed: one line group per set with a mono label ("I", "II",
/// "E"), songs separated by commas or `›` for a segue. A bustout is orange
/// with "gap N"; a debut is green with "debut"; a duration, when known, is
/// mono. The label is always there, so color is never the only signal.
///
/// On cards, pass `lineLimit: 2` (or 1) to truncate each set.
public struct SetlistSummary: View {
    public struct Song: Hashable, Sendable {
        public var name: String
        /// Segues into the next song (`›`).
        public var segue: Bool
        /// Shows since the band last played it, when the source gives one.
        public var gap: Int?
        /// A bustout: drawn orange with "gap N".
        public var bustout: Bool
        public var debut: Bool
        /// "22:14", when the source gives one.
        public var duration: String?

        public init(_ name: String, segue: Bool = false, gap: Int? = nil, bustout: Bool = false, debut: Bool = false, duration: String? = nil) {
            self.name = name
            self.segue = segue
            self.gap = gap
            self.bustout = bustout
            self.debut = debut
            self.duration = duration
        }
    }

    public struct Set: Hashable, Sendable, Identifiable {
        /// "I", "II", "E", "E2", or a source's own label.
        public var label: String
        public var songs: [Song]
        public var id: String { label }

        public init(label: String, songs: [Song]) {
            self.label = label
            self.songs = songs
        }

        /// What VoiceOver says for the label: "Set 1", "Encore".
        public var spokenLabel: String {
            switch label.uppercased() {
            case "I": "Set 1"
            case "II": "Set 2"
            case "III": "Set 3"
            case "IV": "Set 4"
            case "E": "Encore"
            case "E2": "Encore 2"
            case "E3": "Encore 3"
            default: label
            }
        }

        /// "Hungersite, segue into Tumble, Elizabeth, bustout, gap 61, …".
        public var spokenSongs: String {
            var spoken = ""
            for (index, song) in songs.enumerated() {
                var parts = [song.name]
                if song.bustout { parts.append(song.gap.map { "bustout, gap \($0)" } ?? "bustout") }
                if song.debut { parts.append("debut") }
                if let duration = song.duration { parts.append(duration) }
                spoken += parts.joined(separator: ", ")
                if index < songs.count - 1 { spoken += song.segue ? ", segue into " : ", " }
            }
            return spoken
        }
    }

    public let sets: [Set]
    public let lineLimit: Int?

    public init(sets: [Set], lineLimit: Int? = nil) {
        self.sets = sets.filter { !$0.songs.isEmpty }
        self.lineLimit = lineLimit
    }

    @ScaledMetric(relativeTo: .caption2) private var labelWidth: CGFloat = 22

    public var body: some View {
        VStack(alignment: .leading, spacing: Space.x1) {
            ForEach(sets) { set in
                HStack(alignment: .firstTextBaseline, spacing: Space.x2) {
                    // No label for a setlist the source didn't split into sets.
                    if !set.label.isEmpty {
                        Text(set.label.uppercased())
                            .font(.monoLabel)
                            .foregroundStyle(Color.brand)
                            .frame(minWidth: labelWidth, alignment: .leading)
                    }
                    Text(Self.line(for: set))
                        .font(.jakarta(size: 14, relativeTo: .subheadline))
                        .foregroundStyle(Color.textPrimary)
                        .lineLimit(lineLimit)
                        .truncationMode(.tail)
                        .fixedSize(horizontal: false, vertical: true)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel(set.label.isEmpty ? set.spokenSongs : "\(set.spokenLabel): \(set.spokenSongs)")
            }
        }
    }

    /// One set's songs as styled runs.
    static func line(for set: Set) -> AttributedString {
        var line = AttributedString()
        for (index, song) in set.songs.enumerated() {
            var name = AttributedString(song.name)
            if song.bustout {
                name.foregroundColor = Color.bustout
                name.font = Font.jakarta(size: 14, weight: .bold, relativeTo: .subheadline)
            } else if song.debut {
                name.foregroundColor = Color.brand
                name.font = Font.jakarta(size: 14, weight: .bold, relativeTo: .subheadline)
            }
            line += name
            if song.bustout {
                line += annotation(song.gap.map { "gap\u{00A0}\($0)" } ?? "bustout", color: Color.bustout)
            }
            if song.debut {
                line += annotation("debut", color: Color.brand)
            }
            if let duration = song.duration {
                line += annotation(duration, color: Color.textSecondary)
            }
            if index < set.songs.count - 1 {
                if song.segue {
                    var mark = AttributedString(" › ")
                    mark.foregroundColor = Color.textSecondary
                    line += mark
                } else {
                    line += AttributedString(", ")
                }
            }
        }
        return line
    }

    private static func annotation(_ text: String, color: Color) -> AttributedString {
        var run = AttributedString("\u{00A0}" + text)
        run.font = Font.monoCaption
        run.foregroundColor = color
        return run
    }
}

extension SetlistSummary.Set {
    /// Sample sets for previews.
    public static let previewSets: [SetlistSummary.Set] = [
        .init(label: "I", songs: [
            .init("Hungersite", segue: true), SetlistSummary.Song("Tumble"), SetlistSummary.Song("Hot Tea"),
            SetlistSummary.Song("Elizabeth", gap: 61, bustout: true), SetlistSummary.Song("Dripfield"),
        ]),
        SetlistSummary.Set(label: "II", songs: [
            SetlistSummary.Song("Arcadia", segue: true, duration: "22:14"), SetlistSummary.Song("Echo of a Rose", segue: true), SetlistSummary.Song("Madhuvan"),
        ]),
        SetlistSummary.Set(label: "E", songs: [SetlistSummary.Song("Silver Cities")]),
    ]
}

#Preview("Setlist summary") {
    ScrollView {
        VStack(alignment: .leading, spacing: Space.x6) {
            SetlistSummary(sets: SetlistSummary.Set.previewSets)
            SetlistSummary(sets: SetlistSummary.Set.previewSets, lineLimit: 1)
            SetlistSummary(sets: [.init(label: "I", songs: [.init("Meet Me at the Creek", debut: true), .init("Dust in a Baggie")])])
        }
        .padding()
    }
    .background(Color.bgBase)
}

#Preview("Setlist summary, accessibility size") {
    SetlistSummary(sets: SetlistSummary.Set.previewSets, lineLimit: 2)
        .padding()
        .background(Color.bgBase)
        .environment(\.dynamicTypeSize, .accessibility3)
}
