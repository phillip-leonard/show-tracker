import SwiftUI

/// A number with a label under it: "212 shows", "8.4 avg rating". The value
/// is mono. Build tiles with `StatTile.Model(value:label:)` and drop the ones
/// with no data before they reach `StatGrid`, so nothing shows as 0.
public struct StatTile: View {
    public struct Model: Hashable, Sendable, Identifiable {
        public var value: String
        public var label: String
        /// Green for the headline number; `textPrimary` otherwise.
        public var accent: Bool
        /// What VoiceOver says, when the visible text isn't enough ("8.4 average rating").
        public var spoken: String?
        /// What a tap on the tile is for, in a grid with an action: the
        /// grid's action gets it. A tile without one isn't tappable.
        public var key: String?
        /// What a tap does, for VoiceOver ("Opens your shows by artist").
        public var hint: String?
        public var id: String { key ?? label }

        public init(value: String, label: String, accent: Bool = false, spoken: String? = nil,
                    key: String? = nil, hint: String? = nil) {
            self.value = value
            self.label = label
            self.accent = accent
            self.spoken = spoken
            self.key = key
            self.hint = hint
        }

        /// A tile for a count above zero, or nil.
        public static func count(_ count: Int?, one: String, many: String, accent: Bool = false,
                                 key: String? = nil, hint: String? = nil) -> Model? {
            guard let count, count > 0 else { return nil }
            return Model(value: count.formatted(), label: count == 1 ? one : many, accent: accent, key: key, hint: hint)
        }

        /// The same tile, opening something when tapped.
        public func tapping(_ key: String, hint: String) -> Model {
            var copy = self
            copy.key = key
            copy.hint = hint
            return copy
        }
    }

    public let model: Model
    /// Drawn as a button: a chevron, and the pressed fill while held.
    let tappable: Bool
    let pressed: Bool

    public init(_ model: Model) {
        self.init(model, tappable: false, pressed: false)
    }

    init(_ model: Model, tappable: Bool, pressed: Bool) {
        self.model = model
        self.tappable = tappable
        self.pressed = pressed
    }

    public var body: some View {
        let shape = RoundedRectangle.brand(Radius.tile)
        VStack(alignment: .leading, spacing: 2) {
            HStack(alignment: .firstTextBaseline, spacing: Space.x1) {
                Text(model.value)
                    .font(.monoCount)
                    .foregroundStyle(model.accent ? Color.brand : Color.textPrimary)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                if tappable {
                    Spacer(minLength: 0)
                    Image(systemName: "chevron.right")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(Color.textMuted)
                        .accessibilityHidden(true)
                }
            }
            Text(model.label)
                .font(.jakarta(size: 12, weight: .medium, relativeTo: .caption))
                .foregroundStyle(Color.textSecondary)
                .fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, minHeight: TouchTarget.minimum, maxHeight: .infinity, alignment: .topLeading)
        // 10pt across, so a four-across tile on a 6.3" iPhone fits
        // "avg rating" on one line (2026-12-09).
        .padding(.horizontal, Space.x2 + 2)
        .padding(.vertical, Space.x2 + 2)
        .background(pressed ? Color.surfaceHover : Color.surface, in: shape)
        .overlay(shape.strokeBorder(pressed ? Color.borderActive : Color.borderSubtle))
        .contentShape(shape)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(model.spoken ?? "\(model.value) \(model.label)")
    }
}

/// A tile as a button: the surface fill turns `surfaceHover` while pressed.
struct StatTileButtonStyle: ButtonStyle {
    let model: StatTile.Model

    func makeBody(configuration: Configuration) -> some View {
        StatTile(model, tappable: true, pressed: configuration.isPressed)
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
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
    /// Called with a tile's `key` when it's tapped. Tiles with a key are
    /// buttons (with their `hint` for VoiceOver); the rest are plain.
    public let action: ((String) -> Void)?

    public init(_ tiles: [StatTile.Model?], columns: Int = 4, action: ((String) -> Void)? = nil) {
        self.tiles = tiles.compactMap { $0 }
        self.columns = columns
        self.action = action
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
                    ForEach(row) { tile($0) }
                }
                .fixedSize(horizontal: false, vertical: true)
            }
        }
    }

    @ViewBuilder private func tile(_ model: StatTile.Model) -> some View {
        if let action, let key = model.key {
            Button { action(key) } label: { EmptyView() }
                .buttonStyle(StatTileButtonStyle(model: model))
                .accessibilityHint(model.hint ?? "")
        } else {
            StatTile(model)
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
