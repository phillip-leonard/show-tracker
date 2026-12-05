import SwiftUI

/// Surfaces (Setlist-First). Content cards are the raised surface with a
/// hairline border on every iOS version; Liquid Glass stays on the system's
/// own chrome (bars, the tab bar, toolbars, sheets), which gets it on iOS 26
/// without any code here (DECISIONS.md, "Design").
public extension View {
    /// A card: a grouped block of content on the app background.
    func brandCard(radius: CGFloat = Radius.card) -> some View {
        modifier(BrandCard(radius: radius))
    }

    /// The app's background behind views that don't draw their own: the
    /// sign-in and gate screens.
    func brandBackground() -> some View {
        background(Color.bgBase.ignoresSafeArea())
    }

    /// A screen in a NavigationStack: the app's background behind it, and a
    /// list's or form's own background hidden so it shows through. Rows go
    /// on the surface color with `brandRow()`, as the web's cards do.
    func brandScreen() -> some View {
        containerBackground(Color.bgBase, for: .navigation)
            .scrollContentBackground(.hidden)
    }

    /// A list or form row on the raised surface. Apply to each Section.
    func brandRow() -> some View {
        listRowBackground(Color.surface)
            .listRowSeparatorTint(Color.borderSubtle)
    }
}

struct BrandCard: ViewModifier {
    let radius: CGFloat

    func body(content: Content) -> some View {
        let shape = RoundedRectangle.brand(radius)
        content
            .padding(Space.x4)
            .background(Color.surface, in: shape)
            .overlay(shape.strokeBorder(Color.borderSubtle))
    }
}
