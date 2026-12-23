import Foundation
import Synchronization
import Testing
@testable import Core

/// The setlist.fm account import: the shared fixture
/// (fixtures/attended-import, which the web's normalizeShow.test.js runs
/// too), the request bodies, and a made-up 231-show account through
/// paging, retries, cancel, the daily limit, saving and a second run.
@MainActor
@Suite struct AttendedImportTests {
    /// A made-up account and the shows already saved from it.
    final class World: Sendable {
        struct State {
            var rows: [AttendedRow]
            var logged: Set<String> = []
            var errors: [Int: [APIError]] = [:]
            var asked: [Int] = []
            var slept: [Duration] = []
        }
        let state: Mutex<State>
        init(_ rows: [AttendedRow]) { state = Mutex(State(rows: rows)) }

        var source: AttendedSource {
            AttendedSource(page: { (_, page) async throws(APIError) -> AttendedPage in
                let result: Result<AttendedPage, APIError> = self.state.withLock { s in
                    s.asked.append(page)
                    if var queue = s.errors[page], !queue.isEmpty {
                        let e = queue.removeFirst(); s.errors[page] = queue
                        return .failure(e)
                    }
                    let slice = Array(s.rows.dropFirst((page - 1) * 20).prefix(20))
                    return .success(AttendedPage(pages: max(1, (s.rows.count + 19) / 20), total: s.rows.count, count: slice.count, rows: slice))
                }
                return try result.get()
            }, review: { (rows, today) async throws(APIError) -> [AttendedReview] in
                self.state.withLock { s in
                    rows.map { row in
                        if row.date > today { return AttendedReview(status: .future) }
                        if s.logged.contains(row.id) { return AttendedReview(status: .logged) }
                        if row.id == "maybe" { return AttendedReview(status: .possible, existing: .init(venue: "The Other Hall")) }
                        return AttendedReview(status: .new, lookup: row.artist == "Goose")
                    }
                }
            })
        }

        @MainActor func session() -> AttendedImportSession {
            let s = AttendedImportSession(source: source, today: { "2026-12-22" }, sleep: { d in self.state.withLock { $0.slept.append(d) } })
            s.username = " @alice_fm "
            return s
        }

        /// normalize-show, saving what it's sent.
        func commit(_ inputs: [ShowInput]) -> AttendedCommit {
            .answered(inputs.map { input in
                guard case .setlistfmAttended(.object(let row)) = input.kind, case .string(let id)? = row["setlistfmId"] else { return .refused("bad") }
                return state.withLock { $0.logged.insert(id).inserted } ? .added : .alreadyThere
            })
        }
    }

    /// 231 nights: one still to come, one that may be a duplicate.
    static func account() -> World {
        var rows: [AttendedRow] = []
        for i in 0..<229 {
            let year = 2010 + i / 20, month = 1 + i % 12, day = 1 + i % 28
            let date = String(format: "%04d-%02d-%02d", year, month, day)
            let artist = i % 10 == 0 ? "Goose" : "Band \(i % 7)"
            rows.append(AttendedRow(setlistfmId: "p\(i)", date: date, artist: artist, venue: "The Hall"))
        }
        rows.insert(AttendedRow(setlistfmId: "next", date: "2027-06-01", artist: "Goose"), at: 0)
        rows.append(AttendedRow(setlistfmId: "maybe", date: "2019-05-05", artist: "Wilco"))
        return World(rows)
    }

    func reviewed(_ world: World) async -> AttendedImportSession {
        let s = world.session()
        await s.find()
        await s.readAll()
        return s
    }

    // MARK: The contract

    @Test func theSharedFixtureRoundTrips() throws {
        let files = try FixtureLoader.files(in: "attended-import")
        #expect(files.count == 1)
        let fixture = try FixtureLoader.json(files[0])
        let input = try #require(fixture["input"] as? [String: Any])
        let decoded = try JSONDecoder().decode(ShowInput.self, from: JSONSerialization.data(withJSONObject: input))
        #expect(JSONCompare.difference(try JSONSerialization.jsonObject(with: JSONEncoder().encode(decoded)), input) == nil)

        // The same input, built from a row.
        let row = try JSONDecoder().decode(AttendedRow.self, from: JSONSerialization.data(withJSONObject: input["row"] as Any))
        let built = try JSONSerialization.jsonObject(with: JSONEncoder().encode(row.input(showId: "1763121600000")))
        #expect(JSONCompare.difference(built, input) == nil)

        let doc = try #require((fixture["expected"] as? [String: Any])?["show"] as? [String: Any])
        let show = try JSONDecoder().decode(Show.self, from: JSONSerialization.data(withJSONObject: doc))
        let model = JSONCompare.normalized(ShowProjection.json(show), keepEmpty: ShowProjection.keepEmpty)
        #expect(JSONCompare.difference(model, JSONCompare.normalized(doc, keepEmpty: ShowProjection.keepEmpty)) == nil)
        #expect(show.setlistWithheld && ShowList.setlistStatus(show) == .onSetlistfm)
    }

