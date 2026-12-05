import SwiftUI

/// The web's type scale (Tailwind `text-xs` … `text-4xl`) in Plus Jakarta
/// Sans, each scaled with Dynamic Type like the text style it stands in for
/// (docs/ios-native/FOUNDATION-AUDIT.md §1.6). Navigation and tab bar titles
/// keep the system font, so the platform's bars look native.
public enum TypeScale: CaseIterable, Sendable {
    case xs, sm, base, lg, xl, xl2, xl3, xl4

    public var size: CGFloat {
        switch self {
        case .xs: 12
        case .sm: 14
        case .base: 16
        case .lg: 18
        case .xl: 20
        case .xl2: 24
        case .xl3: 30
        case .xl4: 36
        }
    }

    public var textStyle: Font.TextStyle {
        switch self {
        case .xs: .caption
        case .sm: .subheadline
        case .base: .body
        case .lg, .xl: .title3
        case .xl2: .title2
        case .xl3: .title
        case .xl4: .largeTitle
        }
    }
}

public extension Font {
    /// The brand face at a step of the web's scale. `font-extrabold` maps to
    /// `.bold`: the variable font stops at 800, but the web never renders
    /// past 700.
    static func brand(_ step: TypeScale, weight: Font.Weight = .regular) -> Font {
        .jakarta(size: step.size, weight: weight, relativeTo: step.textStyle)
    }
}

/// SF Mono (the system's monospaced design) for dates, set labels, gaps,
/// counts and durations. Each is a system text style, so it scales with
/// Dynamic Type up to the accessibility sizes. JetBrains Mono in the mockups
/// maps to this; nothing is bundled.
public extension Font {
    /// SF Mono in the text style a step of the scale stands in for.
    static func mono(_ step: TypeScale, weight: Font.Weight = .regular) -> Font {
        mono(step.textStyle, weight: weight)
    }

    /// SF Mono in a text style (caption2 11, caption 12, footnote 13,
    /// subheadline 15, body 17, title3 20 at the default size).
    static func mono(_ textStyle: Font.TextStyle, weight: Font.Weight = .regular) -> Font {
        .system(textStyle, design: .monospaced, weight: weight)
    }

    /// A show's date on cards and headers ("2026-11-22"): 13pt.
    static let monoDate = Font.mono(.footnote, weight: .medium)
    /// A set label ("I", "II", "E", "SET I"): 11pt bold. Uppercase it.
    static let monoLabel = Font.mono(.caption2, weight: .bold)
    /// The number in a tile: 20pt bold.
    static let monoCount = Font.mono(.title3, weight: .bold)
    /// A gap, a duration, "×3", "in 5 days": 11pt semibold.
    static let monoCaption = Font.mono(.caption2, weight: .semibold)
}
