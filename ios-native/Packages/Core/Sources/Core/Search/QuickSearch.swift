import Foundation

/// The Search tab's field (Part 6, SF15): bands, songs, venues and shows
/// from your own shows, grouped by kind. It all reads the shows on this
/// device, so it works offline and guests can use it.
public enum QuickSearch {
    public enum Scope: String, CaseIterable, Identifiable, Sendable {
        case all, bands, songs, venues, shows
        public var id: String { rawValue }
        public var label: String {
            switch self {
            case .all: "All"
            case .bands: "Bands"
            case .songs: "Songs"
            case .venues: "Venues"
            case .shows: "My shows"
            }
        }
    }

    public struct Results: Sendable {
        public var bands: [StatsLists.Row] = []
        public var songs: [SongList.Row] = []
        public var venues: [StatsLists.Row] = []
        public var shows: [Show] = []
        public var isEmpty: Bool { bands.isEmpty && songs.isEmpty && venues.isEmpty && shows.isEmpty }
    }

    /// How many of each kind "All" lists before "See all".
    public static let preview = 3

    /// Bands and venues whose name contains the text, most shows first;
    /// songs whose title does, most heard first; shows as the Shows tab's
    /// search finds them (band, venue, city or a song), newest first.
    /// Case and accents are ignored.
    public static func run(_ query: String, shows: [Show], songIndex: [String: SongIndex.Entry]) -> Results {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else { return Results() }
        var r = Results()
        r.bands = StatsLists.bands(shows).filter { $0.name.localizedStandardContains(q) }
        r.venues = StatsLists.venues(shows).filter { $0.name.localizedStandardContains(q) }
        r.songs = SongList.sorted(SongList.rows(songIndex).filter { $0.title.localizedStandardContains(q) }, by: .timesSeen)
        r.shows = ShowList.search(ShowList.pastOrder(shows), text: q)
        return r
    }
}
