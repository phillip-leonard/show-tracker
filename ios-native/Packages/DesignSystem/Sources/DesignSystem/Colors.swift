import SwiftUI

/// The app's colors: the web's palette (`app/globals.css`) since native 4.0.96,
/// with the Setlist-First layout, from this package's asset catalog (`Resources/Colors.xcassets`).
/// Since 4.0.100 the web's two navies are used the other way round: the
/// screen is the darker one and cards the lighter one, so cards sit above
/// the screen instead of sinking into it. Dark only
/// for now; each color set has a dark appearance, so a light palette can be
/// added in the catalog later without code changes.
///
/// The table they come from is `fixtures/design/native-tokens.json`, checked
/// against the catalog in DesignSystemTests. The web's own table is
/// `fixtures/design/tokens.json`; the two share every color, but `textMuted`
/// and `danger` are lightened here to pass 4.5:1 on every surface, the
/// hairline is neutral white, and `bgBase` and `surface` swap roles.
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
    case attention
    case onAccent, onBustout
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
    /// The screen background, the darkest navy `#1F1F3A` (the web's surface
    /// color; the two swap roles on native, 4.0.100).
    static let bgBase = BrandColor.bgBase.color
    /// The raised surface `#2A2A4E`: cards, rows, tiles, a sheet's rows. Lighter
    /// than the screen, so a card sits above it.
    static let surface = BrandColor.surface.color
    /// Pressed and selected rows, the selected segment (`#35355E`).
    static let surfaceHover = BrandColor.surfaceHover.color
    /// Separators and hairline card and tile edges: neutral white at 7%, so an
    /// edge shows without tinting the card (4.0.100; it was green at 15%).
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
    /// Green `#10B981`: the app's tint, primary actions, set labels and debuts.
    static let brand = BrandColor.brand.color
    /// Green at 12%: selected chips, subtle highlights.
    static let brandSubtle = BrandColor.brandSubtle.color
    /// Green text on a green tint (`brandSubtle`), such as the "new for you"
    /// tag: `#34D399`. `brand` is 4.49:1 there; this is 5.9:1 on a card.
    static let brandText = BrandColor.brandText.color
    /// Orange `#FB923C`: bustouts and gaps.
    static let bustout = BrandColor.bustout.color
    /// Orange at 12%.
    static let bustoutSubtle = BrandColor.bustoutSubtle.color
    /// Amber `#FFB700`, the web's highlight: band names, ratings, "N years
    /// ago tonight", this year, the top spot on a list (4.0.95).
    static let amber = BrandColor.amber.color
    /// Amber at 12%.
    static let amberSubtle = BrandColor.amberSubtle.color
    /// A notice that needs a look (a waiting proposal, an import warning).
    /// The same orange as `bustout` for now, under its own name.
    static let attention = BrandColor.attention.color
    /// Text on a filled green tag or button (`#062A1D`).
    static let onAccent = BrandColor.onAccent.color
    /// Text on a filled orange tag (`#2A1300`).
    static let onBustout = BrandColor.onBustout.color
    /// Errors and the destructive role (`#E98989`; the web's `#E05555`, lightened to pass 4.5:1).
    static let danger = BrandColor.danger.color
    /// The verified badge's blue (`#60A5FA`).
    static let verified = BrandColor.verified.color

    /// Behind a full-screen photo or video, whatever the theme.
    static let mediaBackdrop = Color.black
    /// Text and controls over `mediaBackdrop`.
    static let onMedia = Color.white
}
