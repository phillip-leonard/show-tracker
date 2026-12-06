import Foundation

/// A show's score on its band's Songfish archive (5.60.54), "El Goose fans
/// ★ 4.3/5 · 20 ratings": read by the `community-rating` function from the
/// site's show page and cached there a day. The app only shows it and links
/// to the page; your own rating is separate.
///
///   GET /.netlify/functions/community-rating?artist=&date=YYYY-MM-DD
public struct CommunityRating: Decodable, Hashable, Sendable {
    public var site: String
    public var label: String
    public var average: Double
    public var scale: Int
    public var count: Int
    public var url: String

    /// "4.3", as the site shows it.
    public var averageText: String { average.formatted(.number.precision(.fractionLength(0...1))) }
    /// "20 ratings", "1 rating".
    public var countText: String { "\(count.formatted()) rating\(count == 1 ? "" : "s")" }
    public var spoken: String { "\(label) fans rate this show \(averageText) out of \(scale), from \(countText)" }

    public static func query(for show: Show) -> [String: String]? {
        let artist = show.artist.trimmingCharacters(in: .whitespaces)
        let date = show.isoDate
        guard !artist.isEmpty, !date.isEmpty else { return nil }
        return ["artist": artist, "date": date]
    }

    struct Answer: Decodable, Sendable {
        var rating: CommunityRating?
    }
}

/// One question per band and day while the app runs; a failed request
/// (offline) is asked again next time.
@MainActor
public final class CommunityRatingCache {
    private let api: APIClient
    private var answers: [[String: String]: CommunityRating?] = [:]

    public init(api: APIClient) { self.api = api }

    public func rating(for show: Show) async -> CommunityRating? {
        guard let query = CommunityRating.query(for: show) else { return nil }
        if let known = answers[query] { return known }
        do {
            let answer = try await api.get("community-rating", query: query, auth: .none, as: CommunityRating.Answer.self)
            answers[query] = answer.rating
            return answer.rating
        } catch {
            return nil
        }
    }
}
