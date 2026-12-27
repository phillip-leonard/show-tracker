import Foundation
import Observation

// The show map up close (4.2.22): zoomed in to a city, its circle splits into
// your venues. What to split and where is decided here; `PlacesMap` draws it.

public extension ShowMap {
    /// What the map is showing.
    struct Viewport: Hashable, Sendable {
        public var center: GeoPoint
        public var width: Double
        public var height: Double
        public init(center: GeoPoint, width: Double, height: Double) { self.center = center; self.width = width; self.height = height }
    }

    /// One venue on the map. The same name can be in two cities, so the id has the city.
    struct VenuePin: Hashable, Sendable, Identifiable {
        public var cityID: String
        /// `Venue.id`.
        public var venue: String
        public var name: String
        public var shows: Int
        public var at: GeoPoint
        public var id: String { ShowMap.pinID(city: cityID, venue: venue) }
    }

    /// Meters across, on the map's shorter side, where a city becomes its venues.
    static let venuesWithin = 60_000.0
    /// A venue can be on screen when its city's center isn't.
    private static let edge = 15_000.0
    /// Farther from its city than this, it's a place of the same name somewhere else.
    static let farthest = 80_000.0

    static func pinID(city: String, venue: String) -> String { "\(city)|\(venue)" }

    /// The cities to split into venues here, the middle of the map first. None from far out.
    static func citiesUpClose(_ cities: [City], in view: Viewport) -> [City] {
        guard min(view.width, view.height) <= venuesWithin else { return [] }
        return cities.compactMap { city -> (City, Double)? in
            let (east, north) = offset(from: view.center, to: GeoPoint(lat: city.lat, lng: city.lng))
            guard abs(east) <= view.width / 2 + edge, abs(north) <= view.height / 2 + edge else { return nil }
            return (city, hypot(east, north))
        }
        .sorted { $0.1 < $1.1 }
        .map(\.0)
    }

    /// Each city's own venues, by `City.id`.
    static func venues(of cities: [City], shows: [Show]) -> [String: [Venue]] {
        Dictionary(cities.map { city in
            let ids = Set(city.ids)
            return (city.id, venues(shows.filter { ids.contains($0.id) }))
        }, uniquingKeysWith: { a, _ in a })
    }

    /// The pins for the venues we've placed, and the circles that are left: a
    /// city keeps the shows whose venue isn't pinned, and goes when that's none.
    static func split(_ cities: [City], venues: [String: [Venue]], at points: [String: GeoPoint]) -> (circles: [City], pins: [VenuePin]) {
        var circles: [City] = []
        var pins: [VenuePin] = []
        for city in cities {
            let placed = (venues[city.id] ?? []).compactMap { venue in
                points[pinID(city: city.id, venue: venue.id)].map {
                    VenuePin(cityID: city.id, venue: venue.id, name: venue.name, shows: venue.shows, at: $0)
                }
            }
            pins += placed
            var left = city
            left.shows -= placed.reduce(0) { $0 + $1.shows }
            if placed.isEmpty || left.shows > 0 { circles.append(left) }
        }
        return (circles, pins)
    }

    static func meters(from a: GeoPoint, to b: GeoPoint) -> Double {
        let (east, north) = offset(from: a, to: b)
        return hypot(east, north)
    }

    private static func offset(from a: GeoPoint, to b: GeoPoint) -> (east: Double, north: Double) {
        let degree = 111_320.0
        let turn = (b.lng - a.lng + 540).truncatingRemainder(dividingBy: 360) - 180
        return (turn * degree * cos(a.lat * .pi / 180), (b.lat - a.lat) * degree)
    }
}

/// Finds where venues are, one at a time, and remembers it until the app
/// closes. A venue without a sure answer gets no pin and isn't asked about
/// again; one we couldn't ask about is.
@MainActor @Observable public final class VenuePinFinder {
    public typealias Search = @MainActor (ShowMap.Venue) async -> VenueSearch

    /// By `VenuePin.id`.
    public private(set) var points: [String: GeoPoint] = [:]
    private var answered: Set<String> = []
    @ObservationIgnored private let search: Search
    @ObservationIgnored private let pause: Duration
    private static let failures = 3

    /// `pause`: how long to wait after a failure. Apple Maps refuses an app
    /// that asks about 50 times in a minute.
    public init(pause: Duration = .seconds(15), search: @escaping Search) {
        self.pause = pause
        self.search = search
    }

    /// Every venue of the city has its answer.
    public func isDone(_ city: ShowMap.City, _ venues: [ShowMap.Venue]) -> Bool {
        venues.allSatisfy { answered.contains(ShowMap.pinID(city: city.id, venue: $0.id)) }
    }

    /// The first city first. Stops when its task is cancelled, or when asking keeps failing.
    public func find(_ cities: [ShowMap.City], venues: [String: [ShowMap.Venue]]) async {
        var failed = 0
        for city in cities {
            for venue in venues[city.id] ?? [] {
                let id = ShowMap.pinID(city: city.id, venue: venue.id)
                while !answered.contains(id) {
                    if Task.isCancelled { return }
                    switch await search(venue) {
                    case .found(let point):
                        if ShowMap.meters(from: GeoPoint(lat: city.lat, lng: city.lng), to: point) <= ShowMap.farthest { points[id] = point }
                        answered.insert(id)
                        failed = 0
                    case .none:
                        answered.insert(id)
                        failed = 0
                    case .failed:
                        failed += 1
                        guard failed < Self.failures, !Task.isCancelled else { return }
                        try? await Task.sleep(for: pause)
                    }
                }
            }
        }
    }
}
