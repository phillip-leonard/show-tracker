import Core
import DesignSystem
import SwiftUI

/// "Your night": at the top of a show for the week after it (native 4.2.3;
/// the web's ShowRecapCard.jsx). What the night was, who was there, a
/// rating and an image to share. A number that isn't known isn't there.
struct ShowRecapCard: View {
    @Environment(ShowsStore.self) private var store
    @Environment(FriendsStore.self) private var friends
    let show: Show
    let recap: ShowCardFacts.Recap
    /// Accounts only: the server draws the image from the stored show.
    let canShare: Bool
    let onClose: () -> Void
    @State private var sharing = false
    @State private var rated = 0

    static let dismissedKey = "recapDismissedShows"

    static func isClosed(_ id: String, in stored: String) -> Bool {
        stored.split(separator: "\n").contains { $0 == id }
    }

    /// The newest 50: a card is only ever up for a week.
    static func closing(_ id: String, in stored: String) -> String {
        (stored.split(separator: "\n").map(String.init).filter { $0 != id } + [id]).suffix(50).joined(separator: "\n")
    }

    static func tiles(_ recap: ShowCardFacts.Recap) -> [StatTile.Model] {
        [
            .count(recap.songs, one: "song", many: "songs"),
            .count(recap.newForYou, one: "new for you", many: "new for you", accent: true),
            .count(recap.bustouts, one: "bustout", many: "bustouts"),
            .count(recap.jamcharts, one: "jam-chart version", many: "jam-chart versions"),
            // Not the band's name: a tile's label is shown in lower case.
            .count(recap.timesSeen, one: "time seeing them", many: "times seeing them"),
        ].compactMap { $0 }
    }

    private var friendsLine: String? {
        let names = show.taggedFriendUids.filter { !friends.isBlocked($0) }.compactMap { friends.name(of: $0) }
        return names.isEmpty ? nil : "With \(names.formatted(.list(type: .and)))"
    }

    var body: some View {
        VStack(alignment: .leading, spacing: Space.x3) {
            HStack {
                Text("Your night").font(.jakarta(size: 20, weight: .bold, relativeTo: .title3))
                    .accessibilityAddTraits(.isHeader)
                Spacer(minLength: 0)
                Button(action: onClose) {
                    Image(systemName: "xmark")
                        .foregroundStyle(Color.textMuted)
                        .frame(minWidth: TouchTarget.minimum, minHeight: TouchTarget.minimum)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Close this recap")
            }
            StatGrid(Self.tiles(recap))
            if let friendsLine {
                Label(friendsLine, systemImage: "person.2").font(.brand(.sm)).foregroundStyle(Color.textSecondary)
            }
            ViewThatFits(in: .horizontal) {
                HStack(spacing: Space.x2) { buttons }
                VStack(alignment: .leading, spacing: Space.x2) { buttons }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .brandCard(radius: Radius.card)
        .sensoryFeedback(.success, trigger: rated)
        .sheet(isPresented: $sharing) { ShowRecapShareSheet(show: show) }
    }

    @ViewBuilder private var buttons: some View {
        if show.rating == nil {
            RatingMenu(title: "Show rating", rating: nil, prompt: "Rate the night") { value in
                if case .success(let change) = ShowFieldEdit.rating(.rating, value) {
                    store.update(change, showId: show.id)
                    rated += 1
                }
            }
        }
        if canShare {
            Button { sharing = true } label: { Label("Share", systemImage: "square.and.arrow.up") }
                .buttonStyle(.brandSecondary)
        }
    }
}

/// The recap as an image, drawn by `my-poster`, to save or share.
private struct ShowRecapShareSheet: View {
    @Environment(ShowsStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    let show: Show

    var body: some View {
        let posters = store.posters
        NavigationStack {
            ScrollView {
                ServerPosterImages(
                    requestKey: show.id,
                    fileBase: "\(ServerPosterImages.slug(show.artist, fallback: "show"))-\(show.isoDate)",
                    alt: "Your night with \(show.artist)",
                    imageSubject: "\(show.artist) at \(show.venue)",
                    linkNote: "Your rating, notes and friends aren't on it.",
                    draw: { kind throws(APIError) in
                        guard let posters else { throw .offline }
                        return try await posters.image(showId: show.id, kind: kind)
                    },
                    drawingLabel: "Drawing your night…"
                )
                .padding(Space.x4)
                .frame(maxWidth: .infinity)
            }
            .brandScreen()
            .navigationTitle("Share your night")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } } }
        }
    }
}
