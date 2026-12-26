import Foundation
import Testing
@testable import Core

/// What an upcoming show's map and nearby list say for each set of answers:
/// never nothing, always a map or a reason.
struct VenueMapTests {
    let spot = GeoPoint(lat: 39.6654, lng: -105.2057)
    let city = GeoPoint(lat: 43.6, lng: -116.2)
    var listed: VenueVisitAnswer { VenueVisitAnswer(venue: VenueVisitInfo(lat: 39.6654, lng: -105.2057)) }

    @Test func ticketmastersSpotIsTheVenue() {
        #expect(VenueMapState.decide(answer: listed, search: .none) == .venue(spot))
        #expect(VenueMapState.decide(answer: listed, search: .failed) == .venue(spot))
    }

    @Test func elseApplesThenTheCity() {
        let unlisted = VenueVisitAnswer(cityAt: city)
        #expect(VenueMapState.decide(answer: unlisted, search: .found(spot)) == .venue(spot))
        #expect(VenueMapState.decide(answer: unlisted, search: .none) == .city(city))
        #expect(VenueMapState.decide(answer: unlisted, search: .failed) == .city(city))
        #expect(VenueMapState.decide(answer: nil, search: .found(spot)) == .venue(spot), "the server isn't needed when Apple is sure")
        #expect(VenueMapState.decide(answer: VenueVisitAnswer(venue: VenueVisitInfo(address: "1 Main St")), search: .none) == .notFound)
    }

    @Test func offlineIsNotTheSameAsNotFound() {
        #expect(VenueMapState.decide(answer: nil, search: .failed) == .unreachable)
        #expect(VenueMapState.decide(answer: nil, search: .none) == .unreachable, "the city might still come")
        #expect(VenueMapState.decide(answer: VenueVisitAnswer(), search: .failed) == .unreachable)
        #expect(VenueMapState.decide(answer: VenueVisitAnswer(), search: .none) == .notFound)
    }

    @Test func asksAppleAgainWithoutTheState() {
        #expect(VenueDetails.searches(name: "The Fillmore", city: "San Francisco", state: "CA") == ["The Fillmore, San Francisco, CA", "The Fillmore, San Francisco"])
        #expect(VenueDetails.searches(name: "Paradiso", city: "Amsterdam", state: nil) == ["Paradiso, Amsterdam"])
        #expect(!VenueDetails.isSamePlace(name: "The Fillmore", city: "San Francisco", foundName: "Shake Shack", foundCity: "San Francisco"))
    }

    @Test func nearbyIsMeasuredFromTheVenueOnly() {
        #expect(VenueMapState.venue(spot).nearbyCenter == spot)
        for state in [VenueMapState.city(city), .loading, .hidden, .notFound, .unreachable] { #expect(state.nearbyCenter == nil) }
    }

    @Test func nearbySaysWhy() {
        #expect(VenueNearbyState.decide(bars: 3, restaurants: 0) == .places)
        #expect(VenueNearbyState.decide(bars: nil, restaurants: 2) == .places)
        #expect(VenueNearbyState.decide(bars: 0, restaurants: 0) == .nothing)
        #expect(VenueNearbyState.decide(bars: 0, restaurants: nil) == .unreachable)
        #expect(VenueNearbyState.decide(bars: nil, restaurants: nil) == .unreachable)
    }

    @Test func theAnswerCarriesTheCity() throws {
        let json = #"{"ok":true,"venue":null,"checkedAt":null,"cityAt":{"lat":43.6,"lng":-116.2}}"#
        #expect(try JSONDecoder().decode(VenueVisitAnswer.self, from: Data(json.utf8)) == VenueVisitAnswer(cityAt: city))
        let none = #"{"ok":true,"venue":{"name":"X","lat":null},"cityAt":null}"#
        #expect(try JSONDecoder().decode(VenueVisitAnswer.self, from: Data(none.utf8)).cityAt == nil)
    }

    // MARK: Cities to suggest

    let known: [VenueCities.Known] = [
        .init(venue: "Red Rocks Amphitheatre", city: "Morrison", state: "Colorado", country: "United States"),
        .init(venue: "Red Rocks Amphitheatre", city: "Morrison", country: "United States"),
        .init(venue: "The Fillmore", city: "San Francisco", state: "CA"),
        .init(venue: "The Fillmore", city: "Philadelphia", state: "PA"),
        .init(venue: "The Fillmore", city: "Philadelphia", state: "PA"),
        .init(venue: "Paradiso", city: "Amsterdam", country: "Netherlands"),
        .init(venue: "Somewhere", city: ""),
    ]

    @Test func theCityOfAVenueYouKnow() {
        #expect(VenueCities.suggestions(for: "red rocks amphitheater ", in: known) == ["Morrison, CO"], "one place, however it's stored")
        #expect(VenueCities.suggestions(for: "Red Rocks", in: known) == ["Morrison, CO"])
        #expect(VenueCities.suggestions(for: "Paradiso", in: known) == ["Amsterdam, Netherlands"])
    }

    @Test func twoCitiesAreBothOffered() {
        #expect(VenueCities.suggestions(for: "Fillmore", in: known) == ["Philadelphia, PA", "San Francisco, CA"])
        #expect(VenueCities.suggestions(for: "Fillmore", in: known, limit: 1) == ["Philadelphia, PA"])
    }

    @Test func nothingWhenItIsntKnown() {
        for venue in ["", "The", "Red", "Rocks", "Somewhere", "Ryman Auditorium"] {
            #expect(VenueCities.suggestions(for: venue, in: known) == [])
        }
    }

    @Test func fromTheBucketListToo() {
        let venue = BucketListVenue(data: ["venueKey": "the gorge amphitheatre::george", "venueName": "The Gorge Amphitheatre", "venueCity": "George", "venueState": "WA"])
        #expect(VenueCities.suggestions(for: "Gorge Amphitheatre", in: VenueCities.known(shows: [], bucketList: [venue])) == ["George, WA"])
    }
}
