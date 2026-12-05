import Foundation

/// A saved Advanced search as stored in Firestore, the Swift copy of
/// `lib/savedSearchDoc.js`: `users/{uid}/savedSearches/{id(name)}`,
/// `{ name, filters, savedAt }` with savedAt in milliseconds. The web
/// writes the same documents, so the id, the cleaned shape and the order
/// are pinned by `fixtures/saved-searches/` (`SavedSearchDocTests`).
public enum SavedSearchDoc {
    public static let maxSaved = 20
    /// Longest name, in characters (Unicode scalars, as JavaScript's `[...name]`).
    public static let maxName = 80

    /// `savedSearchId`: "s_" + the name's UTF-8 bytes in hex. Saving under a
    /// name that exists replaces it, and any name is a valid document id.
    public static func id(for name: String) -> String {
        "s_" + name.utf8.map { String(format: "%02x", $0) }.joined()
    }

    /// `cleanName`: trimmed (JavaScript's `trim()`), or nil when empty or too long.
    public static func cleanName(_ name: String) -> String? {
        let trimmed = jsTrim(name)
        guard !trimmed.isEmpty, trimmed.unicodeScalars.count <= maxName else { return nil }
        return trimmed
    }

    /// `cleanFilters` on a stored map: the known filters, strings as typed,
    /// anything else "any"; minRating a whole number from 0 to 10 (text such
    /// as "7" is read as the number).
    public static func filters(from data: [String: Any]?) -> ShowSearchFilters {
        let d = data ?? [:]
        func s(_ key: String) -> String { d[key] as? String ?? "" }
        var f = ShowSearchFilters()
        f.artist = s("artist"); f.venue = s("venue"); f.city = s("city"); f.country = s("country")
        f.dateFrom = s("dateFrom"); f.dateTo = s("dateTo"); f.tourKey = s("tourKey"); f.festivalKey = s("festivalKey")
        f.notes = s("notes"); f.friendUid = s("friendUid"); f.song = s("song")
        f.minRating = rating(d["minRating"])
        return f
    }

    static func rating(_ value: Any?) -> Int {
        let number: Double?
        if let text = value as? String {
            let t = jsTrim(text)
            number = t.isEmpty ? nil : Double(t)
        } else if let n = value as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID() {
            number = n.doubleValue
        } else {
            number = nil
        }
        guard let number, number.rounded() == number, number >= 0, number <= 10 else { return 0 }
        return Int(number)
    }

    /// `savedSearchDoc`: the search to store, or nil when the name can't be saved.
    public static func make(name: String, filters: ShowSearchFilters, savedAt: Double) -> SavedSearch? {
        guard let name = cleanName(name) else { return nil }
        return SavedSearch(name: name, filters: filters, savedAt: savedAt.rounded())
    }

    /// A stored document read back; nil without a name.
    public static func read(_ data: [String: Any]) -> SavedSearch? {
        guard let name = data["name"] as? String, !name.isEmpty else { return nil }
        let savedAt = (data["savedAt"] as? NSNumber)?.doubleValue ?? 0
        return SavedSearch(name: name, filters: filters(from: data["filters"] as? [String: Any]), savedAt: savedAt)
    }

    /// What's written: every filter, savedAt as whole milliseconds.
    public static func data(_ search: SavedSearch) -> [String: Any] {
        let f = search.filters
        return [
            "name": search.name,
            "filters": [
                "artist": f.artist, "venue": f.venue, "city": f.city, "country": f.country,
                "dateFrom": f.dateFrom, "dateTo": f.dateTo, "tourKey": f.tourKey, "festivalKey": f.festivalKey,
                "minRating": f.minRating, "notes": f.notes, "friendUid": f.friendUid, "song": f.song,
            ] as [String: Any],
            "savedAt": Int64(search.savedAt.rounded()),
        ]
    }

    /// `sortSaved`: newest first; the same moment by name, as JavaScript sorts strings.
    public static func sorted(_ list: [SavedSearch]) -> [SavedSearch] {
        list.sorted { a, b in
            if a.savedAt != b.savedAt { return a.savedAt > b.savedAt }
            return ShowSearch.jsLess(a.name, b.name)
        }
    }

    /// `overflowIds`: the ids past the newest 20, to delete after a save.
    public static func overflowIds(_ list: [SavedSearch]) -> [String] {
        sorted(list).dropFirst(maxSaved).map { id(for: $0.name) }
    }

    /// JavaScript's `trim()`: whitespace and line terminators at both ends.
    static func jsTrim(_ text: String) -> String {
        let scalars = text.unicodeScalars
        func isSpace(_ u: Unicode.Scalar) -> Bool {
            // Unicode's White_Space less U+0085, which JavaScript doesn't trim, plus the BOM, which it does.
            (u.properties.isWhitespace && u != "\u{85}") || u == "\u{FEFF}"
        }
        guard let start = scalars.firstIndex(where: { !isSpace($0) }),
              let end = scalars.lastIndex(where: { !isSpace($0) }) else { return "" }
        return String(scalars[start...end])
    }
}
