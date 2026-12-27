import SwiftUI

/// The app's colors: the web's palette (`app/globals.css`) since native 4.0.96,
/// with the Setlist-First layout, from this package's asset catalog (`Resources/Colors.xcassets`).
/// Since 4.2.16 the surfaces and the hairline are the web's too: cards are
/// darker than the screen, edged in green (4.0.100 to 4.2.15 had them the
/// other way round, with a neutral hairline). Each color
/// set has a light and a dark value (4.2.21); the hexes below are the dark ones.
///
/// The table they come from is `fixtures/design/native-tokens.json`, checked
/// against the catalog in DesignSystemTests. The web's own table is
/// `fixtures/design/tokens.json`; the two share every color, but `textMuted`,
/// `danger` and `cover` are lightened here to pass 4.5:1 on every surface.
///
/// Feature screens use these names only: no `Color(red:…)`, no `.red`, no
/// `.secondary`. Bustout and debut are never told apart by color alone; the
/// "gap N" or "debut" label is always there (`Tag`, `SetlistSummary`).
public enum BrandColor: String, CaseIterable, Sendable {
    case bgBase, surface, surfaceHover
    case borderSubtle, borderActive
    case textPrimary, textSecondary, textMuted
    case brand, brandSubtle, brandText
    case bustout, bustoutSubtle
    case amber, amberSubtle
    case cover, seen
    case attention
    case brandOnTint
    case onAccent, onBustout, onDanger
    case danger
    case verified

    /// The bundle holding `Colors.xcassets`.
    public static let bundle = Bundle.module

    public var color: Color { Color(rawValue, bundle: Self.bundle) }
    public func uiColor(_ traits: UITraitCollection? = nil) -> UIColor {
        UIColor(named: rawValue, in: Self.bundle, compatibleWith: traits) ?? .magenta
    }
}

public extension Color {
    /// The screen background, navy `#2A2A4E`, as on the web.
    static let bgBase = BrandColor.bgBase.color
    /// Cards, rows, tiles, a sheet's rows: `#1F1F3A`, darker than the screen,
    /// as on the web.
    static let surface = BrandColor.surface.color
    /// Pressed and selected rows, the selected segment (`#35355E`).
    static let surfaceHover = BrandColor.surfaceHover.color
    /// Separators and hairline card and tile edges: green at 15%, as on the web.
    static let borderSubtle = BrandColor.borderSubtle.color
    /// Strong borders: outlined chips, focused fields, the selected state
    /// (green at 40%).
    static let borderActive = BrandColor.borderActive.color
    /// `#F5F5F5`.
    static let textPrimary = BrandColor.textPrimary.color
    /// `#B0B0B0`.
    static let textSecondary = BrandColor.textSecondary.color
    /// `#A1A1B5`: the third level, 4.5:1 on every surface (the web's `#82829C` is 3.1:1 on `surfaceHover`).
    static let textMuted = BrandColor.textMuted.color
    /// Green `#10B981`: the app's tint, primary actions and debuts.
    static let brand = BrandColor.brand.color
    /// Green at 12%: selected chips, subtle highlights.
    static let brandSubtle = BrandColor.brandSubtle.color
    /// Green text on a green tint (`brandSubtle`), such as the "new for you"
    /// tag: `#34D399`. `brand` is 4.49:1 there on the screen; this is 5.9:1.
    static let brandText = BrandColor.brandText.color
    /// Green text on a green tint where dark keeps `brand` (the no-repeats
    /// card, a vote, an initial): `brand` is too pale there in light only.
    static let brandOnTint = BrandColor.brandOnTint.color
    /// Orange `#FB923C`: bustouts and gaps.
    static let bustout = BrandColor.bustout.color
    /// Orange at 12%.
    static let bustoutSubtle = BrandColor.bustoutSubtle.color
    /// Amber `#FFB700`, the web's highlight: band names, ratings, "N years
    /// ago tonight", this year, the top spot on a list (4.0.95).
    static let amber = BrandColor.amber.color
    /// Amber at 12%.
    static let amberSubtle = BrandColor.amberSubtle.color
    /// Covers and jam charts in a setlist: `#E879F9`, the web's purple
    /// `#D946EF` lightened to pass 4.5:1.
    static let cover = BrandColor.cover.color
    /// "Seen N×" in a setlist (`#4BC86A`).
    static let seen = BrandColor.seen.color
    /// A notice that needs a look (a waiting proposal, an import warning).
    /// The same orange as `bustout` for now, under its own name.
    static let attention = BrandColor.attention.color
    /// Text on a filled green tag or button (`#062A1D`).
    static let onAccent = BrandColor.onAccent.color
    /// Text on a filled orange tag (`#2A1300`).
    static let onBustout = BrandColor.onBustout.color
    /// Text on a filled red button (`#F5F5F5`; white in light).
    static let onDanger = BrandColor.onDanger.color
    /// Errors and the destructive role (`#E98989`; the web's `#E05555`, lightened to pass 4.5:1).
    static let danger = BrandColor.danger.color
    /// The verified badge's blue (`#60A5FA`).
    static let verified = BrandColor.verified.color

    /// A row's value, a section's footer, an empty state's line. In dark, the system's own gray
    /// for them; in light that is 3.4:1, so `textMuted` (5.4:1 or better).
    static let systemDetail = Color(uiColor: UIColor { traits in
        traits.userInterfaceStyle == .dark ? .secondaryLabel : BrandColor.textMuted.uiColor(traits)
    })

    /// Behind a full-screen photo or video, whatever the theme.
    static let mediaBackdrop = Color.black
    /// Text and controls over `mediaBackdrop`.
    static let onMedia = Color.white
}
