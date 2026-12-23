import Foundation

/// `userStats/{uid}.places` (5.60.78, 4.2.11): everywhere you've seen shows,
/// worked out on the server (`netlify/functions/lib/showPlaces.js`) so the web
/// and the app draw the same map. The year and list views below are the twins
/// of `lib/showMap.js`; `fixtures/show-map/map.json` holds both to one answer.
public struct ShowMap: Decodable, Hashable, Sendable {
    public struct City: Decodable, Hashable, Sendable, Identifiable {
        public var name: String
        /// US and Canada only: "CO", "ON".
        public var state: String?
        /// ISO code: "US".
        public var country: String
        public var countryName: String
        public var lat: Double
        public var lng: Double
        public var shows: Int
        public var first: String?
        public var last: String?
        public var years: [String: Int]
        /// The show documents' ids.
        public var ids: [String]

        public var id: String { "\(country)|\(state ?? "")|\(name)|\(lat)|\(lng)" }

        /// "Portland, OR", "London, ON, Canada", "Paris, France".
        public var label: String {
            [name, state, country == "US" ? nil : countryName].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: ", ")
        }
    }

    public struct Counts: Decodable, Hashable, Sendable {
        public var cities: Int
        /// US states.
        public var states: Int
        public var countries: Int
    }

    /// One place a show's city could be.
    public struct Option: Decodable, Hashable, Sendable {
        public var state: String?
        public var country: String
        public var countryName: String

        /// "IL", "ON, Canada", "France".
        public var label: String {
            [state, country == "US" && state != nil ? nil : countryName].compactMap { $0 }.joined(separator: ", ")
        }
    }

    /// Shows at one venue that aren't on the map, and why.
    public struct Unplaced: Decodable, Hashable, Sendable, Identifiable {
        public var venue: String?
        public var city: String?
        public var state: String?
        public var country: String?
        /// `no-city`, `ambiguous` or `unknown`.
        public var reason: String
        public var options: [Option]
        public var ids: [String]

        public var id: String { ids.first ?? "\(venue ?? "")|\(city ?? "")" }

        public var explanation: String {
            switch reason {
            case "no-city": "No city saved."
            case "ambiguous" where options.isEmpty: "More than one place has this name, so we can't tell which it is."
            case "ambiguous": "More than one place has this name. Which is it?"
            default: "We don't have this city on our list."
            }
        }
    }

    public struct Country: Hashable, Sendable, Identifiable {
        public var code: String
        public var name: String
        public var shows: Int
        public var states: [StateGroup]
        public var id: String { code }
    }

    public struct StateGroup: Hashable, Sendable, Identifiable {
        /// Empty outside the US and Canada.
        public var state: String
        public var cities: [City]
        public var id: String { state }
    }

    public var cities: [City]
    public var counts: Counts
    public var unplaced: [Unplaced]
    public var placedShows: Int
    public var unplacedShows: Int

    /// Every year with a show on the map, newest first.
    public var years: [String] {
        Set(cities.flatMap(\.years.keys)).sorted(by: >)
    }

    /// One year's cities with that year's counts, most shows first; every city with no year.
    public func cities(in year: String?) -> [City] {
        guard let year else { return cities }
        return cities.compactMap { city in
            guard let count = city.years[year], count > 0 else { return nil }
            var c = city
            c.shows = count
            return c
        }
        .sorted(by: Self.order)
    }

    public static func counts(_ cities: [City]) -> Counts {
        Counts(cities: cities.count,
               states: Set(cities.filter { $0.country == "US" }.compactMap(\.state)).count,
               countries: Set(cities.map(\.country)).count)
    }

    /// The map as a list: country (most shows first), then state, then city.
    public static func grouped(_ cities: [City]) -> [Country] {
        Dictionary(grouping: cities, by: \.country).map { code, list in
            Country(code: code, name: list[0].countryName, shows: list.reduce(0) { $0 + $1.shows },
                    states: Dictionary(grouping: list) { $0.state ?? "" }
                        .map { StateGroup(state: $0, cities: $1.sorted(by: order)) }
                        .sorted { $0.state < $1.state })
        }
        .sorted { $0.shows != $1.shows ? $0.shows > $1.shows : $0.name.localizedCompare($1.name) == .orderedAscending }
    }

    /// 0 for one show, 1 for the city with the most: how hot a pin is.
    public static func heat(shows: Int, most: Int) -> Double {
        most > 1 ? log(Double(max(shows, 1))) / log(Double(most)) : 0
    }

    private static func order(_ a: City, _ b: City) -> Bool {
        a.shows != b.shows ? a.shows > b.shows : a.name.localizedCompare(b.name) == .orderedAscending
    }
}
