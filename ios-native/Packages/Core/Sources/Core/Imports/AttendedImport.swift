import Foundation
import Observation

// A setlist.fm account's attended shows, on their way into My Shows (the
// web's components/SetlistfmImport.jsx). `setlistfm-attended` reads one page
// of the list per call and compares the rows with the person's shows; what
// they tick is saved by `normalize-show` as `setlistfm-attended` inputs.
// Nothing is saved before the review, stopping keeps what is saved, and
// running it again adds only what is missing. setlist.fm's terms don't let
// us keep its setlists, so the shows come in without songs
// (docs/setlistfm-compliance.md).

/// One show on the list, as the server reads it (lib/attendedImport.js attendedRow).
public struct AttendedRow: Codable, Hashable, Sendable, Identifiable {
    public var setlistfmId: String
    public var url: String?
    /// ISO day.
    public var date: String
    public var artist: String
    public var artistMbid: String?
    public var venue: String?
    public var city: String?
    public var state: String?
    public var country: String?
    public var tour: String?
    public var id: String { setlistfmId }

    public init(setlistfmId: String, url: String? = nil, date: String, artist: String, artistMbid: String? = nil,
                venue: String? = nil, city: String? = nil, state: String? = nil, country: String? = nil, tour: String? = nil) {
        self.setlistfmId = setlistfmId; self.url = url; self.date = date; self.artist = artist; self.artistMbid = artistMbid
        self.venue = venue; self.city = city; self.state = state; self.country = country; self.tour = tour
    }

    /// What `normalize-show` is sent. `confirmPossible`: they saw the row
    /// beside the show it resembles, and ticked it (attendedInput).
    public func input(showId: String = ShowID.mint()) -> ShowInput {
        var row: [String: JSONValue] = ["setlistfmId": .string(setlistfmId), "date": .string(date), "artist": .string(artist)]
        for (key, value) in [("url", url), ("artistMbid", artistMbid), ("venue", venue), ("city", city), ("country", country), ("tour", tour)] {
            if let value { row[key] = .string(value) }
        }
        return ShowInput(.setlistfmAttended(row: .object(row)), showId: showId, confirmPossible: true)
    }
}

/// `{ action: 'page' }`'s answer.
public struct AttendedPage: Decodable, Equatable, Sendable {
    public var pages: Int
    public var total: Int
    /// What setlist.fm's page held, for the progress line.
    public var count: Int
    /// Entries with no band or date, which can't be added.
    public var unreadable: Int
    public var rows: [AttendedRow]

    public init(pages: Int, total: Int, count: Int, unreadable: Int = 0, rows: [AttendedRow]) {
        self.pages = pages; self.total = total; self.count = count; self.unreadable = unreadable; self.rows = rows
    }
}

/// `{ action: 'review' }`'s answer for one row.
public struct AttendedReview: Decodable, Hashable, Sendable {
    public enum Status: String, Decodable, Sendable {
        /// Can be added.
        case new
        /// The same band and day at a venue spelled differently is in My Shows: the person decides.
        case possible
        /// Already in My Shows.
        case logged
        /// Another row's band, venue and day (an early and a late show): one is kept.
        case `repeat`
        /// Dated after today.
        case future
    }
    public struct Existing: Decodable, Hashable, Sendable {
        public var venue: String?
        public init(venue: String?) { self.venue = venue }
    }
    public var status: Status
    /// Saving it asks the band's own archive for a setlist, which takes longer.
    public var lookup: Bool
    public var existing: Existing?

    public init(status: Status, lookup: Bool = false, existing: Existing? = nil) {
        self.status = status; self.lookup = lookup; self.existing = existing
    }
}

/// A row and what the review said of it.
public struct AttendedShow: Hashable, Sendable, Identifiable {
    public var row: AttendedRow
    public var review: AttendedReview
    public var id: String { row.id }
    public var canAdd: Bool { review.status == .new || review.status == .possible }

    public init(row: AttendedRow, review: AttendedReview) { self.row = row; self.review = review }
}

enum AttendedRequest: Encodable, Sendable {
    case page(username: String, page: Int)
    case review(rows: [AttendedRow], today: String)