    @Test func songsTypedInAreAnOrdinarySetlist() throws {
        let json = #"{"artist":"Phish","date":"2024-07-20","setlistOmitted":"setlistfm-attended","setlist":[{"id":"1","name":"Tweezer"}]}"#
        let show = try JSONDecoder().decode(Show.self, from: Data(json.utf8))
        #expect(!show.setlistWithheld && ShowList.setlistStatus(show) == .songs(1))
    }

    @Test func requestBodies() throws {
        func body(_ r: AttendedRequest) throws -> NSDictionary { try JSONSerialization.jsonObject(with: JSONEncoder().encode(r)) as! NSDictionary }
        #expect(try body(.page(username: "a", page: 3)) == ["action": "page", "username": "a", "page": 3])
        #expect(try body(.review(rows: [.init(setlistfmId: "x", date: "2020-01-01", artist: "B")], today: "2026-12-22"))
            == ["action": "review", "today": "2026-12-22", "rows": [["setlistfmId": "x", "date": "2020-01-01", "artist": "B"]]])
    }

    @Test func theServersRefusalsRead() {
        func error(_ status: Int, _ json: String) -> APIError { .from(status: status, body: Data(json.utf8), headers: [:]) }
        #expect(error(429, #"{"ok":false,"error":"busy","message":"x","retryAfter":7}"#) == .rateLimited(message: "busy", retryAfter: 7))
        let limit = error(429, #"{"ok":false,"error":"daily_limit","message":"x","final":true}"#)
        #expect(AttendedImportSession.isFinal(limit))
        #expect(AttendedImportSession.message(for: limit).contains("tomorrow"))
        #expect(AttendedImportSession.message(for: error(404, #"{"ok":false,"error":"not_found"}"#)).contains("no user with that name"))
        #expect(AttendedImportSession.message(for: error(502, #"{"ok":false,"error":"unavailable"}"#)).contains("isn\u{2019}t answering"))
        #expect(AttendedImportSession.message(for: error(403, #"{"error":"x","code":"account_required"}"#)).contains("free account"))
    }

    // MARK: The flow

    @Test func aWholeAccountThenASecondRunAddsNothing() async {
        let world = Self.account()
        let s = await reviewed(world)
        #expect(s.account?.username == "alice_fm")
        #expect(s.account?.total == 231)
        #expect(s.account?.latest.contains { $0.id == "next" } == false, "a show still to come says nothing about who this is")
        #expect(s.step == .review && s.future == 1 && s.missed == 0 && s.gap == .none)
        #expect(s.picked.count == 229 && !s.picked.contains("maybe"), "everything ticked but the possible duplicate")
        #expect(s.years.map(\.year) == s.years.map(\.year).sorted(by: >))
        await s.importPicked { world.commit($0) }
        #expect(s.outcome.added == 229 && s.outcome.left == 0 && s.outcome.stopped == .no)
        #expect(229 == 231 - s.future - 1, "setlist.fm's total minus the listed skips")

        let again = await reviewed(world)
        #expect(again.picked.isEmpty && again.alreadyLogged == 229)
        await again.importPicked { world.commit($0) }
        #expect(again.step == .review, "nothing ticked, nothing sent")
    }

    @Test func nobodyAndAnEmptyListSaySo() async {
        let world = Self.account()
        world.state.withLock { $0.errors[1] = [.server(status: 404, message: "not_found", code: nil)] }
        let s = world.session()
        await s.find()
        #expect(s.step == .start && s.problem?.contains("no user with that name") == true)
        let empty = World([]).session()
        await empty.find()
        #expect(empty.step == .start && empty.problem?.contains("no attended shows") == true)
        let blank = world.session()
        blank.username = "  "
        await blank.find()
        #expect(blank.problem == "Type your setlist.fm username.")
    }

    @Test func aFailedPageIsRetriedThenSkippedAndCounted() async {
        let world = Self.account()
        let down = APIError.server(status: 502, message: "unavailable", code: nil)
        world.state.withLock { $0.errors = [2: [down, down], 4: [down, down, down]] }
        let s = await reviewed(world)
        #expect(s.step == .review && s.missed == 20 && s.gap == .pagesFailed)
        #expect(world.state.withLock { $0.asked.filter { $0 == 2 }.count } == 3)
        #expect(world.state.withLock { $0.asked.filter { $0 == 4 }.count } == 3)
    }

    @Test func aBusyServerIsWaitedOut() async {
        let world = Self.account()
        world.state.withLock { $0.errors = [3: [.rateLimited(message: "busy", retryAfter: 7), .rateLimited(message: "busy", retryAfter: 600)]] }
        let s = await reviewed(world)
        #expect(s.missed == 0)
        let slept = world.state.withLock { $0.slept }
        #expect(slept.contains(.seconds(7)) && slept.contains(.seconds(10)) && !slept.contains(.seconds(600)))
        #expect(slept.filter { $0 == AttendedImportSession.spacing }.count == 11, "two pages a second at most")
    }

    @Test func ourDailyLimitStopsWithWhatWasRead() async {
        let world = Self.account()
        world.state.withLock { $0.errors = [6: [.rateLimited(message: "daily_limit", retryAfter: nil)]] }
        let s = await reviewed(world)
        #expect(s.step == .review && s.gap == .dailyLimit && s.missed == 131)
        #expect(world.state.withLock { $0.asked.max() } == 6)
    }

    @Test func cancelWhileReadingSavesNothing() async {
        let world = Self.account()
        let s = AttendedImportSession(source: world.source, today: { "2026-12-22" }, sleep: { _ in await Task.yield() })
        s.username = "alice_fm"
        await s.find()
        let reading = Task { await s.readAll() }
        while s.progress.done < 40 { await Task.yield() }
        s.startOver()
        await reading.value
        #expect(s.step == .start && s.years.isEmpty && s.problem == nil)
        #expect(world.state.withLock { $0.asked.count } < 13)
    }

    @Test func stoppingKeepsWhatIsSavedAndTheNextRunFinishes() async {
        let world = Self.account()
        let s = await reviewed(world)
        var batches = 0
        await s.importPicked { inputs in
            batches += 1
            if batches == 2 { s.stopImporting() }
            return world.commit(inputs)
        }
        #expect(s.outcome.stopped == .cancelled && s.outcome.added > 0 && s.outcome.left > 0)
        let first = s.outcome.added
        let again = await reviewed(world)
        await again.importPicked { world.commit($0) }
        #expect(first + again.outcome.added == 229)
    }

    @Test func aLostConnectionIsRetriedUnderTheSameIdsThenStops() async {
        let world = Self.account()
        let s = await reviewed(world)
        var sent: [[String?]] = []
        await s.importPicked { inputs in sent.append(inputs.map(\.showId)); return .unreachable }
        #expect(sent.count == 3 && Set(sent).count == 1)
        #expect(s.outcome.stopped == .offline && s.outcome.left == 229)
        let limited = await reviewed(world)
        await limited.importPicked { _ in .limit }
        #expect(limited.outcome.stopped == .limit && limited.outcome.added == 0)
    }

    @Test func batchesLeaveRoomForArchiveLookups() {
        func show(_ i: Int, _ lookup: Bool) -> AttendedShow {
            .init(row: .init(setlistfmId: "\(i)", date: "2020-01-01", artist: "A"), review: .init(status: .new, lookup: lookup))
        }
        #expect(AttendedImport.batches((0..<60).map { show($0, false) }).map(\.count) == [25, 25, 10])
        #expect(AttendedImport.batches((0..<12).map { show($0, true) }).map(\.count) == [5, 5, 2])
    }

    @Test func aRowEnteredTwiceIsOne() {
        let row = AttendedRow(setlistfmId: "a", date: "2020-01-01", artist: "A")
        #expect(AttendedImport.unique([row, row]).count == 1)
    }
}
