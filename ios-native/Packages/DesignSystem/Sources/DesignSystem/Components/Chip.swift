import SwiftUI

/// The one chip (DESIGN-RULES.md), in these states: `.selected` (filled
/// green), `.unselected` (outlined), `.info` (green tint: a count or a
/// link), `.highlight` (amber tint: a show's night in a run). Compact to
/// look at, with a 44pt tap area. A chip that removes something shows an
/// "×". `Tag` stays the label that isn't a button ("gap 97", "debut",
/// "Friend").
public struct Chip: View {
    public enum State: Sendable { case selected, unselected, info, highlight }

    public let title: String
    public var systemImage: String?
    public var state: State
    public var removable: Bool
    public let action: () -> Void

    public init(_ title: String, systemImage: String? = nil, state: State = .unselected,
                removable: Bool = false, action: @escaping () -> Void) {
        self.title = title
        self.systemImage = systemImage
        self.state = state
        self.removable = removable
        self.action = action
    }

    public var body: some View {
        Button(action: action) {
            ChipLabel(title, systemImage: systemImage, state: state, removable: removable)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(state == .selected ? .isSelected : [])
        .accessibilityLabel(removable ? "Remove filter: \(title)" : title)
    }
}

/// A chip's look without the button, for a chip inside a Menu or a
/// NavigationLink.
public struct ChipLabel: View {
    let title: String
    let systemImage: String?
    let state: Chip.State
    let removable: Bool

    public init(_ title: String, systemImage: String? = nil, state: Chip.State = .unselected, removable: Bool = false) {
        self.title = title
        self.systemImage = systemImage
        self.state = state
        self.removable = removable
    }

    public var body: some View {
        let shape = Capsule(style: .continuous)
        HStack(spacing: Space.x1) {
            if let systemImage {
                Image(systemName: systemImage).imageScale(.small).accessibilityHidden(true)
            }
            Text(title)
                .lineLimit(1)
            if removable {
                Image(systemName: "xmark")
                    .font(.system(size: 10, weight: .bold))
                    .accessibilityHidden(true)
            }
        }
        .font(.jakarta(size: 13, weight: .semibold, relativeTo: .footnote))
        .foregroundStyle(foreground)
        .padding(.horizontal, Space.x3)
        .padding(.vertical, 6)
        .background(background, in: shape)
        .overlay(shape.strokeBorder(border))
        .frame(minHeight: TouchTarget.minimum)
        .contentShape(Rectangle())
    }

    private var foreground: Color {
        switch state {
        case .selected: .onAccent
        case .unselected: .textPrimary
        case .info: .brandText
        case .highlight: .amber
        }
    }

    private var background: Color {
        switch state {
        case .selected: .brand
        case .unselected: .surface
        case .info: .brandSubtle
        case .highlight: .amberSubtle
        }
    }

    private var border: Color {
        switch state {
        case .selected, .info, .highlight: .clear
        case .unselected: .borderActive
        }
    }
}

#Preview("Chips") {
    VStack(alignment: .leading) {
        FlowLayout {
            Chip("All time", state: .selected) {}
            Chip("2026") {}
            Chip("2025") {}
        }
        FlowLayout {
            Chip("Red Rocks runs", state: .info, removable: true) {}
            Chip("Fall Tour 2025", systemImage: "map", state: .info) {}
            Chip("Night 2 of 3", state: .highlight) {}
        }
    }
    .padding()
    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    .background(Color.bgBase)
}
