import XCTest

/// The Search tab opens with its field showing (native 4.0.91), and a show
/// picked from it opens in front, with the search closed (native 4.0.86:
/// the detail opened behind the search field).
///
/// Runs against the local emulators (`Emulators`) as a guest, with one show
/// written straight into Firestore. Skipped when the emulators aren't
/// running, so it never touches Firebase itself. Not part of the MySetlists
/// scheme the upload script tests; run it on the Mac with the MySetlistsUITests
/// scheme (see AppUITests/README.md).
@MainActor
final class SearchOpensShowUITests: XCTestCase {
    private static let showId = "ui-test-search"
    private static let artist = "Testgaze UI"
    private static let venue = "UI Test Hall"

    private var app: XCUIApplication!
    private var seededPaths: [String] = []

    override func setUp() async throws {
        continueAfterFailure = false
        guard await Emulators.reachable() else {
            throw XCTSkip("Start the Auth and Firestore emulators first (AppUITests/README.md).")
        }
        app = XCUIApplication()
        app.launchEnvironment["MYSETLISTS_EMULATORS"] = Emulators.host
        app.launch()
        try signInAsGuestIfAsked()
        try await seedShow()
    }

    override func tearDown() async throws {
        for path in seededPaths { try? await Emulators.deleteDocument(path) }
        seededPaths = []
        app?.terminate()
    }

    func testShowFromSearchOpensInFront() throws {
        app.tabBars.buttons["Search"].tap()

        // The field is on screen as soon as the tab opens, with no pull-down
        // (native 4.0.91). The prompt is the field's placeholder, which a
        // query doesn't match.
        let field = app.searchFields.firstMatch
        XCTAssertTrue(field.waitForExistence(timeout: 10), "Search field\n\(app.debugDescription)")
        XCTAssertTrue(field.isHittable, "The search field is visible when the tab opens")
        field.tap()
        field.typeText("Testgaze")

        // The show's row, not the band's: only the show's carries the venue.
        let result = app.buttons.matching(NSPredicate(format: "label CONTAINS %@ AND label CONTAINS %@", Self.artist, Self.venue)).firstMatch
        XCTAssertTrue(result.waitForExistence(timeout: 20), "The seeded show is a search result\n\(app.debugDescription)")
        result.tap()

        // The show page is in front: its venue can be tapped, and the search
        // field has gone with the closed search.
        let venue = app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@", Self.venue)).firstMatch
        XCTAssertTrue(venue.waitForExistence(timeout: 10), "The show page opened\n\(app.debugDescription)")
        XCTAssertTrue(venue.isHittable, "The show page is in front")
        XCTAssertFalse(field.isHittable, "The search closed")
    }

    // MARK: - Setup

    /// A fresh install opens on sign-in; an install that already has a guest
    /// opens on the tabs.
    private func signInAsGuestIfAsked() throws {
        let shows = app.tabBars.buttons["Shows"]
        let guest = app.buttons["Continue as guest"]
        let deadline = Date().addingTimeInterval(20)
        while Date() < deadline, !shows.exists, !guest.exists {
            _ = shows.waitForExistence(timeout: 1)
        }
        if guest.exists {
            // Guest needs the terms ticked first.
            let terms = app.buttons.containing(NSPredicate(format: "label BEGINSWITH %@", "I agree to the")).firstMatch
            XCTAssertTrue(terms.waitForExistence(timeout: 5), "Terms checkbox")
            terms.tap()
            guest.tap()
        }
        XCTAssertTrue(shows.waitForExistence(timeout: 30), "Signed in, on the tabs")
    }

    /// Writes the show for every Auth emulator account: the guest this run
    /// signed in as is one of them, and the emulator holds only test data.
    private func seedShow() async throws {
        let uids = try await Emulators.accountIds()
        XCTAssertFalse(uids.isEmpty, "The guest account exists in the Auth emulator")
        for uid in uids {
            let path = "users/\(uid)/shows/\(Self.showId)"
            try await Emulators.setDocument(path, [
                "artist": Self.artist,
                "venue": Self.venue,
                "city": "Testville",
                "country": "USA",
                "date": "2026-11-20",
                "createdAt": "2026-11-20T00:00:00.000Z",
                "isManual": true,
                "userId": uid,
                "setlist": [
                    ["id": "ui-1", "name": "Opening Song", "setBreak": "Set 1"],
                    ["id": "ui-2", "name": "Closing Song", "setBreak": "Set 1"],
                ],
            ])
            seededPaths.append(path)
        }
    }
}
