import Foundation

/// The one search on every list (native 4.0.78, "Filters and search should
/// be consistent on all screens"): Shows, Songs, a band's songs and
/// Advanced search all use this prompt and this match, trimmed and ignoring
/// case and accents, on the band, the song, the venue and the city.
public enum ListSearch {
    public static let prompt = "Bands, songs, venues, cities"
    /// The Shows tab's Past list (4.0.101): it narrows your own shows, so
    /// the prompt says that rather than listing fields.
    public static let pastPrompt = "Filter your shows"
    /// The Shows tab's Upcoming list.
    public static let upcomingPrompt = "Filter upcoming shows"

    /// The text to search for, or nil when there's nothing but spaces.
    public static func term(_ text: String) -> String? {
        let t = text.trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }

    /// Case- and accent-insensitive "contains".
    public static func contains(_ haystack: String?, _ needle: String) -> Bool {
        guard let haystack, !haystack.isEmpty else { return false }
        return haystack.range(of: needle, options: [.caseInsensitive, .diacriticInsensitive]) != nil
    }

    /// Any of the fields contains the text; everything matches no text.
    public static func matches(_ text: String, in fields: [String?]) -> Bool {
        guard let t = term(text) else { return true }
        return fields.contains { contains($0, t) }
    }
}
