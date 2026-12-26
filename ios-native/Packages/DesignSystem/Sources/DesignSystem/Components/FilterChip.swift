import SwiftUI

/// An active filter under the Shows switch ("2026", "Red Rocks runs"). The
/// whole chip removes the filter: the visible chip is compact, and its tap
/// area is 44pt tall.
public struct FilterChip: View {
    public let title: String
    public let remove: () -> Void

    public init(_ title: String, remove: @escaping () -> Void) {
        self.title = title
        self.remove = remove
    }

    public var body: some View {
        Button(action: remove) {
            HStack(spacing: Space.x1) {
                Text(title)
                    .font(.jakarta(size: 13, weight: .semibold, relativeTo: .footnote))
                    .lineLimit(1)
                Image(systemName: "xmark")
                    .font(.system(size: 10, weight: .bold))
                    .accessibilityHidden(true)
            }
            .foregroundStyle(Color.brandText)
            .padding(.horizontal, Space.x3)
            .padding(.vertical, 6)
            .background(Color.brandSubtle, in: RoundedRectangle.brand(Radius.lg))
            .overlay(RoundedRectangle.brand(Radius.lg).strokeBorder(Color.brand.opacity(0.4)))
            .frame(minHeight: TouchTarget.minimum)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Remove filter: \(title)")
    }
}

/// A chip that turns something on or off (a year, a saved search): green when
/// on, outlined when off.
public struct ToggleChip: View {
    public let title: String
    @Binding public var isOn: Bool

    public init(_ title: String, isOn: Binding<Bool>) {
        self.title = title
        self._isOn = isOn
    }

    public var body: some View {
        Button { isOn.toggle() } label: {
            Text(title)
                .font(.jakarta(size: 13, weight: .semibold, relativeTo: .footnote))
                .lineLimit(1)
                .foregroundStyle(isOn ? Color.onAccent : Color.textPrimary)
                .padding(.horizontal, Space.x3)
                .padding(.vertical, 6)
                .background(isOn ? Color.brand : Color.surface, in: RoundedRectangle.brand(Radius.lg))
                .overlay(RoundedRectangle.brand(Radius.lg).strokeBorder(isOn ? Color.clear : Color.borderActive))
                .frame(minHeight: TouchTarget.minimum)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }
}

#Preview("Chips") {
    @Previewable @State var on = true
    @Previewable @State var off = false
    VStack(alignment: .leading) {
        FlowLayout {
            FilterChip("2026") {}
            FilterChip("Red Rocks runs") {}
        }
        FlowLayout {
            ToggleChip("2026", isOn: $on)
            ToggleChip("2025", isOn: $off)
        }
    }
    .padding()
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .background(Color.bgBase)
}
