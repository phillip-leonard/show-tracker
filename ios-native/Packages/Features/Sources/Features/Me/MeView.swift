import Core
import DesignSystem
import SwiftUI

/// Me (restyle Part 8, SF28–SF29; consistency audit M1–M6): who is signed
/// in (`ProfileHeader`, as a friend's screen draws them), then three
/// segments.
/// - **Library**: the secondary screens, your notes and the bands you
///   follow, each with a one-line description and a count.
/// - **Profile**: name, handle, photo, the public page, activity and the
///   leaderboard (`ProfileSection`, each through the web's own path:
///   `ProfileSettings`). A guest gets "Create your account" instead.
/// - **Settings**: Notifications (this iPhone's pushes, band alerts and the
///   email switches), Account, Help (with About: the legal pages and the
///   version with its hidden rows), and the account actions that must
///   always be reachable: sign out and delete the account (Guideline
///   5.1.1(v); DECISIONS.md, "Data export and the offline cache").
/// The segment is `AppRouter.meSegment`: kept for the app's run, and set by
/// a link into Me (`MeSegment.home(for:)`).
struct MeView: View {
    @Environment(SessionStore.self) private var session
    @Environment(AppRouter.self) private var router
    @State private var showUpgrade = false
    @State private var showDelete = false
    @State private var confirmGuestSignOut = false
    @State private var confirmUnsynced = false
    @State private var signingOut = false
    /// Library's counts that load on their own screens, kept here so
    /// switching segments doesn't blank them.
    @State private var libraryCounts = MeLibraryCounts()

    private var isGuest: Bool { session.user?.isAnonymous == true }

    var body: some View {
        @Bindable var router = router
        List {
            // A full-width row on the screen's own background (M1): it
            // scrolls away with the list instead of sitting as a card.
            Section {
                MeProfileHeader(user: session.user, profile: session.profile)
                    .listRowInsets(EdgeInsets(top: Space.x2, leading: 0, bottom: Space.x3, trailing: 0))
            }
            .listRowBackground(Color.clear)
            .listRowSeparator(.hidden)

            Section {
                Picker("Me", selection: $router.meSegment) {
                    ForEach(MeSegment.allCases) { Text($0.title).tag($0) }
                }
                .pickerStyle(.segmented)
                .labelsHidden()
                .listRowInsets(EdgeInsets())
                .listRowBackground(Color.clear)
            }

            switch router.meSegment {
            case .library:
                MeLibrarySection(isGuest: isGuest, counts: $libraryCounts)
            case .profile:
                if isGuest {
                    createAccountSection
                } else {
                    ProfileSection()
                }
            case .settings:
                settingsSections
            }
        }
        .navigationTitle("Me")
        .brandNavLogo()
        .safeAreaInset(edge: .top, spacing: 0) { UpdateBanner() }
        .sheet(isPresented: $showUpgrade) { GuestUpgradeView() }
        .sheet(isPresented: $showDelete) { DeleteAccountView() }
    }

    private var createAccountSection: some View {
        Section {
            Button("Create your account") { showUpgrade = true }
        } header: {
            SectionHeader("Profile")
        } footer: {
            SectionFooter {
                Text("Your shows stay with you. Your name, a public profile, friends, ticket scanning and anything other people see need an account.")
            }
        }
        .brandRow()
    }

    // MARK: Settings

