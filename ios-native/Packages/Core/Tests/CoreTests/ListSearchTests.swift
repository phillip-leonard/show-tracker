import Foundation
import Testing
@testable import Core

/// One search on every list (4.0.78): the same prompt and the same match on
/// Shows, Songs, a band's songs and Advanced search.
@Suite struct ListSearchTests {
    /// The Shows tab says what it filters; Songs and Advanced search keep
    /// the field list (4.0.101).
    @Test func showsPromptsSayWhatTheyFilter() {
        #expect(ListSearch.pastPrompt == "Filter your shows")
        #expect(ListSearch.upcomingPrompt == "Filter upcoming shows")
        #expect(ListSearch.prompt == "Bands, songs, venues, cities")
    }

    @Test func termIsTrimmedAndSpacesAreNothing() {
        #expect(ListSearch.term("  red rocks ") == "red rocks")
        #expect(ListSearch.term("   ") == nil)
        #expect(ListSearch.term("") == nil)
    }

    @Test func matchesAnyFieldIgnoringCaseAndAccents() {
        #expect(ListSearch.matches("", in: []))
        #expect(ListSearch.matches("  ", in: ["x"]), "no text matches everything")
        #expect(ListSearch.matches("BEYONCE", in: [nil, "Beyoncé"]))
        #expect(!ListSearch.matches("phish", in: ["Goose", nil, ""]))
    }

    @Test func theSongListFindsASongByWhereYouHeardIt() {
        let rows = [
            SongList.Row(key: "a", title: "Arcadia", artistName: "Goose", artistSlug: "goose", timesSeen: 2,
                         averageRating: nil, currentGap: 0, places: ["Morrison", "Red Rocks Amphitheatre"]),
            SongList.Row(key: "b", title: "Tweezer", artistName: "Phish", artistSlug: "phish", timesSeen: 1,
                         averageRating: nil, currentGap: 0, places: ["Madison Square Garden", "New York"]),
        ]
        #expect(SongList.filtered(rows, query: "arcadia").map(\.key) == ["a"])
        #expect(SongList.filtered(rows, query: "phish").map(\.key) == ["b"])
        #expect(SongList.filtered(rows, query: "red rocks").map(\.key) == ["a"], "a venue")
        #expect(SongList.filtered(rows, query: "new york").map(\.key) == ["b"], "a city")
        #expect(SongList.filtered(rows, query: "  ").count == 2)
    }

    @Test func songRowsCarryTheirVenuesAndCities() throws {
        let show = try ShowsTabTests.show("1", "Goose", "2024-05-01", venue: "Red Rocks", city: "Morrison", songs: ["Arcadia"])
        let rows = SongList.rows(SongIndex.build([show]))
        #expect(rows.first?.places == ["Morrison", "Red Rocks"])
    }
}
