import Foundation
import Testing
@testable import Core

/// Upcoming shows at your bucket-list venues: the answer's shape, what each
/// venue says when it has none, the marks for bands you follow, and when the
/// kept answer is dropped.
struct VenueDatesTests {
    static let answer = """
    {"ok":true,"nearMiles":50,"venues":[
      {"key":"red rocks::morrison","name":"Red Rocks","city":"Morrison","state":"CO","status":"ok","reason":null,"checkedAt":"2026-12-26T14:00:00.000Z","dates":[
        {"band":"Goose","bands":["Goose","Dawes"],"date":"2027-06-01","venue":"Red Rocks Amphitheatre","city":"Morrison","state":"CO","country":"US","url":"https://tm.example/1","source":"ticketmaster","status":null,"miles":31},
        {"band":"Billy Strings","bands":["Billy Strings"],"date":"2027-06-01","venue":"Red Rocks Amphitheatre","city":"Morrison","state":"CO","country":"US","url":null,"source":"ticketmaster","status":"postponed","miles":31}]},
      {"key":"red rocks amphitheatre::morrison","name":"Red Rocks Amphitheatre","city":"Morrison","state":"CO","status":"ok","reason":null,"checkedAt":null,"dates":[
        {"band":"Goose","bands":["Goose","Dawes"],"date":"2027-06-01","venue":"Red Rocks Amphitheatre","city":"Morrison","state":"CO","country":"US","url":"https://tm.example/1","source":"ticketmaster","status":null,"miles":31}]},
      {"key":"the barn::lyons","name":"The Barn","city":"Lyons","state":null,"status":"unlisted","reason":"not_found","checkedAt":null,"dates":[
        {"band":"An Evening of Jazz","date":"2027-05-02","venue":"The Barn","city":"Lyons","state":null,"country":null,"url":null,"source":"website","status":null,"miles":null}]},
      {"key":"new::denver","name":"New","city":"Denver","state":"CO","status":"pending","reason":null,"checkedAt":null,"dates":[]}]}
    """
    func decoded() throws -> VenueDatesAnswer { try JSONDecoder().decode(VenueDatesAnswer.self, from: Data(Self.answer.utf8)) }
    func follow(_ names: String...) -> [FollowedBand] { names.map { FollowedBand(name: $0, mbid: nil, addedAt: nil) } }

    @Test func twoBandsOneNightAreTwoRowsAndOneShowIsOne() throws {
        let months = try decoded().months()
        #expect(months.map(\.title) == ["May 2027", "June 2027"])
        #expect(months[1].rows.map(\.band) == ["Billy Strings", "Goose"], "Red Rocks saved twice lists Goose once")
        #expect(Set(months.flatMap(\.rows).map(\.id)).count == 3)
    }

    @Test func theNextFewAreTheSoonestAcrossVenues() throws {
        #expect(try decoded().next(2).map(\.band) == ["An Evening of Jazz", "Billy Strings"])
        #expect(VenueDatesAnswer(venues: []).next(5).isEmpty)
    }

    @Test func filtersByVenueAndNearHome() throws {
        let a = try decoded()
        #expect(a.months(venue: "the barn::lyons").flatMap(\.rows).map(\.band) == ["An Evening of Jazz"])
        #expect(a.months(nearOnly: true).flatMap(\.rows).count == 2, "no distance is not near")
        var noHome = a
        noHome.nearMiles = nil
        #expect(noHome.months(nearOnly: true).flatMap(\.rows).count == 3)
    }

    @Test func aVenueWithNoShowsSaysWhy() throws {
        let a = try decoded()
        #expect(a.venue("new::denver")?.emptyReason == "Checked with the next daily run")
        func says(_ status: String, _ reason: String? = nil) -> String { VenueDates(key: "k", name: "X", status: status, reason: reason).emptyReason }
        #expect(says("unlisted", "not_found") == "Not listed on Ticketmaster")
        #expect(says("unlisted", "ambiguous") == "Ticketmaster has more than one venue with this name")
        #expect(says("unlisted", "no_city") == "Saved without a city, so it can't be looked up")
        #expect(says("unlisted", "something new") == "Not listed on Ticketmaster")
        #expect(says("stale") == "Not checked for a few days")
        #expect(says("ok") == "No upcoming shows found")
        #expect(a.venue("the barn::lyons")?.partialNote?.hasPrefix("We couldn't match this venue") == true)
        #expect(a.venue("red rocks::morrison")?.partialNote == nil)
    }

    @Test func venuesAddedTodayAreNotCalledEmpty() {
        let new = VenueDates(key: "a", name: "Red Rocks", status: "pending"), quiet = VenueDates(key: "b", name: "Ryman", status: "ok")
        #expect(VenueDatesAnswer(venues: [new]).emptyReason == "Red Rocks is checked with the next daily run.")
        #expect(VenueDatesAnswer(venues: [new, new]).emptyReason == "Your venues are checked with the next daily run.")
        #expect(VenueDatesAnswer(venues: [new, quiet]).emptyReason == "No upcoming shows found at your venues right now.")
    }

    @Test func aRowMarksTheBandsYouFollow() throws {
        let goose = try #require(try decoded().next(5).first { $0.band == "Goose" })
        #expect(goose.followNote(follow("goose ")) == "You follow this band")
        #expect(goose.followNote(follow("Dawes")) == "With Dawes, a band you follow")
        #expect(goose.followNote(follow("Phish")) == nil)
        #expect(goose.followNote([]) == nil)
    }

    @Test func encodingKeepsTheShape() throws {
        let a = try decoded()
        #expect(try JSONDecoder().decode(VenueDatesAnswer.self, from: JSONEncoder().encode(a)) == a)
    }

    @MainActor @Test func theAnswerIsKeptPerPersonAndDayUntilTheListChanges() throws {
        let service = VenueDatesService(), a = try decoded(), now = Date()
        service.remember(a, uid: "a", today: "2026-12-26", revision: service.revision, now: now)
        #expect(service.remembered(uid: "a", today: "2026-12-26", now: now) == a)
        #expect(service.remembered(uid: "b", today: "2026-12-26", now: now) == nil)
        #expect(service.remembered(uid: "a", today: "2026-12-27", now: now) == nil)
        #expect(service.remembered(uid: "a", today: "2026-12-26", now: now.addingTimeInterval(601)) == nil)
        let asked = service.revision
        service.listChanged()
        #expect(service.remembered(uid: "a", today: "2026-12-26", now: now) == nil)
        service.remember(a, uid: "a", today: "2026-12-26", revision: asked, now: now)
        #expect(service.remembered(uid: "a", today: "2026-12-26", now: now) == nil, "an answer for the old list isn't kept")
    }

    @Test func theLinksOpenTheVenueHalves() throws {
        for (route, link) in [(AppRoute.venueDates, "https://mysetlists.net/tour-dates/?view=venues"), (.bucketListVenues, "https://mysetlists.net/bucket-list/?view=venues")] {
            #expect(route.webURL.absoluteString == link)
            #expect(DeepLink.resolve(try #require(URL(string: link)))?.action == .open(.me, route))
        }
    }
}