    @ViewBuilder private var settingsSections: some View {
        // Notifications (M4): this iPhone's pushes, band alerts (guests
        // too, D-2), and the email switches (accounts with an address).
        NotificationsSection(showsEmail: !isGuest && session.user?.email != nil)

        AppearanceSection()

        // Account (M5).
        Section {
            ConnectedAccountsRows(user: session.user)
            if !isGuest {
                BlockedAccountsLink()
            }
            NavigationLink { DataExportView().brandScreen() } label: {
                MeRowLabel("Export your data", systemImage: "arrow.down.doc")
            }
        } header: {
            SectionHeader("Account")
        }
        .brandRow()

        // Help (M6): five rows, then About.
        Section {
            NavigationLink(value: AppRoute.howToUse) { MeRowLabel("How to use MySetlists", systemImage: "questionmark.circle") }
            NavigationLink { WhatsNewScreen().brandScreen() } label: { MeRowLabel("What's new", systemImage: "sparkles") }
            NavigationLink(value: AppRoute.roadmap) { MeRowLabel("Roadmap", systemImage: "map") }
            NavigationLink(value: AppRoute.feedback) { MeRowLabel("Send feedback", systemImage: "bubble.left") }
            Link(destination: URL(string: "mailto:\(Terms.supportEmail)")!) {
                MeRowLabel("Contact support", systemImage: "envelope")
            }
            NavigationLink { AboutScreen() } label: { MeRowLabel("About", systemImage: "info.circle") }
        } header: {
            SectionHeader("Help")
        }
        .brandRow()

        Section {
            Button {
                askThenSignOut()
            } label: {
                HStack {
                    Text("Sign out")
                    if signingOut { Spacer(); ProgressView() }
                }
            }
            .disabled(signingOut)
            // On the button, so on iPad and iOS 26 the popover points at it.
            .confirmationDialog("Sign out of your guest account?", isPresented: $confirmGuestSignOut, titleVisibility: .visible) {
                // The safe action first (DESIGN-RULES "Dialogs").
                Button("Create an account first") { showUpgrade = true }
                Button("Sign out and lose my shows", role: .destructive) { signOut() }
            } message: {
                Text("A guest account can't be signed back into. Create an account to keep your shows.")
            }
            // Sign-out clears the offline cache, unsynced writes with it.
            .alert(SignOutPrompt.unsyncedTitle, isPresented: $confirmUnsynced) {
                Button("Stay signed in", role: .cancel) {}
                    .keyboardShortcut(.defaultAction)
                Button("Sign out anyway", role: .destructive) { signOut() }
            } message: {
                Text(SignOutPrompt.unsyncedMessage)
            }
            Button("Delete my account", role: .destructive) { showDelete = true }
                .destructiveRow()
                .disabled(signingOut)
        }
        .brandRow()
    }

    /// A guest is always warned; an account only with changes that haven't
    /// synced (`SessionStore.signOutPrompt`).
    private func askThenSignOut() {
        signingOut = true
        Task {
            let prompt = await session.signOutPrompt()
            signingOut = false
            switch prompt {
            case .signOut: signOut()
            case .unsyncedChanges: confirmUnsynced = true
            case .guestLosesEverything: confirmGuestSignOut = true
            }
        }
    }

    private func signOut() {
        signingOut = true
        Task {
            // Never hangs (SignOutRunner); the gate then shows sign-in.
            await session.signOut()
            signingOut = false
        }
    }
}

/// A settings row's label in Me: a green SF Symbol, then the title (M3).
struct MeRowLabel: View {
    let title: String
    let systemImage: String

    init(_ title: String, systemImage: String) {
        self.title = title
        self.systemImage = systemImage
    }

    var body: some View {
        Label {
            Text(title)
        } icon: {
            Image(systemName: systemImage).foregroundStyle(Color.brand)
        }
    }
}

/// Me → Settings → About (M6): the website's release notes, the legal
/// pages, and the version. Five taps on the version show the hidden rows:
/// the first-launch report, test pushes for admins, and Developer in debug
/// builds.
struct AboutScreen: View {
    @Environment(SessionStore.self) private var session
    @Environment(AppRouter.self) private var router
    @State private var versionTaps = 0
    @State private var showHidden = false
    @State private var isAdmin = false

