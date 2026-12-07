import Core
import DesignSystem
import SwiftUI

// Long-press menus (3.3, 3.4): rate a show, follow or unfollow its band and
// tag friends from a show card; follow or unfollow a band and open its page
// from a band row on Stats. Each goes through the write the show page and
// band page already use: the rating is one field (`ShowFieldEdit`,
// `ShowsStore.update`), a follow is `FollowFlow` (`BandAlertsService`), and
// tags are `TagFriendsSheet` (`friends.js tag`). No server change.

/// What a menu can't hold itself, one per tab (`TabStack`): the tag-friends
/// sheet, the follow flow (its push offer and message) and the notice.
@MainActor
@Observable
final class QuickActions {
    /// The show whose tag-friends sheet is open.
    var tagging: Show?
    var notice: String?
    let follow = FollowFlow()
}

extension View {
    /// Hosts `QuickActions` for the screens on one tab.
    func quickActionsHost() -> some View {
        modifier(QuickActionsHost())
    }
}

private struct QuickActionsHost: ViewModifier {
    @Environment(SessionStore.self) private var session
    @State private var actions = QuickActions()

    func body(content: Content) -> some View {
        @Bindable var actions = actions
        content
            .environment(actions)
            .sheet(item: $actions.tagging) { show in
                TagFriendsSheet(target: .show(show.id), band: show.artist, alreadyTagged: show.taggedFriendUids) {
                    actions.notice = $0
                }
            }
            .notice($actions.notice)
            .followFlow(actions.follow, session: session)
    }
}

/// The long-press menu on a stored show's card: Rate show, Follow or
/// Unfollow its band, Tag friends. Guests can rate and follow (D-2) but not
/// tag; a show with no band has nothing to follow.
struct ShowQuickActionsMenu: View {
    @Environment(ShowsStore.self) private var store
    @Environment(SessionStore.self) private var session
    @Environment(QuickActions.self) private var actions: QuickActions?
    let show: Show
    /// Called after a rating is saved, for the row's haptic.
    let rated: () -> Void

    private var isGuest: Bool { session.user?.isAnonymous == true }
    private var band: String { show.artist.trimmingCharacters(in: .whitespaces) }

    var body: some View {
        Menu {
            Picker("Show rating", selection: Binding(get: { show.rating }, set: rate)) {
                ForEach((1...10).reversed(), id: \.self) { n in Text("\(n)").tag(Int?.some(n)) }
                Text("No rating").tag(Int?.none)
            }
            .pickerStyle(.inline)
        } label: {
            Label(show.rating.map { "Rate show (\($0))" } ?? "Rate show", systemImage: show.rating == nil ? "star" : "star.fill")
        }
        if let actions, !band.isEmpty, session.user != nil {
            let following = BandFollows.isFollowing(band, in: session.profile?.favoriteArtists ?? [])
            Button {
                Task { await actions.follow.toggle(band, session: session) }
            } label: {
                Label(following ? "Unfollow \(band)" : "Follow \(band)", systemImage: following ? "bell.slash" : "bell")
            }
            .disabled(actions.follow.busy)
        }
        if let actions, !isGuest, session.user != nil {
            Button { actions.tagging = show } label: {
                Label("Tag friends", systemImage: "person.badge.plus")
            }
        }
    }

    private func rate(_ value: Int?) {
        // 1–10 or nil from the picker: never refused.
        if case .success(let change) = ShowFieldEdit.rating(.rating, value) {
            store.update(change, showId: show.id)
            rated()
        }
    }
}

/// The long-press menu on a band row on Stats: Follow or Unfollow, and the
/// band's page.
struct BandQuickActionsMenu: View {
    @Environment(SessionStore.self) private var session
    @Environment(AppRouter.self) private var router
    @Environment(QuickActions.self) private var actions: QuickActions?
    let band: String

    var body: some View {
        let name = band.trimmingCharacters(in: .whitespaces)
        if let actions, !name.isEmpty, session.user != nil {
            let following = BandFollows.isFollowing(name, in: session.profile?.favoriteArtists ?? [])
            Button {
                Task { await actions.follow.toggle(name, session: session) }
            } label: {
                Label(following ? "Unfollow \(name)" : "Follow \(name)", systemImage: following ? "bell.slash" : "bell")
            }
            .disabled(actions.follow.busy)
        }
        if !name.isEmpty {
            Button {
                router.push(.band(slug: BandDirectory.slug(forArtist: name)))
            } label: {
                Label("Open band page", systemImage: "guitars")
            }
        }
    }
}

/// A small bell after a band you follow, on Stats' band rows, so a follow
/// from the menu shows on the row at once.
struct FollowingMark: View {
    var body: some View {
        Image(systemName: "bell.fill")
            .font(.system(size: 11, weight: .semibold))
            .foregroundStyle(Color.brand)
            .accessibilityLabel("Following")
    }
}
