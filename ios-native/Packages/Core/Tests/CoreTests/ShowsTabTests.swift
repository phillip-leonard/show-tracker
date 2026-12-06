import Foundation
import Testing
@testable import Core

/// The Shows tab's Setlist-First rules (Part 3a): the web's filters, the
/// four sorts, By artist, and what a card says (new for you, bust-outs,
/// the Chase list).
@Suite struct ShowsTabTests {
    static func show(_ id: String, _ artist: String, _ date: String, venue: String = "Venue", city: String = "City",
                     rating: Int? = nil, songs: [Any] = [], friends: [String] = []) throws -> Show {
        var doc: [String: Any] = [
            "artist": artist, "venue": venue, "city": city, "date": date, "taggedFriendUids": friends,
            "setlist": songs.enumerated().map { offset, song -> [String: Any] in
                if let name = song as? String { return ["id": "s\(offset)", "name": name] }
                var map = song as? [String: Any] ?? [:]
                map["id"] = "s\(offset)"
                return map
            },
        ]
        if let rating { doc["rating"] = rating }
        var s = try JSONDecoder().decode(Show.self, from: JSONSerialization.data(withJSONObject: doc))
        s.id = id
        return s
    }

    // MARK: Filters (lib/showFilters.js)

    /// The one search (`ListSearch`, 4.0.78): band, venue, city or a song,
    /// trimmed, case and accents ignored, as on every list in the app.
    @Test func textMatchesBandSongVenueOrCity() throws {
        let s = try Self.show("1", "Goose", "2024-05-01", venue: "Red Rocks", city: "Morrison", songs: ["Arcadia"])
        #expect(ShowList.matches(s, .init(text: "goo")))
        #expect(ShowList.matches(s, .init(text: "ROCKS")))
        #expect(ShowList.matches(s, .init(text: "morrison")), "the city is searched")
        #expect(ShowList.matches(s, .init(text: "arcadia")), "songs are searched")
        #expect(ShowList.matches(s, .init(text: " goose ")), "trimmed")
        #expect(!ShowList.matches(s, .init(text: "phish")))
        let accented = try Self.show("2", "Beyoncé", "2024-05-01", venue: "Café Wha?")
        #expect(ShowList.matches(accented, .init(text: "beyonce")))
        #expect(ShowList.matches(accented, .init(text: "cafe")))
    }

    @Test func yearAndDayExcludeEachOther() throws {
        var f = ShowList.Filter(text: "g")
        f.setYear("2026")
        #expect(f.year == "2026" && f.date == nil && f.activeCount == 2)
        f.setDate("2026-05-01")
        #expect(f.date == "2026-05-01" && f.year == nil && f.activeCount == 2)
        f.setYear(nil)
        #expect(f.date == "2026-05-01", "clearing the year leaves the day")
        #expect(ShowList.Filter().isEmpty)
        #expect(ShowList.Filter(text: " ").activeCount == 0, "spaces alone aren't a search")
    }

    @Test func yearAndDayFilter() throws {
        let shows = try [
            Self.show("1", "Goose", "2024-05-01"),
            Self.show("2", "Goose", "2026-05-01"),
            Self.show("3", "Phish", "01-05-2026"),
            Self.show("4", "Phish", "2026-06-01"),
        ]
        #expect(ShowList.filter(shows, .init(year: "2026")).map(\.id) == ["2", "3", "4"])
        #expect(ShowList.filter(shows, .init(date: "2026-05-01")).map(\.id) == ["2", "3"], "a legacy date is the same day")
        #expect(ShowList.filter(shows, .init(text: "phish", year: "2026")).map(\.id) == ["3", "4"])
    }

    // MARK: Sort

