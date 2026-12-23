import Foundation

/// What a show card says about a night beyond its setlist: songs that were
/// new for you, bust-outs, and the band's songs you're still chasing. All
/// computed on the phone from your own shows and the band's public
/// snapshot (RESTYLE-AUDIT.md §4); the server has no field for any of them.
public enum ShowCardFacts {

    /// A gap of this many shows or more is a bust-out
    /// (`BUST_OUT_MIN_GAP`, netlify/functions/lib/artistSnapshotStats.js).
    public static let bustOutMinGap = 50

    /// Setlist entries that aren't songs: an unnamed jam, a solo, Drums and
    /// Space, a placeholder (`NON_SONG`, artistSnapshotStats.js). Whole
    /// titles only: "Big Ball Jam" is a song.
    public static func isSong(_ name: String) -> Bool {
        let title = name.trimmingCharacters(in: .whitespacesAndNewlines)
        return title.range(of: #"^(jam|drums|space|unknown|dueling drums|(bass|drum|drums|guitar|keys|keyboard|piano|organ|percussion) solo)$"#,
                           options: [.regularExpression, .caseInsensitive]) == nil
    }

    // MARK: Bust-outs

    /// The songs that came back after `bustOutMinGap` shows or more. Only
    /// phish.net stores a gap on the show (`sourceGap`); every other source
    /// gives nil here, and the card shows no tag.
    public static func isBustout(_ song: Song) -> Bool {
        (song.sourceGap ?? 0) >= bustOutMinGap
    }

    /// How many bust-outs the night had, or nil for none.
    public static func bustoutCount(_ show: Show) -> Int? {
        let n = show.setlist.filter(isBustout).count
        return n > 0 ? n : nil
    }

    // MARK: New for you

    /// For each show, how many songs you heard there for the first time:
    /// songs whose first sighting in your shows of that band is that show.
    /// A band is matched loosely ("Goose (US)" is Goose, `StatsKeys.bandKey`)
    /// and titles go through the band's aliases ("SOS" is "Same Old
    /// Shenanigans"), the way `BandPersonal` counts "heard 7×". Jams, solos
    /// and Drums/Space aren't songs. Your first show of a band counts every
    /// song. Shows with nothing new are left out.
    public static func newForYou(_ shows: [Show]) -> [String: Int] {
        var aliasesByBand: [String: [String: (key: String, name: String)]] = [:]
        let renamed = shows.compactMap { show -> Show? in
            let band = StatsKeys.bandKey(show.artist)
            guard !band.isEmpty else { return nil }
            if aliasesByBand[band] == nil {
                let name = BandDirectory.band(forArtist: show.artist)?.name ?? show.artist
                aliasesByBand[band] = SongTitleAliases.forBand(name)
            }
            let aliases = aliasesByBand[band] ?? [:]
            var copy = show
            // One timeline per band, whatever the spelling.
            copy.artist = band
            copy.setlist = show.setlist.compactMap { song in
                guard isSong(song.name) else { return nil }
                var s = song
                if let alias = aliases[StatsKeys.normalizeSongTitle(song.name)] { s.name = alias.name }
                return s
            }
            return copy
        }
        var counts: [String: Int] = [:]
        for entry in SongIndex.build(renamed).values {
            counts[entry.firstSeen.showId, default: 0] += 1
        }
        return counts
    }

    // MARK: The recap

    /// What a night was, for the card a show has the week after it (native
    /// 4.2.3; lib/songFacts.js `showRecap`, fixtures/song-facts/recap.json).
    /// Each number is above zero or nil: a nil line is left out.
    public struct Recap: Equatable, Sendable {
        public var songs: Int?
        public var newForYou: Int?
        public var bustouts: Int?
        /// Songs with a jam-chart version, each once.
        public var jamcharts: Int?
        /// Which time this was seeing the band.
        public var timesSeen: Int?
    }

