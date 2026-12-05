import FirebaseFirestore
import Foundation
import Observation

/// Saved Advanced searches, shared with the web (lib/savedSearches.js):
/// `users/{uid}/savedSearches/{SavedSearchDoc.id(name)}`, `{ name, filters,
/// savedAt }`, 20 at most. Saving under a name that exists replaces it.
/// Owner-only, guests included (their own data). A listener keeps the list,
/// so this device's writes show at once and another device's arrive.
///
/// The first answer from the server also copies the list this device kept
/// in UserDefaults before 4.0.63 (`SavedSearches.legacySaved`), once: each
/// search the account doesn't have by name, with its own savedAt; then the
/// overflow past 20 goes and the local list is removed.
@MainActor
@Observable
public final class SavedSearchesStore {
    public private(set) var saved: [SavedSearch] = []
    /// The last write failed.
    public var problem: String?

    private var uid: String?
    private var listener: ListenerRegistration?
    private var migrating = false
    private let defaults: UserDefaults

    public init(defaults: UserDefaults = .standard) {
        self.defaults = defaults
    }

    public func start(uid: String) {
        guard self.uid != uid else { return }
        stop()
        self.uid = uid
        Task { [weak self] in
            let db = await Database.ready()
            guard let self, self.uid == uid else { return }
            self.listener = Self.collection(db, uid).addSnapshotListener(includeMetadataChanges: true) { [weak self] snap, _ in
                guard let snap else { return }
                let list = SavedSearchDoc.sorted(snap.documents.compactMap { SavedSearchDoc.read($0.data()) })
                let fromServer = !snap.metadata.isFromCache
                Task { @MainActor [weak self] in
                    guard let self, self.uid == uid else { return }
                    self.saved = list
                    if fromServer { await self.copyLegacy(uid: uid, remote: list) }
                }
            }
        }
    }

    public func stop() {
        listener?.remove()
        listener = nil
        uid = nil
        saved = []
        problem = nil
        migrating = false
    }

    /// Saves (or replaces) a search by name, then removes any past the
    /// newest 20. False when the name can't be saved (empty, or over 80
    /// characters). The list shows it at once; a refused write sets `problem`.
    @discardableResult
    public func save(name: String, filters: ShowSearchFilters, now: Date = Date()) -> Bool {
        guard let uid, let search = SavedSearchDoc.make(name: name, filters: filters, savedAt: now.timeIntervalSince1970 * 1000) else {
            return false
        }
        problem = nil
        let overflow = SavedSearchDoc.overflowIds([search] + saved.filter { $0.name != search.name })
        Task { [weak self] in
            let db = await Database.ready()
            let col = Self.collection(db, uid)
            do {
                try await col.document(SavedSearchDoc.id(for: search.name)).setData(SavedSearchDoc.data(search))
                for id in overflow { try await col.document(id).delete() }
            } catch {
                guard let self, self.uid == uid else { return }
                self.problem = "Couldn't save that search. Try again."
            }
        }
        return true
    }

    public func delete(name: String) {
        guard let uid else { return }
        problem = nil
        Task { [weak self] in
            let db = await Database.ready()
            do {
                try await Self.collection(db, uid).document(SavedSearchDoc.id(for: name)).delete()
            } catch {
                guard let self, self.uid == uid else { return }
                self.problem = "Couldn't delete that search. Try again."
            }
        }
    }

    private func copyLegacy(uid: String, remote: [SavedSearch]) async {
        let local = SavedSearches(uid: uid, defaults: defaults)
        guard !migrating, let legacy = local.legacySaved else { return }
        migrating = true
        let copies = Self.legacyCopies(legacy, remote: remote)
        let db = await Database.ready()
        let col = Self.collection(db, uid)
        do {
            for search in copies { try await col.document(SavedSearchDoc.id(for: search.name)).setData(SavedSearchDoc.data(search)) }
            for id in SavedSearchDoc.overflowIds(remote + copies) { try await col.document(id).delete() }
            guard self.uid == uid else { return }
            local.clearLegacySaved()
        } catch {
            // Left for the next launch; the writes are idempotent.
            if self.uid == uid { migrating = false }
        }
    }

    /// The local searches to copy: valid names the account doesn't have yet,
    /// the first of any repeated name, each keeping its savedAt.
    nonisolated static func legacyCopies(_ legacy: [SavedSearch], remote: [SavedSearch]) -> [SavedSearch] {
        var have = Set(remote.map(\.name))
        var out: [SavedSearch] = []
        for item in legacy {
            guard let search = SavedSearchDoc.make(name: item.name, filters: item.filters, savedAt: item.savedAt),
                  !have.contains(search.name) else { continue }
            have.insert(search.name)
            out.append(search)
        }
        return out
    }

    nonisolated static func collection(_ db: Firestore, _ uid: String) -> CollectionReference {
        db.collection("users").document(uid).collection("savedSearches")
    }
}
