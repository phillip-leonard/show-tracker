import SwiftUI
import Testing
@testable import DesignSystem

@MainActor
@Suite struct BrandLogoTests {
    /// The pick is `Pick.jsx`'s path: it spans x 8…32 and y 4…36 of the 40-unit box.
    @Test func pickMatchesTheWebVector() {
        let bounds = PickShape.path.boundingRect
        #expect(abs(bounds.minX - 8) < 0.01)
        #expect(abs(bounds.maxX - 32) < 0.01)
        #expect(abs(bounds.minY - 4) < 0.01)
        #expect(abs(bounds.maxY - 36) < 0.01)
        #expect(PickShape.lines.map(\.rect.width) == [15, 12, 9])
        #expect(PickShape.lines.map(\.opacity) == [0.95, 0.8, 0.65])
    }

    private func size(_ dynamicType: DynamicTypeSize) -> CGSize {
        BrandFonts.register()
        let renderer = ImageRenderer(content: BrandLogo().environment(\.dynamicTypeSize, dynamicType))
        renderer.scale = 1
        return renderer.uiImage?.size ?? .zero
    }

    /// The web's header size at the default text size: the pick's box is
    /// the height, and the lockup fits a nav bar's middle.
    @Test func defaultSizeIsTheWebHeaders() {
        let s = size(.large)
        #expect(abs(s.height - BrandLogo.pickSize) < 1)
        #expect(s.width > 80 && s.width < 140, "width \(s.width)")
    }

    /// At the largest accessibility size it stops at `maxScale`: under 32pt
    /// high, and narrow enough to sit between a leading and a trailing
    /// button on a 375pt-wide iPhone (13 mini, SE).
    @Test func growthIsCapped() {
        let big = size(.accessibility5)
        #expect(big.height <= BrandLogo.pickSize * BrandLogo.maxScale + 1)
        #expect(big.width < 180, "width \(big.width)")
        #expect(big.width >= size(.large).width)
    }
}
