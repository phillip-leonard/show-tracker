import Foundation

/// The local Firebase emulators the UI tests run against: Auth on 9099 and
/// Firestore on 8080, project `show-tracker-d7a4d` (the app's own project
/// id, so the Debug build's `MYSETLISTS_EMULATORS` switch reaches them).
/// Start them from the repo root before running the tests:
///
///     firebase emulators:start --only auth,firestore --project show-tracker-d7a4d
///
/// `Authorization: Bearer owner` is the emulators' admin token: it reads
/// every Auth account and writes past the Firestore rules. It works only
/// against an emulator, never against Firebase itself.
enum Emulators {
    static let host = "127.0.0.1"
    static let project = "show-tracker-d7a4d"
    private static let auth = "http://\(host):9099"
    private static let firestore = "http://\(host):8080"

    struct Unreachable: Error {}

    /// Whether both emulators answer.
    static func reachable() async -> Bool {
        for url in [auth, firestore] {
            var request = URLRequest(url: URL(string: url)!)
            request.timeoutInterval = 2
            guard (try? await URLSession.shared.data(for: request)) != nil else { return false }
        }
        return true
    }

    /// Every account in the Auth emulator (the guest the app just made, and
    /// any left from earlier runs).
    static func accountIds() async throws -> [String] {
        let url = URL(string: "\(auth)/identitytoolkit.googleapis.com/v1/projects/\(project)/accounts:query")!
        let data = try await send("POST", url, body: [:])
        let json = try JSONSerialization.jsonObject(with: data) as? [String: Any]
        let users = json?["userInfo"] as? [[String: Any]] ?? []
        return users.compactMap { $0["localId"] as? String }
    }

    /// Writes `fields` (plain strings, ints, bools and arrays of string
    /// maps) as the document at `path`, replacing it.
    static func setDocument(_ path: String, _ fields: [String: Any]) async throws {
        _ = try await send("PATCH", documentURL(path), body: ["fields": fields.mapValues(firestoreValue)])
    }

    static func deleteDocument(_ path: String) async throws {
        _ = try await send("DELETE", documentURL(path), body: nil)
    }

    private static func documentURL(_ path: String) -> URL {
        URL(string: "\(firestore)/v1/projects/\(project)/databases/(default)/documents/\(path)")!
    }

    private static func firestoreValue(_ value: Any) -> [String: Any] {
        switch value {
        case let bool as Bool: ["booleanValue": bool]
        case let int as Int: ["integerValue": String(int)]
        case let string as String: ["stringValue": string]
        case let map as [String: Any]: ["mapValue": ["fields": map.mapValues(firestoreValue)]]
        case let array as [Any]: ["arrayValue": ["values": array.map(firestoreValue)]]
        default: ["nullValue": NSNull()]
        }
    }

    private static func send(_ method: String, _ url: URL, body: [String: Any]?) async throws -> Data {
        var request = URLRequest(url: url)
        request.httpMethod = method
        request.timeoutInterval = 10
        request.setValue("Bearer owner", forHTTPHeaderField: "Authorization")
        if let body {
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
            request.httpBody = try JSONSerialization.data(withJSONObject: body)
        }
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse, (200..<300).contains(http.statusCode) else {
            throw Unreachable()
        }
        return data
    }
}
