import Testing
@testable import DesignSystem

/// The show card's model (4.0.100): fewer accents on the card, the same
/// facts for VoiceOver, and a date that leaves out the year only under a
/// year header.
@MainActor @Suite struct ShowCardTests {
    static let model = ShowCard.Model(
        band: "Phish", date: "2026-11-22", spokenDate: "November 22, 2026", venue: "Madison Square Garden",
        city: "New York", songCount: 19, newForYou: 4, bustouts: 3, friends: 2, rating: "9")

    @Test func bustoutsAreNotATagButAreSpoken() {
        let tags = Self.model.tags.map(\.text)
        #expect(tags == ["4 new for you", "+2 friends"])
        #expect(Self.model.spoken.contains("3 bustouts"))
    }

    @Test func tagsAreTintedAndPlain() {
        #expect(Self.model.tags.map(\.style) == [.tint, .plain])
    }

    @Test func ratingIsSpokenOutOfTen() {
        #expect(Self.model.spoken.contains("rated 9 out of 10"))
        var unrated = Self.model
        unrated.rating = nil
        #expect(!unrated.spoken.contains("rated"))
    }

    @Test func noDataNoTag() {
        var bare = Self.model
        bare.newForYou = 0
        bare.friends = nil
        #expect(bare.tags.isEmpty)
    }

    @Test func dateWithinAYearLeavesTheYearOut() {
        #expect(ShowCard.Model.cardDate("2026-11-22", style: .withinYear) == "Sun · Nov 22")
        #expect(ShowCard.Model.cardDate("2026-11-22", style: .full) == "Sun · Nov 22, 2026")
        #expect(ShowCard.Model.cardDate("1997-11-22", style: .full) == "Sat · Nov 22, 1997")
        #expect(ShowCard.Model.cardDate("2024-02-29", style: .withinYear) == "Thu · Feb 29")
    }

    @Test func aDateThatIsntAnISODayIsShownAsItIs() {
        for value in ["No date", "22-11-2026", "2026-02-30", "2026-1-5", ""] {
            #expect(ShowCard.Model.cardDate(value, style: .full) == value, "\(value)")
        }
    }

    @Test func theSpokenDateDoesntChange() {
        var within = Self.model
        within.dateStyle = .withinYear
        #expect(within.spoken == Self.model.spoken)
        #expect(within.spoken.hasPrefix("Phish, November 22, 2026"))
    }
}
