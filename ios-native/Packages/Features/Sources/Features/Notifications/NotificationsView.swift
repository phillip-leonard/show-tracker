import Core
import DesignSystem
import SwiftUI

/// The inbox (Stage 3, Part 4), the web's Notification Center: replies,
/// likes and mentions, meetup joins, anniversaries and band alerts, newest
/// first, with All, Band alerts and Friends (Part 5, SF10), and the way to
/// Alert settings. Above them, what waits for an answer
/// (tags, suggestions, friend requests), so it's all in one place. Opening
/// a notification marks it read and goes where it's about.
struct NotificationsView: View {
    @Environment(NotificationsStore.self) private var inbox
    @Environment(FriendsStore.self) private var friends
    @Environment(ShowsStore.self) private var shows
    @Environment(SessionStore.self) private var session
    @Environment(AppRouter.self) private var router
    @State private var filter: Filter = .all
    @State private var notice: String?
    @State private var flow = AddFlow()

    enum Filter: Hashable { case all, bands, friends }

    private var isGuest: Bool { session.user?.isAnonymous == true }
    private var visible: [AppNotification] {
        switch filter {
        case .all: inbox.notifications
        case .bands: inbox.bandAlerts
        case .friends: inbox.fromFriends
        }
    }

    /// "Band alerts · 2": the unread ones in a filter, so its dot count is
    /// readable before switching.
    private func label(_ title: String, _ list: [AppNotification]) -> String {
        let unread = list.filter { !$0.read }.count
        return unread > 0 ? "\(title) · \(unread)" : title
    }

    var body: some View {
        List {
            if !isGuest {
                ShowsToConfirmSection(notice: $notice, flow: flow)
                if !friends.incoming.isEmpty {
                    Section {
                        Button {
                            // Back to the Friends tab's root, where requests are answered.
                            router.paths[.friends] = []
                        } label: {
                            HStack {
                                Label(friends.incoming.count == 1 ? "1 friend request" : "\(friends.incoming.count) friend requests",
                                      systemImage: "person.badge.plus")
                                Spacer()
                                Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Color.textMuted)
                            }
                        }
                    }
                    .brandRow()
                }
            }

            Section {
                if !inbox.loaded {
                    HStack { Spacer(); ProgressView("Loading notifications…"); Spacer() }
                } else if let problem = inbox.loadProblem, inbox.notifications.isEmpty {
                    Text(problem).foregroundStyle(Color.textSecondary)
                } else if visible.isEmpty {
                    emptyState
                }
                ForEach(visible) { n in
                    NotificationRow(notification: n, destination: NotificationDestination.of(n, myShows: shows.shows)) {
                        open(n)
                    }
                }
            } header: {
                Picker("Show", selection: $filter) {
                    Text(label("All", inbox.notifications)).tag(Filter.all)
                    Text(label("Band alerts", inbox.bandAlerts)).tag(Filter.bands)
                    Text(label("Friends", inbox.fromFriends)).tag(Filter.friends)
                }
                .pickerStyle(.segmented)
                .textCase(nil)
                .padding(.bottom, Space.x2)
            }
            .brandRow()

            AnniversaryCalendarSection()
        }
        .navigationTitle("Notifications")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItem(placement: .primaryAction) {
                NavigationLink { AlertSettingsView() } label: {
                    Label("Alert settings", systemImage: "slider.horizontal.3")
                }
            }
            if inbox.unreadCount > 0 {
                ToolbarItem(placement: .primaryAction) {
                    Button("Mark all read") { inbox.markAllRead() }
                }
            }
        }
        .notice($notice)
        .addOutcomeHandling(flow) { route in
            guard let route else { return }
            router.tab = .shows
            router.paths[.shows] = [route]
        }
    }

    private var emptyState: some View {
        VStack(alignment: .leading, spacing: Space.x2) {
            Text(emptyTitle)
                .font(.brand(.base, weight: .semibold))
            Text(emptyDetail)
                .font(.brand(.sm))
                .foregroundStyle(Color.textSecondary)
        }
        .padding(.vertical, Space.x2)
    }

    private var emptyTitle: String {
        switch filter {
        case .all: "No notifications yet"
        case .bands: "No band alerts yet"
        case .friends: "Nothing from friends yet"
        }
    }

    private var emptyDetail: String {
        switch filter {
        case .all: "Replies and likes on your comments and photos, and news from the bands you follow, show up here."
        case .bands: "Follow a band and you'll see it here when they announce a tour, a date at a venue on your bucket list, or a show going on sale near you."
        case .friends: "Replies, likes and mentions on your comments and photos, and friends joining your meetups, show up here."
        }
    }

    private func open(_ n: AppNotification) {
        inbox.markRead(n.id)
        switch NotificationDestination.of(n, myShows: shows.shows) {
        case .route(let tab, let route):
            router.tab = tab
            router.paths[tab] = [route]
        case .web(let url):
            router.show(url)
        case .none:
            break
        }
    }
}

