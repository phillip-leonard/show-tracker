import Foundation

/// The Shows tab's rules, without Firebase or UI, so they can be tested
/// (docs/ios-native/STAGE1-AUDIT.md §1).
///
/// - Past is every document in `users/{uid}/shows`, newest first, as the
///   web's My Shows: same count, same order. Ties (two shows on one day)
///   keep Firestore's order, the document id, which is what the web's
///   stable sort over the snapshot gives.
/// - Upcoming is `users/{uid}/upcomingShows`, soonest first, then band
///   (lib/upcomingShows.js sortUpcoming).
/// - Dates are read with `ShowDate` (lib/showDate.js), never `Date`.
public enum ShowList {

    // MARK: Order and sections

    /// Newest first; a date that can't be read sorts last; ties by id.
    public static func pastOrder(_ shows: [Show]) -> [Show] {
        shows.sorted { a, b in
            let da = a.isoDate, db = b.isoDate
            if da != db {
                if da.isEmpty { return false }
                if db.isEmpty { return true }
                return da > db
            }
            return a.id < b.id
        }
    }

    /// Soonest first, then band; a date that can't be read sorts last.
    public static func upcomingOrder(_ shows: [UpcomingShow]) -> [UpcomingShow] {
        shows.sorted { a, b in
            let da = ShowDate.isoDay(a.date), db = ShowDate.isoDay(b.date)
            if da != db {
                if da.isEmpty { return false }
                if db.isEmpty { return true }
                return da < db
            }
            let byBand = a.artist.localizedCompare(b.artist)
            if byBand != .orderedSame { return byBand == .orderedAscending }
            return a.id < b.id
        }
    }

    /// A year and its shows, in the order given.
    public struct YearSection: Identifiable, Hashable, Sendable {
        /// "2026", or "" for shows whose date can't be read.
        public let year: String
        public let shows: [Show]
        public var id: String { year }
    }

    /// Past shows grouped by year, newest year first (`pastOrder` within).
    public static func byYear(_ shows: [Show]) -> [YearSection] {
        var order: [String] = []
        var groups: [String: [Show]] = [:]
        for show in pastOrder(shows) {
            let year = ShowDate.year(show.date)
            if groups[year] == nil { order.append(year) }
            groups[year, default: []].append(show)
        }
        return order.map { YearSection(year: $0, shows: groups[$0] ?? []) }
    }

    /// A year of upcoming shows, in the order given.
    public struct UpcomingYearSection: Identifiable, Hashable, Sendable {
        public let year: String
        public let shows: [UpcomingShow]
        public var id: String { year }
    }

    /// Upcoming shows grouped by year, soonest year first (`upcomingOrder` within).
    public static func upcomingByYear(_ shows: [UpcomingShow]) -> [UpcomingYearSection] {
        var order: [String] = []
        var groups: [String: [UpcomingShow]] = [:]
        for show in upcomingOrder(shows) {
            let year = ShowDate.year(show.date)
            if groups[year] == nil { order.append(year) }
            groups[year, default: []].append(show)
        }
        return order.map { UpcomingYearSection(year: $0, shows: groups[$0] ?? []) }
    }

    // MARK: Search (the Search tab)

    /// Case- and accent-insensitive "contains", as a person searching expects.
    static func contains(_ haystack: String?, _ needle: String) -> Bool {
        guard let haystack, !haystack.isEmpty else { return false }
        return haystack.range(of: needle, options: [.caseInsensitive, .diacriticInsensitive]) != nil
    }

    /// The Search tab's "Your shows": band, venue, city or a song title,
    /// trimmed, accent-insensitive. The Shows tab's own text filter is
    /// narrower (`Filter`, the web's `applyShowFilters`).
    public static func searchMatches(_ show: Show, text: String) -> Bool {
        let t = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if t.isEmpty { return true }
        return contains(show.artist, t) || contains(show.venue, t) || contains(show.city, t)
            || show.setlist.contains { contains($0.name, t) }
    }

    public static func search(_ shows: [Show], text: String) -> [Show] {
        shows.filter { searchMatches($0, text: text) }
    }

    // MARK: The Shows tab's filters (lib/showFilters.js)

