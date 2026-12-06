import Foundation

/// Me's three segments (restyle Part 8, SF28–SF29): Library, Profile and
/// Settings. The chosen one is kept by `AppRouter` for the app's run, and a
/// link into Me picks the segment its screen now lives under.
public enum MeSegment: String, CaseIterable, Hashable, Sendable, Identifiable {
    case library, profile, settings

    public var id: String { rawValue }

    public var title: String {
        switch self {
        case .library: "Library"
        case .profile: "Profile"
        case .settings: "Settings"
        }
    }

    /// Where a link into Me lands. `/profile` opens Me with no screen and
    /// lands on Profile; help, feedback and the roadmap are under Settings;
    /// everything else Me opens (tours, runs, festivals, the wishlist, the
    /// bucket list, setlist photos) is in Library.
    public static func home(for route: AppRoute?) -> MeSegment {
        guard let route else { return .profile }
        switch route {
        case .howToUse, .feedback, .roadmap: return .settings
        default: return .library
        }
    }
}
