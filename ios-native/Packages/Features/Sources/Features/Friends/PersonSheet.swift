import Core
import DesignSystem
import SwiftUI

/// Someone's card (the web's `UserProfileSheet`): name, handle, whether
/// you're friends, and the controls that live on a person: request,
/// remove, block, report. Block is here even with nothing to report
/// (Guideline 1.2).
struct PersonSheet: View {
    @Environment(FriendsStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    let person: PersonRef
    @State private var profile: UserProfile?
    @State private var stats: PublicUserStats?
    @State private var confirmRemove = false
    @State private var confirmBlock = false
    @State private var reporting = false
    @State private var notice: String?

    private var name: String { profile?.displayName ?? person.name }
    private var handle: String? { profile?.handle ?? person.handle }
    private var isFriend: Bool { store.isFriend(person.uid) }
    private var isBlocked: Bool { store.isBlocked(person.uid) }
    private var busy: Bool { store.busy.contains(person.uid) }

    /// Together, then their shows, songs and venues (`publicUserStats`, as
    /// the web's profile sheet). A count with no data is left out.
    private var tiles: [StatTile.Model?] {
        guard !isBlocked else { return [] }
        return [
            isFriend ? StatTile.Model.count(store.togetherCounts[person.uid], one: "together", many: "together", accent: true) : nil,
            StatTile.Model.count(stats?.showCount, one: "show", many: "shows"),
            StatTile.Model.count(stats?.songCount, one: "song", many: "songs"),
            StatTile.Model.count(stats?.venueCount, one: "venue", many: "venues"),
        ]
    }

    var body: some View {
        NavigationStack {
            List {
                Section {
                    header
                    if tiles.contains(where: { $0 != nil }) {
                        StatGrid(tiles, columns: 4)
                            .listRowInsets(EdgeInsets(top: Space.x2, leading: 0, bottom: Space.x2, trailing: 0))
                            .listRowBackground(Color.clear)
                    }
                    if !isBlocked, profile?.publicProfile == true, let handle,
                       let url = ProfileSettings.publicProfileURL(handle: handle) {
                        Link(destination: url) { Label("View public profile", systemImage: "globe") }
                            .listRowBackground(Color.surface)
                    }
                }
                .listRowBackground(Color.clear)
                .listRowSeparator(.hidden)

                if isFriend {
                    PersonTogetherSection(friendUid: person.uid, name: name)
                }

                if !isBlocked {
                    Section {
                        if isFriend {
                            Button("Remove friend", role: .destructive) { confirmRemove = true }
                                .disabled(busy)
                        } else if store.hasSentRequest(to: person.uid) {
                            Label("Request sent", systemImage: "paperplane").foregroundStyle(Color.textSecondary)
                        } else if let request = store.incoming.first(where: { $0.from == person.uid }) {
                            Button("Accept friend request") { run { await store.accept(request) } }
                                .disabled(store.busy.contains(request.id))
                        } else {
                            Button("Send friend request") { run { await store.sendRequest(to: person.uid, name: name) } }
                                .disabled(busy)
                        }
                    }
                    .brandRow()
                }

                Section {
                    if isBlocked {
                        Button("Unblock \(name)") { run { await store.unblock(uid: person.uid, name: name) } }
                            .disabled(busy)
                    } else {
                        Button("Block \(name)", role: .destructive) { confirmBlock = true }
                            .disabled(busy)
                    }
                    Button("Report \(name)") { reporting = true }
                } footer: {
                    Text(isBlocked
                         ? "You don't see each other's activity, and you can't be friends while they're blocked."
                         : "Reports are reviewed within 24 hours.")
                }
                .brandRow()
            }
            .brandScreen()
            .navigationTitle(name)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
                if busy { ToolbarItem(placement: .topBarLeading) { ProgressView() } }
            }
            .confirmationDialog("Remove \(name) from your friends?", isPresented: $confirmRemove, titleVisibility: .visible) {
                Button("Remove", role: .destructive) { run { await store.remove(friendUid: person.uid, name: name) } }
            } message: {
                Text("You'll stop seeing each other's shows. You can send a new request later.")
            }
            .confirmationDialog(BlockCopy.title(name), isPresented: $confirmBlock, titleVisibility: .visible) {
                Button("Block", role: .destructive) { run { await store.block(uid: person.uid, name: name) } }
            } message: {
                Text(BlockCopy.message)
            }
            .sheet(isPresented: $reporting) {
                ReportProfileSheet(person: PersonRef(uid: person.uid, name: name, handle: handle), alreadyBlocked: isBlocked) { message in
                    notice = message
                }
            }
            .notice($notice)
            .task {
                async let p = store.profile(uid: person.uid)
                async let s = store.publicStats(uid: person.uid)
                (profile, stats) = await (p, s)
            }
        }
    }

