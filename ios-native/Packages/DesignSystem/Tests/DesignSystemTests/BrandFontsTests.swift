import CoreText
import SwiftUI
import Testing
import UIKit
@testable import DesignSystem

@Suite struct BrandFontsTests {
    @Test func registersTheFamilyWithRomanAndItalic() {
        BrandFonts.register()
        BrandFonts.register() // a second call is harmless
        let names = UIFont.fontNames(forFamilyName: BrandFonts.family)
        #expect(!names.isEmpty, "Plus Jakarta Sans is not registered")
    }

    /// The weights the web app uses (font-medium, -semibold, -bold, -extrabold)
    /// all resolve to this family, not a fallback.
    @Test(arguments: [UIFont.Weight.regular, .medium, .semibold, .bold, .heavy])
    func resolvesWeight(_ weight: UIFont.Weight) {
        BrandFonts.register()
        let descriptor = UIFontDescriptor(fontAttributes: [
            .family: BrandFonts.family,
            .traits: [UIFontDescriptor.TraitKey.weight: weight],
        ])
        let font = UIFont(descriptor: descriptor, size: 17)
        #expect(font.familyName == BrandFonts.family)
    }

    // MARK: Real weights, real italics, fixed-width digits

    private static func width(_ text: String, _ font: CTFont) -> Double {
        let line = CTLineCreateWithAttributedString(NSAttributedString(string: text, attributes: [.font: font]))
        return CTLineGetTypographicBounds(line, nil, nil, nil)
    }

    /// Each weight is a drawing of its own: heavier is wider.
    @Test func uiKitWeightsAreReal() {
        BrandFonts.register()
        let widths = [UIFont.Weight.regular, .medium, .semibold, .bold].map {
            Self.width("Red Rocks Amphitheatre", UIFont.jakarta(size: 40, weight: $0) as CTFont)
        }
        #expect(widths == widths.sorted() && Set(widths).count == 4, "\(widths)")
        #expect(UIFont.jakarta(size: 13).familyName == BrandFonts.family)
    }

    @Test func digitsLineUp() {
        BrandFonts.register()
        for weight in [UIFont.Weight.regular, .semibold, .bold] {
            let font = UIFont.jakarta(size: 40, weight: weight, fixedWidthDigits: true) as CTFont
            let widths = Set("0123456789".map { (Self.width(String($0), font) * 100).rounded() })
            #expect(widths.count == 1, "\(widths)")
        }
    }

    /// What SwiftUI draws for the helpers, resolved to the font itself.
    @Test @available(iOS 26, *) func swiftUIFontsResolveToTheBrandFace() {
        BrandFonts.register()
        let context = EnvironmentValues().fontResolutionContext
        func resolved(_ font: Font) -> CTFont { font.resolve(in: context).ctFont }

        let weights: [Font.Weight] = [.regular, .medium, .semibold, .bold]
        let widths = weights.map { Self.width("Red Rocks Amphitheatre", resolved(.brand(.body, weight: $0))) }
        #expect(widths == widths.sorted() && Set(widths).count == 4, "\(widths)")

        for font in [Font.brand(.caption), .number(.body), .showDate, .setLabel, .tileCount, .smallNumber, .brand(.body).italic()] {
            #expect(CTFontCopyFamilyName(resolved(font)) as String == BrandFonts.family)
        }
        // A real italic: the italic file, not the roman one slanted.
        let italic = resolved(.brand(.body).italic())
        #expect((CTFontCopyPostScriptName(italic) as String).contains("Italic"))
        #expect(CTFontGetMatrix(italic).c == 0)

        for font in [Font.number(.body), .number(.body, weight: .bold), .showDate, .tileCount] {
            let digits = Set("0123456789".map { (Self.width(String($0), resolved(font)) * 100).rounded() })
            #expect(digits.count == 1, "\(digits)")
        }
        // The system style's size, so swapping one in moves nothing.
        for style in Font.TextStyle.allCases {
            #expect(abs(CTFontGetSize(resolved(.brand(style))) - CTFontGetSize(resolved(.system(style)))) < 0.5, "\(style)")
        }
    }
}
