import SwiftUI

/// The one list row (DESIGN-RULES.md): an SF Symbol in a fixed column, a
/// title, an optional one-line subtitle, and on the right a value
/// ("×12", "★ 8.7") or count (hidden at 0 or nil, never "0"). An optional
/// rank goes first and an optional bar under the title (Stats' tops). Use it
/// as a `NavigationLink`'s label in a List, which adds the chevron; pass
/// `chevron: true` where nothing else draws one (a row in a ScrollView).
public struct BrandRow: View {
    public let title: String
    public var subtitle: String?
    public var systemImage: String?
    public var rank: Int?
    public var value: String?
    public var count: Int?
    /// 0…1: how full the bar under the title is.
    public var bar: Double?
    public var chevron: Bool
    /// The rank and value in SF Mono, as the web draws its top bands, top
    /// venues and song table.
    public var monoNumbers: Bool
    /// The title's color: primary text, or amber for a band name.
    public var titleColor: Color
    /// What VoiceOver adds after the title and subtitle ("played 12 times").
    public var spokenValue: String?
    /// The subtitle is a sentence to read in full ("Ticketmaster has more
    /// than one venue with this name"), so it wraps instead of ending in "…".
    public var wrapsSubtitle: Bool

    public init(_ title: String, subtitle: String? = nil, systemImage: String? = nil, rank: Int? = nil,
                value: String? = nil, count: Int? = nil, bar: Double? = nil, chevron: Bool = false, monoNumbers: Bool = false,
                titleColor: Color = .textPrimary, spokenValue: String? = nil, wrapsSubtitle: Bool = false) {
        self.title = title
        self.subtitle = subtitle
        self.systemImage = systemImage
        self.rank = rank
        self.value = value
        self.count = count
        self.bar = bar
        self.chevron = chevron
        self.monoNumbers = monoNumbers
        self.titleColor = titleColor
        self.spokenValue = spokenValue
        self.wrapsSubtitle = wrapsSubtitle
    }

    @Environment(\.dynamicTypeSize) private var typeSize

    public var body: some View {
        HStack(spacing: Space.x3) {
            if let rank {
                Text("\(rank)")
                    .font(monoNumbers ? .mono(.subheadline, weight: .bold) : .number(.subheadline, weight: .bold))
                    .foregroundStyle(rank == 1 ? Color.amber : Color.textMuted)
                    .frame(minWidth: 22, alignment: .leading)
                    .accessibilityHidden(true)
            }
            if let systemImage {
                Image(systemName: systemImage)
                    .symbolRenderingMode(.hierarchical)
                    .foregroundStyle(Color.brand)
                    .frame(width: 28)
                    .accessibilityHidden(true)
            }
            VStack(alignment: .leading, spacing: 3) {
                Text(title)
                    .font(.jakarta(size: 16, weight: .semibold, relativeTo: .body))
                    .foregroundStyle(titleColor)
                    .lineLimit(typeSize.isAccessibilitySize ? 3 : 1)
                if let subtitle, !subtitle.isEmpty {
                    Text(subtitle)
                        .font(.jakarta(size: 13, relativeTo: .footnote))
                        .foregroundStyle(Color.textSecondary)
                        .lineLimit(wrapsSubtitle ? nil : typeSize.isAccessibilitySize ? 3 : 1)
                }
                if let bar {
                    GeometryReader { proxy in
                        ZStack(alignment: .leading) {
                            Capsule().fill(Color.surfaceHover)
                            Capsule().fill(Color.brand)
                                .frame(width: max(4, proxy.size.width * min(max(bar, 0), 1)))
                        }
                    }
                    .frame(height: 4)
                    .accessibilityHidden(true)
                }
            }
            Spacer(minLength: Space.x2)
            if let value, !value.isEmpty {
                Text(value)
                    .font(monoNumbers ? .mono(.subheadline, weight: .semibold) : .number(.subheadline, weight: .semibold))
                    .foregroundStyle(Color.textSecondary)
                    .monospacedDigit()
                    .fixedSize()
            } else if let count, count > 0 {
                Text(count.formatted())
                    .font(.number(.subheadline, weight: .semibold))
                    .foregroundStyle(Color.textSecondary)
                    .fixedSize()
            }
            if chevron {
                Image(systemName: "chevron.right")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(Color.textMuted)
                    .accessibilityHidden(true)
            }
        }
        .padding(.vertical, Space.x1)
        .frame(minHeight: TouchTarget.minimum)
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(spoken)
    }

    private var spoken: String {
        var parts = [rank.map { "Number \($0)" }, title, subtitle].compactMap { $0 }.filter { !$0.isEmpty }
        if let spokenValue { parts.append(spokenValue) }
        else if let value, !value.isEmpty { parts.append(value) }
        else if let count, count > 0 { parts.append(count.formatted()) }
        return parts.joined(separator: ", ")
    }
}

#Preview("Rows") {
    List {
        BrandRow("Tours", subtitle: "Tours you've caught a show on", systemImage: "map", count: 4)
        BrandRow("Wishlist", subtitle: "Songs you want to hear", systemImage: "star", count: 0)
        BrandRow("Phish", subtitle: "last Nov 22, 2026", rank: 1, value: "×18", bar: 1, titleColor: .amber)
        BrandRow("Goose", subtitle: "last Aug 19, 2026", rank: 2, value: "×7", bar: 0.4, titleColor: .amber)
        BrandRow("Top-rated shows", systemImage: "star.circle", chevron: true)
    }
    .scrollContentBackground(.hidden)
    .background(Color.bgBase)
}