    @Test func fourSorts() throws {
        let shows = try [
            Self.show("a", "phish", "2024-05-01", rating: 7),
            Self.show("b", "Goose", "2026-05-01"),
            Self.show("c", "Billy Strings", "2025-05-01", rating: 9),
            Self.show("d", "Goose", "2023-05-01", rating: 9),
            Self.show("e", "Goose", "bad"),
        ]
        #expect(ShowList.sorted(shows, by: .newest).map(\.id) == ["b", "c", "a", "d", "e"])
        #expect(ShowList.sorted(shows, by: .oldest).map(\.id) == ["d", "a", "c", "b", "e"], "an unreadable date is last both ways")
        #expect(ShowList.sorted(shows, by: .artist).map(\.id) == ["c", "b", "d", "e", "a"], "by name, ties newest first")
        #expect(ShowList.sorted(shows, by: .rating).map(\.id) == ["c", "d", "a", "b", "e"], "unrated last, ties newest first")
    }

    @Test func yearSectionsFollowTheDateSort() throws {
        let shows = try [
            Self.show("1", "A", "2024-05-01"),
            Self.show("2", "A", "2026-05-01"),
            Self.show("3", "A", "2026-01-01"),
        ]
        #expect(ShowList.byYear(shows, sort: .newest).map(\.year) == ["2026", "2024"])
        let oldest = ShowList.byYear(shows, sort: .oldest)
        #expect(oldest.map(\.year) == ["2024", "2026"])
        #expect(oldest.last?.shows.map(\.id) == ["3", "2"])
    }

    // MARK: By artist (artistGroups)

    @Test func byArtistGroupsFollowTheSort() throws {
        let shows = try [
            Self.show("1", "Goose", "2024-05-01", rating: 8),
            Self.show("2", "Goose", "2026-05-01", rating: 9),
            Self.show("3", "Goose", "2025-05-01"),
            Self.show("4", "Phish", "2025-06-01", rating: 10),
            Self.show("5", "Billy Strings", "2023-06-01"),
        ]
        let byCount = ShowList.byArtist(shows, sort: .newest)
        #expect(byCount.map(\.artist) == ["Goose", "Phish", "Billy Strings"], "most shows first, ties by first appearance")
        #expect(byCount.first?.shows.map(\.id) == ["2", "3", "1"], "the group keeps the list's order")
        #expect(byCount.first?.averageText == "8.5", "the mean of the rated shows")
        #expect(byCount.last?.averageText == nil, "no rating, no average")
        #expect(ShowList.byArtist(shows, sort: .artist).map(\.artist) == ["Billy Strings", "Goose", "Phish"])
        #expect(ShowList.byArtist(shows, sort: .rating).map(\.artist) == ["Phish", "Goose", "Billy Strings"])
    }

    // MARK: Bust-outs

    @Test func bustoutsAreAGapOfFiftyOrMore() throws {
        let s = try Self.show("1", "Phish", "2024-05-01", songs: [
            ["name": "Tweezer", "sourceGap": 3],
            ["name": "Harpua", "sourceGap": 50],
            ["name": "Destiny Unbound", "sourceGap": 412],
            "Sand",
        ])
        #expect(ShowCardFacts.bustoutCount(s) == 2)
        #expect(ShowCardFacts.bustoutCount(try Self.show("2", "Goose", "2024-05-01", songs: ["Arcadia"])) == nil, "no gap, no tag")
    }

