import Foundation
import Testing
@testable import Core

/// The Search tab's grouped results and the song list's chips (Part 6).
struct QuickSearchTests {
    static func show(_ id: String, _ artist: String, _ venue: String, _ city: String, _ date: String, songs: [[String: Any]]) throws -> Show {
        let json: [String: Any] = ["id": id, "artist": artist, "venue": venue, "city": city, "date": date, "setlist": songs]
        return try JSONDecoder().decode(Show.self, from: JSONSerialization.data(withJSONObject: json))
    }

    static func shows() throws -> [Show] {
        [
            try show("g1", "Goose", "The Anthem", "Washington", "2026-11-22",
                     songs: [["id": "1", "name": "Arcadia"], ["id": "2", "name": "Shama Lama", "cover": "Little Richard"]]),
            try show("g2", "Goose", "Red Rocks Amphitheatre", "Morrison", "2025-06-14",
                     songs: [["id": "3", "name": "Arcadia"], ["id": "4", "name": "Madhuvan"]]),
            try show("p1", "Phish", "Madison Square Garden", "New York", "2025-12-31",
                     songs: [["id": "5", "name": "Harry Hood"], ["id": "6", "name": "Arcadia"]]),
        ]
    }

    @Test func resultsAreGroupedByKind() throws {
        let shows = try Self.shows()
        let index = SongIndex.build(shows, today: "2026-12-05")
        let r = QuickSearch.run(" arcadia ", shows: shows, songIndex: index)
        #expect(r.bands.isEmpty && r.venues.isEmpty)
        #expect(r.songs.map(\.artistName) == ["Goose", "Phish"], "most heard first")
        #expect(r.shows.map(\.id) == ["g1", "p1", "g2"], "every show with the song, newest first")

        let goose = QuickSearch.run("GOOSE", shows: shows, songIndex: index)
        #expect(goose.bands.map(\.name) == ["Goose"] && goose.bands[0].count == 2)
        #expect(goose.songs.isEmpty, "songs match their title only")

        let madison = QuickSearch.run("madison", shows: shows, songIndex: index)
        #expect(madison.venues.map(\.name) == ["Madison Square Garden, New York"], "a venue row names its city, so a city finds it too")
        #expect(QuickSearch.run("morrison", shows: shows, songIndex: index).venues.count == 1)

        #expect(QuickSearch.run("   ", shows: shows, songIndex: index).isEmpty)
        #expect(QuickSearch.Scope.allCases.map(\.label) == ["All", "Bands", "Songs", "Venues", "My shows"])
    }

    @Test func songListChips() throws {
        let shows = try Self.shows()
        let rows = SongList.rows(SongIndex.build(shows, today: "2026-12-05"))
        let shama = try #require(rows.first { $0.title == "Shama Lama" })
        #expect(!shama.isOriginal && shama.lastSeen == "2026-11-22")
        let gooseArcadia = try #require(rows.first { $0.title == "Arcadia" && $0.artistName == "Goose" })
        #expect(gooseArcadia.isOriginal && gooseArcadia.lastSeen == "2026-11-22")

        #expect(SongList.bands(rows).map(\.name) == ["Goose", "Phish"])
        #expect(SongList.bands(rows).map(\.count) == [3, 2])
        let gooseSlug = try #require(SongList.bands(rows).first?.slug)
        #expect(Set(SongList.narrowed(rows, band: gooseSlug, originalsOnly: true).map(\.title)) == ["Arcadia", "Madhuvan"])
        #expect(SongList.narrowed(rows, band: nil, originalsOnly: false).count == rows.count)
    }
}