    private var header: some View {
        VStack(spacing: Space.x2) {
            PersonAvatar(name: name, photoURL: profile?.photoURL, size: 72)
            Text(name)
                .font(.brand(.lg, weight: .bold))
                .foregroundStyle(Color.textPrimary)
                .multilineTextAlignment(.center)
            if let handle {
                Text("@\(handle)").font(.mono(.footnote)).foregroundStyle(Color.textSecondary)
            }
            if isBlocked {
                Text("Blocked").font(.brand(.xs, weight: .bold)).foregroundStyle(Color.danger)
            } else if isFriend {
                Tag("Friend", style: .accent)
            }
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, Space.x2)
        .accessibilityElement(children: .combine)
    }

    private func run(_ action: @escaping () async -> String) {
        Task { notice = await action() }
    }
}

/// The shows you were both at (`friends.js showsTogether`, mutual friends
/// only), as show cards with both ratings. Each opens your own show.
///
/// 4.0.85: on the tab's own stack, closing this sheet. Opened inside the
/// sheet's plain `NavigationStack`, the show's song taps and long-press
/// items ("Your history with this song", the band's stats) pushed onto the
/// tab behind the sheet, so nothing seemed to happen.
/// Their other shows and songs have no server source for a friend yet
/// (RESTYLE-AUDIT §17), so the person page stops at what you share.
struct PersonTogetherSection: View {
    @Environment(FriendsStore.self) private var friends
    @Environment(ShowsStore.self) private var shows
    @Environment(AppRouter.self) private var router
    @Environment(\.dismiss) private var dismiss
    let friendUid: String
    let name: String
    @State private var together: [ShowsTogetherResponse.TogetherShow]?
    @State private var problem: String?

    var body: some View {
        Section {
            if let together {
                if together.isEmpty {
                    Text("Shows you and \(name) have both logged appear here.")
                        .font(.brand(.sm))
                        .foregroundStyle(Color.textSecondary)
                } else {
                    let today = ShowDate.today()
                    ForEach(together) { t in
                        Button {
                            router.push(Self.route(t))
                            dismiss()
                        } label: {
                            ShowCard(Self.card(t, mine: shows.show(id: t.id), friend: name, today: today), setLineLimit: 1)
                        }
                        .buttonStyle(.plain)
                        .accessibilityHint("Opens the show")
                        .listRowInsets(EdgeInsets(top: Space.x1, leading: 0, bottom: Space.x1, trailing: 0))
                        .listRowBackground(Color.clear)
                        .listRowSeparator(.hidden)
                    }
                }
            } else if let problem {
                VStack(alignment: .leading, spacing: Space.x2) {
                    Text(problem).font(.brand(.sm)).foregroundStyle(Color.textSecondary)
                    Button("Try again") { Task { await load() } }
                }
            } else {
                HStack(spacing: Space.x2) {
                    ProgressView()
                    Text("Finding your shows together…").font(.brand(.sm)).foregroundStyle(Color.textSecondary)
                }
            }
        } header: {
            SectionHeader("Together", count: together.map { $0.isEmpty ? nil : "\($0.count)" } ?? nil)
                .textCase(nil)
        }
        .listRowBackground(Color.surface)
        .task { if together == nil { await load() } }
    }

    private func load() async {
        problem = nil
        do { together = try await friends.showsTogether(friendUid: friendUid) } catch {
            problem = FriendsMessages.failure(error, fallback: "Couldn't load your shows together. Try again in a moment.")
        }
    }

    /// Where a show together opens: your own show page, on the tab's stack.
    static func route(_ t: ShowsTogetherResponse.TogetherShow) -> AppRoute { .show(id: t.id) }

