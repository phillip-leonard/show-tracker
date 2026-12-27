import UIKit

/// Me → Settings → Appearance: System, Light or Dark (native 4.2.21).
///
/// Kept on this device, not in the account. Dark until you choose, as the app
/// always was and as the website is, so an update changes nobody's colors.
/// A launch argument works too, for screenshots: `-appearance light`.
public enum AppAppearance: String, CaseIterable, Identifiable, Sendable {
    case system, light, dark

    public static let key = "appearance"
    public static let standard = AppAppearance.dark

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .system: "System"
        case .light: "Light"
        case .dark: "Dark"
        }
    }

    /// What a window is set to. System leaves it to iOS.
    public var interfaceStyle: UIUserInterfaceStyle {
        switch self {
        case .system: .unspecified
        case .light: .light
        case .dark: .dark
        }
    }

    /// The stored choice; Dark when there is none, or one this build doesn't know.
    public static func stored(in defaults: UserDefaults = .standard) -> AppAppearance {
        defaults.string(forKey: key).flatMap(AppAppearance.init(rawValue:)) ?? standard
    }
}
