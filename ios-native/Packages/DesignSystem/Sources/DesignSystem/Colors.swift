import SwiftUI

/// The app's colors: the Setlist-First palette (docs/ios-native/RESTYLE-AUDIT.md),
/// from this package's asset catalog (`Resources/Colors.xcassets`). Dark only
/// for now; each color set has a dark appearance, so a light palette can be
/// added in the catalog later without code changes.
///
/// The table they come from is `fixtures/design/native-tokens.json`, checked
/// against the catalog in DesignSystemTests. The web keeps its own colors
/// (`fixtures/design/tokens.json`).
///
/// Feature screens use these names only: no `Color(red:…)`, no `.red`, no
/// `.secondary`. Bustout and debut are never told apart by color alone; the
/// "gap N" or "debut" label is always there (`Tag`, `SetlistSummary`).
public enum BrandColor: String, CaseIterable, Sendable {
    case bgBase, surface, surfaceHover
    case borderSubtle, borderActive
    case textPrimary, textSecondary, textMuted
    case brand, brandSubtle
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
    /// The screen background `#0D1B26`.
    static let bgBase = BrandColor.bgBase.color
    /// The raised surface `#132634`: cards, rows, sheets.
    static let surface = BrandColor.surface.color
    /// Pressed and selected rows, the selected segment (`#1C3242`).
    static let surfaceHover = BrandColor.surfaceHover.color
    /// Separators and hairline card borders (`#23394A`).
    static let borderSubtle = BrandColor.borderSubtle.color
    /// Strong borders: outlined tags, focused fields (`#2E4A5E`).
    static let borderActive = BrandColor.borderActive.color
    /// `#E8EEF2`.
    static let textPrimary = BrandColor.textPrimary.color
    /// `#9FB3C2`.
    static let textSecondary = BrandColor.textSecondary.color
    /// `#8A9FAF`: the third level, still 4.5:1 on every surface.
    static let textMuted = BrandColor.textMuted.color
    /// Mint `#34D399`: the app's tint, primary actions, set labels and debuts.
    static let brand = BrandColor.brand.color
    /// Mint at 12%: selected chips, subtle highlights.
    static let brandSubtle = BrandColor.brandSubtle.color
    /// Orange `#FB923C`: bustouts and gaps.
    static let bustout = BrandColor.bustout.color
    /// Orange at 12%.
    static let bustoutSubtle = BrandColor.bustoutSubtle.color
    /// Amber `#FFB700`, the web's highlight: band names, ratings, "N years
    /// ago tonight", this year, the top spot on a list (4.0.94).
    static let amber = BrandColor.amber.color
    /// Amber at 12%.
    static let amberSubtle = BrandColor.amberSubtle.color
    /// A notice that needs a look (a waiting proposal, an import warning).
    /// The same orange as `bustout` for now, under its own name.
    static let attention = BrandColor.attention.color
    /// Text on a filled mint tag or button (`#062A1D`).
    static let onAccent = BrandColor.onAccent.color
    /// Text on a filled orange tag (`#2A1300`).
    static let onBustout = BrandColor.onBustout.color
    /// Errors and the destructive role (`#F87171`).
    static let danger = BrandColor.danger.color
    /// The verified badge's blue (`#60A5FA`).
    static let verified = BrandColor.verified.color

    /// Behind a full-screen photo or video, whatever the theme.
    static let mediaBackdrop = Color.black
    /// Text and controls over `mediaBackdrop`.
    static let onMedia = Color.white
}
