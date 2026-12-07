import FirebaseFirestore
import Foundation
import Testing
@testable import Core

/// Stats by period (Stage 4, 4-8): the server's `years` block decodes, the
/// picker reads it, the full lists built on the phone count the bands and
/// venues the server counts, and which years the comparison card compares.
@Suite struct StatsPeriodTests {
    let decoder = Firestore.Decoder()

    private func fixture(_ name: String) throws -> (stats: UserStats, shows: [Show], expected: [String: Any]) {
        let url = try #require(try FixtureLoader.files(in: "user-stats").first { $0.lastPathComponent == "\(name).json" })
        let json = try FixtureLoader.json(url)
        let expected = try #require(json["expected"] as? [String: Any])
        let docs = json["shows"] as? [[String: Any]] ?? []
        let shows = try docs.enumerated().map { i, doc -> Show in
            var doc = doc
            doc["id"] = "s\(i)"
            return try JSONDecoder().decode(Show.self, from: JSONSerialization.data(withJSONObject: doc))
        }
        return (try decoder.decode(UserStats.self, from: expected), shows, expected)
    }

    @Test func theYearsBlockDecodesAsWritten() throws {
        let (stats, _, _) = try fixture("years")
        #expect(stats.pickerYears == ["2025", "2024"])
        let y2024 = try #require(stats.years["2024"])
        #expect(y2024.showCount == 3)
        #expect(y2024.bandCount == 2)
        #expect(y2024.avgShowRating == 8.7)
        #expect(y2024.ratedShowCount == 3)
        #expect(y2024.showsByMonth == [0, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0, 1])
        #expect(y2024.topBands.map(\.name) == ["Goose", "Phish"])
        #expect(stats.years["2025"]?.showsByMonth == [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0])
    }

    @Test func eachPeriodReadsTheServersNumbers() throws {
        let (stats, _, _) = try fixture("years")
        let year = try #require(stats.numbers(for: .year("2025")))
        #expect(year.showCount == 2)
        #expect(year.avgShowRating == 8)
        #expect(year.topBands.map(\.name) == ["Billy Strings", "Phish"])
        let all = try #require(stats.numbers(for: .allTime))
        #expect(all.showCount == 6) // the undated show counts all time, in no year
        #expect(all.avgShowRating == 8.5)
        // All time's months are the years' months added up.
        #expect(all.showsByMonth == [1, 0, 0, 0, 0, 2, 0, 1, 0, 0, 0, 1])
        #expect(stats.numbers(for: .year("1999")) == nil)
    }

    @Test func aDocumentFromBeforeTheYearsBlockStillDecodes() throws {
        let stats = try decoder.decode(UserStats.self, from: ["statsVersion": 2, "showCount": 3, "showsByYear": ["2024": 3]])
        #expect(stats.years.isEmpty)
        #expect(stats.pickerYears.isEmpty)
        #expect(stats.numbers(for: .allTime)?.showsByMonth == Array(repeating: 0, count: 12))
    }

    /// The lists built on the phone have one row per band and per venue the
    /// server counted, for all time and for every year, in every fixture.
    @Test(arguments: ["years", "top-ten", "edge-cases", "empty"])
    func theFullListsCountWhatTheServerCounts(_ name: String) throws {
        let (stats, shows, _) = try fixture(name)
        for period in [StatsPeriod.allTime] + stats.pickerYears.map(StatsPeriod.year) {
            let numbers = try #require(stats.numbers(for: period))
            let periodShows = StatsLists.shows(shows, in: period)
            #expect(periodShows.count == numbers.showCount, "\(name) \(period.label): shows")
            #expect(StatsLists.bands(periodShows).count == numbers.bandCount, "\(name) \(period.label): bands")
            #expect(StatsLists.venues(periodShows).count == numbers.venueCount, "\(name) \(period.label): venues")
            // The top of each list is the server's top list, by count.
            #expect(StatsLists.bands(periodShows).prefix(numbers.topBands.count).map(\.count) == numbers.topBands.map(\.count))
            #expect(StatsLists.venues(periodShows).prefix(numbers.topVenues.count).map(\.count) == numbers.topVenues.map(\.count))
        }
    }

