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
        .frame(maxWidth: .infinity, minHeight: TouchTarget.minimum, alignment: .leading)
        .padding(.horizontal, Space.x3)
        .padding(.vertical, Space.x3)
        .background(Color.surface, in: shape)
        .overlay(shape.strokeBorder(Color.borderSubtle))
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(model.spoken ?? "\(model.value) \(model.label)")
    }
}

/// Tiles in a grid, 3 or 4 across; 2 across at accessibility text sizes, so
/// they wrap instead of truncating.
public struct StatGrid: View {
    public let tiles: [StatTile.Model]
    public let columns: Int

    public init(_ tiles: [StatTile.Model?], columns: Int = 4) {
        self.tiles = tiles.compactMap { $0 }
        self.columns = columns
    }

    @Environment(\.dynamicTypeSize) private var typeSize

    public var body: some View {
        let count = typeSize.isAccessibilitySize ? 2 : min(columns, max(tiles.count, 1))
        LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: Space.x2, alignment: .top), count: count),
                  alignment: .leading, spacing: Space.x2) {
            ForEach(tiles) { StatTile($0) }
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