/// One notification: its icon, message and time; a tour's dates and an
/// on-sale alert's windows, code and links inline (they have no single
/// destination); a dot while unread.
private struct NotificationRow: View {
    let notification: AppNotification
    let destination: NotificationDestination
    let open: () -> Void

    private var n: AppNotification { notification }

    var body: some View {
        Button(action: open) {
            HStack(alignment: .top, spacing: Space.x3) {
                Image(systemName: n.kind.symbol)
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundStyle(n.read ? Color.textSecondary : Color.brand)
                    .frame(width: 36, height: 36)
                    .background(n.read ? Color.surfaceHover : Color.brand.opacity(0.15), in: Circle())
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: Space.x1) {
                    Text(n.message)
                        .font(.brand(.sm, weight: n.read ? .regular : .semibold))
                        .foregroundStyle(n.read ? Color.textSecondary : Color.textPrimary)
                        .multilineTextAlignment(.leading)
                    if n.kind == .followedBandTour { tourDates }
                    if n.kind == .onsaleAlert { onsaleDetails }
                    if let at = n.createdAt {
                        Text(at.formatted(.relative(presentation: .named)))
                            .font(.brand(.xs))
                            .foregroundStyle(Color.textMuted)
                    }
                }
                Spacer(minLength: 0)
                if !n.read {
                    Circle().fill(Color.brand).frame(width: 8, height: 8).padding(.top, Space.x2)
                        .accessibilityHidden(true)
                }
            }
            .padding(.vertical, Space.x1)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityElement(children: .combine)
        .accessibilityValue(n.read ? "" : "Unread")
        .accessibilityHint(destination == .none ? "" : "Opens it")
    }

    @ViewBuilder
    private var tourDates: some View {
        VStack(alignment: .leading, spacing: 2) {
            ForEach(Array(n.dates.enumerated()), id: \.offset) { _, d in
                let line = [d.date.map { ShowDateText.display($0) }, d.venue, d.city].compactMap { $0 }.filter { !$0.isEmpty }.joined(separator: " · ")
                if let s = d.url, let url = URL(string: s) {
                    Link(line, destination: url).font(.brand(.xs))
                } else {
                    Text(line).font(.brand(.xs)).foregroundStyle(Color.textSecondary)
                }
            }
            let more = (n.dateCount ?? n.dates.count) - n.dates.count
            if more > 0 { Text("…and \(more) more").font(.brand(.xs)).foregroundStyle(Color.textMuted) }
        }
    }

    @ViewBuilder
    private var onsaleDetails: some View {
        VStack(alignment: .leading, spacing: 2) {
            ForEach(Array(n.windows.enumerated()), id: \.offset) { _, w in
                (Text("\(w.label): ").foregroundStyle(Color.textMuted) + Text(w.when).foregroundStyle(Color.textSecondary))
                    .font(.brand(.xs))
            }
            if let code = n.presaleCode {
                // One run of text, so the source wraps instead of being cut off.
                (Text("Presale code: ").foregroundStyle(Color.textSecondary)
                 + Text(code).font(.system(.caption, design: .monospaced).weight(.semibold))
                 + Text(n.codeSource.map { " (\($0))" } ?? "").foregroundStyle(Color.textMuted))
                    .font(.brand(.xs))
                    .textSelection(.enabled)
            }
            let artist = n.artist ?? "the band"
            if let s = n.portalUrl, let url = URL(string: s) {
                Link("\(artist)'s ticket portal", destination: url).font(.brand(.xs, weight: .semibold))
            } else if n.presaleCode == nil, let s = n.signupUrl, let url = URL(string: s) {
                Link("Sign up for \(artist)'s presale to get the code", destination: url).font(.brand(.xs, weight: .semibold))
            }
            if n.portalUrl == nil, let s = n.url, let url = URL(string: s) {
                Link("See the event", destination: url).font(.brand(.xs, weight: .semibold))
            }
        }
    }
}

/// The bell in the Friends tab's toolbar, with the unread count.
struct NotificationsButton: View {
    @Environment(NotificationsStore.self) private var inbox

    var body: some View {
        NavigationLink(value: AppRoute.notifications) {
            Image(systemName: inbox.unreadCount > 0 ? "bell.badge" : "bell")
                .symbolRenderingMode(.hierarchical)
        }
        .accessibilityLabel(inbox.unreadCount > 0 ? "Notifications, \(inbox.unreadCount) unread" : "Notifications")
    }
}
