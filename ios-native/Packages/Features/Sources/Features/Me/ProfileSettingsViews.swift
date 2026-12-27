import Core
import DesignSystem
import PhotosUI
import SwiftUI

enum MeLinks {
    /// The web's changelog, in web version numbers (F-5 keeps it a link).
    static let releaseNotes = URL(string: "https://mysetlists.net/release-notes")!
    /// F-12: a web page; the terms gate shows the summary.
    static let communityGuidelines = URL(string: "https://mysetlists.net/terms#community-guidelines")!
}

/// Name, handle, photo, public profile, activity sharing and the
/// leaderboard: accounts only, as on the web's Profile page. Values come
/// from the live profile (`SessionStore.profile`), so a change made on the
/// web shows here too. Three sections (M3), each with a one-line footer:
/// the full list of what a public page shows is in its preview sheet, and
/// the name filter is on the name's own screen.
struct ProfileSection: View {
    @Environment(SessionStore.self) private var session
    @State private var previewing = false

    private var settings: ProfileSettings { ProfileSettings(api: session.api) }
    private var profile: UserProfile? { session.profile }
    private var uid: String? { session.user?.uid }

    var body: some View {
        Section {
            NavigationLink {
                NameEditor(current: profile?.displayName ?? session.user?.displayName ?? "")
            } label: {
                LabeledContent {
                    Text(profile?.displayName ?? "Not set")
                } label: {
                    MeRowLabel("Name", systemImage: "person")
                }
            }
            if let handle = profile?.handle {
                LabeledContent {
                    Text("@\(handle)")
                } label: {
                    MeRowLabel("Handle", systemImage: "at")
                }
            } else {
                NavigationLink { HandleClaim() } label: {
                    LabeledContent {
                        Text("Not set")
                    } label: {
                        MeRowLabel("Handle", systemImage: "at")
                    }
                }
            }
            NavigationLink(value: AppRoute.profilePhoto) {
                LabeledContent {
                    Text((profile?.photoURL ?? "").isEmpty ? "None" : "Set")
                } label: {
                    MeRowLabel("Photo", systemImage: "photo")
                }
            }
        } header: {
            SectionHeader("Profile")
        } footer: {
            SectionFooter {
                Text("Shown next to anything you share.")
            }
        }
        .brandRow()

        Section {
            Toggle(isOn: Binding(
                get: { profile?.publicProfile == true },
                set: { on in if let uid { settings.setPublicProfile(on, uid: uid) } }
            )) {
                MeRowLabel("Make my profile public", systemImage: "globe")
            }
            .disabled(profile?.handle == nil)
            .tint(.brand)
            if profile?.publicProfile == true, let handle = profile?.handle, let url = ProfileSettings.publicProfileURL(handle: handle) {
                Link(destination: url) {
                    MeRowLabel("mysetlists.net/u/\(handle.lowercased())", systemImage: "link")
                }
                ShareLink(item: url) {
                    MeRowLabel("Share your page", systemImage: "square.and.arrow.up")
                }
            }
            if let handle = profile?.handle {
                Button { previewing = true } label: {
                    MeRowLabel("Preview what strangers see", systemImage: "eye")
                }
                .sheet(isPresented: $previewing) {
                    PublicProfilePreviewSheet(handle: handle, name: profile?.displayName ?? "Music fan")
                }
            }
        } header: {
            SectionHeader("Public page")
        } footer: {
            SectionFooter {
                if profile?.handle == nil {
                    Text("Claim a handle first, for mysetlists.net/u/your-handle.")
                } else if profile?.publicProfile == true {
                    Text("Anyone with the link sees your shows and ratings. Never your notes.")
                } else {
                    Text("When on, anyone with the link sees your shows and ratings. Never your notes.")
                }
            }
        }
        .brandRow()

        Section {
            Toggle(isOn: Binding(
                get: { profile?.shareActivity ?? true },
                set: { on in if let uid { settings.setShareActivity(on, uid: uid) } }
            )) {
                MeRowLabel("Show my activity to friends", systemImage: "person.2")
            }
            .tint(.brand)
            Toggle(isOn: Binding(
                get: { profile?.showOnLeaderboard ?? true },
                set: { on in if let uid { settings.setShowOnLeaderboard(on, uid: uid) } }
            )) {
                MeRowLabel("Show me on the community leaderboard", systemImage: "trophy")
            }
            .tint(.brand)
        } header: {
            SectionHeader("Privacy")
        } footer: {
            SectionFooter {
                Text("Friends never see your notes. The leaderboard lists you by first name.")
            }
        }
        .brandRow()
    }
}

