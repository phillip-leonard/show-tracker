import SwiftUI

/// A number with a label under it: "212 shows", "8.4 avg rating". The value
/// is mono. Build tiles with `StatTile.Model(value:label:)` and drop the ones
/// with no data before they reach `StatGrid`, so nothing shows as 0.
public struct StatTile: View {
    public struct Model: Hashable, Sendable, Identifiable {
        public var value: String
        public var label: String
        /// Mint for the headline number; `textPrimary` otherwise.
        public var accent: Bool
        /// What VoiceOver says, when the visible text isn't enough ("8.4 average rating").
        public var spoken: String?
        public var id: String { label }

        public init(value: String, label: String, accent: Bool = false, spoken: String? = nil) {
            self.value = value
            self.label = label
            self.accent = accent
            self.spoken = spoken
        }

        /// A tile for a count above zero, or nil.
        public static func count(_ count: Int?, one: String, many: String, accent: Bool = false) -> Model? {
            guard let count, count > 0 else { return nil }
            return Model(value: count.formatted(), label: count == 1 ? one : many, accent: accent)
        }
    }

    public let model: Model

    public init(_ model: Model) {
        self.model = model
    }

    public var body: some View {
        let shape = RoundedRectangle.brand(Radius.tile)
        VStack(alignment: .leading, spacing: 2) {
            Text(model.value)
                .font(.monoCount)
                .foregroundStyle(model.accent ? Color.brand : Color.textPrimary)
                .lineLimit(1)
                .minimumScaleFactor(0.6)
            Text(model.label)
                .font(.jakarta(size: 12, weight: .medium, relativeTo: .caption))
                .foregroundStyle(Color.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, minHeight: TouchTarget.minimum, maxHeight: .infinity, alignment: .topLeading)
        .padding(.horizontal, Space.x3)
        .padding(.vertical, Space.x3)
        .background(Color.surface, in: shape)
        .overlay(shape.strokeBorder(Color.borderSubtle))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(model.spoken ?? "\(model.value) \(model.label)")
    }
}

/// Tiles in rows of at most `columns` (3 or 4), 2 at accessibility text
/// sizes so they wrap instead of truncating. Every row fills the width and
/// the rows differ by at most one tile, the fuller ones first: seven tiles
/// three across are 3 + 2 + 2, never a lone tile under two full rows. The
/// tiles in a row share one height, so a label that wraps doesn't leave
/// its neighbours short.
public struct StatGrid: View {
    public let tiles: [StatTile.Model]
    public let columns: Int

    public init(_ tiles: [StatTile.Model?], columns: Int = 4) {
        self.tiles = tiles.compactMap { $0 }
        self.columns = columns
    }

    @Environment(\.dynamicTypeSize) private var typeSize

    /// How many tiles go in each row: as few rows as `maxColumns` allows,
    /// spread evenly, fuller rows first.
    nonisolated public static func rowSizes(count: Int, maxColumns: Int) -> [Int] {
        guard count > 0 else { return [] }
        let perRow = max(maxColumns, 1)
        let rows = (count + perRow - 1) / perRow
        let base = count / rows, extra = count % rows
        return (0..<rows).map { $0 < extra ? base + 1 : base }
    }

    private var rows: [ArraySlice<StatTile.Model>] {
        var start = 0
        return Self.rowSizes(count: tiles.count, maxColumns: typeSize.isAccessibilitySize ? 2 : columns).map { size in
            defer { start += size }
            return tiles[start ..< start + size]
        }
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: Space.x2) {
            ForEach(Array(rows.enumerated()), id: \.offset) { _, row in
                HStack(alignment: .top, spacing: Space.x2) {
                    ForEach(row) { StatTile($0) }
                }
                .fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}

#Preview("Stat tiles") {
    VStack(spacing: Space.x6) {
        StatGrid([
            .init(value: "212", label: "shows", accent: true),
            .init(value: "48", label: "artists"),
            .init(value: "73", label: "venues"),
            .init(value: "8.4", label: "avg rating", spoken: "8.4 average rating"),
        ])
        StatGrid([
            .init(value: "9.5", label: "your rating"),
            .count(19, one: "song", many: "songs"),
            .count(8, one: "new for you", many: "new for you"),
            .count(3, one: "bustout", many: "bustouts"),
            .count(0, one: "debut", many: "debuts"), // hidden
            .init(value: "9.0", label: "venue rating"),
        ], columns: 3)
    }
    .padding()
    .frame(maxHeight: .infinity, alignment: .top)
    .background(Color.bgBase)
}

#Preview("Seven tiles, three across") {
    StatGrid([
        .init(value: "212", label: "Shows", accent: true),
        .init(value: "68", label: "Bands"),
        .init(value: "91", label: "Venues"),
        .init(value: "1,914", label: "Songs heard"),
        .init(value: "1,229", label: "Song titles"),
        .init(value: "27", label: "Years"),
        .init(value: "8.4", label: "Avg rating", accent: true),
    ], columns: 3)
    .padding()
    .background(Color.bgBase)
}

#Preview("Stat tiles, accessibility size") {
    StatGrid([
        .init(value: "212", label: "shows", accent: true),
        .init(value: "48", label: "artists"),
        .init(value: "73", label: "venues"),
        .init(value: "8.4", label: "avg rating"),
    ])
    .padding()
    .background(Color.bgBase)
    .environment(\.dynamicTypeSize, .accessibility3)
}
