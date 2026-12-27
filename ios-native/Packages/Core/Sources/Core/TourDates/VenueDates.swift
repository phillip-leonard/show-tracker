import Foundation

// Upcoming shows at the venues on your venue bucket list, by any band
// (4.2.20), from the `venue-dates` function: what the daily job stored for
// the caller's own list (netlify/functions/lib/venueDates.js). `TourDates`
// is the same for the bands you follow, and the rows are its rows.

/// One show at a venue: a `TourDate` with who's playing.
public struct VenueShow: Codable, Hashable, Sendable {
    /// The headliner, or the event's name when Ticketmaster names no act.
    public var band: String
    /// Every act, headliner first. Can be empty.
    public var bands: [String]
    public var date: TourDate

    private enum CodingKeys: String, CodingKey { case band, bands }

    public init(band: String, bands: [String] = [], date: TourDate) { self.band = band; self.bands = bands; self.date = date }

    public init(from decoder: any Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        band = try c.decode(String.self, forKey: .band)
        bands = try c.decodeIfPresent([String].self, forKey: .bands) ?? []
        date = try TourDate(from: decoder)
    }

    public func encode(to encoder: any Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(band, forKey: .band)
        try c.encode(bands, forKey: .bands)
        try date.encode(to: encoder)
    }

    var row: TourDatesAnswer.Row { .init(band: band, date: date, bands: bands) }
}

/// A listed venue and its shows, or why there are none.
public struct VenueDates: Codable, Hashable, Sendable, Identifiable {
    /// The bucket list document's `venueKey`.
    public var key: String?
    public var name: String
    public var city: String?
    public var state: String?
    /// "ok", "pending" (listed since the last daily run), "stale" or
    /// "unlisted" (Ticketmaster has no answer; `reason` says why).
    public var status: String
    public var reason: String?
    public var dates: [VenueShow]
    public var id: String { key ?? [name, city ?? "", state ?? ""].joined(separator: "|") }

    public init(key: String?, name: String, city: String? = nil, state: String? = nil, status: String, reason: String? = nil, dates: [VenueShow] = []) {
        self.key = key; self.name = name; self.city = city; self.state = state
        self.status = status; self.reason = reason; self.dates = dates
    }

    public var place: String { [city, state].compactMap { $0 }.joined(separator: ", ") }

    /// Why the list is empty.
    public var emptyReason: String {
        switch status {
        case "pending": "Checked with the next daily run"
        case "stale": "Not checked for a few days"
        case "unlisted": unlistedReason
        default: "No upcoming shows found"
        }
    }

    private var unlistedReason: String {
        switch reason {
        case "ambiguous": "Ticketmaster has more than one venue with this name"
        case "no_city": "Saved without a city, so it can't be looked up"
        default: "Not listed on Ticketmaster"
        }
    }

    /// Said under shows at a venue Ticketmaster has no answer for: they're
    /// only what bands somebody follows have announced there. A band's own
    /// search can find one of them on Ticketmaster, so this doesn't say "Not
    /// listed on Ticketmaster".
    public var partialNote: String? {
        status == "unlisted" && !dates.isEmpty ? "We couldn't match this venue on Ticketmaster, so these are only the dates we found from bands." : nil
    }

    public var rows: [TourDatesAnswer.Row] { VenueDatesAnswer.unique(dates.map(\.row)) }
}

public struct VenueDatesAnswer: Codable, Equatable, Sendable {
    /// Your alert radius, when you've set a home city.
    public var nearMiles: Int?
    public var venues: [VenueDates]

    public init(nearMiles: Int? = nil, venues: [VenueDates]) { self.nearMiles = nearMiles; self.venues = venues }

    public func venue(_ key: String) -> VenueDates? { venues.first { $0.key == key } }

    /// One building saved under two names is two venues with the same shows:
    /// each show once.
    static func unique(_ rows: [TourDatesAnswer.Row]) -> [TourDatesAnswer.Row] {
        var seen = Set<String>()
        return rows.filter { seen.insert($0.id).inserted }.sorted(by: TourDatesAnswer.inOrder)
    }

    /// The soonest shows across every venue.
    public func next(_ count: Int) -> [TourDatesAnswer.Row] { Array(Self.unique(venues.flatMap(\.rows)).prefix(count)) }

    /// Every show by month, soonest first, for one venue and near home if asked.
    public func months(venue id: String? = nil, nearOnly: Bool = false) -> [TourDatesAnswer.Month] {
        let rows = Self.unique(venues.filter { id == nil || $0.id == id }.flatMap(\.rows))
        return TourDatesAnswer.byMonth(rows, within: nearOnly ? nearMiles : nil)
    }

    /// Why no show is listed across all of them, for one line.
    public var emptyReason: String {
        if !venues.isEmpty, venues.allSatisfy({ $0.status == "pending" }) {
            return venues.count == 1 ? "\(venues[0].name) is checked with the next daily run." : "Your venues are checked with the next daily run."
        }
        return "No upcoming shows found at your venues right now."
    }
}

/// Asks for your venues' shows, and keeps the answer for ten minutes per
/// person and day. Changing the venue bucket list drops it
/// (`VenueService.setOnBucketList`) and changes `revision`, so a screen
/// already open asks again.
@MainActor
@Observable
public final class VenueDatesService {
    public static let shared = VenueDatesService()
    static let keep: TimeInterval = 600
    public private(set) var revision = 0
    @ObservationIgnored private var kept: (key: String, at: Date, answer: VenueDatesAnswer)?

    init() {}

    public func listChanged() {
        kept = nil
        revision += 1
    }

    func remember(_ answer: VenueDatesAnswer, uid: String, today: String, revision asked: Int, now: Date = Date()) {
        // The list changed while this was being fetched: it's the old list's.
        guard asked == revision else { return }
        kept = ("\(uid)|\(today)", now, answer)
    }

    func remembered(uid: String, today: String, now: Date = Date()) -> VenueDatesAnswer? {
        guard let kept, kept.key == "\(uid)|\(today)", now.timeIntervalSince(kept.at) < Self.keep else { return nil }
        return kept.answer
    }

    public func load(uid: String, api: APIClient, fresh: Bool = false) async throws(APIError) -> VenueDatesAnswer {
        let today = ShowDate.today(), asked = revision
        if !fresh, let answer = remembered(uid: uid, today: today) { return answer }
        struct Body: Encodable, Sendable { var today: String }
        let answer = try await api.post("venue-dates", Body(today: today), as: VenueDatesAnswer.self)
        remember(answer, uid: uid, today: today, revision: asked)
        return answer
    }
}
