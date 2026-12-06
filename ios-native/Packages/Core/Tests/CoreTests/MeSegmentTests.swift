import Foundation
import Testing
@testable import Core

/// Me's segments (restyle Part 8): a link to an old Me row lands on the
/// segment that row now lives under.
struct MeSegmentTests {
    private func landing(_ link: String) -> MeSegment? {
        guard let url = URL(string: link), case .open(.me, let route)? = DeepLink.resolve(url)?.action else { return nil }
        return MeSegment.home(for: route)
    }

    @Test func libraryLinksLandOnLibrary() {
        for link in ["https://mysetlists.net/tours/", "https://mysetlists.net/runs/?run=x", "https://mysetlists.net/wishlist",
                     "https://mysetlists.net/bucket-list", "https://mysetlists.net/festivals/?festival=f9",
                     "https://mysetlists.net/setlist-photos"] {
            #expect(landing(link) == .library, "\(link)")
        }
    }

    @Test func helpLinksLandOnSettings() {
        #expect(landing("https://mysetlists.net/how-to-use/") == .settings)
        #expect(landing("https://mysetlists.net/feedback") == .settings)
        #expect(landing("https://mysetlists.net/roadmap") == .settings)
    }

    @Test func profileLinkLandsOnProfile() {
        #expect(landing("https://mysetlists.net/profile") == .profile)
    }

    @Test func segmentsInOrder() {
        #expect(MeSegment.allCases.map(\.title) == ["Library", "Profile", "Settings"])
    }
}
