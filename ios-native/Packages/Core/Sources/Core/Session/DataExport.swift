import Foundation

/// A copy of the account's own data (Stage 2 C-1; native 4.2.4): the three
/// files `export-my-data` makes, saved where the share sheet can read them.
/// Accounts only; the server decides whose data it is from the token.
public struct DataExport: Sendable {
    public enum File: String, CaseIterable, Sendable, Identifiable {
        case shows = "shows.csv"
        case songs = "songs.csv"
        case everything = "everything.json"

        public var id: String { rawValue }
        public var name: String { "mysetlists-\(rawValue)" }
        public var title: String {
            switch self {
            case .shows: "Shows"
            case .songs: "Songs"
            case .everything: "Everything"
            }
        }
        public var detail: String {
            switch self {
            case .shows: "One row a show. Opens in Numbers or Excel, and can be imported back."
            case .songs: "One row a song, with your rating and note."
            case .everything: "All of it, with upcoming shows, lists, followed bands and settings."
            }
        }
    }

    struct Request: Encodable, Sendable { let file: String }

    let api: APIClient
    let folder: URL

    /// `folder` holds nothing but the export.
    public init(api: APIClient, folder: URL = FileManager.default.temporaryDirectory.appendingPathComponent("data-export")) {
        self.api = api
        self.folder = folder
    }

    /// All three files, or none: a failure part way leaves nothing behind.
    public func make() async throws(APIError) -> [File: URL] {
        clear()
        var made: [File: URL] = [:]
        do {
            for file in File.allCases {
                let data = try await api.send("export-my-data", body: Request(file: file.rawValue), auth: .required)
                made[file] = try save(data, as: file)
            }
        } catch {
            clear()
            throw error
        }
        return made
    }

    private func save(_ data: Data, as file: File) throws(APIError) -> URL {
        let url = folder.appendingPathComponent(file.name)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            try data.write(to: url, options: [.atomic, .completeFileProtection])
        } catch {
            throw .invalidResponse("saving \(file.rawValue): \(error)")
        }
        return url
    }

    /// Removes the files from this device (what was shared stays shared).
    public func clear() { try? FileManager.default.removeItem(at: folder) }

    public static func message(for error: APIError) -> String {
        switch error {
        case .offline: "You're offline. Your files are made on the server, so they need a connection."
        case .rateLimited: "You've exported your data enough times today. Try again tomorrow."
        case .server(413, let message, _): message ?? "Those files are too large to make here. Email \(Terms.supportEmail) and we'll send them."
        default: "Couldn't make your files. Try again."
        }
    }
}

extension ShowsStore {
    public var dataExport: DataExport? { api.map { DataExport(api: $0) } }
}