    /// What narrows the Past list, as the web's My Shows has it: a text
    /// match on band or venue, a year, or one day. A year and a day exclude
    /// each other (picking one clears the other, `page.jsx`). Empty means
    /// everything.
    public struct Filter: Equatable, Hashable, Sendable {
        /// Band or venue contains it, case-insensitive, as typed (not trimmed).
        public var text: String
        /// "2026".
        public var year: String?
        /// "2026-11-22".
        public var date: String?

        public init(text: String = "", year: String? = nil, date: String? = nil) {
            self.text = text
            self.year = year
            self.date = date
        }

        /// `countActiveShowFilters`: text, year and day, each counted once.
        public var activeCount: Int { (text.isEmpty ? 0 : 1) + (year == nil ? 0 : 1) + (date == nil ? 0 : 1) }
        public var isEmpty: Bool { activeCount == 0 }

        /// Picking a year clears the day.
        public mutating func setYear(_ value: String?) {
            year = value
            if value != nil { date = nil }
        }

        /// Picking a day clears the year.
        public mutating func setDate(_ value: String?) {
            date = value
            if value != nil { year = nil }
        }
    }

    /// `applyShowFilters` for one show. The day is compared as an ISO day,
    /// so a legacy `DD-MM-YYYY` date matches too (the web compares the raw
    /// string).
    public static func matches(_ show: Show, _ filter: Filter) -> Bool {
        if !filter.text.isEmpty {
            let term = filter.text.lowercased()
            guard show.artist.lowercased().contains(term) || show.venue.lowercased().contains(term) else { return false }
        }
        if let year = filter.year, ShowDate.year(show.date) != year { return false }
        if let date = filter.date, show.isoDate != ShowDate.isoDay(date) { return false }
        return true
    }

    public static func filter(_ shows: [Show], _ filter: Filter) -> [Show] {
        filter.isEmpty ? shows : shows.filter { matches($0, filter) }
    }

    /// Upcoming shows match the text on band, venue or city.
    public static func matches(_ show: UpcomingShow, text: String) -> Bool {
        let t = text.trimmingCharacters(in: .whitespacesAndNewlines)
        if t.isEmpty { return true }
        return contains(show.artist, t) || contains(show.venue, t) || contains(show.city, t)
    }

    public static func upcoming(_ shows: [UpcomingShow], matching text: String) -> [UpcomingShow] {
        shows.filter { matches($0, text: text) }
    }

    /// Years with shows, newest first (lib/showFilters.js availableYearsFor).
    public static func years(_ shows: [Show]) -> [String] {
        Set(shows.map { ShowDate.year($0.date) }.filter { !$0.isEmpty }).sorted(by: >)
    }

    // MARK: Sort

    /// The Shows tab's order. Newest is the web's default (`date`); Oldest
    /// is the way back the web lacks; Artist and Rating are the web's.
    public enum Sort: String, CaseIterable, Identifiable, Sendable {
        case newest, oldest, artist, rating
        public var id: String { rawValue }

        public var title: String {
            switch self {
            case .newest: "Newest"
            case .oldest: "Oldest"
            case .artist: "Artist"
            case .rating: "Rating"
            }
        }

        /// Newest and Oldest read as years; Artist and Rating as one list.
        public var isByDate: Bool { self == .newest || self == .oldest }
    }

    /// Oldest first; a date that can't be read sorts last; ties by id.
    public static func oldestOrder(_ shows: [Show]) -> [Show] {
        shows.sorted { a, b in
            let da = a.isoDate, db = b.isoDate
            if da != db {
                if da.isEmpty { return false }
                if db.isEmpty { return true }
                return da < db
            }
            return a.id < b.id
        }
    }

    /// The shows in a sort's order. Artist is `localeCompare`; Rating puts
    /// unrated last (the web's `rating || 0`). Their ties are newest first.
    public static func sorted(_ shows: [Show], by sort: Sort) -> [Show] {
        switch sort {
        case .newest:
            return pastOrder(shows)
        case .oldest:
            return oldestOrder(shows)
        case .artist:
            return stableSorted(pastOrder(shows)) { a, b in
                let order = a.artist.localizedCompare(b.artist)
                return order == .orderedSame ? nil : order == .orderedAscending
            }
        case .rating:
            return stableSorted(pastOrder(shows)) { a, b in
                let x = a.rating ?? 0, y = b.rating ?? 0
                return x == y ? nil : x > y
            }
        }
    }

