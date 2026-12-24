import SwiftUI

/// A detail page's title in the navigation bar only once the page's own
/// header has scrolled under the bar (4.0.101). At the top the header
/// carries the name, so the bar stays empty instead of repeating it; once
/// the header's title is out of sight, the name fades into the bar.
///
/// Put `scrollingTitle(_:)` on the page's `ScrollView` and
/// `scrollingTitleAnchor()` on the header's title text. Keep the page's
/// `navigationTitle` too: it names the page in the back button's menu and
/// for VoiceOver.
public extension View {
    /// On the page's `ScrollView`: shows `title` in the bar once the view
    /// marked `scrollingTitleAnchor()` has scrolled under it.
    func scrollingTitle(_ title: String) -> some View {
        modifier(ScrollingTitle(title: title))
    }

    /// On the header text that carries the page's name.
    func scrollingTitleAnchor() -> some View {
        modifier(ScrollingTitleAnchor())
    }
}

extension EnvironmentValues {
    /// Where the anchor reports its bottom edge, in the scroll content's
    /// space (it doesn't move as the page scrolls). Set by `scrollingTitle(_:)`.
    @Entry var scrollingTitleAnchor: (@MainActor (CGFloat) -> Void)? = nil
}

struct ScrollingTitle: ViewModifier {
    let title: String
    /// How far the page has scrolled from its top (0 at rest, under the bar).
    @State private var scrolled: CGFloat = 0
    /// The anchor's bottom edge in the scroll content.
    @State private var anchorBottom: CGFloat?

    private var shown: Bool { anchorBottom.map { scrolled > $0 } ?? false }

    func body(content: Content) -> some View {
        content
            .environment(\.scrollingTitleAnchor) { anchorBottom = $0 }
            .onScrollGeometryChange(for: CGFloat.self, of: { $0.contentOffset.y + $0.contentInsets.top }) { _, y in
                scrolled = y
            }
            .toolbar {
                ToolbarItem(placement: .principal) {
                    Text(title)
                        .font(.brand(.headline))
                        .foregroundStyle(Color.textPrimary)
                        .lineLimit(1)
                        .opacity(shown ? 1 : 0)
                        .animation(.easeInOut(duration: 0.2), value: shown)
                        .accessibilityHidden(!shown)
                }
            }
    }
}

struct ScrollingTitleAnchor: ViewModifier {
    @Environment(\.scrollingTitleAnchor) private var report

    func body(content: Content) -> some View {
        content.onGeometryChange(for: CGFloat.self, of: { $0.frame(in: .scrollView).maxY }) { bottom in
            report?(bottom)
        }
    }
}
