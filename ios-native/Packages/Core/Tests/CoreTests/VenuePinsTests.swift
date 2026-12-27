import Foundation
import Testing
@testable import Core

@MainActor struct VenuePinsTests {
    private func city(_ name: String, _ lat: Double, _ lng: Double, shows: Int = 3, ids: [String] = []) -> ShowMap.City {
        ShowMap.City(name: name, state: "CA", country: "US", countryName: "United States", lat: lat, lng: lng,
                     shows: shows, first: nil, last: nil, years: [:], ids: ids)
    }
    private func venue(_ id: String, _ shows: Int = 1) -> ShowMap.Venue { ShowMap.Venue(id: id, name: id, city: "SF", state: "CA", shows: shows) }
    private var sf: ShowMap.City { city("San Francisco", 37.77, -122.42) }
    private var oakland: ShowMap.City { city("Oakland", 37.80, -122.27) }
    private var la: ShowMap.City { city("Los Angeles", 34.05, -118.24) }

    @Test func aCityOpensOnlyUpClose() {
        let here = GeoPoint(lat: 37.80, lng: -122.28)
        func names(_ width: Double, _ height: Double) -> [String] {
            ShowMap.citiesUpClose([la, sf, oakland], in: .init(center: here, width: width, height: height)).map(\.name)
        }
        #expect(names(30_000, 30_000) == ["Oakland", "San Francisco"])
        #expect(names(61_000, 61_000) == [])
        // A wide iPad map: the shorter side decides.
        #expect(names(150_000, 50_000) == ["Oakland", "San Francisco"])
        // Right on a venue, with the city's center off screen.
        #expect(names(1_000, 1_000).contains("San Francisco"))
    }

    @Test func pinsTakeTheirShowsFromTheCircle() {
        let a = venue("a", 2), b = venue("b", 1)
        let at = GeoPoint(lat: 37.7, lng: -122.4)
        let some = ShowMap.split([sf, la], venues: [sf.id: [a, b]], at: [ShowMap.pinID(city: sf.id, venue: "a"): at])
        #expect(some.pins.map(\.venue) == ["a"])
        #expect(some.circles.map(\.shows) == [1, 3])
        let all = ShowMap.split([sf, la], venues: [sf.id: [a, b]],
                                at: [ShowMap.pinID(city: sf.id, venue: "a"): at, ShowMap.pinID(city: sf.id, venue: "b"): at])
        #expect(all.circles.map(\.name) == ["Los Angeles"])
        // Zoomed out again: no venues, whole circles, whatever is remembered.
        #expect(ShowMap.split([sf], venues: [:], at: [ShowMap.pinID(city: sf.id, venue: "a"): at]).circles == [sf])
    }

    @Test func everyVenueIsAskedAboutOnceWithNoLimit() async {
        var asked: [String] = []
        let finder = VenuePinFinder(pause: .zero) { venue in
            asked.append(venue.id)
            return venue.id == "v3" ? .none : .found(GeoPoint(lat: 37.78, lng: -122.41))
        }
        let venues = (1...25).map { venue("v\($0)") }
        #expect(!finder.isDone(sf, venues))
        await finder.find([sf], venues: [sf.id: venues])
        await finder.find([sf], venues: [sf.id: venues])
        #expect(asked.count == 25)
        #expect(finder.points.count == 24)
        #expect(finder.isDone(sf, venues))
    }

    @Test func aVenueFarFromItsCityGetsNoPin() async {
        let finder = VenuePinFinder(pause: .zero) { _ in .found(GeoPoint(lat: 45.5, lng: -122.6)) }
        await finder.find([sf], venues: [sf.id: [venue("a")]])
        #expect(finder.points.isEmpty)
        #expect(finder.isDone(sf, [venue("a")]))
    }

    @Test func aFailureIsAskedAgainAndGivesUpInTime() async {
        var calls = 0
        let flaky = VenuePinFinder(pause: .zero) { _ in
            calls += 1
            return calls == 1 ? .failed : .found(GeoPoint(lat: 37.78, lng: -122.41))
        }
        await flaky.find([sf], venues: [sf.id: [venue("a")]])
        #expect(calls == 2)
        #expect(flaky.points.count == 1)

        var tries = 0
        let down = VenuePinFinder(pause: .zero) { _ in tries += 1; return .failed }
        await down.find([sf], venues: [sf.id: [venue("a"), venue("b")]])
        #expect(tries == 3)
        #expect(!down.isDone(sf, [venue("a")]))
    }
}

@MainActor struct StateFinderTests {
    private let option = ShowMap.Option(state: "CA", country: "US", countryName: "United States")
    private func entry(_ n: Int, reason: String = "ambiguous", ids: Int = 1) -> ShowMap.Unplaced {
        ShowMap.Unplaced(venue: "V\(n)", city: "Oakland", state: nil, country: nil, reason: reason, options: [option], ids: (0..<ids).map { "\(n)-\($0)" })
    }

    @Test func looksUpInBatchesAndSavesOnlyWhenAsked() async {
        let finder = StateFinder()
        var sent: [[[String]]] = []
        await finder.look([entry(1, ids: 8)] + (2...7).map { entry($0) }) { groups in
            sent.append(groups)
            return groups.map { group in
                switch group[0] {
                case "7-0": .init(status: "pending", option: nil, source: nil)
                case "2-0": .init(status: "unclear", option: nil, source: nil)
                default: .init(status: "found", option: option, source: "setlistfm")
                }
            }
        }
        #expect(sent.first?.count == 6)
        #expect(sent.first?.first?.count == 5)
        #expect(sent.count == 4)
        #expect(finder.phase == .found)
        #expect(finder.found.map(\.entry.venue) == ["V1", "V3", "V4", "V5", "V6"])
        #expect(finder.shows == 12)
        #expect(finder.found.first?.sourceName == "setlist.fm")
        var saved: [Int] = []
        finder.saveAll { saved.append($0.entry.ids.count) }
        #expect(saved == [8, 1, 1, 1, 1])
        #expect(finder.phase == .saved(12))
        finder.saveAll { _ in Issue.record("saved twice") }
    }

    @Test func aFailureKeepsWhatWasFound() async {
        let finder = StateFinder()
        var calls = 0
        await finder.look((1...7).map { entry($0) }) { groups in
            calls += 1
            if calls > 1 { throw APIError.offline }
            return groups.map { _ in .init(status: "found", option: option, source: "ticketmaster") }
        }
        #expect(finder.found.count == 6)
        #expect(finder.problem != nil)
        finder.close()
        #expect(finder.phase == .idle)
    }

    @Test func onlyWhatAStateWouldSettle() {
        var bare = entry(3); bare.options = []
        #expect(StateFinder.findable([entry(1), entry(2, reason: "unknown"), bare, entry(4)], except: ["4-0"]).map(\.venue) == ["V1"])
    }
}
