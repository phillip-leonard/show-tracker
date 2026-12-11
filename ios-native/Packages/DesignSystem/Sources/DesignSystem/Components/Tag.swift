import SwiftUI

/// A small label: "debut" (green), "gap 97" (orange), "cover" (outlined),
/// and on a show card "8 new for you" (a green tint) and "+2 friends"
/// (plain text), so the card's accents stay few. Not a control. Whoever builds a tag decides
/// whether it has data; `Tag.counted` returns nothing for a missing or zero
/// count, so a tag is never shown as 0.
public struct Tag: View {
    public enum Style: Sendable {
        /// Filled green: "new for you", "debut".
        case accent
        /// Filled orange: "bustouts", "gap N".
        case bustout
        /// Outlined: neutral facts ("cover", "heard 3×").
        case outline
        /// A green tint with green text: "new for you" on a show card.
        case tint
        /// Plain secondary text, no fill or outline: "+2 friends" on a show card.
        case plain
    }

    public let text: String
    public let style: Style

    nonisolated public init(_ text: String, style: Style) {
        self.text = text
        self.style = style
    }

    /// "N <noun>" for a count above zero, or nil: callers drop a nil tag.
    nonisolated public static func counted(_ count: Int?, one: String, many: String, style: Style, prefix: String = "") -> Tag? {
        guard let count, count > 0 else { return nil }
        return Tag("\(prefix)\(count) \(count == 1 ? one : many)", style: style)
    }

    public var body: some View {
        let shape = RoundedRectangle.brand(Radius.tag)
        Text(text)
            .font(.jakarta(size: 11, weight: style == .outline || style == .plain ? .semibold : .bold, relativeTo: .caption2))
            .lineLimit(1)
            .padding(.horizontal, style == .plain ? 0 : Space.x2)
            .padding(.vertical, 2)
            .foregroundStyle(foreground)
            .background(fill, in: shape)
            .overlay { if style == .outline { shape.strokeBorder(Color.borderActive) } }
    }

    private var foreground: Color {
        switch style {
        case .accent: .onAccent
        case .bustout: .onBustout
        case .outline, .plain: .textSecondary
        case .tint: .brandText
        }
    }

    private var fill: Color {
        switch style {
        case .accent: .brand
        case .bustout: .bustout
        case .outline, .plain: .clear
        case .tint: .brandSubtle
        }
    }
}

#Preview("Tags") {
    VStack(alignment: .leading, spacing: Space.x3) {
        FlowLayout {
            Tag("8 new for you", style: .accent)
            Tag("3 bustouts", style: .bustout)
            Tag("cover", style: .outline)
        }
        FlowLayout {
            Tag("8 new for you", style: .tint)
            Tag("+2 friends", style: .plain)
        }
        FlowLayout {
            Tag.counted(1, one: "bustout", many: "bustouts", style: .bustout)
            Tag.counted(0, one: "bustout", many: "bustouts", style: .bustout) // hidden
        }
    }
    .padding()
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .background(Color.bgBase)
}
