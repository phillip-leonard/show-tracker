import SwiftUI

/// Tailwind's 4pt spacing scale (`p-1` = 4 … `p-8` = 32).
public enum Space {
    public static let x1: CGFloat = 4
    public static let x2: CGFloat = 8
    public static let x3: CGFloat = 12
    public static let x4: CGFloat = 16
    public static let x5: CGFloat = 20
    public static let x6: CGFloat = 24
    public static let x8: CGFloat = 32
}

/// Corner radii, by use. Use with `style: .continuous`
/// (`RoundedRectangle.brand(_:)`).
public enum Radius {
    /// Tags and small badges (Setlist-First).
    public static let tag: CGFloat = 6
    /// Chips and small buttons.
    public static let lg: CGFloat = 8
    /// Tiles and buttons (Setlist-First).
    public static let tile: CGFloat = 12
    /// The older name for 12, still used by rows.
    public static let xl: CGFloat = 12
    /// Cards (Setlist-First): show cards, sections.
    public static let card: CGFloat = 16
    /// The older name for 16.
    public static let xl2: CGFloat = 16
    /// Sheets and hero panels.
    public static let xl3: CGFloat = 24
}

/// The minimum tap target (Apple's 44pt).
public enum TouchTarget {
    public static let minimum: CGFloat = 44
}

public extension RoundedRectangle {
    /// A continuous-corner rectangle at one of the `Radius` sizes.
    static func brand(_ radius: CGFloat = Radius.card) -> RoundedRectangle {
        RoundedRectangle(cornerRadius: radius, style: .continuous)
    }
}
