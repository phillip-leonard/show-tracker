import Testing
@testable import DesignSystem

/// One shape per kind of date and rating (DESIGN-RULES.md, 2026-12-10).
@Suite struct DisplayFormatTests {
    @Test func dates() {
        #expect(ShowDateFormat.short.string("2026-11-22") == "Nov 22, 2026")
        #expect(ShowDateFormat.short.string("2026-11-22", withinYear: true) == "Nov 22")
        #expect(ShowDateFormat.card.string("2026-11-22") == "Sun · Nov 22, 2026")
        #expect(ShowDateFormat.card.string("2026-08-07", withinYear: true) == "Fri · Aug 7")
        #expect(ShowDateFormat.spoken("2026-11-22") == "November 22, 2026")
        #expect(ShowDateFormat.short.string("") == "")
        #expect(ShowDateFormat.short.string("22-11-2026") == "22-11-2026", "a date it can't read stays as stored")
        #expect(ShowDateFormat.short.string("2026-02-30") == "2026-02-30")
    }

    @Test func ranges() {
        #expect(ShowDateFormat.range("2025-07-04", "2025-07-05") == "Jul 4 – 5, 2025")
        #expect(ShowDateFormat.range("2025-06-30", "2025-07-02") == "Jun 30 – Jul 2, 2025")
        #expect(ShowDateFormat.range("2025-12-30", "2026-01-01") == "Dec 30, 2025 – Jan 1, 2026")
        #expect(ShowDateFormat.range("2025-07-04", "2025-07-04") == "Jul 4, 2025")
        #expect(ShowDateFormat.range("2025-07-04", "") == "Jul 4, 2025")
    }

    @Test func ratings() {
        #expect(RatingFormat.text(8) == "★ 8")
        #expect(RatingFormat.text(8.66) == "★ 8.7")
        #expect(RatingFormat.text(4.5, outOf: 5) == "★ 4.5/5")
        #expect(RatingFormat.spoken(9) == "rated 9 out of 10")
    }
}
