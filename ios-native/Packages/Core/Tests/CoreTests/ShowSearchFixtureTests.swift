import Foundation
import Testing
@testable import Core

/// The advanced search contract, `fixtures/advanced-search/`: the same cases
/// lib/__tests__/advancedSearchFixtures.test.js runs against the web's
/// lib/advancedSearch.js. Which shows match, which fields matched, the
/// order, and the Artist, Venue and City suggestions.
struct ShowSearchFixtureTests {
    struct Fixture: Decodable {
        struct Case: Decodable {
            struct Filters: Decodable {
                var artist, venue, city, country, dateFrom, dateTo, tourKey, festivalKey, notes, friendUid, song: String?
                var minRating: Int?
            }
            struct Expected: Decodable {
                struct Result: Decodable { let id: String; let matchedFields: [String] }
                let active: Bool
                let results: [Result]
            }
            let name: String
            let filters: Filters
            let sortBy: String
            let tourShowIds: [String]?
            let festivalShowIds: [String]?
            let expected: Expected
        }
        struct Options: Decodable, Equatable { let artists, venues, cities: [String] }
        let cases: [Case]
        let options: Options
    }

    static func load(_ url: URL) throws -> (fixture: Fixture, shows: [Show]) {
        let data = try Data(contentsOf: url)
        let fixture = try JSONDecoder().decode(Fixture.self, from: data)
        let raw = try #require((try JSONSerialization.jsonObject(with: data) as? [String: Any])?["shows"] as? [[String: Any]])
        let shows = try raw.map { doc -> Show in
            var show = try JSONDecoder().decode(Show.self, from: JSONSerialization.data(withJSONObject: doc))
            show.id = doc["id"] as? String ?? ""
            return show
        }
        return (fixture, shows)
    }

    static func filters(_ f: Fixture.Case.Filters) -> ShowSearchFilters {
        var out = ShowSearchFilters()
        out.artist = f.artist ?? ""; out.venue = f.venue ?? ""; out.city = f.city ?? ""; out.country = f.country ?? ""
        out.dateFrom = f.dateFrom ?? ""; out.dateTo = f.dateTo ?? ""; out.tourKey = f.tourKey ?? ""
        out.festivalKey = f.festivalKey ?? ""; out.notes = f.notes ?? ""; out.friendUid = f.friendUid ?? ""
        out.song = f.song ?? ""; out.minRating = f.minRating ?? 0
        return out
    }

    @Test func everyCaseMatchesTheWeb() throws {
        let files = try FixtureLoader.files(in: "advanced-search")
        #expect(!files.isEmpty)
        for url in files {
            let (fixture, shows) = try Self.load(url)
            for c in fixture.cases {
                let f = Self.filters(c.filters)
                let sort = try #require(ShowSearch.Sort(webKey: c.sortBy), "\(c.name): sortBy \(c.sortBy)")
                #expect(f.isActive == c.expected.active, "\(c.name): active")
                let found = f.isActive
                    ? ShowSearch.sorted(ShowSearch.filter(shows, f, tourShowIds: c.tourShowIds.map(Set.init),
                                                          festivalShowIds: c.festivalShowIds.map(Set.init)), by: sort)
                    : []
                #expect(found.map(\.show.id) == c.expected.results.map(\.id), "\(c.name)")
                #expect(found.map { $0.fields.map(\.rawValue) } == c.expected.results.map(\.matchedFields), "\(c.name): matchedFields")
            }
            let options = Fixture.Options(artists: ShowSearch.options(shows.map(\.artist)),
                                          venues: ShowSearch.options(shows.map(\.venue)),
                                          cities: ShowSearch.options(shows.map(\.city)))
            #expect(options == fixture.options, "\(url.lastPathComponent): suggestions")
        }
    }
}
