import Core
import DesignSystem
import SwiftUI

// The secondary screens (Stage 4, F-1; DECISIONS.md "Parity before
// launch"): no drawer. Library is a segment of Me (Part 8), Community is
// on Stats, and a wide iPad window lists them all in its sidebar
// (AppShell). Every item opens its web page until its native screen ships
// (`LibraryDestination.native`; Stage 4 call B: Setlist Photos until Stage 6).

/// Community, on Stats.
struct CommunitySection: View {
    var body: some View {
        Section {
            LibraryRow(item: .community)
        }
        .brandRow()
    }
}

/// One row: the item's screen, or its web page until that's built, with
/// its count in mono when there is one (Me → Library, restyle Part 8).
struct LibraryRow: View {
    @Environment(AppRouter.self) private var router
    let item: LibraryDestination
    var count: Int?

    var body: some View {
        if let route = item.route {
            NavigationLink(value: route) {
                MeLibraryLabel(title: item.title, detail: item.detail, systemImage: item.systemImage, count: count)
            }
        } else {
            Button { router.show(item.webURL) } label: {
                MeLibraryLabel(title: item.title, detail: item.detail, systemImage: item.systemImage, count: count, leavesApp: true)
            }
            .buttonStyle(.plain)
            .accessibilityHint("Opens on mysetlists.net")
        }
    }
}

/// A Library row's label: a `BrandRow` (icon, title, a one-line
/// description, and a mono count, hidden when there's nothing to count),
/// with an arrow when the row leaves the app.
struct MeLibraryLabel: View {
    let title: String
    let detail: String
    let systemImage: String
    var count: Int?
    var leavesApp = false

    var body: some View {
        HStack(spacing: Space.x2) {
            BrandRow(title, subtitle: detail, systemImage: systemImage, count: count)
            // Until its native screen ships, the row says it leaves the app.
            if leavesApp {
                Image(systemName: "arrow.up.forward.square")
                    .font(.footnote)
                    .foregroundStyle(Color.textSecondary)
                    .accessibilityHidden(true)
            }
        }
        .contentShape(Rectangle())
    }
}

/// A Library item's root in the wide-iPad sidebar, until its native screen
/// replaces it.
struct LibraryTabRoot: View {
    @Environment(AppRouter.self) private var router
    let item: LibraryDestination

    var body: some View {
        switch item.route {
        case .tours?: ToursListView()
        case .tourDates?: TourDatesScreen()
        case .runs?: RunListView()
        case .wishlist?: WishlistHome()
        case .bucketList?: BucketListScreen()
        case .community?: CommunityScreen()
        case .festivals?: FestivalsScreen()
        case .setlistPhotos?: SetlistPhotosScreen()
        default: placeholder
        }
    }

    private var placeholder: some View {
        ContentUnavailableView {
            Label(item.title, systemImage: item.systemImage)
        } description: {
            Text("\(item.detail). Coming to the app; for now it opens on mysetlists.net.")
        } actions: {
            Button("Open on mysetlists.net") { router.show(item.webURL) }
                .buttonStyle(.brandPrimary)
        }
        .navigationTitle(item.title)
    }
}

/// A guest's first show (DECISIONS.md "Parity before launch": "a guest's
/// first show opens the account prompt, as on the web"). Shown by the add
/// flow in place of going straight to the show (`AddOutcomeHandling`).
struct FirstShowPrompt: View {
    @Environment(SessionStore.self) private var session
    @Environment(\.dismiss) private var dismiss
    @State private var upgrading = false

    var body: some View {
        VStack(spacing: Space.x5) {
            VStack(spacing: Space.x3) {
                Image(systemName: "sparkles")
                    .font(.system(size: 32, weight: .semibold))
                    .foregroundStyle(Color.brand)
                    .frame(width: 64, height: 64)
                    .background(Color.brand.opacity(0.18), in: RoundedRectangle(cornerRadius: 18, style: .continuous))
                Text("Great start!")
                    .font(.jakarta(size: 24, weight: .bold, relativeTo: .title2))
                    .foregroundStyle(Color.textPrimary)
                Text("Your first show is in. Create a free account to:")
                    .font(.jakarta(size: 15, relativeTo: .body))
                    .foregroundStyle(Color.textSecondary)
                    .multilineTextAlignment(.center)
            }

            VStack(alignment: .leading, spacing: Space.x3) {
                benefit("Keep your shows if you change phones or sign out")
                benefit("Add friends and see the shows you've been to together")
                benefit("Join the community leaderboards")
            }
            .frame(maxWidth: .infinity, alignment: .leading)

            VStack(spacing: Space.x2) {
                Button { upgrading = true } label: {
                    Text("Create your account").frame(maxWidth: .infinity)
                }
                .buttonStyle(.brandPrimary)
                .controlSize(.large)
                Button("Maybe later") { dismiss() }
                    .buttonStyle(.brandTertiary)
            }
        }
        .padding(Space.x6)
        .frame(maxWidth: 480)
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        // No NavigationStack here, so `brandScreen()` wouldn't take: the
        // sheet itself gets the app's background, not the system gray.
        .presentationBackground(Color.bgBase)
        .sheet(isPresented: $upgrading) { GuestUpgradeView() }
        // An account now: nothing left to ask.
        .onChange(of: session.user?.isAnonymous) { _, isGuest in if isGuest == false { dismiss() } }
    }

    private func benefit(_ text: String) -> some View {
        Label {
            Text(text)
                .font(.jakarta(size: 15, relativeTo: .body))
                .foregroundStyle(Color.textPrimary)
        } icon: {
            Image(systemName: "checkmark").foregroundStyle(Color.brand)
        }
    }
}