/// The display name, through `moderate-content`.
struct NameEditor: View {
    @Environment(SessionStore.self) private var session
    @Environment(\.dismiss) private var dismiss
    let current: String
    @State private var name = ""
    @State private var saving = false
    @State private var problem: String?
    @FocusState private var focused: Bool

    var body: some View {
        Form {
            Section {
                TextField("Your name", text: $name)
                    .textContentType(.name)
                    .textInputAutocapitalization(.words)
                    .focused($focused)
                    .submitLabel(.done)
                    .onSubmit { Task { await save() } }
            } footer: {
                SectionFooter {
                    if let problem { Text(problem).foregroundStyle(Color.danger) }
                    else { Text("Shown next to anything you share, and to friends. It goes through the same filter as comments.") }
                }
            }
            .brandRow()
        }
        .brandScreen()
        .navigationTitle("Name")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ConfirmToolbarItem {
                Button { Task { await save() } } label: { if saving { ProgressView() } else { Text("Save") } }
                    .disabled(saving || name.trimmingCharacters(in: .whitespaces).isEmpty || name == current)
            }
        }
        .onAppear { name = current; focused = true }
    }

    private func save() async {
        guard !saving else { return }
        saving = true
        focused = false
        defer { saving = false }
        do {
            _ = try await ProfileSettings(api: session.api).setDisplayName(name)
            dismiss()
        } catch {
            problem = error.message
        }
    }
}

/// Claims the public handle, once.
struct HandleClaim: View {
    @Environment(SessionStore.self) private var session
    @Environment(\.dismiss) private var dismiss
    @State private var handle = ""
    @State private var saving = false
    @State private var problem: String?
    @State private var confirming = false
    @FocusState private var focused: Bool

    var body: some View {
        Form {
            Section {
                HStack(spacing: 2) {
                    Text("@").foregroundStyle(Color.textMuted)
                    TextField("pick-a-handle", text: $handle)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .focused($focused)
                        .submitLabel(.done)
                        .onSubmit { if !handle.isEmpty { confirming = true } }
                }
            } footer: {
                SectionFooter {
                    VStack(alignment: .leading, spacing: Space.x1) {
                        if let problem { Text(problem).foregroundStyle(Color.danger) }
                        Text("3–20 characters: lowercase letters, numbers and underscores. It can't be changed once it's set, so choose carefully.")
                    }
                }
            }
            .brandRow()
        }
        .brandScreen()
        .navigationTitle("Handle")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ConfirmToolbarItem {
                Button { confirming = true } label: { if saving { ProgressView() } else { Text("Claim") } }
                    .disabled(saving || handle.trimmingCharacters(in: .whitespaces).isEmpty)
            }
        }
        .confirmationDialog("Claim @\(handle.trimmingCharacters(in: .whitespaces))?", isPresented: $confirming, titleVisibility: .visible) {
            Button("Claim it") { Task { await claim() } }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("A handle can't be changed later.")
        }
        .onAppear { focused = true }
    }

    private func claim() async {
        guard !saving else { return }
        saving = true
        focused = false
        defer { saving = false }
        do {
            _ = try await ProfileSettings(api: session.api).claimHandle(handle)
            dismiss()
        } catch {
            problem = error.message
        }
    }
}

/// Me → Profile → Photo: upload a picture from Photos (the same file the
/// website writes: `ProfilePhoto`), paste a link to one already online, or
/// remove it.
///
/// 4.0.84: an uploaded or removed photo is saved at once, with no Save to
/// tap (4.0.82 uploaded the picture and then waited for Save, so leaving
/// the screen lost it). The picker is the `.photosPicker` modifier, not an
/// inline `PhotosPicker` in a Form row (the import screen's note: closing a
/// one-photo picker in a row closed what presented it), and the screen is
/// a route (`AppRoute.profilePhoto`), not a view link on the Me stack.
struct PhotoURLEditor: View {
    @Environment(SessionStore.self) private var session
    @Environment(\.dismiss) private var dismiss
    @State private var url = ""
    @State private var loaded = false
    @State private var problem: String?
    @State private var saved: String?
    @State private var saving = false
    @State private var uploading = false
    @State private var choosing = false
    @State private var picked: PhotosPickerItem?

