import Foundation
import Testing
@testable import Core

/// The saved-search document contract, `fixtures/saved-searches/`: the same
/// cases lib/__tests__/savedSearchDocFixtures.test.js runs against the
/// web's lib/savedSearchDoc.js. The id for a name, the document written,
/// and the order and overflow, so both apps write and replace the same
/// documents.
struct SavedSearchDocTests {
    static func fixture() throws -> [String: Any] {
        let url = try #require(try FixtureLoader.files(in: "saved-searches").first { $0.lastPathComponent == "docs.json" })
        return try FixtureLoader.json(url)
    }

    @Test func idsMatchTheWeb() throws {
        let ids = try #require(try Self.fixture()["ids"] as? [[String: Any]])
        #expect(ids.count >= 6)
        for c in ids {
            let name = try #require(c["name"] as? String)
            #expect(SavedSearchDoc.id(for: name) == c["id"] as? String, "\(name)")
        }
        #expect(SavedSearchDoc.id(for: "Sigur Rós") != SavedSearchDoc.id(for: "Sigur Ro\u{301}s"), "bytes, not Unicode equivalence")
    }

    @Test func documentsMatchTheWeb() throws {
        let docs = try #require(try Self.fixture()["docs"] as? [[String: Any]])
        #expect(docs.count >= 14)
        for c in docs {
            let label = c["name"] as? String ?? ""
            let input = try #require(c["input"] as? [String: Any])
            let made = SavedSearchDoc.make(name: input["name"] as? String ?? "",
                                           filters: SavedSearchDoc.filters(from: input["filters"] as? [String: Any]),
                                           savedAt: (input["savedAt"] as? NSNumber)?.doubleValue ?? 0)
            guard let expected = c["expected"] as? [String: Any] else {
                #expect(made == nil, "\(label): refused on the web")
                continue
            }
            let search = try #require(made, "\(label): saved on the web")
            #expect(SavedSearchDoc.id(for: search.name) == expected["id"] as? String, "\(label)")
            let want = try #require(expected["doc"] as? [String: Any])
            #expect(NSDictionary(dictionary: SavedSearchDoc.data(search)).isEqual(to: want), "\(label): \(SavedSearchDoc.data(search)) vs \(want)")
            // What's stored reads back as the same search.
            #expect(SavedSearchDoc.read(want) == search, "\(label)")
        }
    }

    @Test func orderAndOverflowMatchTheWeb() throws {
        let order = try #require(try Self.fixture()["order"] as? [String: Any])
        let input = try #require(order["input"] as? [[String: Any]])
        let expected = try #require(order["expected"] as? [String: Any])
        let list = input.map {
            SavedSearch(name: $0["name"] as? String ?? "", filters: ShowSearchFilters(), savedAt: ($0["savedAt"] as? NSNumber)?.doubleValue ?? 0)
        }
        #expect(SavedSearchDoc.sorted(list).map(\.name) == expected["sorted"] as? [String])
        #expect(SavedSearchDoc.overflowIds(list) == expected["overflow"] as? [String])
    }

    @Test func aStoredDocumentWithoutANameIsSkippedAndOddFieldsReadAsAny() {
        #expect(SavedSearchDoc.read(["filters": [:], "savedAt": 1]) == nil)
        #expect(SavedSearchDoc.read(["name": "", "filters": [:], "savedAt": 1]) == nil)
        let odd = SavedSearchDoc.read(["name": "Odd", "filters": ["artist": 5, "minRating": true, "song": "Arcadia"]])
        #expect(odd?.filters.artist == "" && odd?.filters.minRating == 0 && odd?.filters.song == "Arcadia" && odd?.savedAt == 0)
    }

    @Test func theLocalListCopiesOnlyWhatTheAccountLacks() {
        func search(_ name: String, _ at: Double) -> SavedSearch { SavedSearch(name: name, filters: ShowSearchFilters(), savedAt: at) }
        let remote = [search("Goose", 9)]
        let legacy = [search(" Phish ", 3), search("Goose", 2), search("", 1), search("Phish", 0), search(String(repeating: "x", count: 81), 4)]
        let copies = SavedSearchesStore.legacyCopies(legacy, remote: remote)
        #expect(copies.map(\.name) == ["Phish"], "trimmed, the account's Goose kept, empty and too-long names skipped, a repeat once")
        #expect(copies.first?.savedAt == 3, "keeps its own savedAt")
    }
}
