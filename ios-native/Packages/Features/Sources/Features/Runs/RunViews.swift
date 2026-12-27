import Core
import DesignSystem
import SwiftUI

// Runs (Stage 4, 4-6): two or more nights of one band at one venue, from
// the shows on this phone (`ShowsStore.runs`, the Swift copy of
// lib/runIndex.js). Guests too: it's their own data.

/// Library → Runs, and `/stats/runs`.
struct RunListView: View {
    @Environment(ShowsStore.self) private var store

    var body: some View {
        let runs = store.runs
        List {
            Section {
                ForEach(runs) { run in
                    NavigationLink(value: AppRoute.run(key: run.key)) { RunRow(run: run) }
                }
            } footer: {
                SectionFooter {
                    if !runs.isEmpty { Text("Two or more nights in a row at one venue.") }
                }
            }
            .brandRow()
        }
        .overlay {
            if !store.showsLoaded {
                LoadingState("Loading your runs")
            } else if runs.isEmpty {
                EmptyState("No runs yet", systemImage: "calendar.day.timeline.left",
                           message: "Log two or more nights in a row at the same venue by the same band and they show up here as a run.")
            }
        }
        .navigationTitle("Runs")
        .navigationBarTitleDisplayMode(.inline)
    }
}

private struct RunRow: View {
    let run: RunIndex.Run

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: Space.x2) {
                Text(run.artistName)
                    .font(.jakarta(size: 15, weight: .semibold, relativeTo: .body))
                    .foregroundStyle(Color.textPrimary)
                Text("\(run.nightCount) nights")
                    .font(.number(.footnote, weight: .semibold))
                    .foregroundStyle(Color.brand)
                if run.noRepeat == true { Tag("no repeats", style: .tint) }
            }
            Text(run.venueName)
                .font(.jakarta(size: 13, relativeTo: .footnote))
                .foregroundStyle(Color.textSecondary)
                .lineLimit(1)
            Text(RunText.range(run.start, run.end))
                .font(.showDate)
                .foregroundStyle(Color.textMuted)
                .accessibilityLabel(RunText.range(run.start, run.end))
        }
        .padding(.vertical, 2)
        .accessibilityElement(children: .combine)
    }
}

/// Where `/runs/?run=` leads.
struct RunScreen: View {
    @Environment(ShowsStore.self) private var store
    @Environment(AppRouter.self) private var router
    let key: String

    var body: some View {
        Group {
            if let run = store.runs.first(where: { $0.key == key }) {
                RunPage(run: run)
            } else if !store.showsLoaded {
                LoadingState("Loading the run")
            } else {
                EmptyState("Run not found", systemImage: "calendar.day.timeline.left",
                           message: "None of your shows make up this run.",
                           actionTitle: "Open on mysetlists.net") { router.show(AppRoute.run(key: key).webURL) }
            }
        }
        .navigationBarTitleDisplayMode(.inline)
    }
}

