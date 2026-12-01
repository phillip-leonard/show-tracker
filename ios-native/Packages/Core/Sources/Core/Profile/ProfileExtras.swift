import Foundation

// Profile extras (Stage 6, 6-11; the web's Profile page): your notes, the
// public profile preview and the guest rescue banner's rule. Achievements
// were removed on 2026-11-30 (DECISIONS.md).

/// A note you wrote: on a show (its `comment`) or on a song in its setlist
/// (ProfileView.js "My Comments").
public struct MyNote: Hashable, Sendable, Identifiable {
    public let showId: String
    public let artist: String
    public let venue: String
    public let date: String
    /// `nil` for the show's own note.
    public let songName: String?
    public let text: String
    public var id: String { "\(showId)|\(songName ?? "")|\(text.hashValue)" }
}

public enum MyNotes {
    /// Every note, newest show first; within a show, its own note first,
    /// then songs in setlist order.
    public static func list(_ shows: [Show]) -> [MyNote] {
        let ordered = shows.sorted { ShowDate.areInIncreasingOrder($1.date, $0.date) }
        var out: [MyNote] = []
        for show in ordered {
            func note(_ text: String?, song: String?) {
                let trimmed = (text ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
                guard !trimmed.isEmpty else { return }
                out.append(MyNote(showId: show.id, artist: show.artist, venue: show.venue, date: show.date, songName: song, text: trimmed))
            }
            note(show.comment, song: nil)
            for song in show.setlist { note(song.comment, song: song.name) }
        }
        return out
    }
}

/// What strangers would see at mysetlists.net/u/<handle> (ProfileView.js's
/// preview): the counts and the five most recent shows; never notes, photos,
/// wishlists or friends. The counts are the server's.
public struct PublicProfilePreview: Hashable, Sendable {
    public let shows: Int
    public let bands: Int
    public let venues: Int
    public let years: Int
    public let recent: [Show]

    public init(stats: UserStats?, shows: [Show]) {
        self.shows = stats?.showCount ?? shows.count
        bands = stats?.bandCount ?? Set(shows.map { StatsKeys.bandKey($0.artist) }).count
        venues = stats?.venueCount ?? 0
        years = stats?.yearsActive ?? Set(shows.map { ShowDate.year($0.date) }.filter { !$0.isEmpty }).count
        recent = Array(ShowList.pastOrder(shows).prefix(5))
    }
}

/// The "keep your shows" banner (GuestRescueBanner.jsx, `shouldShowRescue`):
/// for a guest with a show, unless dismissed in the last seven days.
public enum GuestRescue {
    public static let snooze: TimeInterval = 7 * 24 * 60 * 60
    public static let dismissedKey = "guestRescueDismissedAt"

    public static func shows(isGuest: Bool, showCount: Int, dismissedAt: Date?, now: Date = Date()) -> Bool {
        guard isGuest, showCount > 0 else { return false }
        guard let dismissedAt else { return true }
        return now.timeIntervalSince(dismissedAt) >= snooze
    }
}
