import Foundation

// Where a venue is and what to know before you go (4.2.8): Ticketmaster's
// side from the `venue-info` function, and the details a verified venue
// writes itself. The web twin is lib/venueDetails.js.

/// `venue-info`'s venue. Every field can be missing: many venues have only some.
public struct VenueVisitInfo: Codable, Equatable, Sendable {
    public var name: String?
    public var address: String?
    public var city: String?
    public var state: String?
    public var postalCode: String?
    public var country: String?
    public var lat: Double?
    public var lng: Double?
    public var boxOfficePhone: String?
    public var boxOfficeHours: String?
    public var willCall: String?
    public var parking: String?
    public var accessibility: String?
    public var rules: String?
    public var ageRule: String?
    public var url: String?

    public init(address: String? = nil, city: String? = nil, state: String? = nil, postalCode: String? = nil,
                lat: Double? = nil, lng: Double? = nil, parking: String? = nil, ageRule: String? = nil) {
        self.address = address; self.city = city; self.state = state; self.postalCode = postalCode
        self.lat = lat; self.lng = lng; self.parking = parking; self.ageRule = ageRule
    }

    public var link: URL? {
        guard let url = url.flatMap(URL.init(string:)), url.scheme == "https" || url.scheme == "http" else { return nil }
        return url
    }
}

public struct VenueDetail: Equatable, Sendable, Identifiable {
    public var label: String
    public var text: String
    public var id: String { label }
}

public enum VenueDetails {
    /// `venues/{key}` fields only the venue fills in, in the order shown.
    static let ownerFields: [(key: String, label: String)] = [
        ("doorTimes", "Doors"), ("coatCheck", "Coat check"), ("bagPolicy", "Bags"), ("agePolicy", "Ages"),
        ("parkingInfo", "Parking"), ("transitInfo", "Getting there"), ("foodInfo", "Food and drink"), ("accessInfo", "Accessibility"),
    ]

    /// The venue's own words. They count only once it's verified.
    public static func fromVenue(_ venue: VenueInfo?) -> [VenueDetail] {
        guard let venue, venue.isVerified else { return [] }
        return ownerFields.compactMap { f in venue.details[f.key].map { VenueDetail(label: f.label, text: $0) } }
    }

    /// Ticketmaster's, without what the venue has said itself.
    public static func fromTicketmaster(_ info: VenueVisitInfo?, venue: VenueInfo?) -> [VenueDetail] {
        guard let info else { return [] }
        let said = Set(fromVenue(venue).map(\.label))
        let all: [(String, String?)] = [
            ("Parking", info.parking), ("Accessibility", info.accessibility), ("Ages", info.ageRule), ("Venue rules", info.rules),
            ("Box office hours", info.boxOfficeHours), ("Box office phone", info.boxOfficePhone), ("Will call", info.willCall),
        ]
        return all.compactMap { label, text in
            guard let text, !text.isEmpty, !said.contains(label) else { return nil }
            return VenueDetail(label: label, text: text)
        }
    }

    /// "18300 W Alameda Pkwy, Morrison, CO 80465", or nil with no street.
    public static func addressLine(_ venue: VenueInfo?, _ info: VenueVisitInfo?) -> String? {
        if let venue, venue.isVerified, let own = venue.address { return own }
        guard let info, let street = info.address else { return nil }
        let region = [info.state, info.postalCode].compactMap { $0 }.joined(separator: " ")
        return [street, info.city, region.isEmpty ? nil : region].compactMap { $0 }.joined(separator: ", ")
    }

    /// Apple Maps with directions to the venue. Maps knows where you are; the app doesn't ask.
    public static func directionsURL(name: String, place: String) -> URL? {
        var parts = URLComponents(string: "https://maps.apple.com/")
        parts?.queryItems = [URLQueryItem(name: "daddr", value: [name, place].filter { !$0.isEmpty }.joined(separator: ", "))]
        return parts?.url
    }

    /// Whether a place Apple Maps found is this venue: the same city, and every
    /// word of one name in the other ("Red Rocks Amphitheatre" is Apple's
    /// "Red Rocks Park and Amphitheatre"). Anything else isn't shown as the venue.
    public static func isSamePlace(name: String, city: String, foundName: String?, foundCity: String?) -> Bool {
        let a = Set(fold(name).split(separator: " ")), b = Set(fold(foundName ?? "").split(separator: " "))
        guard !a.isEmpty, !b.isEmpty, !city.isEmpty, fold(city) == fold(foundCity ?? "") else { return false }
        return a.isSubset(of: b) || b.isSubset(of: a)
    }

    static func fold(_ s: String) -> String {
        s.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: Locale(identifier: "en_US"))
            .replacingOccurrences(of: "&", with: " and ")
            .replacingOccurrences(of: "theatre", with: "theater")
            .split { !$0.isLetter && !$0.isNumber }
            .drop { $0 == "the" }
            .joined(separator: " ")
    }
}

public extension VenueService {
    /// Ticketmaster's side of the venue, or nil when it has none.
    static func visitInfo(name: String, city: String, state: String?, country: String?, api: APIClient) async throws(APIError) -> VenueVisitInfo? {
        struct Body: Encodable, Sendable { var name: String; var city: String; var state: String?; var country: String? }
        struct Answer: Decodable, Sendable { var venue: VenueVisitInfo? }
        guard !name.isEmpty, !city.isEmpty else { return nil }
        return try await api.post("venue-info", Body(name: name, city: city, state: state, country: country), as: Answer.self).venue
    }
}
