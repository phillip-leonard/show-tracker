import SwiftUI
import UIKit

/// Plus Jakarta Sans in the text the system's own controls draw: navigation
/// titles, large titles, tab labels and segmented controls (DECISIONS.md,
/// 2026-12-24). Search fields and toolbar buttons take the app's default font.
///
/// Only the font attribute is set, through the appearance proxies' text
/// attributes. No `UINavigationBarAppearance` or `UITabBarAppearance` is
/// made: one of those replaces the bar's background, which would cost Liquid
/// Glass and the scroll-edge behavior.
@MainActor
public enum BrandBars {
    private static var observer: (any NSObjectProtocol)?

    /// Call at launch, after `BrandFonts.register()` and before any bar exists.
    public static func apply() {
        setFonts()
        guard observer == nil else { return }
        // The proxies hold fixed sizes, so a new text size needs new fonts.
        // Bars made from then on use them; ones on screen are updated here.
        observer = NotificationCenter.default.addObserver(
            forName: UIContentSizeCategory.didChangeNotification, object: nil, queue: .main
        ) { _ in
            MainActor.assumeIsolated {
                setFonts()
                for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
                    for window in scene.windows { refresh(window) }
                }
            }
        }
    }

    private static func setFonts() {
        UINavigationBar.appearance().titleTextAttributes = [.font: inlineTitle]
        UINavigationBar.appearance().largeTitleTextAttributes = [.font: largeTitle]
        for state in [UIControl.State.normal, .selected] {
            UITabBarItem.appearance().setTitleTextAttributes([.font: tabLabel], for: state)
        }
        UISegmentedControl.appearance().setTitleTextAttributes([.font: segment(selected: false)], for: .normal)
        UISegmentedControl.appearance().setTitleTextAttributes([.font: segment(selected: true)], for: .selected)
    }

    private static func refresh(_ view: UIView) {
        if let bar = view as? UINavigationBar {
            bar.titleTextAttributes = [.font: inlineTitle]
            bar.largeTitleTextAttributes = [.font: largeTitle]
        } else if let control = view as? UISegmentedControl {
            control.setTitleTextAttributes([.font: segment(selected: false)], for: .normal)
            control.setTitleTextAttributes([.font: segment(selected: true)], for: .selected)
        }
        view.subviews.forEach(refresh)
    }

    // The system's own sizes and weights. A bar's height is fixed, so the
    // text in one grows only as far as it fits.
    static var inlineTitle: UIFont { scaled(17, .semibold, .headline, max: 21) }
    static var largeTitle: UIFont { scaled(34, .bold, .largeTitle, max: 52) }
    static var tabLabel: UIFont { .jakarta(size: 10, weight: .semibold) }
    static func segment(selected: Bool) -> UIFont { scaled(13, selected ? .semibold : .medium, .footnote, max: 19) }

    private static func scaled(_ size: CGFloat, _ weight: UIFont.Weight, _ style: UIFont.TextStyle, max: CGFloat) -> UIFont {
        UIFontMetrics(forTextStyle: style).scaledFont(for: .jakarta(size: size, weight: weight), maximumPointSize: max)
    }
}
