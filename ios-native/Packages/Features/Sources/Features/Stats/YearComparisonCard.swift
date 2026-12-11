import Core
import DesignSystem
import SwiftUI

/// One year against the year before (4.2, option B, picked 2026-12-07):
/// shows, bands and venues in paired bars, each year's top band and top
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
            Grid(alignment: .leading, horizontalSpacing: Space.x3, verticalSpacing: Space.x3) {
                GridRow {
                    Color.clear.gridCellUnsizedAxes([.horizontal, .vertical])
                    yearLabel(comparison.year, strong: true)
                    yearLabel(comparison.previous, strong: false)
                }
                .accessibilityHidden(true)
                pair("Shows", current.showCount, prior?.showCount ?? 0)
                pair("Bands", current.bandCount, prior?.bandCount ?? 0)
                pair("Venues", current.venueCount, prior?.venueCount ?? 0)
            }
            Divider().overlay(Color.borderSubtle)
            topPair("Top band", current.topBands.first, prior?.topBands.first, kind: .band)
            topPair("Top venue", current.topVenues.first, prior?.topVenues.first, kind: .venue)
            if let rating = NumberText.rating(current.avgShowRating), current.ratedShowCount > 0 {
                Divider().overlay(Color.borderSubtle)
                averageRow(rating)
            }
        }
        .padding(.vertical, Space.x2)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(comparison.title)
    }

    // MARK: Counts

    private func yearLabel(_ year: String, strong: Bool) -> some View {
        Text(year)
            .font(.mono(.footnote, weight: .bold))
            .foregroundStyle(strong ? Color.brand : Color.textSecondary)
            .gridColumnAlignment(.trailing)
    }

    /// A count for both years, with a bar each against the larger.
    @ViewBuilder private func pair(_ label: String, _ now: Int, _ before: Int) -> some View {
        GridRow(alignment: .firstTextBaseline) {
            // Lowercase, as a stat tile's label (DESIGN-RULES.md).
            Text(label.lowercased())
                .font(.jakarta(size: 15, weight: .medium, relativeTo: .body))
                .foregroundStyle(Color.textPrimary)
                .frame(maxWidth: .infinity, alignment: .leading)
            Text(now.formatted())
                .font(.mono(.subheadline, weight: .bold))
                .foregroundStyle(Color.brand)
                .gridColumnAlignment(.trailing)
            Text(before.formatted())
                .font(.mono(.subheadline, weight: .semibold))
                .foregroundStyle(Color.textSecondary)
                .gridColumnAlignment(.trailing)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(label): \(now.formatted()) in \(comparison.year), \(before.formatted()) in \(comparison.previous)")
        GridRow {
            PairedBars(now: now, before: before)
                .gridCellColumns(3)
        }
        .accessibilityHidden(true)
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
                            .font(.mono(.caption, weight: .semibold))
                            .foregroundStyle(strong ? Color.brand : Color.textSecondary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    Image(systemName: "chevron.right")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundStyle(Color.textMuted)
                        .accessibilityHidden(true)
                }
                .frame(maxWidth: .infinity, minHeight: TouchTarget.minimum, alignment: .leading)
                .padding(Space.x3)
                .background(Color.surfaceHover, in: shape)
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
                .padding(Space.x3)
                .overlay(shape.strokeBorder(Color.borderSubtle))
        }
    }

    // MARK: Average

    private func averageRow(_ rating: String) -> some View {
        let before = prior.flatMap { $0.ratedShowCount > 0 ? NumberText.rating($0.avgShowRating) : nil }
        return HStack(alignment: .firstTextBaseline, spacing: Space.x3) {
            Text("avg rating")
                .font(.jakarta(size: 15, weight: .medium, relativeTo: .body))
                .foregroundStyle(Color.textPrimary)
            Spacer(minLength: Space.x2)
            Text(rating)
                .font(.mono(.subheadline, weight: .bold))
                .foregroundStyle(Color.brand)
            Text(before ?? "–")
                .font(.mono(.subheadline, weight: .semibold))
                .foregroundStyle(Color.textSecondary)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Average show rating: \(rating) in \(comparison.year)"
                            + (before.map { ", \($0) in \(comparison.previous)" } ?? ", none in \(comparison.previous)"))
    }
}

/// Two bars against the larger of the two: the year in mint, the year
/// before muted.
private struct PairedBars: View {
    let now: Int
    let before: Int

    var body: some View {
        let most = Double(max(now, before, 1))
        GeometryReader { geo in
            VStack(alignment: .leading, spacing: 3) {
                bar(Color.brand, width: geo.size.width * Double(now) / most)
                bar(Color.textMuted.opacity(0.6), width: geo.size.width * Double(before) / most)
            }
        }
        .frame(height: 13)
    }

    private func bar(_ color: Color, width: CGFloat) -> some View {
        Capsule().fill(color).frame(width: max(width, 0), height: 5)
    }
}