    static let function = "setlistfm-attended"
    enum Keys: String, CodingKey { case action, username, page, rows, today }

    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: Keys.self)
        switch self {
        case .page(let username, let page):
            try c.encode("page", forKey: .action); try c.encode(username, forKey: .username); try c.encode(page, forKey: .page)
        case .review(let rows, let today):
            try c.encode("review", forKey: .action); try c.encode(rows, forKey: .rows); try c.encode(today, forKey: .today)
        }
    }
}

/// What saving one batch came to (`ShowsStore.commitAttended`).
public enum AttendedCommit: Equatable, Sendable {
    /// One answer per input, in order.
    case answered([ImportCommit])
    /// Offline, or the server busy: ask again with the same ids.
    case unreachable
    /// The daily limit on adding shows.
    case limit
    /// Refused as a whole (signed out).
    case refused(String)
}

/// The calls the import makes. Accounts only (the function refuses guests).
public struct AttendedSource: Sendable {
    var page: @Sendable (_ username: String, _ page: Int) async throws(APIError) -> AttendedPage
    var review: @Sendable (_ rows: [AttendedRow], _ today: String) async throws(APIError) -> [AttendedReview]

    struct ReviewAnswer: Decodable { let reviews: [AttendedReview] }

    public init(api: APIClient) {
        page = { (username, page) async throws(APIError) -> AttendedPage in
            try await api.post(AttendedRequest.function, AttendedRequest.page(username: username, page: page), auth: .required, as: AttendedPage.self)
        }
        review = { (rows, today) async throws(APIError) -> [AttendedReview] in
            try await api.post(AttendedRequest.function, AttendedRequest.review(rows: rows, today: today), auth: .required, as: ReviewAnswer.self).reviews
        }
    }

    init(page: @escaping @Sendable (String, Int) async throws(APIError) -> AttendedPage,
         review: @escaping @Sendable ([AttendedRow], String) async throws(APIError) -> [AttendedReview]) {
        self.page = page; self.review = review
    }
}

/// The rules around the list that need no network.
public enum AttendedImport {
    /// `normalize-show` has 10 seconds and takes 25 inputs. A row that asks
    /// a band's archive takes about a second, so five fill a request
    /// (lib/attendedImport.js attendedBatches).
    static func batches(_ shows: [AttendedShow]) -> [[AttendedShow]] {
        var out: [[AttendedShow]] = []
        var batch: [AttendedShow] = []
        var weight = 0
        for show in shows {
            let w = show.review.lookup ? 5 : 1
            if !batch.isEmpty, weight + w > NormalizeShowRequest.maxInputs { out.append(batch); batch = []; weight = 0 }
            batch.append(show)
            weight += w
        }
        if !batch.isEmpty { out.append(batch) }
        return out
    }

    public struct Year: Equatable, Sendable, Identifiable {
        public var year: String
        public var shows: [AttendedShow]
        public var id: String { year }
        public var addable: [AttendedShow] { shows.filter(\.canAdd) }
    }

    /// Newest year first, newest show first within it.
    static func byYear(_ shows: [AttendedShow]) -> [Year] {
        var years: [Year] = []
        let sorted = shows.enumerated().sorted { $0.element.row.date == $1.element.row.date ? $0.offset < $1.offset : $0.element.row.date > $1.element.row.date }
        for (_, show) in sorted {
            let year = ShowDate.year(show.row.date)
            if years.last?.year == year { years[years.count - 1].shows.append(show) } else { years.append(Year(year: year, shows: [show])) }
        }
        return years
    }

    /// Each setlist once: a list that grew between pages repeats one.
    static func unique(_ rows: [AttendedRow]) -> [AttendedRow] {
        var seen = Set<String>()
        return rows.filter { seen.insert($0.setlistfmId).inserted }
    }
}

/// One import, from the username to the result.
@MainActor
@Observable
public final class AttendedImportSession {
    public enum Step: Equatable, Sendable { case start, confirm, reading, review, importing, done }
    /// Why the list is short, when it is.
    public enum Gap: Equatable, Sendable { case none, dailyLimit, pagesFailed }
    public enum Stopped: Equatable, Sendable { case no, cancelled, limit, offline, refused(String) }

    public struct Account: Equatable, Sendable {
        public var username: String
        public var total: Int
        /// The latest shows they've been to, to recognise the account by.
        public var latest: [AttendedRow]
    }

    public struct Outcome: Equatable, Sendable {
        public var added = 0
        public var already = 0
        public var failed: [AttendedRow] = []
        public var left = 0
        public var stopped: Stopped = .no
        public init() {}
    }

