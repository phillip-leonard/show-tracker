import Foundation
import Testing
@testable import Core

/// The venue page's location and visiting details, as lib/venueDetails.js
/// (tests/venues/venueInfo.test.js) decides them.
struct VenueDetailsTests {
    let info = VenueVisitInfo(address: "1 Main St", city: "Morrison", state: "CO", postalCode: "80465", lat: 39.6, lng: -105.2, parking: "Garage", ageRule: "18+")
    func venue(verified: Bool) -> VenueInfo {
        VenueInfo(key: "red rocks::morrison", data: ["isVerified": verified, "doorTimes": "7 PM", "parkingInfo": " Lot B ", "coatCheck": "", "address": "9 Own Rd"])
    }

    @Test func theVenuesWordsNeedVerificationAndWin() {
        #expect(VenueDetails.fromVenue(venue(verified: true)) == [VenueDetail(label: "Doors", text: "7 PM"), VenueDetail(label: "Parking", text: "Lot B")])
        #expect(VenueDetails.fromTicketmaster(info, venue: venue(verified: true)).map(\.label) == ["Ages"])
        #expect(VenueDetails.fromVenue(venue(verified: false)).isEmpty)
        #expect(VenueDetails.fromTicketmaster(info, venue: venue(verified: false)).map(\.label) == ["Parking", "Ages"])
    }

    @Test func theAddressLine() {
        #expect(VenueDetails.addressLine(venue(verified: true), info) == "9 Own Rd")
        #expect(VenueDetails.addressLine(venue(verified: false), info) == "1 Main St, Morrison, CO 80465")
        #expect(VenueDetails.addressLine(nil, nil) == nil)
    }

    @Test func applesPlaceMustBeTheVenue() {
        func same(_ name: String, _ city: String, _ found: String?, _ foundCity: String?) -> Bool {
            VenueDetails.isSamePlace(name: name, city: city, foundName: found, foundCity: foundCity)
        }
        #expect(same("Red Rocks Amphitheatre", "Morrison", "Red Rocks Park and Amphitheater", "Morrison"))
        #expect(same("Red Rocks Amphitheatre", "Morrison", "Red Rocks Trading Post", "Morrison") == false)
        #expect(same("Red Rocks", "Morrison", "Red Rocks Amphitheatre", "morrison"))
        #expect(same("The Capitol Theatre", "Port Chester", "Capitol Theater", "Port Chester"))
        #expect(same("The Fillmore", "San Francisco", "The Fillmore", "Philadelphia") == false)
        #expect(same("Paradiso", "Amsterdam", nil, nil) == false)
    }

    @Test func anUpcomingShowsPlace() throws {
        struct File: Decodable {
            struct Case: Decodable { var show: Fields; var place: Fields }
            struct Fields: Decodable { var city: String?; var state: String?; var country: String? }
            var cases: [Case]
        }
        let file = try JSONDecoder().decode(File.self, from: FixtureLoader.data("venues/show-places.json"))
        #expect(file.cases.count > 10)
        for c in file.cases {
            let place = ShowPlace(city: c.show.city ?? "", state: c.show.state, country: c.show.country)
            #expect([place.city, place.state, place.country] == [c.place.city, c.place.state, c.place.country])
        }
        #expect(ShowPlace(city: "Morrison, CO").label == "Morrison, CO")
        #expect(ShowPlace(city: "London, UK").label == "London, UK")
    }

    @Test func directionsCarryTheWholePlace() throws {
        let url = try #require(VenueDetails.directionsURL(name: "Tom & Jerry's", place: "Denver, CO"))
        #expect(URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.first?.value == "Tom & Jerry's, Denver, CO")
    }

    @Test func theAnswerDecodesWithMostFieldsMissing() throws {
        let v = try JSONDecoder().decode(VenueVisitInfo.self, from: Data(#"{"name":"X","address":null,"lat":1.5,"lng":2,"url":"javascript:x"}"#.utf8))
        #expect(v.lat == 1.5 && v.address == nil && v.link == nil)
    }
}