    private var current: String { session.profile?.photoURL ?? "" }

    private var previewURL: URL? {
        guard let u = URL(string: url.trimmingCharacters(in: .whitespaces)), u.scheme?.hasPrefix("http") == true else { return nil }
        return u
    }

    private var busy: Bool { uploading || saving }

    var body: some View {
        Form {
            Section {
                HStack(spacing: Space.x4) {
                    PersonAvatar(name: session.profile?.displayName ?? "", photoURL: previewURL?.absoluteString, size: 72, isYou: true)
                        .overlay { if busy { ProgressView() } }
                    VStack(alignment: .leading, spacing: Space.x2) {
                        Button {
                            choosing = true
                        } label: {
                            Label(uploading ? "Uploading…" : "Choose a photo", systemImage: "photo.on.rectangle")
                        }
                        .disabled(busy)
                        if !current.isEmpty || !url.isEmpty {
                            Button("Remove photo", role: .destructive) {
                                Task { await remove() }
                            }
                            .destructiveRow()
                            .disabled(busy)
                        }
                    }
                    .buttonStyle(.borderless)
                }
            } footer: {
                SectionFooter {
                    if let problem { Text(problem).foregroundStyle(Color.danger) }
                    else if let saved { Text(saved) }
                    else { Text("Shown next to anything you share and on your public profile.") }
                }
            }
            .brandRow()

            Section {
                TextField("https://…", text: $url)
                    .keyboardType(.URL)
                    .textContentType(.URL)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .submitLabel(.done)
                    .onSubmit { Task { await saveLink() } }
            } header: {
                SectionHeader("Or a link to a picture")
            }
            .brandRow()
        }
        .brandScreen()
        .navigationTitle("Photo")
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ConfirmToolbarItem {
                Button { Task { await saveLink() } } label: { if saving { ProgressView() } else { Text("Save") } }
                    .disabled(busy || url == current)
            }
        }
        .photosPicker(isPresented: $choosing, selection: $picked, matching: .images, photoLibrary: .shared())
        .onAppear {
            guard !loaded else { return }
            loaded = true
            url = current
        }
        .onChange(of: picked) { _, item in
            guard let item else { return }
            Task { await upload(item) }
        }
    }

    private func upload(_ item: PhotosPickerItem) async {
        guard !uploading, let uid = session.user?.uid else { return }
        uploading = true
        problem = nil
        saved = nil
        defer { uploading = false; picked = nil }
        let data: Data
        do {
            guard let loaded = try await item.loadTransferable(type: Data.self) else {
                problem = "That picture couldn’t be opened. Try another."
                return
            }
            data = loaded
        } catch {
            problem = "That picture couldn’t be opened. Try another."
            return
        }
        do {
            let uploaded = try await ProfilePhoto.upload(data, uid: uid)
            url = uploaded
            if await save(uploaded, uid: uid) { saved = "Photo saved." }
        } catch {
            problem = error.message
        }
    }

    private func remove() async {
        guard let uid = session.user?.uid else { return }
        problem = nil
        saved = nil
        url = ""
        if await save("", uid: uid) { saved = "Photo removed." }
    }

    /// The link typed in the field; leaves the screen once it's saved.
    private func saveLink() async {
        guard let uid = session.user?.uid else { return }
        problem = nil
        saved = nil
        if await save(url, uid: uid) { dismiss() }
    }

    /// Writes `photoURL` (the web's path, `ProfileSettings.setPhotoURL`);
    /// false with the reason shown if it didn't save.
    private func save(_ value: String, uid: String) async -> Bool {
        guard !saving else { return false }
        saving = true
        defer { saving = false }
        do {
            try await ProfileSettings(api: session.api).setPhotoURL(value, uid: uid)
            return true
        } catch {
            problem = error.message
            return false
        }
    }
}

/// The two email switches, from `update-email-preferences` (the server's
/// answer wins: it counts an unsubscribe from before the account existed),
/// on Me → Settings → Notifications → Email notifications.
struct EmailPreferencesSection: View {
    @Environment(SessionStore.self) private var session
    @State private var prefs: ProfileSettings.EmailPreferences?
    @State private var saving = false
    @State private var problem: String?

    private var settings: ProfileSettings { ProfileSettings(api: session.api) }

