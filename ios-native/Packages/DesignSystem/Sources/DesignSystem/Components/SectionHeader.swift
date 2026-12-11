import SwiftUI

/// A section's title, the one style for every section in the app
/// (DESIGN-RULES.md): uppercase, secondary color, with an optional SF Symbol
/// before it, a mono count after it, and a trailing action ("Edit", "All
/// 12"). Pass the title in sentence case ("Your shows here"); the header
/// uppercases it, so `.textCase(nil)` on it does nothing. Marked as a header
/// for VoiceOver. In a List, use it as the `Section` header.
public struct SectionHeader: View {
    public let title: String
    public let systemImage: String?
    public let count: String?
    public let actionTitle: String?
    public let action: (() -> Void)?

    public init(_ title: String, systemImage: String? = nil, count: String? = nil,
                actionTitle: String? = nil, action: (() -> Void)? = nil) {
        self.title = title
        self.systemImage = systemImage
        self.count = count
        self.actionTitle = actionTitle
        self.action = action
    }

    public var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.x2) {
            if let systemImage {
                Image(systemName: systemImage)
                    .font(.system(size: 12, weight: .bold))
                    .foregroundStyle(Color.brand)
                    .accessibilityHidden(true)
            }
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
        .textCase(nil)
    }
}

/// A set's label over its songs ("SET I", "ENCORE"): mono, green, uppercase.
public struct SetLabel: View {
    public let label: String

    public init(_ label: String) { self.label = label }

    public var body: some View {
        Text(label.uppercased())
            .font(.monoLabel)
            .tracking(0.8)
            .foregroundStyle(Color.brand)
            .accessibilityLabel(label)
            .accessibilityAddTraits(.isHeader)
    }
}

#Preview("Section headers") {
    VStack(alignment: .leading, spacing: Space.x4) {
        SectionHeader("Setlist", actionTitle: "Edit") {}
        SectionHeader("Listen to this night", systemImage: "headphones", count: "2 recordings")
        SetLabel("Set II")
        SectionHeader("Bands you follow", actionTitle: "All 12") {}
    }
    .padding()
    .frame(maxHeight: .infinity, alignment: .top)
    .background(Color.bgBase)
}
