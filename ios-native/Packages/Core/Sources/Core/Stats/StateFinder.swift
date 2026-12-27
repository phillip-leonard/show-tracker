import Foundation
import Observation

/// "Find these for me" on the show map (4.2.22): asks `find-show-states` which
/// place each unclear city is, a few venues at a time. It saves nothing: the
/// screen shows what was found and saves it when you say so. The web twin is
/// `lib/findStates.js`.
@MainActor @Observable public final class StateFinder {
    public struct Answer: Decodable, Hashable, Sendable {
        /// `found`, `unclear` or `pending`.
        public var status: String
        public var option: ShowMap.Option?
        /// `setlistfm` or `ticketmaster`.
        public var source: String?
    }

    public struct Found: Hashable, Sendable, Identifiable {
        public var entry: ShowMap.Unplaced
        public var option: ShowMap.Option
        public var source: String?
        public var id: String { entry.id }

        public var sourceName: String? {
            switch source {
            case "setlistfm": "setlist.fm"
            case "ticketmaster": "Ticketmaster"
            default: nil
            }
        }
    }

    public enum Phase: Equatable, Sendable { case idle, looking(done: Int, of: Int), found, saved(Int) }

    public private(set) var phase = Phase.idle
    public private(set) var found: [Found] = []
    public private(set) var problem: String?

    /// The function's own limits: venues in a request, shows of each, and how
    /// often to ask again about one it had no time for.
    static let groups = 6, ids = 5, tries = 3

    public init() {}

    public var shows: Int { found.reduce(0) { $0 + $1.entry.ids.count } }

    /// The ones a state would settle.
    public static func findable(_ unplaced: [ShowMap.Unplaced], except answered: Set<String> = []) -> [ShowMap.Unplaced] {
        unplaced.filter { $0.reason == "ambiguous" && !$0.options.isEmpty && !$0.ids.isEmpty && !answered.contains($0.id) }
    }

    /// A failed request keeps what was found before it, and `problem` says so.
    public func look(_ entries: [ShowMap.Unplaced], ask: @MainActor ([[String]]) async throws -> [Answer]) async {
        if case .looking = phase { return }
        found = []
        problem = nil
        phase = .looking(done: 0, of: entries.count)
        var queue = entries.map { (entry: $0, tries: 0) }
        var done = 0
        while !queue.isEmpty {
            let batch = Array(queue.prefix(Self.groups))
            queue.removeFirst(batch.count)
            do {
                let answers = try await ask(batch.map { Array($0.entry.ids.prefix(Self.ids)) })
                for (index, item) in batch.enumerated() {
                    let answer = index < answers.count ? answers[index] : nil
                    if answer?.status == "pending", item.tries + 1 < Self.tries {
                        queue.append((item.entry, item.tries + 1))
                        continue
                    }
                    done += 1
                    if answer?.status == "found", let option = answer?.option {
                        found.append(Found(entry: item.entry, option: option, source: answer?.source))
                    }
                }
            } catch {
                problem = (error as? APIError)?.message ?? "We couldn't look these up. Try again."
                break
            }
            phase = .looking(done: done, of: entries.count)
        }
        phase = .found
    }

    public func close() { phase = .idle; found = []; problem = nil }

    /// Hands each one to `save` and says how many shows that was.
    public func saveAll(_ save: (Found) -> Void) {
        guard phase == .found else { return }
        found.forEach(save)
        phase = .saved(shows)
        found = []
    }
}
