import Foundation
import Testing
@testable import Core

/// "I'm going" on a listed date, the question after its ticket page closes,
/// and two saves of one night in quick succession.
struct UpcomingAddingTests {
    let tm = TourDate(date: "2027-03-04", venue: "Red Rocks", city: "Morrison", state: "CO", country: "US", url: "https://tm.example/1", source: "ticketmaster")
    let site = TourDate(date: "2027-03-05", venue: "Paradiso", city: "Amsterdam", country: "NL", url: "https://band.example/tour", source: "website")

    func listed(_ artist: String, _ date: String) throws -> UpcomingShow {
        try JSONDecoder().decode(UpcomingShow.self, from: Data(#"{"artist":"\#(artist)","venue":"X","city":"","date":"\#(date)"}"#.utf8))
    }

    /// `#expect` can't call a mutating method itself.
    func ask(_ offers: inout TicketOffers, band: String, date: TourDate, _ upcoming: [UpcomingShow]) -> Bool {
        offers.shouldAsk(band: band, date: date, upcoming: upcoming)
    }

    @Test func aListedDateFillsTheForm() {
        #expect(UpcomingInput(band: "Goose", date: tm) == UpcomingInput(
            artist: "Goose", venue: "Red Rocks", city: "Morrison, CO", date: "2027-03-04", source: "ticketmaster", ticketUrl: "https://tm.example/1"))
        #expect(UpcomingInput(band: "Goose", date: site) == UpcomingInput(
            artist: "Goose", venue: "Paradiso", city: "Amsterdam, NL", date: "2027-03-05", source: "manual", ticketUrl: "https://band.example/tour"))
        let bare = UpcomingInput(band: "Goose", date: TourDate(date: "2027-03-06", url: "javascript:alert(1)", source: "email"))
        #expect(bare.ticketUrl == nil && bare.venue.isEmpty && bare.sourceEventId == nil && bare.source == "manual")
        #expect(UpcomingShowRules.problem(bare, today: "2026-12-26") == "Add the venue.")
    }

    /// The document has exactly the fields the shared fixtures' do.
    @Test func theDocumentHasTheSharedShape() {
        let manual = UpcomingShowRules.newRecord(UpcomingInput(artist: "Goose", venue: "X", date: "2027-03-04"), now: .null)
        let going = UpcomingShowRules.newRecord(UpcomingInput(band: "Goose", date: tm), now: .null)
        #expect(Set(going.keys) == Set(manual.keys))
        #expect(going["source"] == .string("ticketmaster") && going["sourceEventId"] == .null && going["ticketUrl"] == .string("https://tm.example/1"))
    }

    @Test func theTicketLinkStaysOnlyForThatShow() {
        let listing = UpcomingInput(band: "Goose", date: tm)
        let same = listing.reviewed(artist: "goose ", venue: "Red Rocks Amphitheatre", city: "Morrison, CO", date: "2027-03-04", time: "7 PM", notes: "GA")
        #expect(same.ticketUrl == "https://tm.example/1" && same.source == "ticketmaster" && same.venue == "Red Rocks Amphitheatre" && same.notes == "GA")
        for (band, day) in [("Phish", "2027-03-04"), ("Goose", "2027-03-05")] {
            let other = listing.reviewed(artist: band, venue: "Red Rocks", city: "", date: day, time: "", notes: "")
            #expect(other.ticketUrl == nil && other.source == nil && other.artist == band && other.date == day)
        }
    }

    @Test func asksAboutTicketsOncePerDate() throws {
        var offers = TicketOffers()
        let first = ask(&offers, band: "Goose", date: tm, [])
        #expect(first == true)
        let again = ask(&offers, band: "goose ", date: tm, [])
        #expect(again == false, "once per date")
        var next = tm
        next.date = "2027-03-06"
        let otherNight = ask(&offers, band: "Goose", date: next, [])
        #expect(otherNight == true)
        let bandPage = ask(&offers, band: "Goose", date: site, [])
        #expect(bandPage == false, "not a ticket page")
    }

    @Test func neverAsksAboutAShowOnTheList() throws {
        var offers = TicketOffers()
        let listedAlready = try ask(&offers, band: "Goose", date: tm, [listed("GOOSE", "2027-03-04")])
        #expect(listedAlready == false)
        let notListed = try ask(&offers, band: "Goose", date: tm, [listed("Goose", "2027-03-05"), listed("Phish", "2027-03-04")])
        #expect(notListed == true)
    }

    @Test func twoTicketsForOneNightAreOneShow() {
        var recent = RecentUpcoming()
        let now = Date()
        let first = UpcomingInput(artist: "Goose", venue: "Red Rocks", date: "2027-03-04")
        recent.remember(id: "a", first, now: now)
        #expect(recent.duplicate(of: UpcomingInput(artist: " goose", venue: "Red Rocks Amphitheatre", date: "2027-03-04"), now: now) == "a")
        #expect(recent.duplicate(of: UpcomingInput(artist: "Goose", date: "2027-03-05"), now: now) == nil)
        #expect(recent.duplicate(of: first, now: now.addingTimeInterval(31)) == nil, "by then the list has it, or it was deleted")
        recent.forget(id: "a")
        #expect(recent.duplicate(of: first, now: now) == nil)
    }
}
