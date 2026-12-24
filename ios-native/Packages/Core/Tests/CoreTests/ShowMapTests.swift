import FirebaseFirestore
import Foundation
import Testing
@testable import Core

/// `fixtures/show-map/map.json`: the server's places decode, and the year and
/// list views match the web's (`tests/stats/showPlaces.test.js`).
struct ShowMapTests {
    private struct File: Decodable {
        struct Views: Decodable {
            struct Group: Decodable {
                struct State: Decodable { var state: String; var cities: [String] }
                var name: String; var shows: Int; var states: [State]
            }
            struct Year: Decodable { var counts: ShowMap.Counts }
            var years: [String]; var year2024: Year; var groups: [Group]; var options: [[String]]
        }
        var places: ShowMap
        var views: Views
    }

    private func load() throws -> (File, [String: Any]) {
        let url = try #require(try FixtureLoader.files(in: "show-map").first)
        return (try JSONDecoder().decode(File.self, from: Data(contentsOf: url)), try FixtureLoader.json(url))
    }

    @Test func matchesTheWebsMap() throws {
        let (file, raw) = try load()
        let map = file.places
        #expect(map.cities.count == map.counts.cities)
        #expect(ShowMap.counts(map.cities) == map.counts)
        #expect(map.years == file.views.years)
        let year = map.cities(in: "2024")
        #expect(ShowMap.counts(year) == file.views.year2024.counts)
        let expected = (((raw["views"] as? [String: Any])?["year2024"] as? [String: Any])?["cities"] as? [[Any]]) ?? []
        #expect(year.map(\.label) == expected.compactMap { $0.first as? String })
        #expect(year.map(\.shows) == expected.compactMap { $0.last as? Int })
        #expect(map.unplaced.map { $0.options.map(\.label) } == file.views.options)
    }

    @Test func theListIsCountryThenStateThenCity() throws {
        let (file, _) = try load()
        let groups = ShowMap.grouped(file.places.cities)
        #expect(groups.map(\.name) == file.views.groups.map(\.name))
        #expect(groups.map(\.shows) == file.views.groups.map(\.shows))
        #expect(groups.map { $0.states.map(\.state) } == file.views.groups.map { $0.states.map(\.state) })
        #expect(groups.map { $0.states.map { $0.cities.map(\.name) } } == file.views.groups.map { $0.states.map(\.cities) })
    }

    @Test func anyCountryStateOrCityHoldsEveryShowThere() throws {
        let cities = try load().0.places.cities
        let ny = try #require(cities.first { $0.name == "New York" })
        #expect(ShowMap.place(.city(ny.id), in: cities)?.ids == ["3", "4", "5"])
        let colorado = try #require(ShowMap.place(.state("CO", country: "US"), in: cities))
        #expect(colorado.label == "CO")
        #expect(colorado.ids == ["1", "2"])
        let us = try #require(ShowMap.place(.country("US"), in: cities))
        #expect(us.label == "United States")
        #expect(us.ids.count == us.shows)
        #expect(us.cities.allSatisfy { $0.country == "US" })
        #expect(ShowMap.place(.state("ZZ", country: "US"), in: cities) == nil)
        #expect(ShowMap.place(nil, in: cities) == nil)
    }

    @Test func citiesThatShareANameStayApart() throws {
        let labels = try load().0.places.cities.map(\.label)
        for label in ["Paris, TX", "Paris, France", "London, ON, Canada", "London, United Kingdom", "Portland, OR", "Portland, ME"] {
            #expect(labels.contains(label), "\(label)")
        }
        #expect(Set(try load().0.places.cities.map(\.id)).count == labels.count)
    }

    @Test func unclearCitiesSayWhy() throws {
        let map = try load().0.places
        #expect(map.unplacedShows == 3)
        let ambiguous = try #require(map.unplaced.first { $0.reason == "ambiguous" })
        #expect(ambiguous.explanation == "More than one place has this name. Which is it?")
        #expect(map.unplaced.contains { $0.reason == "no-city" && $0.explanation == "No city saved." })
    }

    @Test func heatGrowsWithShows() {
        #expect(ShowMap.heat(shows: 1, most: 1) == 0)
        #expect(ShowMap.heat(shows: 1, most: 20) == 0)
        #expect(ShowMap.heat(shows: 20, most: 20) == 1)
        #expect(ShowMap.heat(shows: 5, most: 20) > ShowMap.heat(shows: 2, most: 20))
    }

