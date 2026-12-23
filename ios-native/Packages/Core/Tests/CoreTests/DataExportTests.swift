import Foundation
import Testing
@testable import Core

/// Inside APIClientTests so it shares that suite's stub, one test at a time.
extension APIClientTests {
    private func export(token: String? = "tok", _ answers: [Stub.Answer]) -> DataExport {
        DataExport(api: client(token: token, answers: answers),
                   folder: FileManager.default.temporaryDirectory.appendingPathComponent("export-test-\(UUID().uuidString)"))
    }

    @Test func anExportSavesTheThreeFilesAsSent() async throws {
        let export = export([Self.ok("\u{FEFF}Date,Band\r\n"), Self.ok("\u{FEFF}Show date\r\n"), Self.ok("{}")])
        let files = try await export.make()
        #expect(Set(files.keys) == Set(DataExport.File.allCases))
        let shows = try #require(files[.shows])
        #expect(shows.lastPathComponent == "mysetlists-shows.csv")
        #expect(try Data(contentsOf: shows).prefix(3) == Data([0xEF, 0xBB, 0xBF]), "Excel needs the mark to read accents")
        let asked = Stub.requests.compactMap { $0.httpBody }.map { String(decoding: $0, as: UTF8.self) }
        #expect(asked == [#"{"file":"shows.csv"}"#, #"{"file":"songs.csv"}"#, #"{"file":"everything.json"}"#], "nothing names a user")
        export.clear()
        #expect(!FileManager.default.fileExists(atPath: shows.path))
    }

    @Test func aFailurePartWayLeavesNoFile() async throws {
        let export = export([Self.ok("a"), Self.status(429, #"{"error":"Enough for today."}"#)])
        await #expect(throws: APIError.self) { _ = try await export.make() }
        #expect(!FileManager.default.fileExists(atPath: export.folder.path))
    }

    @Test func anExportNeedsASignIn() async {
        await #expect(throws: APIError.self) { _ = try await export(token: nil, []).make() }
        #expect(Stub.requests.isEmpty)
    }
}
