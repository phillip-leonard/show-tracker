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
///
/// SwiftUI's tab bar ignores the proxy, so `brandTabLabels` sets the font on
/// its items. The iPad's tab bar (across the top) and sidebar take no font
/// and stay in the system's.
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
                refreshWindows()
            }
        }
    }

    private static func setFonts() {
        UINavigationBar.appearance().titleTextAttributes = [.font: inlineTitle]
        UINavigationBar.appearance().largeTitleTextAttributes = [.font: largeTitle]
        UISegmentedControl.appearance().setTitleTextAttributes([.font: segment(selected: false)], for: .normal)
        UISegmentedControl.appearance().setTitleTextAttributes([.font: segment(selected: true)], for: .selected)
    }

    fileprivate static func refresh(_ view: UIView) {
        if let bar = view as? UINavigationBar {
            bar.titleTextAttributes = [.font: inlineTitle]
            bar.largeTitleTextAttributes = [.font: largeTitle]
        } else if let control = view as? UISegmentedControl {
            control.setTitleTextAttributes([.font: segment(selected: false)], for: .normal)
            control.setTitleTextAttributes([.font: segment(selected: true)], for: .selected)
        } else if let bar = view as? UITabBar {
            for item in bar.items ?? [] {
                for state in [UIControl.State.normal, .selected] { item.setTitleTextAttributes([.font: tabLabel], for: state) }
            }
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

public extension View {
    /// On the `TabView`: its labels in Plus Jakarta Sans. `updating` is
    /// whatever changes the items (a badge), which can make them anew.
    func brandTabLabels(updating value: some Equatable) -> some View {
        background(TabLabelFont().accessibilityHidden(true))
            .onChange(of: value) { BrandBars.refreshSoon() }
    }
}

private extension BrandBars {
    static func refreshWindows() {
        for case let scene as UIWindowScene in UIApplication.shared.connectedScenes {
            for window in scene.windows { refresh(window) }
        }
    }

    /// After SwiftUI has put this change into the bar.
    static func refreshSoon() {
        Task { @MainActor in refreshWindows() }
    }
}

/// An empty view that knows when the tab bar is in a window, and when the
/// window changes size (an iPad window made narrow gets the bottom bar).
private struct TabLabelFont: UIViewRepresentable {
    final class Probe: UIView {
        override func didMoveToWindow() {
            super.didMoveToWindow()
            if window != nil { BrandBars.refreshSoon() }
        }

        override func layoutSubviews() {
            super.layoutSubviews()
            BrandBars.refreshSoon()
        }
    }

    func makeUIView(context: Context) -> Probe {
        let view = Probe()
        view.isUserInteractionEnabled = false
        return view
    }

    func updateUIView(_ view: Probe, context: Context) {}
}
