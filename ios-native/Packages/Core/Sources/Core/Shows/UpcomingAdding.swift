import Foundation

// Adding a show you have tickets for (4.2.19): from a listed tour date, and
// the question after its ticket page closes. Every way in ends at
// `ShowsStore.addUpcoming`.

extension UpcomingInput {
    /// The form for a listed date, to check before it's added. Tour dates
    /// carry no event id, so `sourceEventId` stays empty.
    public init(band: String, date: TourDate) {
        self.init(artist: band, venue: date.venue ?? "", city: date.place, date: date.date,
                  source: date.source == "ticketmaster" ? "ticketmaster" : "manual", ticketUrl: date.link?.absoluteString)
    }

    /// The reviewed form of a listed date. Its ticket link and source stay
    /// only while it's still that band and that day.
    public func reviewed(artist: String, venue: String, city: String, date: String, time: String, notes: String) -> UpcomingInput {
        var out = self
        (out.artist, out.venue, out.city, out.date, out.time, out.notes) = (artist, venue, city, date, time, notes)
        let same = UpcomingShowRules.bandKey(artist) == UpcomingShowRules.bandKey(self.artist) && date == self.date
        if !same { (out.source, out.sourceEventId, out.ticketUrl) = (nil, nil, nil) }
        return out
    }
}

/// "Got tickets?" after a ticket page closes: once per date while the app
/// runs, and never for a show that's on the list. It asks; nobody can tell
/// whether a ticket was bought.
public struct TicketOffers: Sendable {
    private var asked: Set<String> = []
    public init() {}

    public mutating func shouldAsk(band: String, date: TourDate, upcoming: [UpcomingShow]) -> Bool {
        let input = UpcomingInput(band: band, date: date)
        guard date.sellsTickets, UpcomingShowRules.duplicate(of: input, in: upcoming) == nil else { return false }
        return asked.insert(UpcomingShowRules.bandKey(band) + "|" + date.date).inserted
    }
}

extension TourDate {
    /// Its link is a page that sells tickets, not a band's own page.
    public var sellsTickets: Bool { link != nil && linkTitle == "Tickets" }
}

/// Upcoming shows saved a moment ago, until the list has them: two tickets
/// for one night in the same scan must not both be saved.
struct RecentUpcoming {
    private var saved: [(id: String, band: String, date: String, at: Date)] = []
    /// Long enough for the listener; after that the list is the truth.
    static let lifetime: TimeInterval = 30

    func duplicate(of input: UpcomingInput, now: Date = Date()) -> String? {
        let band = UpcomingShowRules.bandKey(input.artist)
        let date = input.date.trimmingCharacters(in: .whitespacesAndNewlines)
        return saved.first { $0.band == band && $0.date == date && now.timeIntervalSince($0.at) < Self.lifetime }?.id
    }

    mutating func remember(id: String, _ input: UpcomingInput, now: Date = Date()) {
        saved.removeAll { $0.id == id || now.timeIntervalSince($0.at) >= Self.lifetime }
        saved.append((id, UpcomingShowRules.bandKey(input.artist), input.date.trimmingCharacters(in: .whitespacesAndNewlines), now))
    }

    mutating func forget(id: String) { saved.removeAll { $0.id == id } }
}
