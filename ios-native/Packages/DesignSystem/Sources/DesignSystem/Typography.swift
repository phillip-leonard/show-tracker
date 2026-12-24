import SwiftUI
import UIKit

/// The web's type scale (Tailwind `text-xs` … `text-4xl`) in Plus Jakarta
/// Sans, each scaled with Dynamic Type like the text style it stands in for
/// (docs/ios-native/FOUNDATION-AUDIT.md §1.6).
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

public extension Font.TextStyle {
    /// The system's size for this style at the default text size: what
    /// `.font(.caption)` would draw, so `Font.brand(.caption)` is the same
    /// size in the brand face.
    var defaultSize: CGFloat {
        switch self {
        case .extraLargeTitle2: 28
        case .extraLargeTitle: 36
        case .largeTitle: 34
        case .title: 28
        case .title2: 22
        case .title3: 20
        case .headline, .body: 17
        case .callout: 16
        case .subheadline: 15
        case .footnote: 13
        case .caption: 12
        case .caption2: 11
        @unknown default: 17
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

    /// The brand face in place of a system text style: the same size, the
    /// same Dynamic Type scaling (`.brand(.caption)` for `.caption`).
    /// `.headline` is semibold, as the system's is; the rest are regular.
    static func brand(_ textStyle: Font.TextStyle, weight: Font.Weight? = nil) -> Font {
        .jakarta(size: textStyle.defaultSize, weight: weight ?? (textStyle == .headline ? .semibold : .regular),
                 relativeTo: textStyle)
    }
}

/// Dates, counts, ratings, gaps and set labels: Plus Jakarta Sans with
/// fixed-width digits (its `tnum` feature), so columns line up and a number
/// doesn't jiggle as it changes. The web draws them in the same face.
public extension Font {
    static func number(_ textStyle: Font.TextStyle, weight: Font.Weight = .regular) -> Font {
        .brand(textStyle, weight: weight).monospacedDigit()
    }

    /// A show's date on cards and headers ("2026-11-22"): 13pt.
    static let showDate = Font.number(.footnote, weight: .medium)
    /// A set label ("I", "II", "E", "SET I"): 11pt bold. Uppercase it.
    static let setLabel = Font.number(.caption2, weight: .bold)
    /// The number in a tile: 20pt bold.
    static let tileCount = Font.number(.title3, weight: .bold)
    /// A gap, a duration, "×3", "in 5 days": 11pt semibold.
    static let smallNumber = Font.number(.caption2, weight: .semibold)
}

/// SF Mono (the system's monospaced design), only where the web's same
/// element is `font-mono`: a song's position in a setlist, the community
/// rating, a presale code, the public profile's address, the ranks and counts
/// in Stats' top lists (`BrandRow`'s `monoNumbers`) and the song list's count
/// or gap; and the developer's identifiers (push token, first-launch report).
/// `SystemFontGuardTests` holds the list; anything else is `number`.
public extension Font {
    static func mono(_ textStyle: Font.TextStyle, weight: Font.Weight = .regular) -> Font {
        .system(textStyle, design: .monospaced, weight: weight)
    }
}
