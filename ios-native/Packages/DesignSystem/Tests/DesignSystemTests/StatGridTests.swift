import Testing
@testable import DesignSystem

/// Tiles sit in 2 or 3 equal columns, never mixed; a short last row keeps
/// its tiles at column width (decided 2026-12-10: "3 columns" for Stats'
/// seven totals, 3 + 3 + 1).
@MainActor @Suite struct StatGridTests {
    @Test func sevenTilesThreeAcrossAreThreeThreeOne() {
        #expect(StatGrid.rowSizes(count: 7, columns: 3) == [3, 3, 1])
    }

    @Test func rowsAreFullExceptTheLast() {
        for columns in 2...3 {
            for count in 1...12 {
                let sizes = StatGrid.rowSizes(count: count, columns: columns)
                #expect(sizes.reduce(0, +) == count)
                #expect(sizes.dropLast().allSatisfy { $0 == columns })
                #expect((sizes.last ?? 0) <= columns)
            }
        }
    }

    @Test func columnsByCount() {
        #expect(StatGrid.columns(for: 4) == 2, "four tiles are 2 + 2")
        for count in [1, 2, 3, 5, 6, 7, 8, 9] { #expect(StatGrid.columns(for: count) == 3) }
    }

    @Test func noDataIsNeverATile() {
        let grid = StatGrid([
            .init(value: "12", label: "Shows"),
            .init(value: "0", label: "gap"),
            .init(value: "", label: "first show"),
            .init(value: "–", label: "last show"),
            nil,
        ])
        #expect(grid.tiles.map(\.value) == ["12"])
        #expect(StatGrid(Array(repeating: StatTile.Model(value: "1", label: "x"), count: 4), columns: 5).columns == 3)
    }

    @Test func aTileWithAKeyIsTappableAndKeepsItsIdentity() {
        let plain = StatTile.Model.count(3, one: "show", many: "shows")
        #expect(plain?.key == nil, "no key: a plain tile, even in a grid with an action")
        #expect(plain?.id == "shows")
        let one = StatTile.Model.count(1, one: "artist", many: "artists", key: "artists", hint: "Shows your shows by artist")
        let many = StatTile.Model.count(42, one: "artist", many: "artists", key: "artists", hint: "Shows your shows by artist")
        #expect(one?.id == many?.id, "the key, not the singular or plural label, identifies the tile")
        #expect(many?.hint == "Shows your shows by artist")
        #expect(StatTile.Model.count(0, one: "venue", many: "venues", key: "venues") == nil, "zero is still left out")
        let tapped = StatTile.Model(value: "8.4", label: "avg rating").tapping("rating", hint: "Opens your top-rated shows")
        #expect(tapped.key == "rating" && tapped.value == "8.4")
    }
}