    @Test func picksAPlaceWithTheStateAndCountryOnly() {
        let us = ShowMap.Option(state: "IL", country: "US", countryName: "United States")
        #expect(ShowsStore.placeFields(us) == ["state": "IL", "country": "United States"])
        #expect(ShowsStore.placeFields(.init(state: nil, country: "FR", countryName: "France")) == ["country": "France"])
    }

    @Test func theLinkOpensTheMap() {
        #expect(AppRoute.showMap.webURL.path().hasPrefix("/stats/map"))
    }
}

/// The wait for `userStats.places` (4.2.14) always ends: a map, or "Try again".
@MainActor struct ShowMapLoadTests {
    private struct Refused: Error {}

    private func places() throws -> ShowMap {
        struct File: Decodable { var places: ShowMap }
        let url = try #require(try FixtureLoader.files(in: "show-map").first)
        return try JSONDecoder().decode(File.self, from: Data(contentsOf: url)).places
    }

    private func phase(_ load: ShowMapLoad, places: ShowMap? = nil, showsLoaded: Bool = true, hasShows: Bool = true, online: Bool = true) -> ShowMapLoad.Phase {
        load.phase(places: places, showsLoaded: showsLoaded, hasShows: hasShows, online: online)
    }

    /// Waits for the give-up, for at most two seconds.
    private func failed(_ load: ShowMapLoad) async -> Bool {
        for _ in 0..<200 where !load.failed { try? await Task.sleep(for: .milliseconds(10)) }
        return load.failed
    }

    @Test func missingPlacesAreAskedForOncePerVisit() async throws {
        let load = ShowMapLoad(patience: .seconds(60), grace: .milliseconds(20))
        var asks = 0
        load.start()
        for _ in 0..<3 { load.ask { asks += 1 } }
        #expect(phase(load) == .placing)
        #expect(await failed(load), "the server answered and no map came")
        #expect(asks == 1)
        #expect(phase(load) == .failed)
        let map = try places()
        #expect(phase(load, places: map) == .map(map), "a late map still shows")
    }

    @Test func aFailedRecomputeEndsInTryAgain() async throws {
        let load = ShowMapLoad(patience: .seconds(60), grace: .seconds(60))
        load.start()
        load.ask { throw Refused() }
        #expect(await failed(load))
        load.retry()
        #expect(phase(load) == .placing)
        var asked = false
        load.ask { asked = true; throw Refused() }
        #expect(await failed(load))
        #expect(asked, "Try again asks again")
    }

    /// A link opened the map first: nothing has loaded, and maybe nothing will.
    @Test func aColdStartEndsToo() async throws {
        let load = ShowMapLoad(patience: .milliseconds(30))
        load.start()
        #expect(phase(load, showsLoaded: false, hasShows: false) == .placing)
        #expect(await failed(load))
        #expect(phase(load, showsLoaded: false, hasShows: false) == .failed)
        let map = try places()
        #expect(phase(load, places: map) == .map(map))
    }

    @Test func noShowsAndOfflineSaySo() throws {
        let load = ShowMapLoad()
        #expect(phase(load, hasShows: false) == .noShows)
        #expect(phase(load, online: false) == .offline)
        var empty = try places()
        empty.cities = []; empty.unplaced = []
        #expect(phase(load, places: empty) == .placing, "a map from before the first show isn't one")
    }

    @Test func placesThatDoNotDecodeKeepTheNumbersAndSayWhy() throws {
        let document: [String: Any] = ["showCount": 12, "places": ["cities": [["name": "Secretville"]]]]
        let stats = try Firestore.Decoder().decode(UserStats.self, from: document)
        #expect(stats.showCount == 12)
        #expect(stats.places == nil)
        let problem = try #require(stats.placesProblem)
        #expect(problem.contains("places.cities.0"))
        #expect(!problem.contains("Secretville"))
        let fine = try Firestore.Decoder().decode(UserStats.self, from: ["showCount": 1])
        #expect(fine.places == nil && fine.placesProblem == nil, "not computed yet isn't an error")
    }
}