    @Test func theListsCarryRatingsAndDetails() throws {
        let (_, shows, _) = try fixture("years")
        let y2024 = StatsLists.shows(shows, in: .year("2024"))
        let goose = try #require(StatsLists.bands(y2024).first)
        #expect(goose.name == "Goose") // named as first logged; "goose (US)" merged in
        #expect(goose.count == 2)
        #expect(goose.averageRating == "8.0") // 9 and 7
        #expect(goose.detail == "3 songs heard") // Arcadia, Hot Tea, Madhuvan
        #expect(goose.filter == ShowsFilter(kind: .band, title: "Goose"))
        let redRocks = try #require(StatsLists.venues(y2024).first)
        #expect(redRocks.name == "Red Rocks, Morrison")
        #expect(redRocks.detail == "1 band")
        // Unrated shows don't pull the average down.
        let y2025 = StatsLists.bands(StatsLists.shows(shows, in: .year("2025")))
        #expect(y2025.first { $0.name == "Phish" }?.averageRating == nil)
    }

    @Test func topRatedIsRatingThenNewest() throws {
        let (_, shows, _) = try fixture("years")
        let top = StatsLists.topRated(shows)
        #expect(top.map(\.rating) == [10, 9, 8, 7])
        #expect(top.first?.artist == "Phish")
        #expect(StatsLists.topRated(shows, limit: 2).count == 2)
        // A rating outside 1–10 (bad data) isn't a rating, as the server reads it.
        let (_, edge, _) = try fixture("edge-cases")
        #expect(!StatsLists.topRated(edge).contains { $0.rating == 11 })
    }

    @Test func allTimeComparesThisYearOrTheLatestWithLastYear() throws {
        let (stats, _, _) = try fixture("years") // shows in 2025 and 2024
        let late = try #require(YearComparison.make(stats, period: .allTime, today: "2026-12-07"))
        #expect(late.year == "2025" && late.previous == "2024", "no shows yet this year: the latest year")
        #expect(!late.isThisYear)
        #expect(late.current.showCount == 2 && late.prior?.showCount == 3)
        #expect(late.title == "2025 vs 2024")
        let during = try #require(YearComparison.make(stats, period: .allTime, today: "2025-06-01"))
        #expect(during.year == "2025" && during.isThisYear)
        #expect(during.summary.hasPrefix("2025 so far: 2 shows"))
    }

    @Test func aPickedYearComparesWithTheYearBefore() throws {
        let (stats, _, _) = try fixture("years")
        #expect(YearComparison.make(stats, period: .year("2025"), today: "2026-12-07")?.previous == "2024")
        #expect(YearComparison.make(stats, period: .year("2024"), today: "2026-12-07") == nil, "nothing before the first year")
        #expect(YearComparison.make(stats, period: .year("1999"), today: "2026-12-07") == nil)
    }

    @Test func aYearBeforeWithNoShowsIsNone() throws {
        let year: (Int) -> [String: Any] = { ["showCount": $0, "bandCount": 1, "venueCount": 1] }
        let stats = try decoder.decode(UserStats.self, from: ["statsVersion": 3, "showCount": 5,
                                                              "years": ["2025": year(3), "2022": year(2)]])
        let comparison = try #require(YearComparison.make(stats, period: .year("2025"), today: "2026-01-02"))
        #expect(comparison.previous == "2024")
        #expect(comparison.prior == nil)
        #expect(comparison.summary.hasSuffix("No shows in 2024"))
    }

    @Test func averagesAreTheWebsToFixed() {
        #expect(NumberText.toFixed1(8.25) == "8.3")
        #expect(NumberText.toFixed1(8.75) == "8.8")
        #expect(NumberText.toFixed1(23.0 / 20.0) == "1.1")
        #expect(NumberText.toFixed1(8) == "8.0")
        #expect(NumberText.rating(8.7) == "8.7")
        #expect(NumberText.rating(nil) == nil)
    }
}