    /// A stable sort: `before` answers nil for a tie, which keeps the order given.
    static func stableSorted<T>(_ items: [T], _ before: (T, T) -> Bool?) -> [T] {
        items.enumerated()
            .sorted { a, b in before(a.element, b.element) ?? (a.offset < b.offset) }
            .map(\.element)
    }

    /// Year sections in a date sort's order: Newest has the newest year
    /// first, Oldest the oldest. Shows whose date can't be read come last.
    public static func byYear(_ shows: [Show], sort: Sort) -> [YearSection] {
        var order: [String] = []
        var groups: [String: [Show]] = [:]
        for show in sorted(shows, by: sort == .oldest ? .oldest : .newest) {
            let year = ShowDate.year(show.date)
            if groups[year] == nil { order.append(year) }
            groups[year, default: []].append(show)
        }
        return order.map { YearSection(year: $0, shows: groups[$0] ?? []) }
    }

    /// Shows already in order, grouped by year as they come (a saved
    /// search's list keeps the web's order).
    public static func yearSections(inOrder shows: [Show]) -> [YearSection] {
        var order: [String] = []
        var groups: [String: [Show]] = [:]
        for show in shows {
            let year = ShowDate.year(show.date)
            if groups[year] == nil { order.append(year) }
            groups[year, default: []].append(show)
        }
        return order.map { YearSection(year: $0, shows: groups[$0] ?? []) }
    }

    // MARK: By artist (the web's artistGroups)

    /// A band and its shows, for the By artist view.
    public struct ArtistGroup: Identifiable, Hashable, Sendable {
        /// As logged: the web groups by the stored name.
        public let artist: String
        /// In the list's sort order.
        public let shows: [Show]
        /// The mean of the rated shows, or nil when none is rated.
        public let averageRating: Double?
        public var id: String { artist }

        /// "8.4", as the web's `toFixed(1)`; nil when nothing is rated.
        public var averageText: String? { averageRating.map { String(format: "%.1f", $0) } }
    }

    /// The sorted shows grouped by band. Artist sorts by name, Rating by
    /// average (unrated as 0), the date sorts by most shows; ties keep the
    /// order the bands first appear in.
    public static func byArtist(_ shows: [Show], sort: Sort) -> [ArtistGroup] {
        var order: [String] = []
        var groups: [String: [Show]] = [:]
        for show in sorted(shows, by: sort) {
            if groups[show.artist] == nil { order.append(show.artist) }
            groups[show.artist, default: []].append(show)
        }
        let built = order.map { artist -> ArtistGroup in
            let list = groups[artist] ?? []
            let rated = list.compactMap(\.rating)
            let average = rated.isEmpty ? nil : Double(rated.reduce(0, +)) / Double(rated.count)
            return ArtistGroup(artist: artist, shows: list, averageRating: average)
        }
        return stableSorted(built) { a, b in
            switch sort {
            case .artist:
                let order = a.artist.localizedCompare(b.artist)
                return order == .orderedSame ? nil : order == .orderedAscending
            case .rating:
                let x = a.averageRating ?? 0, y = b.averageRating ?? 0
                return x == y ? nil : x > y
            case .newest, .oldest:
                return a.shows.count == b.shows.count ? nil : a.shows.count > b.shows.count
            }
        }
    }

    // MARK: Setlist status

    /// What the row says about a show's setlist.
    public enum SetlistStatus: Equatable, Sendable {
        case songs(Int)
        case missing
        /// A stored proposal (the Internet Archive backfill) waits for Accept or Keep current.
        case proposalWaiting
    }

    public static func setlistStatus(_ show: Show) -> SetlistStatus {
        if show.setlistProposal?.status == "pending" { return .proposalWaiting }
        return show.setlist.isEmpty ? .missing : .songs(show.setlist.count)
    }

    /// A show in `shows` dated after today. Production has none; the row
    /// marks one rather than hiding it, so the count still matches the web.
    public static func isFutureDated(_ show: Show, today: String) -> Bool {
        ShowDate.isUpcoming(show.date, today: today)
    }
}
