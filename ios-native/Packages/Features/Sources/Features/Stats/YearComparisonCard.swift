import Core
import DesignSystem
import SwiftUI

/// One year against the year before (4.2, option B, picked 2026-12-07;
/// restyled as tiles 2026-12-10): shows, bands and venues as stat tiles with
/// the year before under each, each year's top band and top
/// venue, and the average show rating, every number the server's
/// (`YearComparison`, from `userStats.years`). It replaced Shows by year.
/// The top band and venue open your shows of them that year.
struct YearComparisonCard: View {
    let comparison: YearComparison
    @Environment(\.dynamicTypeSize) private var typeSize
    @Environment(AppRouter.self) private var router

    private var current: YearStats { comparison.current }
    private var prior: YearStats? { comparison.prior }

    var body: some View {
        VStack(alignment: .leading, spacing: Space.x4) {
            // The same tiles as All time (DESIGN-RULES.md): this year's
            // number, the year before under it. 3 + 1 with the average.
            StatGrid(tiles, columns: 3)
            topPair("Top band", current.topBands.first, prior?.topBands.first, kind: .band)
            topPair("Top venue", current.topVenues.first, prior?.topVenues.first, kind: .venue)
        }
        .padding(.vertical, Space.x1)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(comparison.title)
    }

    // MARK: Counts

    var tiles: [StatTile.Model?] {
        var average: StatTile.Model?
        if let rating = NumberText.rating(current.avgShowRating), current.ratedShowCount > 0 {
            let before = prior.flatMap { $0.ratedShowCount > 0 ? NumberText.rating($0.avgShowRating) : nil }
            average = StatTile.Model(
                value: "★ \(rating)", label: "avg rating", accent: true,
                detail: before.map { "★ \($0) in \(comparison.previous)" } ?? "none in \(comparison.previous)",
                spoken: "Average show rating: \(rating) in \(comparison.year)"
                    + (before.map { ", \($0) in \(comparison.previous)" } ?? ", none in \(comparison.previous)"))
        }
        return [
            tile(current.showCount, prior?.showCount ?? 0, one: "show", many: "shows", accent: true),
            tile(current.bandCount, prior?.bandCount ?? 0, one: "band", many: "bands"),
            tile(current.venueCount, prior?.venueCount ?? 0, one: "venue", many: "venues"),
            average,
        ]
    }

    /// This year's count, with the year before as the tile's detail line.
    private func tile(_ now: Int, _ before: Int, one: String, many: String, accent: Bool = false) -> StatTile.Model? {
        guard now > 0 else { return nil }
        let label = now == 1 ? one : many
        return StatTile.Model(
            value: now.formatted(), label: label, accent: accent,
            detail: before > 0 ? "\(before.formatted()) in \(comparison.previous)" : "none in \(comparison.previous)",
            spoken: "\(many.capitalized): \(now.formatted()) in \(comparison.year), \(before.formatted()) in \(comparison.previous)")
    }

    // MARK: Top band and venue

    private func topPair(_ label: String, _ now: NameCount?, _ before: NameCount?, kind: ShowsFilter.Kind) -> some View {
        VStack(alignment: .leading, spacing: Space.x2) {
            // A stat tile's label: lowercase, secondary (DESIGN-RULES.md).
            Text(label.lowercased())
                .font(.jakarta(size: 12, weight: .medium, relativeTo: .caption))
                .foregroundStyle(Color.textSecondary)
                .accessibilityHidden(true)
            let layout = typeSize.isAccessibilitySize
                ? AnyLayout(VStackLayout(alignment: .leading, spacing: Space.x2))
                : AnyLayout(HStackLayout(alignment: .top, spacing: Space.x2))
            layout {
                topCell(label, now, year: comparison.year, strong: true, kind: kind)
                topCell(label, before, year: comparison.previous, strong: false, kind: kind)
            }
        }
    }

    @ViewBuilder private func topCell(_ label: String, _ entry: NameCount?, year: String, strong: Bool, kind: ShowsFilter.Kind) -> some View {
        let shape = RoundedRectangle.brand(Radius.tile)
        if let entry {
            // A Button, not a NavigationLink: two links in one List row both
            // answer a tap anywhere in it (the last one wins) and List adds
            // its own chevron outside each cell.
            Button {
                router.push(.myShows(ShowsFilter(kind: kind, title: entry.name, year: Int(year))))
            } label: {
                HStack(alignment: .center, spacing: Space.x2) {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(entry.name)
                            .font(.jakarta(size: 15, weight: .semibold, relativeTo: .body))
                            .foregroundStyle(Color.textPrimary)
                            .lineLimit(2)
                            .multilineTextAlignment(.leading)
                        Text("\(year) · ×\(entry.count.formatted())")
                            .font(.number(.caption, weight: .semibold))
                            .foregroundStyle(strong ? Color.brand : Color.textSecondary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    Image(systemName: "chevron.right")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(Color.textMuted)
                        .accessibilityHidden(true)
                }
                .frame(maxWidth: .infinity, minHeight: TouchTarget.minimum, alignment: .leading)
                .padding(Space.x2 + 2)
                .background(Color.surface, in: shape)
                .overlay(shape.strokeBorder(Color.borderSubtle))
                .contentShape(shape)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("\(label) in \(year): \(entry.name), \(entry.count == 1 ? "1 show" : "\(entry.count) shows")")
            .accessibilityHint("Opens your shows of it in \(year)")
        } else {
            Text("No shows in \(year)")
                .font(.jakarta(size: 13, relativeTo: .footnote))
                .foregroundStyle(Color.textMuted)
                .frame(maxWidth: .infinity, minHeight: TouchTarget.minimum, alignment: .leading)
                .padding(Space.x2 + 2)
                .overlay(shape.strokeBorder(Color.borderSubtle))
        }
    }
}
