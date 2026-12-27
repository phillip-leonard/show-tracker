import Foundation

// Upcoming dates for the bands you follow (4.2.7), from the `tour-dates`
// function: what the daily followed-band job stored, for the caller's own
// follows. The web twin is lib/upcomingTourDates.js. No location permission:
// `miles` is from the home city in alert settings, worked out on the server.

/// One upcoming show.
public struct TourDate: Codable, Hashable, Sendable {
    /// ISO, the venue's own day.
    public var date: String
    public var venue: String?
    public var city: String?
    public var state: String?
    public var country: String?
    public var url: String?
    /// "ticketmaster", "website" or "email".
    public var source: String
    public var status: String?
    public var miles: Int?

    public init(date: String, venue: String? = nil, city: String? = nil, state: String? = nil, country: String? = nil,
                url: String? = nil, source: String, status: String? = nil, miles: Int? = nil) {
        self.date = date; self.venue = venue; self.city = city; self.state = state; self.country = country
        self.url = url; self.source = source; self.status = status; self.miles = miles
    }

    /// "Morrison, CO"; the country only abroad and with no state.
    public var place: String {
        let abroad = country.map { !["us", "usa", "united states"].contains($0.lowercased()) } ?? false
        return [city, state, abroad && state == nil ? country : nil].compactMap { $0 }.joined(separator: ", ")
    }

    public var isPostponed: Bool { status == "postponed" }

    public var link: URL? {
        guard let url = url.flatMap(URL.init(string:)), url.scheme == "https" || url.scheme == "http" else { return nil }
        return url
    }

    public var linkTitle: String { source == "ticketmaster" ? "Tickets" : "Details" }

    public var sourceLabel: String {
        switch source {
        case "ticketmaster": "Ticketmaster"
        case "website": "Band's website"
        default: "Band's email"
        }
    }

    /// "31 mi from home · Ticketmaster"
    public var note: String {
        [miles.map { "\($0.formatted()) mi from home" }, sourceLabel].compactMap { $0 }.joined(separator: " · ")
    }
}

/// A followed band and its dates, or why there are none.
public struct BandTourDates: Codable, Hashable, Sendable, Identifiable {
    public var name: String
    /// "ok", "pending" (followed since the last daily run) or "stale".
    public var status: String
    public var tourPage: String?
    public var dates: [TourDate]
    public var id: String { BandFollows.key(name) }

    public init(name: String, status: String, tourPage: String? = nil, dates: [TourDate] = []) {
        self.name = name; self.status = status; self.tourPage = tourPage; self.dates = dates
    }

    public var tourPageURL: URL? { tourPage.flatMap(URL.init(string:)) }

    /// Why the list is empty.
    public var emptyReason: String {
        switch status {
        case "pending": "Checked with the next daily run"
        case "stale": "Not checked for a few days"
        default: "No dates found"
        }
    }
}

public struct TourDatesAnswer: Codable, Equatable, Sendable {
    /// Your alert radius, when you've set a home city.
    public var nearMiles: Int?
    public var bands: [BandTourDates]

    public init(nearMiles: Int? = nil, bands: [BandTourDates]) { self.nearMiles = nearMiles; self.bands = bands }

    public struct Row: Hashable, Sendable, Identifiable {
        public var band: String
        public var date: TourDate
        /// Every act, headliner first, when the listing says (`VenueShow`).
        public var bands: [String] = []

        public init(band: String, date: TourDate, bands: [String] = []) { self.band = band; self.date = date; self.bands = bands }

        /// For a list of any band's shows: which one you follow, or nil.
        public func followNote(_ follows: [FollowedBand]) -> String? {
            if BandFollows.isFollowing(band, in: follows) { return "You follow this band" }
            return bands.first { BandFollows.isFollowing($0, in: follows) }.map { "With \($0), a band you follow" }
        }

        public var id: String { [band, date.date, date.venue ?? "", date.city ?? ""].joined(separator: "|") }
    }

    public struct Month: Hashable, Sendable, Identifiable {
        /// "2027-03"
        public var id: String
        public var rows: [Row]
        /// "March 2027"
        public var title: String {
            let names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
            guard let m = Int(id.suffix(2)), names.indices.contains(m - 1) else { return id }
            return "\(names[m - 1]) \(id.prefix(4))"
        }
    }

    public func band(_ name: String) -> BandTourDates? { bands.first { $0.id == BandFollows.key(name) } }

    /// Every date by month, soonest first, for one band and near home if asked.
    public func months(band: String? = nil, nearOnly: Bool = false) -> [Month] {
        let rows = bands
            .filter { band == nil || $0.id == BandFollows.key(band) }
            .flatMap { b in b.dates.map { Row(band: b.name, date: $0) } }
        return Self.byMonth(rows, within: nearOnly ? nearMiles : nil)
    }

    static func inOrder(_ a: Row, _ b: Row) -> Bool { (a.date.date, a.band) < (b.date.date, b.band) }

    /// Rows by month, soonest first; with `miles`, only those known to be that near home.
    static func byMonth(_ rows: [Row], within miles: Int?) -> [Month] {
        let rows = rows
            .filter { row in miles.map { limit in row.date.miles.map { $0 <= limit } ?? false } ?? true }
            .sorted(by: inOrder)
        return Dictionary(grouping: rows) { String($0.date.date.prefix(7)) }
            .map { Month(id: $0.key, rows: $0.value) }
            .sorted { $0.id < $1.id }
    }
}

/// Asks for your bands' dates, and keeps the answer for ten minutes per
/// person, follow list and day, so the list and the band pages ask once.
@MainActor
public final class TourDatesService {
    public static let shared = TourDatesService()
    static let keep: TimeInterval = 600
    private var kept: (key: String, at: Date, answer: TourDatesAnswer)?

    init() {}

    static func key(uid: String, follows: [FollowedBand], today: String) -> String {
        ([uid, today] + follows.map { BandFollows.key($0.name) }.sorted()).joined(separator: "|")
    }

    public func load(uid: String, follows: [FollowedBand], api: APIClient, fresh: Bool = false) async throws(APIError) -> TourDatesAnswer {
        let today = ShowDate.today()
        let key = Self.key(uid: uid, follows: follows, today: today)
        if !fresh, let kept, kept.key == key, Date().timeIntervalSince(kept.at) < Self.keep { return kept.answer }
        struct Body: Encodable, Sendable { var today: String }
        let answer = try await api.post("tour-dates", Body(today: today), as: TourDatesAnswer.self)
        kept = (key, Date(), answer)
        return answer
    }
}
