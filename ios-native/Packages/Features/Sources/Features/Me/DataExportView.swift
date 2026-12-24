import Core
import DesignSystem
import SwiftUI

/// Me → Settings → Export your data (native 4.2.4; the web's
/// ExportDataCard.jsx): makes the three files, then each is saved or sent
/// through the share sheet. A guest sees why it needs an account, and can
/// still ask support for a copy.
struct DataExportView: View {
    @Environment(SessionStore.self) private var session
    @Environment(ShowsStore.self) private var store
    @State private var files: [DataExport.File: URL] = [:]
    @State private var working = false
    @State private var problem: String?
    @State private var showUpgrade = false

    private var isGuest: Bool { session.user?.isAnonymous == true }

    var body: some View {
        List {
            if isGuest { guestSection } else { accountSections }
            Section {
                Link(destination: ProfileSettings.dataRequestEmail(email: session.user?.email, uid: session.user?.uid)) {
                    MeRowLabel("Email us for a copy instead", systemImage: "envelope")
                }
            }
            .brandRow()
        }
        .navigationTitle("Export your data")
        .navigationBarTitleDisplayMode(.inline)
        .sheet(isPresented: $showUpgrade) { GuestUpgradeView() }
        .onDisappear { store.dataExport?.clear(); files = [:] }
    }

    private var guestSection: some View {
        Section {
            Button("Create your account") { showUpgrade = true }
        } footer: {
            SectionFooter {
                Text("Exporting needs an account, so we know the files go to the person they belong to. Your shows stay with you when you create one.")
            }
        }
        .brandRow()
    }

    @ViewBuilder private var accountSections: some View {
        Section {
            if files.isEmpty {
                Button { Task { await prepare() } } label: {
                    HStack {
                        Label(working ? "Preparing your files…" : "Prepare my files", systemImage: "arrow.down.doc")
                        if working { Spacer(); ProgressView() }
                    }
                }
                .disabled(working)
            }
            ForEach(DataExport.File.allCases) { file in
                if let url = files[file] {
                    ShareLink(item: url) {
                        HStack(spacing: Space.x3) {
                            VStack(alignment: .leading, spacing: Space.x1) {
                                Text(file.title).font(.brand(.base, weight: .medium)).foregroundStyle(Color.textPrimary)
                                Text(file.detail).font(.brand(.sm)).foregroundStyle(Color.textSecondary)
                                    .multilineTextAlignment(.leading)
                            }
                            Spacer(minLength: 0)
                            Image(systemName: "square.and.arrow.up")
                        }
                        .frame(minHeight: TouchTarget.minimum)
                    }
                    .accessibilityLabel("Save or share \(file.title)")
                    .accessibilityHint(file.detail)
                }
            }
            if let problem {
                Text(problem).font(.brand(.sm)).foregroundStyle(Color.danger)
            }
        } header: {
            SectionHeader("Your files")
        } footer: {
            SectionFooter {
                Text("Your shows, ratings, notes and lists.\n\nsetlist.fm and phish.net don't let us hand out their setlists. For shows from those sites you get the songs you rated, wrote about or added, and a link to the full setlist. Friends' names and comments aren't included.")
            }
        }
        .brandRow()
    }

    private func prepare() async {
        guard let export = store.dataExport else { return }
        working = true
        problem = nil
        defer { working = false }
        do {
            files = try await export.make()
        } catch {
            problem = DataExport.message(for: error)
        }
    }
}
