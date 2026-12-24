import CoreText
import SwiftUI
import UIKit

/// Plus Jakarta Sans, the brand typeface, bundled as Google Fonts' variable
/// TTFs (weights 200 to 800, roman and italic; SIL Open Font License, see
/// Resources/Fonts/OFL.txt). Registered from this package's bundle, so the
/// app's Info.plist needs no `UIAppFonts` entry.
public enum BrandFonts {
    static let files = [
        "PlusJakartaSans-VariableFont_wght",
        "PlusJakartaSans-Italic-VariableFont_wght",
    ]

    /// The family name the fonts register under.
    public static let family = "Plus Jakarta Sans"

    /// Registers the fonts for this process. Safe to call more than once.
    /// Call at launch, before any view uses `Font.jakarta`.
    public static func register() {
        for name in files {
            guard let url = Bundle.module.url(forResource: name, withExtension: "ttf") else {
                assertionFailure("Missing font \(name).ttf in DesignSystem's resources")
                continue
            }
            // An "already registered" error on a second call is expected.
            CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        }
    }
}

public extension Font {
    /// Plus Jakarta Sans at `size`, scaled with Dynamic Type like `relativeTo`.
    static func jakarta(size: CGFloat, weight: Font.Weight = .regular, relativeTo textStyle: Font.TextStyle = .body) -> Font {
        .custom(BrandFonts.family, size: size, relativeTo: textStyle).weight(weight)
    }

    /// Plus Jakarta Sans at a size that doesn't scale: a letter drawn to fit
    /// a fixed shape (an avatar's initial).
    static func jakarta(fixedSize size: CGFloat, weight: Font.Weight = .regular) -> Font {
        .custom(BrandFonts.family, fixedSize: size).weight(weight)
    }
}

public extension UIFont {
    /// Plus Jakarta Sans for text UIKit draws (the bars, the map's pins).
    /// Falls back to the system font if the brand font isn't registered.
    static func jakarta(size: CGFloat, weight: UIFont.Weight = .regular, fixedWidthDigits: Bool = false) -> UIFont {
        var attributes: [UIFontDescriptor.AttributeName: Any] = [
            .family: BrandFonts.family,
            .traits: [UIFontDescriptor.TraitKey.weight: weight],
        ]
        if fixedWidthDigits {
            attributes[.featureSettings] = [[
                UIFontDescriptor.FeatureKey.type: kNumberSpacingType,
                UIFontDescriptor.FeatureKey.selector: kMonospacedNumbersSelector,
            ]]
        }
        return UIFont(descriptor: UIFontDescriptor(fontAttributes: attributes), size: size)
    }
}
