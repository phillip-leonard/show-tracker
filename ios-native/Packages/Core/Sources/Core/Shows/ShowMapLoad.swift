import Foundation
import Observation

/// Waiting for the show map (4.2.14). The server places the shows in
/// `userStats.places`; a document from before the map has none, and the
/// request that fills it can fail. So one visit asks once, and gives up after
/// a while: the screen always ends in a map, an answer, or "Try again".
@MainActor @Observable public final class ShowMapLoad {
    public enum Phase: Equatable, Sendable { case map(ShowMap), noShows, offline, failed, placing }

    public private(set) var failed = false
    @ObservationIgnored private var asked = false
    @ObservationIgnored private var deadline: Task<Void, Never>?
    @ObservationIgnored private var asking: Task<Void, Never>?
    private let patience: Duration
    private let grace: Duration

    /// `patience`: how long a visit waits in all. `grace`: how long the
    /// numbers have to arrive once the server says it wrote them.
    public init(patience: Duration = .seconds(20), grace: Duration = .seconds(6)) {
        self.patience = patience
        self.grace = grace
    }

    /// What to show. A map wins whenever there is one, however late.
    public func phase(places: ShowMap?, showsLoaded: Bool, hasShows: Bool, online: Bool) -> Phase {
        if let places, places.hasShows { return .map(places) }
        if showsLoaded, !hasShows { return .noShows }
        if !online { return .offline }
        return failed ? .failed : .placing
    }

    /// The screen opened. Also when a link opened it before anything loaded.
    public func start() {
        guard deadline == nil else { return }
        deadline = Task { [weak self, patience] in
            try? await Task.sleep(for: patience)
            if !Task.isCancelled { self?.failed = true }
        }
    }

    /// The numbers are here without a map: asks for them, once per visit.
    public func ask(_ recompute: @escaping @MainActor () async throws -> Void) {
        guard !asked else { return }
        asked = true
        asking = Task { [weak self, grace] in
            do {
                try await recompute()
                try await Task.sleep(for: grace)
            } catch {}
            if !Task.isCancelled { self?.failed = true }
        }
    }

    /// "Try again", or back online: a new wait, and the next `ask` counts.
    public func retry() {
        deadline?.cancel(); deadline = nil
        asking?.cancel(); asking = nil
        failed = false
        asked = false
        start()
    }
}
