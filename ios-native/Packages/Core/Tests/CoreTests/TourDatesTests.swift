import Foundation
import Testing
@testable import Core

/// Tour dates for the bands you follow: the answer's shape, the months,
/// the filters and what a row says.
struct TourDatesTests {
    static let answer = """
    {"ok":true,"nearMiles":100,"bands":[
      {"name":"Goose","status":"ok","checkedAt":"2026-12-22T14:00:00.000Z","tourPage":"https://www.goosetheband.com/tour","dates":[
        {"date":"2027-03-04","venue":"Red Rocks","city":"Morrison","state":"CO","country":"US","url":"https://tm.example/1","source":"ticketmaster","status":null,"miles":31},
        {"date":"2027-06-01","venue":"Paradiso","city":"Amsterdam","state":null,"country":"NL","url":"javascript:alert(1)","source":"email","status":"postponed","miles":null}]},
      {"name":"Billy Strings","status":"ok","checkedAt":null,"tourPage":null,"dates":[
        {"date":"2027-03-04","venue":"The Salt Shed","city":"Chicago","state":"IL","country":"US","url":null,"source":"website","status":null,"miles":900}]},
      {"name":"New Follow","status":"pending","checkedAt":null,"tourPage":null,"dates":[]}]}
    """

    func decoded() throws -> TourDatesAnswer { try JSONDecoder().decode(TourDatesAnswer.self, from: Data(Self.answer.utf8)) }

    @Test func monthsAreInOrderAndABandsNightsSortByName() throws {
        let months = try decoded().months()
        #expect(months.map(\.title) == ["March 2027", "June 2027"])
        #expect(months[0].rows.map(\.band) == ["Billy Strings", "Goose"])
    }

    @Test func filtersByBandAndNearHome() throws {
        let a = try decoded()
        #expect(a.months(band: "goose ").flatMap(\.rows).count == 2)
        #expect(a.months(nearOnly: true).flatMap(\.rows).map(\.date.venue) == ["Red Rocks"], "no distance is not near")
        var noHome = a
        noHome.nearMiles = nil
        #expect(noHome.months(nearOnly: true).flatMap(\.rows).count == 3)
    }

    @Test func aRowSaysWhereAndFromWhom() throws {
        let dates = try #require(try decoded().band("GOOSE")).dates
        #expect(dates[0].place == "Morrison, CO")
        #expect(dates[0].linkTitle == "Tickets" && dates[0].link != nil)
        #expect(dates[0].note == "31 mi from home · Ticketmaster")
        #expect(dates[1].note == "Band's email")
        #expect(dates[1].place == "Amsterdam, NL")
        #expect(dates[1].link == nil, "only web links open")
        #expect(dates[1].isPostponed && dates[1].sourceLabel == "Band's email")
        #expect(try decoded().band("New Follow")?.emptyReason == "Checked with the next daily run")
    }

    @MainActor @Test func theCacheIsPerPersonFollowListAndDay() {
        let goose = FollowedBand(name: "Goose", mbid: nil, addedAt: nil), phish = FollowedBand(name: "Phish", mbid: nil, addedAt: nil)
        let key = TourDatesService.key(uid: "a", follows: [goose, phish], today: "2026-12-22")
        #expect(key == TourDatesService.key(uid: "a", follows: [phish, goose], today: "2026-12-22"))
        #expect(key != TourDatesService.key(uid: "b", follows: [goose, phish], today: "2026-12-22"))
        #expect(key != TourDatesService.key(uid: "a", follows: [goose], today: "2026-12-22"))
        #expect(key != TourDatesService.key(uid: "a", follows: [goose, phish], today: "2026-12-23"))
    }

    @Test func theLinkOpensTheScreenInMe() throws {
        let url = try #require(URL(string: "https://mysetlists.net/tour-dates/"))
        #expect(DeepLink.resolve(url)?.action == .open(.me, .tourDates))
        #expect(AppRoute.tourDates.webURL.absoluteString == "https://mysetlists.net/tour-dates/")
    }
}