    public static func recap(_ show: Show, in shows: [Show], newForYou: [String: Int]) -> Recap {
        let positive: (Int) -> Int? = { $0 > 0 ? $0 : nil }
        let band = StatsKeys.bandKey(show.artist)
        let seen = band.isEmpty ? 0 : shows.filter {
            StatsKeys.bandKey($0.artist) == band && !$0.isoDate.isEmpty && $0.isoDate <= show.isoDate
        }.count
        let jams = Set(show.setlist.filter { $0.jamchart == true && isSong($0.name) }.map { StatsKeys.normalizeSongTitle($0.name) })
        return Recap(songs: positive(show.setlist.count), newForYou: newForYou[show.id], bustouts: bustoutCount(show),
                     jamcharts: positive(jams.count), timesSeen: positive(seen))
    }

    /// The card is up from the day after the show through the seventh.
    public static func recapDue(_ show: Show, today: String) -> Bool {
        guard let days = ShowDate.daysBetween(show.date, today) else { return false }
        return (1...7).contains(days)
    }

    // MARK: The Chase list

    /// A song the band plays that you haven't heard yet.
    public struct ChaseSong: Identifiable, Hashable, Sendable {
        public let name: String
        /// The band's song page, when it has one.
        public let slug: String?
        public let timesPlayed: Int
        public var id: String { slug ?? name }
    }

    /// The band's originals you haven't heard, most played first, ten at
    /// most: the web's "Songs you're still chasing" (`heardRecord.js`
    /// `chasing`). Read from the band's full song list, or its 25 most
    /// played when that's all the snapshot has (the setlist.fm bands).
    /// Empty when the snapshot says nothing about originals.
    public static func chaseList(_ snapshot: BandSnapshot, personal: BandPersonal, limit: Int = 10) -> [ChaseSong] {
        let catalog = snapshot.songs.isEmpty ? snapshot.band.mostPlayed : snapshot.songs
        var seen = Set<String>()
        let unheard = catalog.filter { song in
            guard song.isOriginal == true, isSong(song.name), personal.song(titled: song.name) == nil else { return false }
            return seen.insert(song.slug ?? song.name).inserted
        }
        return unheard
            .sorted { a, b in
                a.timesPlayed != b.timesPlayed ? a.timesPlayed > b.timesPlayed : a.name.localizedCompare(b.name) == .orderedAscending
            }
            .prefix(limit)
            .map { ChaseSong(name: $0.name, slug: $0.slug, timesPlayed: $0.timesPlayed) }
    }

    /// "Songs heard X / Y" on a band page: of the band's originals (the
    /// chase list's songs: no jams, solos or covers), how many you've heard.
    /// Only from a full song list, so only the full-archive bands; nil for
    /// a band whose snapshot has only its 25 most played, or none.
    public static func heardProgress(_ snapshot: BandSnapshot, personal: BandPersonal) -> (heard: Int, total: Int)? {
        var seen = Set<String>()
        let originals = snapshot.songs.filter { song in
            guard song.isOriginal == true, isSong(song.name) else { return false }
            return seen.insert(song.slug ?? song.name).inserted
        }
        guard !originals.isEmpty else { return nil }
        return (originals.filter { personal.song(titled: $0.name) != nil }.count, originals.count)
    }

    /// The band the Shows tab chases: the public band you've seen most
    /// (by loose band key), ties to the most recent show. Nil when none of
    /// your bands has a public page.
    public static func chaseBand(_ shows: [Show]) -> PublicBand? {
        var counts: [String: (band: PublicBand, count: Int, latest: String)] = [:]
        for show in shows {
            guard let band = BandDirectory.band(forArtist: show.artist) else { continue }
            var entry = counts[band.slug] ?? (band, 0, "")
            entry.count += 1
            entry.latest = max(entry.latest, show.isoDate)
            counts[band.slug] = entry
        }
        return counts.values
            .sorted { a, b in
                if a.count != b.count { return a.count > b.count }
                if a.latest != b.latest { return a.latest > b.latest }
                return a.band.slug < b.band.slug
            }
            .first?.band
    }

    // MARK: Upcoming

    /// "Today", "Tomorrow", "In 12 days", or nil for a date that can't be read
    /// or has passed.
    public static func countdown(_ date: String, today: String) -> String? {
        guard let days = ShowDate.daysBetween(today, date), days >= 0 else { return nil }
        switch days {
        case 0: return "Today"
        case 1: return "Tomorrow"
        default: return "In \(days) days"
        }
    }
}
