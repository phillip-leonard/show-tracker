import Foundation
import Testing
import UIKit
@testable import DesignSystem

/// The asset catalog against `fixtures/design/native-tokens.json` (bundled as
/// DesignTokens.json, a symlink): the native palette (Setlist-First). The
/// web's own table is `fixtures/design/tokens.json`.
@Suite struct TokenTests {
    struct Table: Decodable {
        struct Token: Decodable { let name: String; let hex: String; let alpha: Double; let use: String }
        let colors: [Token]
    }

    static func table() throws -> Table {
        let url = try #require(Bundle.module.url(forResource: "DesignTokens", withExtension: "json"))
        return try JSONDecoder().decode(Table.self, from: Data(contentsOf: url))
    }

    static let dark = UITraitCollection(userInterfaceStyle: .dark)

    static func rgba(_ color: BrandColor) throws -> (r: Double, g: Double, b: Double, a: Double) {
        let ui = try #require(UIColor(named: color.rawValue, in: BrandColor.bundle, compatibleWith: dark), "\(color) missing")
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        #expect(ui.getRed(&r, green: &g, blue: &b, alpha: &a))
        return (Double(r), Double(g), Double(b), Double(a))
    }

    @Test func everyTokenIsInTheCatalogAndTheEnum() throws {
        let names = Set(try Self.table().colors.map(\.name))
        #expect(names == Set(BrandColor.allCases.map(\.rawValue)))
    }

    @Test func catalogMatchesTheTable() throws {
        for token in try Self.table().colors {
            let color = try #require(BrandColor(rawValue: token.name))
            let c = try Self.rgba(color)
            let hex = String(format: "#%02X%02X%02X", Int((c.r * 255).rounded()), Int((c.g * 255).rounded()), Int((c.b * 255).rounded()))
            #expect(hex == token.hex.uppercased(), "\(token.name)")
            #expect(abs(c.a - token.alpha) < 0.002, "\(token.name) alpha")
        }
    }

    @Test func typeScaleIsUnchanged() {
        #expect(TypeScale.allCases.map(\.size) == [12, 14, 16, 18, 20, 24, 30, 36])
    }

    // MARK: Contrast (WCAG 2.x, text 4.5:1)

    static func luminance(_ c: (r: Double, g: Double, b: Double, a: Double)) -> Double {
        func channel(_ v: Double) -> Double { v <= 0.03928 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4) }
        return 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b)
    }

    static func contrast(_ a: BrandColor, _ b: BrandColor) throws -> Double {
        let la = luminance(try rgba(a)), lb = luminance(try rgba(b))
        return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)
    }

    static let textColors: [BrandColor] = [.textPrimary, .textSecondary, .textMuted, .brand, .brandText, .bustout, .amber, .cover, .seen, .attention, .danger, .verified]
    static let backgrounds: [BrandColor] = [.bgBase, .surface, .surfaceHover]

    @Test(arguments: textColors)
    func textPassesOnEverySurface(_ text: BrandColor) throws {
        for background in Self.backgrounds {
            let ratio = try Self.contrast(text, background)
            #expect(ratio >= 4.5, "\(text) on \(background): \(ratio)")
        }
    }

    @Test func textOnFilledTagsPasses() throws {
        #expect(try Self.contrast(.onAccent, .brand) >= 4.5)
        #expect(try Self.contrast(.onBustout, .bustout) >= 4.5)
        // The chosen rating in the rating picker: dark digits on amber.
        #expect(try Self.contrast(.onAccent, .amber) >= 4.5)
    }

    /// A tinted tag ("new for you"): green text on `brandSubtle` laid over
    /// each surface a tag can sit on. Plain `brand` fails there on the screen
    /// (4.49:1), which is why `brandText` exists.
    @Test func textOnGreenTintPasses() throws {
        let tint = try Self.rgba(.brandSubtle)
        for background in Self.backgrounds {
            let under = try Self.rgba(background)
            let mixed = (r: tint.r * tint.a + under.r * (1 - tint.a), g: tint.g * tint.a + under.g * (1 - tint.a),
                         b: tint.b * tint.a + under.b * (1 - tint.a), a: 1.0)
            let text = Self.luminance(try Self.rgba(.brandText)), fill = Self.luminance(mixed)
            let ratio = (max(text, fill) + 0.05) / (min(text, fill) + 0.05)
            #expect(ratio >= 4.5, "brandText on brandSubtle over \(background): \(ratio)")
        }
    }

    /// Amber text on its own tint: "Night 2 of 3", an upcoming show's month.
    @Test func textOnAmberTintPasses() throws {
        let tint = try Self.rgba(.amberSubtle)
        for background in Self.backgrounds {
            let under = try Self.rgba(background)
            let mixed = (r: tint.r * tint.a + under.r * (1 - tint.a), g: tint.g * tint.a + under.g * (1 - tint.a),
                         b: tint.b * tint.a + under.b * (1 - tint.a), a: 1.0)
            let text = Self.luminance(try Self.rgba(.amber)), fill = Self.luminance(mixed)
            let ratio = (max(text, fill) + 0.05) / (min(text, fill) + 0.05)
            #expect(ratio >= 4.5, "amber on amberSubtle over \(background): \(ratio)")
        }
    }

    /// The web's order (4.2.16): cards are darker than the screen, and the
    /// pressed state is lighter than both, so it shows on either.
    @Test func surfacesFollowTheWeb() throws {
        let base = Self.luminance(try Self.rgba(.bgBase))
        let surface = Self.luminance(try Self.rgba(.surface))
        let hover = Self.luminance(try Self.rgba(.surfaceHover))
        #expect(surface < base && base < hover)
    }

    /// The hairline is the web's: the brand green at 15%.
    @Test func hairlineIsTheWebsGreen() throws {
        let c = try Self.rgba(.borderSubtle), brand = try Self.rgba(.brand)
        #expect(c.r == brand.r && c.g == brand.g && c.b == brand.b)
        #expect(abs(c.a - 0.15) < 0.002)
    }
}
