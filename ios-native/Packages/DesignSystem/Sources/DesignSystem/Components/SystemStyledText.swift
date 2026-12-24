import SwiftUI

// iOS gives a few pieces of text their own size or weight only while they have
// no font: a list's plain header and footer, and a toolbar's confirm button.
// The app's default font (`.brand(.body)` at the root) would flatten them to
// regular body text, so these put the system's size and weight back, in Plus
// Jakarta Sans.

/// The text under a List or Form section. Every `footer:` goes through this.
public struct SectionFooter<Content: View>: View {
    private let content: Content

    public init(@ViewBuilder _ content: () -> Content) { self.content = content() }

    public var body: some View { content.font(.brand(.footnote)) }
}

/// A form's plain question or label over a section ("Reason"). A list of
/// content uses `SectionHeader`.
public struct SectionTitle: View {
    private let title: String

    public init(_ title: String) { self.title = title }

    public var body: some View { Text(title).font(.sectionTitle) }
}

public extension Font {
    /// What the system draws a grouped section's plain header in: headline
    /// since iOS 26, footnote (in capitals) before.
    static var sectionTitle: Font {
        if #available(iOS 26, *) { .brand(.headline) } else { .brand(.footnote) }
    }
}

public extension Section where Parent == SectionTitle, Content: View, Footer == EmptyView {
    /// `Section("Title")`, in the brand font.
    @MainActor init(titled title: String, @ViewBuilder content: () -> Content) {
        self.init(content: content, header: { SectionTitle(title) })
    }
}

/// A toolbar's confirm button ("Save", "Done"), semibold as iOS draws it.
public struct ConfirmToolbarItem<Content: View>: ToolbarContent {
    private let content: Content

    public init(@ViewBuilder _ content: () -> Content) { self.content = content() }

    public var body: some ToolbarContent {
        ToolbarItem(placement: .confirmationAction) { content.font(.brand(.headline)) }
    }
}
