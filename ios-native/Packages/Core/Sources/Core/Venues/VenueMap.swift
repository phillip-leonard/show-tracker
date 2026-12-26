import Foundation

// What an upcoming show's map and nearby list show, and why (4.2.18). The
// views do the asking (Ticketmaster through `venue-info`, then Apple Maps);
// what to make of the answers is decided here, so a missing map always has
// a reason on screen.

public struct GeoPoint: Codable, Hashable, Sendable {
    public var lat: Double
    public var lng: Double
    public init(lat: Double, lng: Double) { self.lat = lat; self.lng = lng }
}

/// `venue-info`'s answer: the venue when Ticketmaster has it, and the city's
/// own place when the venue's isn't known (never a guess between two cities
/// of one name).
public struct VenueVisitAnswer: Decodable, Equatable, Sendable {
    public var venue: VenueVisitInfo?
    public var cityAt: GeoPoint?
    public init(venue: VenueVisitInfo? = nil, cityAt: GeoPoint? = nil) { self.venue = venue; self.cityAt = cityAt }
}

/// Apple Maps asked for the venue by name.
public enum VenueSearch: Equatable, Sendable {
    case found(GeoPoint)
    /// It answered, with nothing that is surely this venue.
    case none
    case failed
}

public enum VenueMapState: Equatable, Sendable {
    /// No map and no word about it (the venue page, which has plenty else).
    case hidden
    case loading
    case venue(GeoPoint)
    /// The city, with no pin: the exact spot isn't known.
    case city(GeoPoint)
    case notFound
    case unreachable

    /// `answer` is nil when the server couldn't be reached.
    public static func decide(answer: VenueVisitAnswer?, search: VenueSearch) -> VenueMapState {
        if let lat = answer?.venue?.lat, let lng = answer?.venue?.lng { return .venue(GeoPoint(lat: lat, lng: lng)) }
        if case .found(let point) = search { return .venue(point) }
        if let city = answer?.cityAt { return .city(city) }
        return answer == nil || search == .failed ? .unreachable : .notFound
    }

    /// Nearby places are measured from the venue, so only when it's known.
    public var nearbyCenter: GeoPoint? {
        if case .venue(let point) = self { return point }
        return nil
    }
}

public enum VenueNearbyState: Equatable, Sendable {
    case loading, places, nothing, unreachable

    /// How many of each Apple Maps found; nil when it couldn't be reached.
    public static func decide(bars: Int?, restaurants: Int?) -> VenueNearbyState {
        if (bars ?? 0) + (restaurants ?? 0) > 0 { return .places }
        return bars == nil || restaurants == nil ? .unreachable : .nothing
    }
}

/// The city for a venue you've typed, from your own shows and your bucket
/// list. Only ever offered, never filled in.
public enum VenueCities {
    public struct Known: Hashable, Sendable {
        public var venue: String
        public var place: ShowPlace
        public init(venue: String, city: String?, state: String? = nil, country: String? = nil) {
            self.venue = venue
            // Through the city text, so "Colorado" and "CO" are one place.
            let text = [city, state].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: ", ")
            place = ShowPlace(city: (city ?? "").isEmpty ? "" : text, country: country)
        }
    }

    public static func known(shows: [Show], bucketList: [BucketListVenue]) -> [Known] {
        shows.map { Known(venue: $0.venue, city: $0.city, state: $0.state, country: $0.country) }
            + bucketList.map { Known(venue: $0.name, city: $0.city, state: $0.state) }
    }

    /// "Morrison, CO". The same name first; else a venue with every word
    /// typed, from two words up ("Red Rocks"). Two cities of one venue name
    /// are both offered; the ones you've been to most come first.
    public static func suggestions(for venue: String, in known: [Known], limit: Int = 3) -> [String] {
        let typed = VenueDetails.fold(venue)
        guard !typed.isEmpty else { return [] }
        let words = Set(typed.split(separator: " "))
        let named = known.filter { !$0.place.city.isEmpty }.map { (name: VenueDetails.fold($0.venue), place: $0.place) }
        var matches = named.filter { $0.name == typed }
        if matches.isEmpty, words.count > 1 { matches = named.filter { words.isSubset(of: Set($0.name.split(separator: " "))) } }

        var counts: [String: Int] = [:]
        for m in matches { counts[label(m.place), default: 0] += 1 }
        // "Morrison" is the same place as "Morrison, CO" when that's here too.
        let labels = counts.keys.filter { l in l.contains(",") || !counts.keys.contains { $0.hasPrefix(l + ",") } }
        return Array(labels.sorted { (counts[$1]!, $0) < (counts[$0]!, $1) }.prefix(limit))
    }

    /// The country only abroad: "Morrison", not "Morrison, United States".
    private static func label(_ place: ShowPlace) -> String {
        var place = place
        if ["us", "usa", "united states", "united states of america"].contains(place.country.lowercased()) { place.country = "" }
        return place.label
    }
}