    var body: some View {
        if session.user?.email != nil {
            Section {
                if let prefs {
                    Toggle(isOn: Binding(get: { prefs.announcements }, set: { on in change(.announcements, on) })) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("Product news & announcements")
                            Text(prefs.emailOptOut ? "Off because all emails are turned off." : "New features, app releases and other news from MySetlists. Only occasionally.")
                                .font(.jakarta(size: 12, relativeTo: .caption))
                                .foregroundStyle(Color.textSecondary)
                        }
                    }
                    .disabled(saving || prefs.emailOptOut)
                    .tint(.brand)
                    Toggle(isOn: Binding(get: { prefs.allEmails }, set: { on in change(.allEmails, on) })) {
                        VStack(alignment: .leading, spacing: 2) {
                            Text("All emails")
                            Text("Tags, invites, replies and other activity emails, plus announcements. Turn this off to stop every email from MySetlists. Essential account emails (password resets) will still be sent.")
                                .font(.jakarta(size: 12, relativeTo: .caption))
                                .foregroundStyle(Color.textSecondary)
                        }
                    }
                    .disabled(saving)
                    .tint(.brand)
                } else if problem == nil {
                    HStack { Text("Loading your email settings"); Spacer(); ProgressView() }
                        .foregroundStyle(Color.textSecondary)
                }
            } footer: {
                SectionFooter {
                    if let problem {
                        HStack {
                            Text(problem)
                            if prefs == nil { Button("Try again") { Task { await load() } } }
                        }
                    }
                }
            }
            .brandRow()
            .task { await load() }
        }
    }

    private func load() async {
        problem = nil
        do throws(ProfileSettingError) {
            prefs = try await settings.emailPreferences()
            problem = nil
        } catch {
            problem = Self.describe(error, saving: false)
        }
    }

    /// What to say when loading or saving fails: nothing for a cancelled
    /// request (the section went off screen), else a sentence that says
    /// what didn't happen.
    static func describe(_ error: ProfileSettingError, saving: Bool) -> String? {
        switch error {
        case .cancelled:
            return nil
        case .offline:
            return saving ? "You're offline, so that change wasn't saved. Connect and try again."
                          : "You're offline. Your email settings load when you're connected."
        case .invalid(let message), .refused(let message):
            return message
        case .accountRequired:
            return error.message
        case .failed:
            return saving ? "Couldn't save that change. Try again." : "Couldn't load your email settings. Try again."
        }
    }

    private enum Switch { case allEmails, announcements }

    private func change(_ which: Switch, _ on: Bool) {
        let settings = self.settings
        Task {
            saving = true
            defer { saving = false }
            problem = nil
            do throws(ProfileSettingError) {
                switch which {
                case .allEmails: prefs = try await settings.setAllEmails(on)
                case .announcements: prefs = try await settings.setAnnouncements(on)
                }
                problem = nil
            } catch {
                problem = Self.describe(error, saving: true)
            }
        }
    }
}

/// Which sign-in methods this account has, as rows of Me → Settings →
/// Account (M5). Linking another isn't offered yet; a guest links one by
/// creating an account.
struct ConnectedAccountsRows: View {
    let user: SessionStore.User?

    private var methods: [(name: String, symbol: String, detail: String?)] {
        guard let user else { return [] }
        var list: [(String, String, String?)] = []
        if user.providerIDs.contains("apple.com") { list.append(("Apple", "apple.logo", nil)) }
        if user.providerIDs.contains("google.com") { list.append(("Google", "g.circle", nil)) }
        if user.providerIDs.contains("password") { list.append(("Email and password", "envelope", user.email)) }
        return list
    }

    var body: some View {
        if user?.isAnonymous == true {
            Label("No sign-in yet: this is a guest account", systemImage: "person.crop.circle.badge.questionmark")
                .foregroundStyle(Color.textSecondary)
        } else {
            ForEach(methods, id: \.name) { method in
                Label {
                    VStack(alignment: .leading, spacing: 2) {
                        Text("Signed in with \(method.name)")
                        if let detail = method.detail {
                            Text(detail).font(.jakarta(size: 12, relativeTo: .caption)).foregroundStyle(Color.textSecondary)
                        }
                    }
                } icon: {
                    Image(systemName: method.symbol).foregroundStyle(Color.brand)
                }
            }
        }
    }
}