    public private(set) var step: Step = .start
    public var username = ""
    public private(set) var looking = false
    public private(set) var problem: String?
    public private(set) var account: Account?
    public private(set) var progress: (done: Int, total: Int) = (0, 0)
    public private(set) var years: [AttendedImport.Year] = []
    /// Dated after today, and left out.
    public private(set) var future = 0
    public private(set) var unreadable = 0
    public private(set) var missed = 0
    public private(set) var gap: Gap = .none
    public private(set) var picked: Set<String> = []
    public private(set) var outcome = Outcome()

    private let source: AttendedSource?
    private let today: () -> String
    private let sleep: @Sendable (Duration) async -> Void
    /// The reading or saving under way. Cancel, leaving or a new one moves it on.
    private var run = 0

    public init(source: AttendedSource?, today: @escaping () -> String = { ShowDate.today() },
                sleep: @escaping @Sendable (Duration) async -> Void = { try? await Task.sleep(for: $0) }) {
        self.source = source; self.today = today; self.sleep = sleep
    }

    static let offline = "Couldn\u{2019}t reach MySetlists. Check your connection and try again."
    static let busy = "setlist.fm is busy right now. Wait a minute and try again."
    static let unavailable = "setlist.fm isn\u{2019}t answering right now. Try again in a few minutes."

    static func message(for error: APIError) -> String {
        switch error {
        case .offline: offline
        case .signInRequired: "Your session has expired. Sign out and back in, then try again."
        case .accountRequired: "Create a free account to bring over your setlist.fm shows."
        case .rateLimited(_, _) where isFinal(error): "That\u{2019}s as much of setlist.fm as one account can read in a day. Run this again tomorrow."
        case .rateLimited: busy
        case .server(404, _, _): "setlist.fm has no user with that name. Check the spelling: it\u{2019}s the name in your profile\u{2019}s address."
        case .server, .forbidden, .invalidResponse: unavailable
        }
    }

    /// Our own daily limit (`error: 'daily_limit'`): waiting won't help today.
    static func isFinal(_ error: APIError) -> Bool {
        if case .rateLimited("daily_limit", _) = error { return true }
        return false
    }

    // MARK: Whose list

    public func find() async {
        var name = username.trimmingCharacters(in: .whitespacesAndNewlines)
        if name.hasPrefix("@") { name.removeFirst() }
        guard !name.isEmpty else { problem = "Type your setlist.fm username."; return }
        guard let source else { problem = Self.offline; return }
        guard !looking else { return }
        looking = true
        problem = nil
        let mine = run
        defer { looking = false }
        do throws(APIError) {
            let first = try await source.page(name, 1)
            guard run == mine else { return }
            guard first.total > 0 else {
                problem = "\(name) has no attended shows on setlist.fm. Shows you mark \u{201C}I was there\u{201D} on setlist.fm will appear here."
                return
            }
            let day = today()
            let past = first.rows.filter { $0.date <= day }
            account = Account(username: name, total: first.total, latest: Array((past.isEmpty ? first.rows : past).prefix(3)))
            step = .confirm
        } catch {
            if run == mine, !error.isCancellation { problem = Self.message(for: error) }
        }
    }

    // MARK: The whole list

    /// heardImportPaging.js's pace and patience: a page every 500 ms, one
    /// that fails asked for twice more, a 429 waited out up to five times.
    static let spacing = Duration.milliseconds(500)
    static let retries = 2
    static let rateWaits = 5

    private enum PageAnswer { case page(AttendedPage), failed(APIError), final, cancelled }

    private func readPage(_ page: Int, of name: String, from source: AttendedSource, run mine: Int) async -> PageAnswer {
        var failures = 0
        var waits = 0
        while true {
            guard run == mine else { return .cancelled }
            do throws(APIError) {
                let answer = try await source.page(name, page)
                return run == mine ? .page(answer) : .cancelled
            } catch {
                guard run == mine else { return .cancelled }
                if Self.isFinal(error) { return .final }
                if case .server(404, _, _) = error { return .failed(error) }
                if case .rateLimited(_, let after) = error, waits < Self.rateWaits {
                    waits += 1
                    await sleep(.seconds(min(after.flatMap { $0 > 0 ? $0 : nil } ?? pow(2, Double(waits)), 10)))
                } else if failures < Self.retries {
                    failures += 1
                    await sleep(.seconds(failures))
                } else {
                    return .failed(error)
                }
            }
        }
    }

