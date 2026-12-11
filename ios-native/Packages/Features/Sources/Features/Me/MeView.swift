import Core
import DesignSystem
import SwiftUI

/// Me (restyle Part 8, SF28–SF29): who is signed in, then three segments.
/// - **Library**: the secondary screens, your notes and the bands you
///   follow, each with a one-line description and a count.
/// - **Profile**: name, handle, photo, the public profile, activity and the
///   leaderboard (`ProfileSection`, each through the web's own path:
///   `ProfileSettings`). A guest gets "Create your account" instead.
/// - **Settings**: notifications, the account, help and legal pages, and the
///   account actions that must always be reachable: sign out and delete the
///   account (Guideline 5.1.1(v); DECISIONS.md, "Data export and the offline
///   cache"), then the version with its hidden rows.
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
    @State private var versionTaps = 0
    @State private var showHidden = false
    @State private var isAdmin = false

    private var isGuest: Bool { session.user?.isAnonymous == true }

    var body: some View {
        @Bindable var router = router
        List {
            Section {
                MeHeader(user: session.user, profile: session.profile)
            }
            .brandRow()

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
                MeLibrarySection(isGuest: isGuest)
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
        .task(id: showHidden) { if showHidden { isAdmin = await session.hasAdminClaim() } }
        .safeAreaInset(edge: .top, spacing: 0) { UpdateBanner() }
        .sheet(isPresented: $showUpgrade) { GuestUpgradeView() }
        .sheet(isPresented: $showDelete) { DeleteAccountView() }
    }

    private var createAccountSection: some View {
        Section {
            Button("Create your account") { showUpgrade = true }
        } footer: {
            Text("Your shows stay with you. Your name, a public profile, friends, ticket scanning and anything other people see need an account.")
        }
        .brandRow()
    }

    // MARK: Settings

    @ViewBuilder private var settingsSections: some View {
        // Notifications: this iPhone's pushes, band alerts (guests too, D-2),
        // and the two email switches (accounts with an address).
        PushSettingsSection()

        Section {
            NavigationLink("Alert settings") { AlertSettingsView() }
        } header: {
            Text("Band alerts")
        } footer: {
            Text("Which alerts you get for the bands you follow, and how.")
        }
        .brandRow()

        if !isGuest {
            EmailPreferencesSection()
        }

        // Account.
        ConnectedAccountsSection(user: session.user)

        Section {
            if !isGuest {
                BlockedAccountsLink()
            }
            Link("Request a copy of your data",
                 destination: ProfileSettings.dataRequestEmail(email: session.user?.email, uid: session.user?.uid))
        } header: {
            Text("Account")
        }
        .brandRow()

        Section("Help") {
            NavigationLink("How to use MySetlists", value: AppRoute.howToUse)
            NavigationLink("What's new") { WhatsNewScreen().brandScreen() }
            NavigationLink("Roadmap", value: AppRoute.roadmap)
            NavigationLink("Send feedback", value: AppRoute.feedback)
            Button("Release notes (website)") { router.show(MeLinks.releaseNotes) }
            Button("Community Guidelines") { router.show(MeLinks.communityGuidelines) }
            Button("Terms of Service") { router.show(Terms.url) }
            Button("Privacy Policy") { router.show(Terms.privacyURL) }
            Link("Contact support", destination: URL(string: "mailto:\(Terms.supportEmail)")!)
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
                .disabled(signingOut)
        }
        .brandRow()

        Section {
            LabeledContent("Version") {
                Text("\(AppInfo.current.version) (\(AppInfo.current.build))").font(.mono(.body))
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

/// Me → Settings → Blocked accounts, with how many (accounts only).
private struct BlockedAccountsLink: View {
    @Environment(FriendsStore.self) private var friends

    var body: some View {
        NavigationLink { BlockedAccountsView().brandScreen() } label: {
            LabeledContent("Blocked accounts") {
                Text(friends.blockedUids.isEmpty ? "None" : "\(friends.blockedUids.count)")
                    .font(friends.blockedUids.isEmpty ? .body : .mono(.body))
            }
        }
    }
}

/// Me → Library: the secondary screens (Stage 4, F-1; guests without
/// Festivals and Setlist Photos), your notes and the bands you follow. A
/// count shows only where the app already has it (shows, festivals, the
/// profile); the wishlist, bucket list and photos load on their screens.
private struct MeLibrarySection: View {
    @Environment(SessionStore.self) private var session
    @Environment(ShowsStore.self) private var shows
    @Environment(FestivalsStore.self) private var festivals
    let isGuest: Bool

    var body: some View {
        Section {
            ForEach(LibraryDestination.meItems(isGuest: isGuest)) { item in
                LibraryRow(item: item, count: count(item))
            }
            NavigationLink(value: AppRoute.yourNotes) {
                MeLibraryLabel(title: "Your notes", detail: "Every note on a show or a song",
                               systemImage: "text.bubble", count: MyNotes.list(shows.shows).count)
            }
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
        case .wishlist, .bucketList, .setlistPhotos, .community: nil
        }
    }
}

/// Avatar, name, `@handle · Signed in with …`, and Share my page when there
/// is a page to share (a handle and a public profile).
private struct MeHeader: View {
    let user: SessionStore.User?
    let profile: UserProfile?

    private var isGuest: Bool { user?.isAnonymous == true }

    var body: some View {
        HStack(spacing: Space.x4) {
            if isGuest {
                Image(systemName: "person.crop.circle.badge.questionmark")
                    .font(.system(size: 48))
                    .foregroundStyle(Color.brand)
                    .accessibilityHidden(true)
            } else {
                PersonAvatar(name: title, photoURL: profile?.photoURL, size: 56)
            }
            VStack(alignment: .leading, spacing: Space.x1) {
                Text(title)
                    .font(.brand(.lg, weight: .semibold))
                    .foregroundStyle(Color.textPrimary)
                if let subtitle {
                    Text(subtitle)
                        .font(.brand(.sm))
                        .foregroundStyle(Color.textSecondary)
                }
            }
            .accessibilityElement(children: .combine)
            Spacer(minLength: Space.x2)
            if let shareURL {
                ShareLink(item: shareURL) {
                    Image(systemName: "square.and.arrow.up")
                        .frame(minWidth: TouchTarget.minimum, minHeight: TouchTarget.minimum)
                }
                .tint(.brand)
                .accessibilityLabel("Share my page")
            }
        }
        .padding(.vertical, Space.x1)
    }

    private var title: String {
        if isGuest { return "Guest" }
        return profile?.displayName ?? user?.displayName ?? "Signed in"
    }

    static func provider(_ user: SessionStore.User?) -> String? {
        guard let user else { return nil }
        if user.isApple { return "Apple" }
        if user.providerIDs.contains("google.com") { return "Google" }
        if user.providerIDs.contains("password") { return "email" }
        return nil
    }

    private var subtitle: String? {
        if isGuest { return "Your shows are kept on this guest account." }
        let handle = profile?.handle.map { "@\($0)" }
        let signedIn = Self.provider(user).map { "Signed in with \($0)" }
        let line = [handle, signedIn].compactMap { $0 }.joined(separator: " · ")
        return line.isEmpty ? nil : line
    }

    private var shareURL: URL? {
        guard !isGuest, profile?.publicProfile == true, let handle = profile?.handle else { return nil }
        return ProfileSettings.publicProfileURL(handle: handle)
    }
}