    var body: some View {
        List {
            Section {
                Button { router.show(MeLinks.releaseNotes) } label: { MeRowLabel("Release notes (website)", systemImage: "doc.text") }
                Button { router.show(MeLinks.communityGuidelines) } label: { MeRowLabel("Community Guidelines", systemImage: "person.3") }
                Button { router.show(Terms.url) } label: { MeRowLabel("Terms of Service", systemImage: "doc.plaintext") }
                Button { router.show(Terms.privacyURL) } label: { MeRowLabel("Privacy Policy", systemImage: "hand.raised") }
            }
            .brandRow()

            Section {
                LabeledContent {
                    Text("\(AppInfo.current.version) (\(AppInfo.current.build))").font(.number(.body))
                } label: {
                    MeRowLabel("Version", systemImage: "number")
                }
                .contentShape(Rectangle())
                .onTapGesture {
                    // Hidden: five taps on the version.
                    versionTaps += 1
                    if versionTaps >= 5 { showHidden = true }
                }
                if showHidden {
                    // Q-01, in every build (TestFlight is Release): what this
                    // install found on its first launch. No personal data.
                    NavigationLink("First-launch sign-in") { FirstLaunchReportView() }
                    if isAdmin {
                        // C-7: test pushes, for admins with the claim.
                        NavigationLink("Push") { PushDiagnosticsView() }
                    }
                    #if DEBUG
                    NavigationLink("Developer") { DeveloperSettingsView() }
                    #endif
                }
            }
            .brandRow()
        }
        .brandScreen()
        .navigationTitle("About")
        .navigationBarTitleDisplayMode(.inline)
        .task(id: showHidden) { if showHidden { isAdmin = await session.hasAdminClaim() } }
    }
}

/// Me → Settings → Account → Blocked accounts, with how many (accounts only).
private struct BlockedAccountsLink: View {
    @Environment(FriendsStore.self) private var friends

    var body: some View {
        NavigationLink { BlockedAccountsView().brandScreen() } label: {
            LabeledContent {
                Text(friends.blockedUids.isEmpty ? "None" : "\(friends.blockedUids.count)")
                    .font(.number(.body))
            } label: {
                MeRowLabel("Blocked accounts", systemImage: "hand.raised.slash")
            }
        }
    }
}

/// The Library counts that aren't in a store the app already keeps: your
/// wishlist's songs and your bucket list's shows and venues (M2). Nil until
/// loaded, or when the read failed, so the row shows no count.
struct MeLibraryCounts: Equatable {
    var wishlistSongs: Int?
    var bucketListItems: Int?
}

/// Me → Library: the secondary screens (Stage 4, F-1; guests without
/// Festivals and Setlist Photos), your notes and the bands you follow.
/// Shows, festivals and the profile give their counts at once; the wishlist
/// and bucket list are read here (one query each, accounts only). Setlist
/// photos is everyone's photos, filtered on its screen by blocks and
/// reports, so it has no count of yours to show.
private struct MeLibrarySection: View {
    @Environment(SessionStore.self) private var session
    @Environment(ShowsStore.self) private var shows
    @Environment(FestivalsStore.self) private var festivals
    let isGuest: Bool
    @Binding var counts: MeLibraryCounts

    var body: some View {
        Section {
            ForEach(LibraryDestination.meItems(isGuest: isGuest)) { item in
                LibraryRow(item: item, count: count(item))
            }
            NavigationLink(value: AppRoute.yourNotes) {
                MeLibraryLabel(title: "Your notes", detail: "Every note on a show or a song",
                               systemImage: "text.bubble", count: MyNotes.list(shows.shows).count)
            }
            // On one row, not the Section (a List hands a Section's
            // modifiers to every row). Again on coming back, so a song
            // starred or a show added there shows here; a failed read
            // leaves the last count.
            .task(id: session.user?.uid) { await loadCounts() }
            // Band alerts (Stage 3, Part 6): guests too (D-2).
            NavigationLink(value: AppRoute.followedBands) {
                MeLibraryLabel(title: "Bands you follow", detail: "Alerts when they announce a show",
                               systemImage: "bell", count: session.profile?.favoriteArtists.count)
            }
        }
        .brandRow()
    }

