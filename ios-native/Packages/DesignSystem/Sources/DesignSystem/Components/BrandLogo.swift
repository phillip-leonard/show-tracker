import SwiftUI

/// The MySetlists lockup: the pick mark and the "mysetlists" wordmark, the
/// web's mobile header on a tab root (`components/layout/MobileHeader.jsx`,
/// `components/brand/Pick.jsx` and `Wordmark.jsx`), at the web's size: the
/// pick's 40-unit box 26.4pt square, the wordmark 14.3pt extrabold, 6pt apart
/// (`BRAND_LOCKUP.mobileHeader`). Copied from the web's vector, not redrawn.
///
/// One image to VoiceOver, "MySetlists", and not a button. It grows with
/// Dynamic Type only up to `maxScale`, so it never crowds the bar's buttons;
/// at accessibility sizes a long press shows it in the large content viewer.
public struct BrandLogo: View {
    /// The pick's box, the wordmark's size and the gap at the default text size.
    static let pickSize: CGFloat = 26.4
    static let wordmarkSize: CGFloat = 14.3
    static let gap: CGFloat = 6
    /// The most it grows at larger text sizes: a nav bar's height is fixed.
    static let maxScale: CGFloat = 1.2

    @ScaledMetric(relativeTo: .headline) private var scaled: CGFloat = 1

    public init() {}

    private var scale: CGFloat { min(max(scaled, 1), Self.maxScale) }

    public var body: some View {
        HStack(spacing: Self.gap * scale) {
            BrandPick()
                .frame(width: Self.pickSize * scale, height: Self.pickSize * scale)
            BrandWordmark(size: Self.wordmarkSize * scale)
        }
        .fixedSize()
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("MySetlists")
        .accessibilityAddTraits(.isImage)
        .accessibilityShowsLargeContentViewer { Text("MySetlists") }
    }
}

/// The guitar pick with three setlist lines (`components/brand/Pick.jsx`),
/// drawn in its 40×40 box: give it a square frame.
struct BrandPick: View {
    /// The gradient's top stop, the web's `--green-light`. Part of the
    /// artwork, like a color in an image, so it isn't a palette token; the
    /// bottom stop is the palette's `brand` (`--green-primary`), as on the web.
    static let highlight = Color(red: 0x10 / 255, green: 0xD9 / 255, blue: 0x8A / 255)

    var body: some View {
        Canvas { context, size in
            let unit = min(size.width, size.height) / 40
            let box = CGAffineTransform(scaleX: unit, y: unit)
            context.fill(
                PickShape.path.applying(box),
                with: .linearGradient(Gradient(colors: [Self.highlight, .brand]),
                                      startPoint: CGPoint(x: 20 * unit, y: 4 * unit),
                                      endPoint: CGPoint(x: 20 * unit, y: 36 * unit)))
            for line in PickShape.lines {
                context.fill(Path(roundedRect: line.rect.applying(box), cornerRadius: 0.8 * unit),
                             with: .color(.white.opacity(line.opacity)))
            }
        }
        .accessibilityHidden(true)
    }
}

/// `Pick.jsx`'s geometry in its 40-unit box.
enum PickShape {
    /// `M20 4c-6.2 0-12 3.6-12 10.2 0 8.8 9.6 20 12 21.8 2.4-1.8 12-13 12-21.8C32 7.6 26.2 4 20 4Z`
    static let path: Path = {
        var p = Path()
        p.move(to: CGPoint(x: 20, y: 4))
        p.addCurve(to: CGPoint(x: 8, y: 14.2), control1: CGPoint(x: 13.8, y: 4), control2: CGPoint(x: 8, y: 7.6))
        p.addCurve(to: CGPoint(x: 20, y: 36), control1: CGPoint(x: 8, y: 23), control2: CGPoint(x: 17.6, y: 34.2))
        p.addCurve(to: CGPoint(x: 32, y: 14.2), control1: CGPoint(x: 22.4, y: 34.2), control2: CGPoint(x: 32, y: 23))
        p.addCurve(to: CGPoint(x: 20, y: 4), control1: CGPoint(x: 32, y: 7.6), control2: CGPoint(x: 26.2, y: 4))
        p.closeSubpath()
        return p
    }()

    /// The three setlist lines: 1.6 high, 0.8 corner radius, fading down.
    static let lines: [(rect: CGRect, opacity: Double)] = [
        (CGRect(x: 12.5, y: 13, width: 15, height: 1.6), 0.95),
        (CGRect(x: 12.5, y: 17, width: 12, height: 1.6), 0.8),
        (CGRect(x: 12.5, y: 21, width: 9, height: 1.6), 0.65),
    ]
}

/// "my" in the primary text color and "setlists" in amber, extrabold with
/// the web's -0.02em tracking (`components/brand/Wordmark.jsx`). A fixed
/// size: `BrandLogo` does the scaling, with its cap.
struct BrandWordmark: View {
    let size: CGFloat

    var body: some View {
        (Text("my").foregroundStyle(Color.textPrimary) + Text("setlists").foregroundStyle(Color.amber))
            .font(.custom(BrandFonts.family, fixedSize: size).weight(.heavy))
            .tracking(-0.02 * size)
            .lineLimit(1)
            .accessibilityHidden(true)
    }
}

public extension View {
    /// The logo in the middle of the navigation bar, for a tab's root screen
    /// only (Shows, Friends, Stats, Me, Search). Detail screens and sheets
    /// keep their own titles. The large title stays; once it collapses on
    /// scroll the logo stays in the bar in place of the inline title
    /// (option (a), 4.0.110). Keep the screen's `navigationTitle`: it names
    /// the screen for VoiceOver and the back button's menu.
    func brandNavLogo() -> some View {
        toolbar {
            ToolbarItem(placement: .principal) { BrandLogo() }
        }
    }
}

#Preview {
    NavigationStack {
        List(0..<40) { Text("Row \($0)") }
            .navigationTitle("Shows")
            .brandNavLogo()
    }
}
