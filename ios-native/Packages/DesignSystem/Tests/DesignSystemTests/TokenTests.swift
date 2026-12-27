import Foundation
import SwiftUI
import Testing
import UIKit
@testable import DesignSystem

/// The asset catalog against `fixtures/design/native-tokens.json` (bundled as
/// DesignTokens.json, a symlink): the native palette (Setlist-First). The
/// web's own table is `fixtures/design/tokens.json`.
@Suite struct TokenTests {
    struct Table: Decodable {
        struct Token: Decodable { let name: String; let hex: String; let light: String; let alpha: Double; let use: String }
        let colors: [Token]
    }

    static func table() throws -> Table {
        let url = try #require(Bundle.module.url(forResource: "DesignTokens", withExtension: "json"))
        return try JSONDecoder().decode(Table.self, from: Data(contentsOf: url))
    }

    static let modes: [UIUserInterfaceStyle] = [.dark, .light]

    static func rgba(_ color: BrandColor, _ mode: UIUserInterfaceStyle) throws -> (r: Double, g: Double, b: Double, a: Double) {
        // Resolved for the mode: a named color otherwise reads in the simulator's own.
        let traits = UITraitCollection(userInterfaceStyle: mode)
        let ui = try #require(UIColor(named: color.rawValue, in: BrandColor.bundle, compatibleWith: traits), "\(color) missing")
            .resolvedColor(with: traits)
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        #expect(ui.getRed(&r, green: &g, blue: &b, alpha: &a))
        return (Double(r), Double(g), Double(b), Double(a))
    }

    @Test func everyTokenIsInTheCatalogAndTheEnum() throws {
        let names = Set(try Self.table().colors.map(\.name))
        #expect(names == Set(BrandColor.allCases.map(\.rawValue)))
    }

    @Test(arguments: modes) func catalogMatchesTheTable(_ mode: UIUserInterfaceStyle) throws {
        for token in try Self.table().colors {
            let color = try #require(BrandColor(rawValue: token.name))
            let c = try Self.rgba(color, mode)
            let hex = String(format: "#%02X%02X%02X", Int((c.r * 255).rounded()), Int((c.g * 255).rounded()), Int((c.b * 255).rounded()))
            #expect(hex == (mode == .dark ? token.hex : token.light).uppercased(), "\(token.name)")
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

    static func contrast(_ a: BrandColor, _ b: BrandColor, _ mode: UIUserInterfaceStyle) throws -> Double {
        let la = luminance(try rgba(a, mode)), lb = luminance(try rgba(b, mode))
        return (max(la, lb) + 0.05) / (min(la, lb) + 0.05)
    }

    static let textColors: [BrandColor] = [.textPrimary, .textSecondary, .textMuted, .brand, .brandText, .brandOnTint, .bustout, .amber, .cover, .seen, .attention, .danger, .verified]
    static let backgrounds: [BrandColor] = [.bgBase, .surface, .surfaceHover]

    @Test(arguments: textColors, modes)
    func textPassesOnEverySurface(_ text: BrandColor, _ mode: UIUserInterfaceStyle) throws {
        for background in Self.backgrounds {
            let ratio = try Self.contrast(text, background, mode)
            #expect(ratio >= 4.5, "\(text) on \(background): \(ratio)")
        }
    }

    @Test(arguments: modes) func textOnFilledTagsPasses(_ mode: UIUserInterfaceStyle) throws {
        #expect(try Self.contrast(.onAccent, .brand, mode) >= 4.5)
        #expect(try Self.contrast(.onBustout, .bustout, mode) >= 4.5)
        // The chosen rating in the rating picker, and your own initial.
        #expect(try Self.contrast(.onAccent, .amber, mode) >= 4.5)
    }

    /// Light only: in dark, near-white on the pale red is what the app has
    /// always drawn, and no screen has a filled red button.
    @Test func textOnFilledRedPassesInLight() throws {
        #expect(try Self.contrast(.onDanger, .danger, .light) >= 4.5)
    }

    struct Tint: Sendable { let text: BrandColor, tint: BrandColor, alpha: Double, modes: [UIUserInterfaceStyle] }

    /// Text on a tint of its own color, over each surface it can sit on.
    /// Dark's plain `brand` on green is 4.49:1 on the screen, which is why
    /// `brandText` exists; `brandOnTint` keeps dark as it was, so only light is held to it.
    static let tints: [Tint] = [
        Tint(text: .brandText, tint: .brand, alpha: 0.12, modes: modes),
        Tint(text: .amber, tint: .amber, alpha: 0.12, modes: modes),
        Tint(text: .danger, tint: .danger, alpha: 0.15, modes: [.light]),
        Tint(text: .bustout, tint: .bustout, alpha: 0.12, modes: [.light]),
        Tint(text: .brandOnTint, tint: .brand, alpha: 0.15, modes: [.light]),
        // Someone's initial, on 25%.
        Tint(text: .brandOnTint, tint: .brand, alpha: 0.25, modes: [.light]),
    ]

    @Test(arguments: tints) func textOnTintsPasses(_ t: Tint) throws {
        for mode in t.modes {
            let tint = try Self.rgba(t.tint, mode)
            for background in Self.backgrounds {
                let under = try Self.rgba(background, mode)
                func mix(_ a: Double, _ b: Double) -> Double { a * t.alpha + b * (1 - t.alpha) }
                let fill = Self.luminance((r: mix(tint.r, under.r), g: mix(tint.g, under.g), b: mix(tint.b, under.b), a: 1.0))
                let text = Self.luminance(try Self.rgba(t.text, mode))
                let ratio = (max(text, fill) + 0.05) / (min(text, fill) + 0.05)
                #expect(ratio >= 4.5, "\(t.text) on \(t.tint) \(t.alpha) over \(background): \(ratio)")
            }
        }
    }

    /// Dark keeps the system's gray for values and footers; light, where
    /// that is 3.4:1, uses `textMuted`.
    @Test func systemDetailIsReadableInLightAndTheSystemsInDark() throws {
        func resolved(_ color: UIColor, _ mode: UIUserInterfaceStyle) -> UIColor {
            color.resolvedColor(with: UITraitCollection(userInterfaceStyle: mode))
        }
        #expect(resolved(UIColor(Color.systemDetail), .dark) == resolved(.secondaryLabel, .dark))
        #expect(resolved(UIColor(Color.systemDetail), .light) == resolved(BrandColor.textMuted.uiColor(), .light))
    }

    /// Dark is the web's order (4.2.16): cards are darker than the screen, and
    /// the pressed state is lighter than both. Light has white cards on a gray
    /// screen, with the pressed state darker than both.
    @Test func surfacesAreInOrder() throws {
        func l(_ c: BrandColor, _ mode: UIUserInterfaceStyle) throws -> Double { Self.luminance(try Self.rgba(c, mode)) }
        #expect(try l(.surface, .dark) < l(.bgBase, .dark) && l(.bgBase, .dark) < l(.surfaceHover, .dark))
        #expect(try l(.surfaceHover, .light) < l(.bgBase, .light) && l(.bgBase, .light) < l(.surface, .light))
    }

    /// The hairline is the web's: the brand green at 15%.
    @Test(arguments: modes) func hairlineIsTheBrandGreen(_ mode: UIUserInterfaceStyle) throws {
        let c = try Self.rgba(.borderSubtle, mode), brand = try Self.rgba(.brand, mode)
        #expect(c.r == brand.r && c.g == brand.g && c.b == brand.b)
        #expect(abs(c.a - 0.15) < 0.002)
    }
}
