import SwiftUI

/// A small label on a card: "8 new for you" (green), "3 bustouts" (orange),
/// "+2 friends" (outlined). Not a control. Whoever builds a tag decides
/// whether it has data; `Tag.counted` returns nothing for a missing or zero
/// count, so a tag is never shown as 0.
public struct Tag: View {
    public enum Style: Sendable {
        /// Filled green: "new for you", "debut".
        case accent
        /// Filled orange: "bustouts", "gap N".
        case bustout
        /// Outlined: "+N friends", neutral facts.
        case outline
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
            .font(.jakarta(size: 11, weight: style == .outline ? .semibold : .bold, relativeTo: .caption2))
            .lineLimit(1)
            .padding(.horizontal, Space.x2)
            .padding(.vertical, 2)
            .foregroundStyle(foreground)
            .background(fill, in: shape)
            .overlay { if style == .outline { shape.strokeBorder(Color.borderActive) } }
    }

    private var foreground: Color {
        switch style {
        case .accent: .onAccent
        case .bustout: .onBustout
        case .outline: .textSecondary
        }
    }

    private var fill: Color {
        switch style {
        case .accent: .brand
        case .bustout: .bustout
        case .outline: .clear
        }
    }
}

#Preview("Tags") {
    VStack(alignment: .leading, spacing: Space.x3) {
        FlowLayout {
            Tag("8 new for you", style: .accent)
            Tag("3 bustouts", style: .bustout)
            Tag("+2 friends", style: .outline)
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
