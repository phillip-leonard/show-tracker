import SwiftUI

/// The app's three button styles (DESIGN-RULES.md), by role:
/// - `.brandPrimary`: filled green, at most one per screen ("Add a show",
///   "Create your account").
/// - `.brandSecondary`: a green tint ("Try again", "Tour info", "Rate").
/// - `.brandTertiary`: green text ("Show all 12 recordings"), in the
///   font around it.
///
/// A button with `role: .destructive` turns red in any of them. Every one
/// is at least 44pt tall. Pass `.controlSize(.large)` for a full-width
/// primary at the bottom of a screen.
public struct BrandButtonStyle: ButtonStyle {
    public enum Kind: Sendable { case primary, secondary, tertiary }

    let kind: Kind

    public init(_ kind: Kind) { self.kind = kind }

    public func makeBody(configuration: Configuration) -> some View {
        BrandButtonBody(kind: kind, configuration: configuration)
    }
}

private struct BrandButtonBody: View {
    let kind: BrandButtonStyle.Kind
    let configuration: ButtonStyleConfiguration
    @Environment(\.isEnabled) private var isEnabled
    @Environment(\.controlSize) private var controlSize
    @Environment(\.font) private var surroundingFont

    var body: some View {
        let destructive = configuration.role == .destructive
        let accent = destructive ? Color.danger : Color.brand
        let shape = Capsule(style: .continuous)
        configuration.label
            // Tertiary keeps the font around it, so a small credit link
            // stays small; the others are 16pt semibold.
            .font(kind == .tertiary ? surroundingFont : .jakarta(size: 16, weight: .semibold, relativeTo: .body))
            .lineLimit(2)
            .multilineTextAlignment(.center)
            .foregroundStyle(foreground(accent: accent, destructive: destructive))
            .padding(.horizontal, kind == .tertiary ? 0 : Space.x4)
            .padding(.vertical, kind == .tertiary ? 0 : Space.x2 + 2)
            .frame(maxWidth: controlSize == .large && kind != .tertiary ? .infinity : nil,
                   minHeight: TouchTarget.minimum)
            .background {
                switch kind {
                case .primary: shape.fill(accent)
                case .secondary: shape.fill(destructive ? Color.danger.opacity(0.15) : Color.brandSubtle)
                case .tertiary: EmptyView()
                }
            }
            .contentShape(Rectangle())
            .opacity(isEnabled ? (configuration.isPressed ? 0.7 : 1) : 0.4)
            .animation(.snappy(duration: 0.15), value: configuration.isPressed)
    }

    private func foreground(accent: Color, destructive: Bool) -> Color {
        switch kind {
        case .primary: destructive ? .onDanger : .onAccent
        case .secondary, .tertiary: destructive ? .danger : .brandText
        }
    }
}

public extension ButtonStyle where Self == BrandButtonStyle {
    /// Filled green: the one main action on a screen.
    static var brandPrimary: BrandButtonStyle { BrandButtonStyle(.primary) }
    /// A green tint: every other action that's a button.
    static var brandSecondary: BrandButtonStyle { BrandButtonStyle(.secondary) }
    /// Green text: a quiet action, like a link.
    static var brandTertiary: BrandButtonStyle { BrandButtonStyle(.tertiary) }
}

#Preview("Buttons") {
    VStack(spacing: Space.x4) {
        Button("Add a show") {}.buttonStyle(.brandPrimary)
        Button("Create your account") {}.buttonStyle(.brandPrimary).controlSize(.large)
        Button("Try again") {}.buttonStyle(.brandSecondary)
        Button { } label: { Label("Tour info", systemImage: "info.circle") }.buttonStyle(.brandSecondary)
        Button("Show all 12 recordings") {}.buttonStyle(.brandTertiary)
        Button("Delete", role: .destructive) {}.buttonStyle(.brandSecondary)
        Button("Disabled") {}.buttonStyle(.brandPrimary).disabled(true)
    }
    .padding()
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .background(Color.bgBase)
}

public extension View {
    /// On a plain red button in a list or a form ("Delete my account"). Dark
    /// keeps the system's red; in light that is 3.6:1 on white, so `danger`.
    func destructiveRow() -> some View { modifier(DestructiveRow()) }
}

private struct DestructiveRow: ViewModifier {
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.isEnabled) private var isEnabled

    func body(content: Content) -> some View {
        if colorScheme == .light {
            content.foregroundStyle(Color.danger.opacity(isEnabled ? 1 : 0.4))
        } else {
            content
        }
    }
}
