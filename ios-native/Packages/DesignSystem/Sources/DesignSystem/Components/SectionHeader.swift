import SwiftUI

/// A section's title: uppercase, secondary color, with an optional trailing
/// action ("Edit", "All 12"). Marked as a header for VoiceOver.
public struct SectionHeader: View {
    public let title: String
    public let count: String?
    public let actionTitle: String?
    public let action: (() -> Void)?

    public init(_ title: String, count: String? = nil, actionTitle: String? = nil, action: (() -> Void)? = nil) {
        self.title = title
        self.count = count
        self.actionTitle = actionTitle
        self.action = action
    }

    public var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.x2) {
            Text(title.uppercased())
                .font(.jakarta(size: 12, weight: .bold, relativeTo: .caption))
                .tracking(0.8)
                .foregroundStyle(Color.textSecondary)
                .accessibilityAddTraits(.isHeader)
            if let count {
                Text(count)
                    .font(.monoCaption)
                    .foregroundStyle(Color.textMuted)
            }
            Spacer(minLength: Space.x2)
            if let actionTitle, let action {
                Button(actionTitle, action: action)
                    .font(.jakarta(size: 13, weight: .semibold, relativeTo: .footnote))
                    .foregroundStyle(Color.brand)
                    .frame(minHeight: TouchTarget.minimum)
                    .contentShape(Rectangle())
            }
        }
        .frame(minHeight: actionTitle == nil ? nil : TouchTarget.minimum)
    }
}

#Preview("Section headers") {
    VStack(alignment: .leading, spacing: Space.x4) {
        SectionHeader("Setlist", actionTitle: "Edit") {}
        SectionHeader("Listen to this night", count: "2 recordings")
        SectionHeader("Bands you follow", actionTitle: "All 12") {}
    }
    .padding()
    .frame(maxHeight: .infinity, alignment: .top)
    .background(Color.bgBase)
}
