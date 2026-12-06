import Testing
@testable import DesignSystem

/// Tile rows always fill the width: no lone tile under full rows
/// ("Need to align these boxes", Stats → All time's seven tiles).
@Suite struct StatGridTests {
    @Test func sevenTilesThreeAcrossAreThreeTwoTwo() {
        #expect(StatGrid.rowSizes(count: 7, maxColumns: 3) == [3, 2, 2])
    }

    @Test func rowsDifferByAtMostOneAndFullerFirst() {
        for columns in 1...4 {
            for count in 1...12 {
                let sizes = StatGrid.rowSizes(count: count, maxColumns: columns)
                #expect(sizes.reduce(0, +) == count)
                #expect(sizes.allSatisfy { $0 <= columns })
                #expect((sizes.max() ?? 0) - (sizes.min() ?? 0) <= 1)
                #expect(sizes == sizes.sorted(by: >))
                #expect(sizes.count == (count + columns - 1) / columns, "as few rows as the columns allow")
            }
        }
    }

    @Test func examples() {
        #expect(StatGrid.rowSizes(count: 4, maxColumns: 3) == [2, 2])
        #expect(StatGrid.rowSizes(count: 5, maxColumns: 3) == [3, 2])
        #expect(StatGrid.rowSizes(count: 6, maxColumns: 3) == [3, 3])
        #expect(StatGrid.rowSizes(count: 5, maxColumns: 4) == [3, 2])
        #expect(StatGrid.rowSizes(count: 3, maxColumns: 4) == [3])
        #expect(StatGrid.rowSizes(count: 0, maxColumns: 3) == [])
    }
}