    /// Your show as a card, with both ratings on the caption line. Without
    /// your copy of the show (not loaded yet), the night itself.
    static func card(_ t: ShowsTogetherResponse.TogetherShow, mine: Show?, friend: String, today: String) -> ShowCard.Model {
        var model = mine.map { ShowCard.Model($0, newForYou: nil, festival: nil, today: today) }
            ?? ShowCard.Model(band: t.artist.isEmpty ? "Unknown band" : t.artist,
                              date: t.isoDate.isEmpty ? t.date : t.isoDate,
                              spokenDate: ShowDateText.spoken(t.date),
                              venue: t.venue, city: t.city?.isEmpty == false ? t.city : nil)
        model.rating = nil
        model.friends = nil
        let ratings = [(mine?.rating ?? t.rating).map { "You \($0)/10" },
                       t.friendRating.map { "\(friend) \($0)/10" }].compactMap { $0 }
        if !ratings.isEmpty {
            model.caption = ([model.caption].compactMap { $0 } + ratings).joined(separator: " · ")
        }
        return model
    }
}

/// A profile report (`report-content`, type `profile`): a reason, details
/// when it's "Something else", and the option to block too, as the web's
/// `ReportModal`.
struct ReportProfileSheet: View {
    @Environment(FriendsStore.self) private var store
    @Environment(\.dismiss) private var dismiss
    let person: PersonRef
    let alreadyBlocked: Bool
    let onReported: (String) -> Void
    @State private var reason: ReportReason?
    @State private var details = ""
    @State private var alsoBlock = false
    @State private var sending = false
    @State private var problem: String?

    private var canSend: Bool {
        guard let reason, !sending else { return false }
        return !reason.requiresDetails || !details.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    Text("Reports are reviewed within 24 hours. Anything that breaks the Community Guidelines is removed, and repeat offenders lose their account.")
                        .font(.brand(.sm))
                        .foregroundStyle(Color.textSecondary)
                }
                .brandRow()

                Section("What's wrong with it?") {
                    Picker("Reason", selection: $reason) {
                        ForEach(ReportReason.allCases) { r in
                            Text(r.label).tag(Optional(r))
                        }
                    }
                    .pickerStyle(.inline)
                    .labelsHidden()
                }
                .brandRow()

                Section {
                    TextField(reason?.requiresDetails == true ? "Tell us what's wrong." : "Optional", text: $details, axis: .vertical)
                        .lineLimit(3...6)
                        .onChange(of: details) { if details.count > ReportReason.maxDetails { details = String(details.prefix(ReportReason.maxDetails)) } }
                } header: {
                    Text(reason?.requiresDetails == true ? "What happened?" : "Anything else we should know?")
                } footer: {
                    if let problem { Text(problem).foregroundStyle(Color.danger) }
                }
                .brandRow()

                if !alreadyBlocked {
                    Section {
                        Toggle("Also block \(person.name)", isOn: $alsoBlock)
                            .tint(.brand)
                    } footer: {
                        Text("You won't see their activity, and you'll be removed from each other's friends. You can undo this in Me → Settings → Blocked accounts.")
                    }
                    .brandRow()
                }
            }
            .brandScreen()
            .disabled(sending)
            .navigationTitle("Report \(person.name)")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Cancel") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button { Task { await send() } } label: { if sending { ProgressView() } else { Text("Send") } }
                        .disabled(!canSend)
                }
            }
            .interactiveDismissDisabled(sending)
        }
    }

    private func send() async {
        guard let reason, canSend else { return }
        sending = true
        problem = nil
        defer { sending = false }
        do {
            let blocked = try await store.report(uid: person.uid, reason: reason, details: details, alsoBlock: alsoBlock)
            let thanks = "Thanks. We'll review your report within 24 hours."
            if blocked {
                onReported("\(thanks) \(person.name) is blocked.")
            } else if alsoBlock {
                onReported("\(thanks) \(person.name) couldn't be blocked just now. Try Block again.")
            } else {
                onReported(thanks)
            }
            dismiss()
        } catch {
            problem = FriendsMessages.failure(error, fallback: "Couldn't send that report. Try again.")
        }
    }
}