/// One run (`RunDetailView`): nights, songs and rating, whether it repeated,
/// night by night, the best night, and the combined setlist.
struct RunPage: View {
    @Environment(SessionStore.self) private var session
    let run: RunIndex.Run
    @State private var follow = FollowFlow()

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: Space.x6) {
                VStack(alignment: .leading, spacing: Space.x1) {
                    Text(RunText.range(run.start, run.end))
                        .font(.pageTitle)
                        .foregroundStyle(Color.textPrimary)
                        .accessibilityAddTraits(.isHeader)
                        .scrollingTitleAnchor()
                    NavigationLink(value: AppRoute.band(slug: run.artistSlug)) {
                        Text(run.artistName)
                            .font(.jakarta(size: 15, weight: .semibold, relativeTo: .body))
                            .foregroundStyle(Color.brand)
                    }
                    .buttonStyle(.plain)
                    Text("\(run.nightCount) night\(run.nightCount == 1 ? "" : "s") at \(run.venueName)")
                        .font(.jakarta(size: 14, relativeTo: .subheadline))
                        .foregroundStyle(Color.textSecondary)
                }
                StatCards(cards: [
                    ("\(run.nightCount)", "nights", nil),
                    ("\(run.uniqueSongs)", "unique songs", nil),
                    ("\(run.totalSongs)", "total songs", nil),
                    (run.avgRating.map { RatingFormat.text($0) } ?? "", "avg rating", nil),
                ])
                RepeatsCard(run: run)
                nights
                combined
            }
            .padding(.horizontal, Space.x4)
            .padding(.top, Space.x2)
            .padding(.bottom, Space.x8)
            .frame(maxWidth: 760, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
        .navigationTitle("\(run.artistName) run")
        .scrollingTitle("\(run.artistName) run")
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                BandMoreMenu(artistName: run.artistName, artistSlug: run.artistSlug, follow: follow)
            }
        }
        .followFlow(follow, session: session)
    }

    private var nights: some View {
        VStack(alignment: .leading, spacing: Space.x2) {
            SectionHeader("Night by night")
            ForEach(Array(run.nights.enumerated()), id: \.element.id) { i, night in
                VStack(alignment: .leading, spacing: Space.x2) {
                    NavigationLink(value: AppRoute.show(id: night.showId)) {
                        HStack(spacing: Space.x2) {
                            Text("Night \(i + 1)")
                                .font(.jakarta(size: 15, weight: .bold, relativeTo: .body))
                                .foregroundStyle(Color.textPrimary)
                            Text(ShowDateText.display(night.date))
                                .font(.showDate)
                                .foregroundStyle(Color.textSecondary)
                                .accessibilityLabel(ShowDateText.spoken(night.date))
                            if i == run.bestNightIndex { Tag("Best night", style: .tint) }
                            Spacer(minLength: Space.x2)
                            if let rating = night.rating, rating > 0 {
                                RatingLabel(rating)
                            }
                            Image(systemName: "chevron.right").font(.caption).foregroundStyle(Color.textMuted)
                        }
                        .frame(minHeight: TouchTarget.minimum)
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    if night.hasSetlist {
                        NightSetlist(setlist: night.setlist, artistSlug: run.artistSlug)
                    } else {
                        Text("Setlist not logged for this night.")
                            .font(.jakarta(size: 13, relativeTo: .footnote))
                            .foregroundStyle(Color.textMuted)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(Space.x3)
                .background(Color.surface, in: RoundedRectangle.brand(Radius.card))
            }
        }
    }

    private var combined: some View {
        VStack(alignment: .leading, spacing: Space.x2) {
            SectionHeader("Combined setlist")
            VStack(spacing: 0) {
                ForEach(Array(run.combinedSetlist.enumerated()), id: \.element.id) { i, song in
                    NavigationLink(value: AppRoute.song(artist: run.artistSlug, song: SongIndex.songSlug(song.title))) {
                        BrandRow(song.title, value: RunText.nights(song.nightNumbers), chevron: true)
                    }
                    .buttonStyle(.plain)
                    if i < run.combinedSetlist.count - 1 { Divider().overlay(Color.borderSubtle) }
                }
            }
            .padding(.horizontal, Space.x3)
            .background(Color.surface, in: RoundedRectangle.brand(Radius.card))
        }
    }
}

/// Whether the run repeated anything: the heart of the page.
private struct RepeatsCard: View {
    let run: RunIndex.Run

    var body: some View {
        Group {
            if run.hasIncompleteData {
                Label("At least one night's setlist hasn't been logged yet, so whether this run repeated any songs can't be known.",
                      systemImage: "exclamationmark.triangle")
                    .font(.jakarta(size: 14, relativeTo: .subheadline))
                    .foregroundStyle(Color.textSecondary)
            } else if run.noRepeat == true {
                VStack(alignment: .leading, spacing: 2) {
                    Label("No repeats across \(run.nightCount) nights!", systemImage: "party.popper")
                        .font(.jakarta(size: 16, weight: .bold, relativeTo: .headline))
                        .foregroundStyle(Color.brandOnTint)
                    Text("Every one of the \(run.uniqueSongs) songs played was played once.")
                        .font(.jakarta(size: 14, relativeTo: .subheadline))
                        .foregroundStyle(Color.textSecondary)
                }
            } else {
                VStack(alignment: .leading, spacing: Space.x1) {
                    Text("\(run.repeats.count) song\(run.repeats.count == 1 ? "" : "s") repeated (\(run.uniqueSongs) unique of \(run.totalSongs) total)")
                        .font(.jakarta(size: 14, weight: .semibold, relativeTo: .subheadline))
                        .foregroundStyle(Color.textPrimary)
                    ForEach(run.repeats) { song in
                        (Text(song.title).foregroundStyle(Color.textPrimary).fontWeight(.medium)
                         + Text(": \(RunText.nights(song.nightNumbers))").foregroundStyle(Color.textSecondary))
                            .font(.jakarta(size: 14, relativeTo: .subheadline))
                    }
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(Space.x4)
        .background(run.noRepeat == true ? Color.brandSubtle : Color.surface, in: RoundedRectangle.brand(Radius.card))
        .overlay(RoundedRectangle.brand(Radius.card).stroke(run.noRepeat == true ? Color.brand.opacity(0.4) : .clear))
    }
}

/// One night's setlist by set; each song opens your history with it.
private struct NightSetlist: View {
    let setlist: [Song]
    let artistSlug: String

    var body: some View {
        let groups = SetGroups.group(setlist)
        VStack(alignment: .leading, spacing: Space.x2) {
            ForEach(groups) { group in
                VStack(alignment: .leading, spacing: 2) {
                    if groups.count > 1 || group.label != "Set I" {
                        SetLabel(group.label)
                    }
                    ForEach(group.songs) { song in
                        NavigationLink(value: AppRoute.song(artist: artistSlug, song: SongIndex.songSlug(song.name))) {
                            (Text(song.name.isEmpty ? "Untitled" : song.name).foregroundStyle(Color.textPrimary)
                             + Text(song.tape == true ? " \(song.transitionMark.flatMap { $0.isEmpty ? nil : $0 } ?? ">")" : "")
                                .foregroundStyle(Color.brand).fontWeight(.bold))
                                .font(.jakarta(size: 14, relativeTo: .subheadline))
                                .frame(maxWidth: .infinity, minHeight: 26, alignment: .leading)
                                .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
    }
}

// MARK: - Shared pieces

/// The "…" menu on a run or a tour: follow or unfollow the band (the band
/// page's follow flow, `FollowFlow`), and open its page. No Share: a run or
/// a tour is built from your own shows, so its web page shows whoever opens
/// it their own shows, not yours.
struct BandMoreMenu: View {
    @Environment(SessionStore.self) private var session
    @Environment(AppRouter.self) private var router
    let artistName: String
    let artistSlug: String
    let follow: FollowFlow

    var body: some View {
        let name = artistName.trimmingCharacters(in: .whitespaces)
        Menu {
            if !name.isEmpty {
                let following = BandFollows.isFollowing(name, in: session.profile?.favoriteArtists ?? [])
                Button { Task { await follow.toggle(name, session: session) } } label: {
                    Label(following ? "Unfollow \(name)" : "Follow \(name)", systemImage: following ? "bell.slash" : "bell")
                }
                .disabled(follow.busy || session.user == nil)
            }
            if !artistSlug.isEmpty {
                Button { router.push(.band(slug: artistSlug)) } label: {
                    Label("Open band page", systemImage: "guitars")
                }
            }
        } label: {
            Label("More", systemImage: "ellipsis")
        }
    }
}

enum RunText {
    /// "Aug 29 – 31, 2025" (`ShowDateFormat.range`), or one date when the
    /// range is a single day.
    static func range(_ start: String, _ end: String) -> String {
        ShowDateFormat.range(ShowDate.isoDay(start), ShowDate.isoDay(end))
    }

    /// "Night 2", "Nights 1, 3".
    static func nights(_ numbers: [Int]) -> String {
        "Night\(numbers.count == 1 ? "" : "s") \(numbers.map(String.init).joined(separator: ", "))"
    }
}

/// Figures as tiles: `StatGrid`, like every page.
struct StatCards: View {
    let cards: [(value: String, label: String, detail: String?)]

    var body: some View {
        FigureGrid(figures: cards)
    }
}