    private func count(_ item: LibraryDestination) -> Int? {
        switch item {
        case .tours: shows.tours.count
        case .runs: shows.runs.count
        case .festivals: festivals.festivals?.count
        case .wishlist: counts.wishlistSongs
        case .bucketList: counts.bucketListItems
        case .tourDates, .setlistPhotos, .community: nil
        }
    }

    private func loadCounts() async {
        guard !isGuest, let uid = session.user?.uid else { return }
        if let summaries = try? await WishlistService.summaries(uid: uid) {
            counts.wishlistSongs = summaries.reduce(0) { $0 + $1.songCount }
        }
        guard !Task.isCancelled else { return }
        if let items = try? await BucketListService.items(uid: uid),
           let venues = try? await BucketListService.venues(uid: uid) {
            counts.bucketListItems = items.count + venues.count
        }
    }
}

/// You, at the top of Me (M1): the same `ProfileHeader` a friend's screen
/// uses. Name, @handle, how you signed in, and your shows, songs heard and
/// venues from your server stats (`userStats`, the numbers Stats shows; a
/// count that hasn't loaded, or is 0, has no tile). Share my page when
/// there's a page to share (a handle and a public profile).
private struct MeProfileHeader: View {
    @Environment(ShowsStore.self) private var shows
    @Environment(AppRouter.self) private var router
    let user: SessionStore.User?
    let profile: UserProfile?

    private var isGuest: Bool { user?.isAnonymous == true }

    var body: some View {
        ProfileHeader(name: name, handle: isGuest ? nil : profile?.handle, detail: detail, tiles: tiles, tileAction: open) {
            if isGuest {
                Image(systemName: "person.crop.circle.badge.questionmark")
                    .resizable()
                    .scaledToFit()
                    .foregroundStyle(Color.brand)
            } else {
                PersonAvatar(name: name, photoURL: profile?.photoURL, size: ProfileHeader<EmptyView, EmptyView>.avatarSize, isYou: true)
            }
        } accessory: {
            if let shareURL {
                ShareLink(item: shareURL) {
                    Image(systemName: "square.and.arrow.up")
                        .frame(minWidth: TouchTarget.minimum, minHeight: TouchTarget.minimum)
                        .contentShape(Rectangle())
                }
                .tint(.brand)
                .accessibilityLabel("Share my page")
            }
        }
    }

    private var name: String {
        if isGuest { return "Guest" }
        return profile?.displayName ?? user?.displayName ?? "Signed in"
    }

    private var tiles: [StatTile.Model?] {
        let stats = shows.stats
        return [
            .count(stats?.showCount, one: "show", many: "shows", key: "shows", hint: "Opens your shows"),
            .count(stats?.songCount, one: "song heard", many: "songs heard", key: "songs", hint: "Opens your songs"),
            .count(stats?.venueCount, one: "venue", many: "venues", key: "venues", hint: "Opens your venues"),
        ]
    }

    /// The same places Stats' All time tiles open.
    private func open(_ key: String) {
        switch key {
        case "shows": router.openShowsList()
        case "songs": router.push(.songs)
        case "venues": router.push(.statsList(.venues, year: nil))
        default: break
        }
    }

    static func provider(_ user: SessionStore.User?) -> String? {
        guard let user else { return nil }
        if user.isApple { return "Apple" }
        if user.providerIDs.contains("google.com") { return "Google" }
        if user.providerIDs.contains("password") { return "email" }
        return nil
    }

    private var detail: String? {
        if isGuest { return "Your shows are kept on this guest account." }
        return Self.provider(user).map { "Signed in with \($0)" }
    }

    private var shareURL: URL? {
        guard !isGuest, profile?.publicProfile == true, let handle = profile?.handle else { return nil }
        return ProfileSettings.publicProfileURL(handle: handle)
    }
}