    public func readAll() async {
        guard let source, let account else { return }
        run += 1
        let mine = run
        problem = nil
        progress = (0, account.total)
        step = .reading
        var rows: [AttendedRow] = []
        var checked = 0, unread = 0, total = account.total, pages = 1, page = 1
        var limited = false
        reading: while page <= pages {
            if page > 1 { await sleep(Self.spacing) }
            switch await readPage(page, of: account.username, from: source, run: mine) {
            case .cancelled: return
            case .final: limited = true; break reading
            case .failed(let error):
                if page == 1 { startOver(Self.message(for: error)); return }
            case .page(let answer):
                if page == 1 { total = answer.total; pages = answer.pages }
                rows += answer.rows
                checked += answer.count
                unread += answer.unreadable
                progress = (min(checked, total), total)
            }
            page += 1
        }
        if checked == 0 { startOver(Self.message(for: .rateLimited(message: "daily_limit", retryAfter: nil))); return }

        let unique = AttendedImport.unique(rows)
        let reviews: [AttendedReview]
        do throws(APIError) {
            reviews = try await source.review(unique, today())
        } catch {
            if run == mine { startOver(Self.message(for: error)) }
            return
        }
        guard run == mine else { return }
        guard reviews.count == unique.count else { startOver(Self.unavailable); return }
        let all = zip(unique, reviews).map { AttendedShow(row: $0, review: $1) }
        let shown = all.filter { $0.review.status != .future }
        years = AttendedImport.byYear(shown)
        future = all.count - shown.count
        unreadable = unread
        missed = max(0, total - checked)
        gap = limited ? .dailyLimit : missed > 0 ? .pagesFailed : .none
        picked = Set(shown.filter { $0.review.status == .new }.map(\.id))
        step = .review
    }

    // MARK: Review

    public var alreadyLogged: Int { years.reduce(0) { $0 + $1.shows.count { $0.review.status == .logged } } }
    public var canAddAny: Bool { years.contains { $0.shows.contains(where: \.canAdd) } }

    public func setPicked(_ shows: [AttendedShow], _ on: Bool) {
        let ids = shows.filter(\.canAdd).map(\.id)
        if on { picked.formUnion(ids) } else { picked.subtract(ids) }
    }

    // MARK: Import

    public func importPicked(into store: ShowsStore) async {
        await importPicked { await store.commitAttended($0) }
    }

    /// A batch at a time; one that can't be sent is asked again twice under
    /// the same show ids, so a lost answer never makes a copy. When the
    /// server still can't be reached it stops there: what is saved stays,
    /// and importing again adds the rest.
    func importPicked(commit: ([ShowInput]) async -> AttendedCommit) async {
        let chosen = years.flatMap(\.shows).filter { $0.canAdd && picked.contains($0.id) }
        guard !chosen.isEmpty, step == .review else { return }
        run += 1
        let mine = run
        var out = Outcome()
        out.left = chosen.count
        progress = (0, chosen.count)
        step = .importing
        saving: for batch in AttendedImport.batches(chosen) {
            if run != mine { out.stopped = .cancelled; break }
            let inputs = batch.map { $0.row.input() }
            var attempt = 0
            var answer = await commit(inputs)
            while answer == .unreachable, attempt < 2 {
                await sleep(.milliseconds(1500 * (attempt + 1)))
                attempt += 1
                answer = await commit(inputs)
            }
            switch answer {
            case .unreachable: out.stopped = .offline; break saving
            case .limit: out.stopped = .limit; break saving
            case .refused(let why): out.stopped = .refused(why); break saving
            case .answered(let results):
                for (show, result) in zip(batch, results) {
                    switch result {
                    case .added: out.added += 1
                    case .alreadyThere, .skippedPossible: out.already += 1
                    case .queued, .refused: out.failed.append(show.row)
                    }
                }
                out.left -= batch.count
                progress.done = chosen.count - out.left
            }
        }
        outcome = out
        step = .done
    }

    /// Cancel the reading, or leave: nothing was saved.
    public func startOver(_ message: String? = nil) {
        run += 1
        step = .start
        problem = message
        account = nil
        years = []
        picked = []
        outcome = Outcome()
    }

    /// Stop the import after the batch under way; what is saved stays.
    public func stopImporting() { run += 1 }
}
