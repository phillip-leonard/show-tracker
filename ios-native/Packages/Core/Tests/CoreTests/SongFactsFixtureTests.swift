import Foundation
import Testing
@testable import Core

/// What a night was (native 4.2.3), against fixtures/song-facts/recap.json,
/// the file lib/songFacts.js runs in tests/notifications/morningAfter.test.js.
struct SongFactsFixtureTests {
    struct Fixture: Decodable {
        struct Expected: Decodable {
            let songs: Int?, newForYou: Int?, bustouts: Int?, jamcharts: Int?, timesSeen: Int?
        }
        let shows: [JSONValue]
        let expected: [String: Expected]
    }

    @Test func matchesTheWeb() throws {
        let data = try FixtureLoader.data("song-facts/recap.json")
        let fixture = try JSONDecoder().decode(Fixture.self, from: data)
        struct Shows: Decodable { let shows: [Show] }
        let shows = try JSONDecoder().decode(Shows.self, from: data).shows
        #expect(shows.count == fixture.expected.count && shows.count >= 6)
        let counts = ShowCardFacts.newForYou(shows)
        for show in shows {
            let e = try #require(fixture.expected[show.id])
            #expect(ShowCardFacts.recap(show, in: shows, newForYou: counts)
                == .init(songs: e.songs, newForYou: e.newForYou, bustouts: e.bustouts, jamcharts: e.jamcharts, timesSeen: e.timesSeen), "\(show.id)")
        }
    }

    @Test func theCardIsUpForAWeekFromTheNextDay() throws {
        let show = try JSONDecoder().decode(Show.self, from: Data(#"{"id":"s","artist":"Goose","date":"2026-06-15"}"#.utf8))
        #expect(!ShowCardFacts.recapDue(show, today: "2026-06-15"))
        #expect(ShowCardFacts.recapDue(show, today: "2026-06-16"))
        #expect(ShowCardFacts.recapDue(show, today: "2026-06-22"))
        #expect(!ShowCardFacts.recapDue(show, today: "2026-06-23"))
    }
}
