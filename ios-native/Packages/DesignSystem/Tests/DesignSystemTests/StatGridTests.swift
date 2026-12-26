import Testing
@testable import DesignSystem

/// Every row of tiles fills the width, and none holds a single tile
/// (decided 2026-12-26), except a grid of one, or an odd last tile when
/// rows are two across.
@MainActor @Suite struct StatGridTests {
    @Test(arguments: [
        (1, [1]), (2, [2]), (3, [3]), (4, [2, 2]), (5, [3, 2]), (6, [3, 3]), (7, [3, 2, 2]), (8, [3, 3, 2]),
        (9, [3, 3, 3]), (10, [3, 3, 2, 2]), (11, [3, 3, 3, 2]), (12, [3, 3, 3, 3]),
    ])
    func rowsUpToThreeAcross(count: Int, rows: [Int]) {
        #expect(StatGrid.rowSizes(count: count) == rows)
        #expect(rows.reduce(0, +) == count)
        #expect(count == 1 || !rows.contains(1), "no tile alone")
    }

    @Test(arguments: 1...12)
    func rowsTwoAcross(count: Int) {
        let rows = StatGrid.rowSizes(count: count, columns: 2)
        #expect(rows.reduce(0, +) == count)
        #expect(rows.dropLast().allSatisfy { $0 == 2 })
        #expect(rows.last == (count % 2 == 0 ? 2 : 1), "an odd last tile takes the whole row")
    }

    @Test func noTilesNoRows() {
        #expect(StatGrid.rowSizes(count: 0) == [])
        #expect(StatGrid.rowSizes(count: 0, columns: 2) == [])
    }

    /// Seven tiles with one empty are laid out as six.
    @Test func rowsAreCountedAfterEmptyTilesAreDropped() {
        let grid = StatGrid((1...7).map { StatTile.Model(value: $0 == 4 ? "0" : "\($0)", label: "tile \($0)") })
        #expect(StatGrid.rowSizes(count: grid.tiles.count) == [3, 3])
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
