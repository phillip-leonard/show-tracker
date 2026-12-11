import SwiftUI

/// Nothing to show (DESIGN-RULES.md): an SF Symbol, a short title, one line
/// of what to do, and an optional action as the screen's primary button.
/// The system's `ContentUnavailableView`, so it sits centered and scales.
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

    public var body: some View {
        ContentUnavailableView {
            Label(title, systemImage: systemImage)
        } description: {
            if let message { Text(message) }
        } actions: {
            if let actionTitle, let action {
                Button(actionTitle, action: action)
                    .buttonStyle(.brandPrimary)
            }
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
