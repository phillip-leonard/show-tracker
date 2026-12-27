import SwiftUI

/// Nothing to show (DESIGN-RULES.md): an SF Symbol, a short title, one line
/// of what to do, and an optional action as the screen's primary button.
/// The system's `ContentUnavailableView`, so it sits centered and scales.
/// `UnavailableState` takes other buttons.
public struct EmptyState: View {
    let title: String
    let systemImage: String
    let message: String?
    let actionTitle: String?
    let action: (() -> Void)?

    public init(_ title: String, systemImage: String, message: String? = nil,
                actionTitle: String? = nil, action: (() -> Void)? = nil) {
        self.title = title
        self.systemImage = systemImage
        self.message = message
        self.actionTitle = actionTitle
        self.action = action
    }

    /// A search that found nothing, in the system's words.
    public static func search(_ query: String) -> EmptyState {
        EmptyState(query.isEmpty ? "No Results" : "No Results for \u{201C}\(query)\u{201D}", systemImage: "magnifyingglass",
                   message: "Check the spelling or try a new search.")
    }

    public var body: some View {
        UnavailableState(title, systemImage: systemImage, message: message) {
            if let actionTitle, let action {
                Button(actionTitle, action: action)
                    .buttonStyle(.brandPrimary)
            }
        }
    }
}

/// `EmptyState` with its own buttons: more than one, or another style. The
/// one place that makes a `ContentUnavailableView`, which gives its text a
/// system font unless the text itself has one. The sizes are the system's.
public struct UnavailableState<Actions: View>: View {
    let title: String
    let systemImage: String
    let message: String?
    let actions: Actions

    public init(_ title: String, systemImage: String, message: String? = nil, @ViewBuilder actions: () -> Actions) {
        self.title = title
        self.systemImage = systemImage
        self.message = message
        self.actions = actions()
    }

    public var body: some View {
        ContentUnavailableView {
            Label {
                // The system cuts a long title off after one line; this wraps.
                Text(title).font(.brand(.title3, weight: .bold)).fixedSize(horizontal: false, vertical: true)
            } icon: {
                Image(systemName: systemImage)
            }
        } description: {
            if let message { Text(message).font(.brand(.title3)).foregroundStyle(Color.systemDetail) }
        } actions: {
            actions.font(.brand(.body))
        }
    }
}

/// Waiting for something to load: a spinner and "Loading your shows…",
/// always with the ellipsis.
public struct LoadingState: View {
    let text: String

    public init(_ text: String) {
        self.text = text.hasSuffix("…") ? text : text + "…"
    }

    public var body: some View {
        ProgressView(text)
            .font(.jakarta(size: 15, relativeTo: .subheadline))
            .foregroundStyle(Color.textSecondary)
            .frame(maxWidth: .infinity)
            .padding(.vertical, Space.x6)
    }
}

#Preview("States") {
    VStack {
        EmptyState("No shows yet", systemImage: "music.note.list", message: "Add the first show you went to.",
                   actionTitle: "Add a show") {}
        LoadingState("Loading your stats")
    }
    .background(Color.bgBase)
}