    @Test func nonSongsAreWholeTitlesOnly() {
        for name in ["Jam", "drums", " Space ", "Bass Solo", "Dueling Drums", "unknown"] { #expect(!ShowCardFacts.isSong(name), "\(name)") }
        for name in ["Big Ball Jam", "Drums > Space", "Spanish Jam"] { #expect(ShowCardFacts.isSong(name), "\(name)") }
    }

    // MARK: New for you

    @Test func newForYouCountsFirstHearingsPerBand() throws {
        let shows = try [
            Self.show("g1", "Goose", "2024-05-01", songs: ["Arcadia", "SOS", "Jam", "Tumble"]),
            Self.show("g2", "goose (US)", "2025-05-01", songs: ["Arcadia", "Same Old Shenanigans", "Hot Tea", "Hot Tea"]),
            Self.show("g3", "Goose", "2026-05-01", songs: ["Arcadia", "Tumble"]),
            Self.show("p1", "Phish", "2025-06-01", songs: ["Tumble"]),
        ]
        let counts = ShowCardFacts.newForYou(shows)
        #expect(counts["g1"] == 3, "the first show counts every song, but not the jam")
        #expect(counts["g2"] == 1, "SOS is Same Old Shenanigans; Goose (US) is Goose; a reprise is one song")
        #expect(counts["g3"] == nil, "nothing new")
        #expect(counts["p1"] == 1, "another band's Tumble is a different song")
    }

    // MARK: The Chase list

    static func snapshot(songs: [[String: Any]], mostPlayed: [[String: Any]] = []) throws -> BandSnapshot {
        try JSONDecoder().decode(BandSnapshot.self, from: JSONSerialization.data(withJSONObject: [
            "artist": ["slug": "goose", "name": "Goose", "source": "songfish"],
            "band": ["totalShows": 900, "mostPlayed": mostPlayed],
            "songs": songs,
        ]))
    }

    @Test func chaseListIsUnheardOriginalsMostPlayedFirst() throws {
        let snapshot = try Self.snapshot(songs: [
            ["slug": "arcadia", "name": "Arcadia", "isOriginal": true, "timesPlayed": 300],
            ["slug": "same-old-shenanigans", "name": "Same Old Shenanigans", "isOriginal": true, "timesPlayed": 250],
            ["slug": "madhuvan", "name": "Madhuvan", "isOriginal": true, "timesPlayed": 200],
            ["slug": "jam", "name": "Jam", "isOriginal": true, "timesPlayed": 900],
            ["slug": "time-to-flee", "name": "Time to Flee", "isOriginal": true, "timesPlayed": 200],
            ["slug": "so-ready", "name": "So Ready", "isOriginal": false, "timesPlayed": 500],
            ["slug": "hungersite", "name": "Hungersite", "timesPlayed": 400],
        ])
        let shows = try [Self.show("1", "Goose", "2024-05-01", songs: ["Arcadia", "SOS"])]
        let personal = BandPersonal(shows: shows, name: "Goose", key: StatsKeys.bandKey("Goose"))
        let chase = ShowCardFacts.chaseList(snapshot, personal: personal)
        #expect(chase.map(\.name) == ["Madhuvan", "Time to Flee"], "heard, alias-heard, jams, covers and unknowns are out; ties by name")
        #expect(ShowCardFacts.chaseList(snapshot, personal: personal, limit: 1).count == 1)
    }

    /// "Songs heard X / Y": originals only, aliases counted, full lists only.
    @Test func heardProgressCountsOriginalsFromTheFullList() throws {
        let snapshot = try Self.snapshot(songs: [
            ["slug": "arcadia", "name": "Arcadia", "isOriginal": true, "timesPlayed": 300],
            ["slug": "same-old-shenanigans", "name": "Same Old Shenanigans", "isOriginal": true, "timesPlayed": 250],
            ["slug": "madhuvan", "name": "Madhuvan", "isOriginal": true, "timesPlayed": 200],
            ["slug": "jam", "name": "Jam", "isOriginal": true, "timesPlayed": 900],
            ["slug": "so-ready", "name": "So Ready", "isOriginal": false, "timesPlayed": 500],
        ])
        let shows = try [Self.show("1", "Goose", "2024-05-01", songs: ["Arcadia", "SOS", "So Ready"])]
        let personal = BandPersonal(shows: shows, name: "Goose", key: StatsKeys.bandKey("Goose"))
        let progress = try #require(ShowCardFacts.heardProgress(snapshot, personal: personal))
        #expect(progress.heard == 2 && progress.total == 3, "SOS counts as Same Old Shenanigans; the jam and the cover don't count")
        let top25Only = try Self.snapshot(songs: [], mostPlayed: [["name": "Arcadia", "isOriginal": true, "timesPlayed": 30]])
        #expect(ShowCardFacts.heardProgress(top25Only, personal: personal) == nil, "no total without the full list")
    }

    @Test func chaseListFallsBackToMostPlayed() throws {
        let snapshot = try Self.snapshot(songs: [], mostPlayed: [
            ["name": "Arcadia", "isOriginal": true, "timesPlayed": 30],
            ["name": "Hot Tea", "isOriginal": true, "timesPlayed": 40],
        ])
        let personal = BandPersonal(shows: [], name: "Goose", key: StatsKeys.bandKey("Goose"))
        #expect(ShowCardFacts.chaseList(snapshot, personal: personal).map(\.name) == ["Hot Tea", "Arcadia"])
        let empty = try Self.snapshot(songs: [])
        #expect(ShowCardFacts.chaseList(empty, personal: personal).isEmpty)
    }

    @Test func chaseBandIsThePublicBandSeenMost() throws {
        let shows = try [
            Self.show("1", "Goose", "2024-05-01"),
            Self.show("2", "goose (US)", "2025-05-01"),
            Self.show("3", "Phish", "2026-05-01"),
            Self.show("4", "My Cousin's Band", "2026-05-02"),
            Self.show("5", "My Cousin's Band", "2026-05-03"),
            Self.show("6", "My Cousin's Band", "2026-05-04"),
        ]
        #expect(ShowCardFacts.chaseBand(shows)?.slug == "goose")
        #expect(ShowCardFacts.chaseBand(try [Self.show("1", "My Cousin's Band", "2026-05-02")]) == nil)
    }

    // MARK: Upcoming

    @Test func countdown() {
        #expect(ShowCardFacts.countdown("2026-12-05", today: "2026-12-05") == "Today")
        #expect(ShowCardFacts.countdown("2026-12-06", today: "2026-12-05") == "Tomorrow")
        #expect(ShowCardFacts.countdown("2027-01-04", today: "2026-12-05") == "In 30 days")
        #expect(ShowCardFacts.countdown("2026-12-04", today: "2026-12-05") == nil)
        #expect(ShowCardFacts.countdown("soon", today: "2026-12-05") == nil)
    }

    // MARK: Arriving filtered

    @Test func headingsAndVenueNameLinks() throws {
        #expect(ShowsFilter(kind: .band, title: "Goose", year: 2026).heading == "Your 2026 shows seeing Goose")
        #expect(ShowsFilter(kind: .venue, title: "The Anthem, Washington").heading == "Your shows at The Anthem, Washington")
        let shows = try [
            Self.show("1", "Goose", "2024-05-01", venue: "The Anthem", city: "Washington"),
            Self.show("2", "Goose", "2025-05-01", venue: "The Anthem ", city: "washington"),
            Self.show("3", "Goose", "2025-06-01", venue: "Red Rocks", city: "Morrison"),
        ]
        #expect(ShowsFilter(kind: .venue, title: "The Anthem, Washington").shows(in: shows).map(\.id) == ["2", "1"])
        #expect(ShowsFilter(kind: .venue, title: "the anthem", anyCity: true).shows(in: shows).map(\.id) == ["2", "1"], "a web link carries only the venue's name")
        #expect(ShowsFilter(kind: .venue, title: "the anthem").shows(in: shows).isEmpty, "from Stats, no city means the venue with no city")
    }

    @Test func webLinksArriveFiltered() {
        let action = { (s: String) in DeepLink.resolve(URL(string: s)!)?.action }
        #expect(action("https://mysetlists.net/shows/?artist=Goose&year=2026")
                == .open(.shows, .myShows(ShowsFilter(kind: .band, title: "Goose", year: 2026))))
        #expect(action("https://mysetlists.net/shows/?venue=Red%20Rocks")
                == .open(.shows, .myShows(ShowsFilter(kind: .venue, title: "Red Rocks", anyCity: true))))
        #expect(action("https://mysetlists.net/shows/") == .open(.shows, nil))
        let back = AppRoute.myShows(ShowsFilter(kind: .band, title: "Goose", year: 2026)).webURL.absoluteString
        #expect(back.contains("/shows") && back.contains("artist=Goose") && back.contains("year=2026"))
    }
}
