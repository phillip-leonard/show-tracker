import Foundation
import Testing
@testable import Core

/// Opening a show clears its anniversary reminders (5.60.53), by the rule
/// in fixtures/notifications/anniversary-read.json (the web's
/// lib/anniversaryRead.js reads the same file).
struct AnniversaryReadTests {
    struct Fixture: Decodable {
        struct Case: Decodable { let uid: String; let showId: String; let unread: [String]; let expected: [String] }
        let cases: [Case]
    }

    @Test func matchesTheWeb() throws {
        let url = try FixtureLoader.root.appendingPathComponent("notifications/anniversary-read.json")
        let fixture = try JSONDecoder().decode(Fixture.self, from: Data(contentsOf: url))
        #expect(fixture.cases.count >= 5)
        for c in fixture.cases {
            #expect(NotificationLists.anniversaryIds(forShow: c.showId, uid: c.uid, in: c.unread) == c.expected.sorted(), "\(c.unread)")
        }
    }
}
