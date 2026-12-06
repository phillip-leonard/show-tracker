import Foundation
import Testing
@testable import Core

/// `community-rating`'s answer (5.60.54), as the function sends it
/// (tests/setlists/communityRating.test.js pins the server side).
struct CommunityRatingTests {
    @Test func decodesTheAnswerAndReadsWell() throws {
        let json = #"{"ok":true,"rating":{"site":"elgoose.net","label":"El Goose","average":4.3,"scale":5,"count":20,"url":"https://elgoose.net/setlists/x.html"}}"#
        let answer = try JSONDecoder().decode(CommunityRating.Answer.self, from: Data(json.utf8))
        let rating = try #require(answer.rating)
        #expect(rating.averageText == "4.3")
        #expect(rating.countText == "20 ratings")
        #expect(rating.spoken == "El Goose fans rate this show 4.3 out of 5, from 20 ratings")
    }

    @Test func noScoreIsNil() throws {
        let answer = try JSONDecoder().decode(CommunityRating.Answer.self, from: Data(#"{"ok":true,"rating":null}"#.utf8))
        #expect(answer.rating == nil)
    }

    @Test func wholeNumbersAndOneRating() throws {
        let r = CommunityRating(site: "elgoose.net", label: "El Goose", average: 4, scale: 5, count: 1, url: "")
        #expect(r.averageText == "4")
        #expect(r.countText == "1 rating")
    }
}
